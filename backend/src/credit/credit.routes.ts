import { Router, Response } from 'express';
import { db } from '../db';
import { bnplOffers, bnplLoans, creditScores } from '../db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { AuthenticatedRequest, requireAuth } from '../auth/auth.middleware';
import { calculateScore } from './credit.service';
import { generateOffers } from './bnpl.service';
import { addDays } from 'date-fns';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;

  try {
    // Force a fresh calculation of score and offers when they load the dashboard
    const score = await calculateScore(merchantId);
    const newOffers = await generateOffers(merchantId);

    // Fetch historical score
    const scoreHistory = await db.select().from(creditScores)
      .where(eq(creditScores.merchantId, merchantId))
      .orderBy(desc(creditScores.calculatedAt))
      .limit(10);

    // Fetch active loans
    const activeLoans = await db.select().from(bnplLoans)
      .where(and(eq(bnplLoans.merchantId, merchantId), eq(bnplLoans.status, 'active')));

    res.json({
      success: true,
      currentScore: score,
      scoreHistory,
      activeOffers: newOffers,
      activeLoans
    });
  } catch (error) {
    console.error('Credit dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch credit dashboard' });
  }
});

router.post('/offers/:id/accept', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;
  const offerId = req.params.id;

  try {
    const offerResult = await db.select().from(bnplOffers).where(and(eq(bnplOffers.id, offerId), eq(bnplOffers.merchantId, merchantId)));
    const offer = offerResult[0];

    if (!offer || offer.status !== 'active') {
      return res.status(404).json({ error: 'Offer not found or no longer active' });
    }

    // Provision Loan
    const insertResult = await db.insert(bnplLoans).values({
      merchantId,
      offerId,
      amountDue: offer.totalAmount,
      dueDate: addDays(new Date(), offer.termDays),
      status: 'active'
    }).returning();

    // Mark offer accepted
    await db.update(bnplOffers).set({ status: 'accepted' }).where(eq(bnplOffers.id, offerId));

    res.json({ success: true, loan: insertResult[0] });
  } catch (error) {
    console.error('Accept offer error:', error);
    res.status(500).json({ error: 'Failed to accept offer' });
  }
});

// Mock Paystack webhook endpoint
router.post('/loans/:id/repay', async (req: AuthenticatedRequest, res: Response) => {
  const merchantId = req.user!.id;
  const loanId = req.params.id;
  const { amount } = req.body;

  try {
    const loanResult = await db.select().from(bnplLoans).where(and(eq(bnplLoans.id, loanId), eq(bnplLoans.merchantId, merchantId)));
    const loan = loanResult[0];

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    const newPaidAmount = Number(loan.amountPaid) + Number(amount);
    const isRepaid = newPaidAmount >= Number(loan.amountDue);

    const updatedLoan = await db.update(bnplLoans).set({
      amountPaid: newPaidAmount.toString(),
      status: isRepaid ? 'repaid' : 'active'
    }).where(eq(bnplLoans.id, loanId)).returning();

    res.json({ success: true, loan: updatedLoan[0] });
  } catch (error) {
    console.error('Repayment error:', error);
    res.status(500).json({ error: 'Failed to process repayment' });
  }
});

export default router;
