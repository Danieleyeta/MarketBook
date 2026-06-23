import { Router, Request, Response } from 'express';
import { db } from '../db';
import { merchants } from '../db/schema';
import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-for-dev';

// In-memory store for OTPs during dev (phone -> otp)
const otpStore = new Map<string, string>();

router.post('/request-otp', async (req: Request, res: Response) => {
  const { phone } = req.body;
  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore.set(phone, otp);

  // Mock sending SMS
  console.log(`\n================================`);
  console.log(`[MOCK SMS] To: ${phone}`);
  console.log(`[MOCK SMS] Your MarketBook code is: ${otp}`);
  console.log(`================================\n`);

  res.json({ success: true, message: 'OTP sent successfully' });
});

router.post('/verify-otp', async (req: Request, res: Response) => {
  const { phone, otp, displayName, marketName } = req.body;

  if (!phone || !otp) {
    return res.status(400).json({ error: 'Phone and OTP are required' });
  }

  const storedOtp = otpStore.get(phone);
  if (!storedOtp || storedOtp !== otp) {
    // During dev, accept "123456" as universal bypass for easier testing
    if (otp !== '123456') {
       return res.status(401).json({ error: 'Invalid or expired OTP' });
    }
  }

  // Clear OTP
  otpStore.delete(phone);

  try {
    // Find or create merchant
    let merchantResult = await db.select().from(merchants).where(eq(merchants.phone, phone)).limit(1);
    let merchant = merchantResult[0];

    if (!merchant) {
      if (!displayName) {
        return res.status(400).json({ error: 'Display name is required for new users' });
      }
      
      const insertResult = await db.insert(merchants).values({
        phone,
        displayName,
        marketName: marketName || 'My Market',
      }).returning();
      
      merchant = insertResult[0];
    }

    // Issue JWT
    const token = jwt.sign({ id: merchant.id, phone: merchant.phone }, JWT_SECRET, {
      expiresIn: '7d', // Use longer expiry for dev convenience
    });

    res.json({
      success: true,
      token,
      merchant: {
        id: merchant.id,
        phone: merchant.phone,
        display_name: merchant.displayName,
        market_name: merchant.marketName,
      }
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
