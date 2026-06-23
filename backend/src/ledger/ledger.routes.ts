import { Router, Response } from 'express';
import multer from 'multer';
import { db } from '../db';
import { ledgerEntries, auditLogs } from '../db/schema';
import { eq, desc, and, isNull } from 'drizzle-orm';
import { AuthenticatedRequest, requireAuth } from '../auth/auth.middleware';
import { transcribeAudio } from '../ai/stt.service';
import { extractEntities } from '../ai/nlp.service';
import fs from 'fs';
import path from 'path';

const router = Router();

// Setup multer for temporary audio storage
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

router.use(requireAuth);

router.post('/sync', upload.single('audio'), async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;
  const file = req.file;
  const transcriptFromBody = req.body?.transcript;

  if (!file && !transcriptFromBody) {
    return res.status(400).json({ error: 'Either an audio file or a transcript text is required' });
  }

  try {
    // 1. Get Transcript — prefer the browser-captured transcript, fall back to Whisper STT
    let transcript: string;
    if (transcriptFromBody && transcriptFromBody.trim().length > 0) {
      transcript = transcriptFromBody.trim();
      console.log('[Sync] Using browser transcript:', transcript);
    } else {
      transcript = await transcribeAudio(file!.path);
      console.log('[Sync] Used Whisper STT:', transcript);
    }
    
    // 2. Extract Entities via Azure GPT-4o
    const extracted = await extractEntities(transcript);

    // 3. Save to Ledger
    const entryData = {
      merchantId,
      type: extracted.type,
      item: extracted.item,
      quantity: extracted.quantity.toString(),
      unit: extracted.unit,
      amountNgn: extracted.amount_ngn.toString(),
      rawText: transcript,
      confidence: extracted.confidence.toString(),
      status: extracted.confidence < 0.75 ? 'pending' : 'confirmed',
    };

    const insertResult = await db.insert(ledgerEntries).values(entryData).returning();
    const newEntry = insertResult[0];

    // 4. Create Audit Log
    await db.insert(auditLogs).values({
      merchantId,
      actionType: 'CREATE_ENTRY_VOICE',
      details: { entryId: newEntry.id, parsedFrom: transcript },
    });

    // Cleanup temp file if one was uploaded
    if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);

    res.json({ success: true, entry: newEntry });
  } catch (error) {
    console.error('Sync error:', error);
    // Cleanup on error
    if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    res.status(500).json({ error: 'Failed to process sync' });
  }
});

// Direct entry (e.g. confirming or manual creation)
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;
  const { type, item, quantity, unit, amountNgn, status } = req.body;

  try {
    const insertResult = await db.insert(ledgerEntries).values({
      merchantId,
      type,
      item,
      quantity: quantity.toString(),
      unit,
      amountNgn: amountNgn.toString(),
      confidence: '1.0',
      status: status || 'confirmed',
    }).returning();

    const newEntry = insertResult[0];

    await db.insert(auditLogs).values({
      merchantId,
      actionType: 'CREATE_ENTRY_MANUAL',
      details: { entryId: newEntry.id },
    });

    res.json({ success: true, entry: newEntry });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create entry' });
  }
});

// Get history
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;

  try {
    const entries = await db.select()
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.merchantId, merchantId), isNull(ledgerEntries.correctedBy)))
      .orderBy(desc(ledgerEntries.createdAt));

    res.json({ success: true, entries });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ledger' });
  }
});

// Correct an entry (Double entry accounting style)
router.post('/:id/correct', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;
  const { id } = req.params;
  const { type, item, quantity, unit, amountNgn } = req.body;

  try {
    // Start a transaction implicitly by doing sequentially (or explicit tx if configured)
    const existingResult = await db.select().from(ledgerEntries).where(and(eq(ledgerEntries.id, id), eq(ledgerEntries.merchantId, merchantId)));
    const original = existingResult[0];

    if (!original) return res.status(404).json({ error: 'Entry not found' });

    // 1. Create the new correcting entry
    const newEntryResult = await db.insert(ledgerEntries).values({
      merchantId,
      type,
      item,
      quantity: quantity.toString(),
      unit,
      amountNgn: amountNgn.toString(),
      confidence: '1.0',
      status: 'corrected',
    }).returning();
    const correctingEntry = newEntryResult[0];

    // 2. Mark original as reversed by setting correctedBy
    await db.update(ledgerEntries)
      .set({ correctedBy: correctingEntry.id, status: 'reversing' })
      .where(eq(ledgerEntries.id, original.id));

    await db.insert(auditLogs).values({
      merchantId,
      actionType: 'CORRECT_ENTRY',
      details: { originalId: original.id, correctingId: correctingEntry.id },
    });

    res.json({ success: true, entry: correctingEntry });
  } catch (error) {
    res.status(500).json({ error: 'Failed to correct entry' });
  }
});

export default router;
