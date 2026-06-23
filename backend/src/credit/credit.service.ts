import { db } from '../db';
import { ledgerEntries, creditScores } from '../db/schema';
import { eq, desc, and, gte } from 'drizzle-orm';
import { subDays } from 'date-fns';

/**
 * Alternative Credit Scoring Algorithm (0-850)
 * 
 * Pillars:
 * 1. Consistency (40%): How many days out of the last 30 did they record transactions?
 * 2. Cash Flow (40%): What is the average daily transaction volume?
 * 3. Data Integrity (20%): What % of transactions are corrections? (Lower is better)
 */

export async function calculateScore(merchantId: string): Promise<number> {
  const thirtyDaysAgo = subDays(new Date(), 30);

  const recentEntries = await db.select().from(ledgerEntries).where(
    and(
      eq(ledgerEntries.merchantId, merchantId),
      gte(ledgerEntries.createdAt, thirtyDaysAgo)
    )
  );

  if (recentEntries.length === 0) {
    return 300; // Base score for no activity
  }

  // 1. Consistency
  const activeDays = new Set(recentEntries.map(e => e.createdAt.toISOString().split('T')[0])).size;
  const consistencyScore = Math.min(activeDays / 20, 1.0); // 20 days active out of 30 is a perfect 1.0

  // 2. Cash Flow (Volume)
  const totalVolume = recentEntries.reduce((sum, e) => sum + Number(e.amountNgn), 0);
  const avgDailyVolume = totalVolume / 30;
  // Normalize volume: let's say 50,000 NGN daily is a perfect 1.0 for a micro-trader
  const cashFlowScore = Math.min(avgDailyVolume / 50000, 1.0);

  // 3. Data Integrity (Corrections)
  const correctionEntries = recentEntries.filter(e => e.status === 'corrected' || e.status === 'reversing').length;
  const errorRate = correctionEntries / recentEntries.length;
  // If error rate is 0%, score is 1.0. If error rate is > 20%, score is 0.
  const integrityScore = Math.max(1.0 - (errorRate * 5), 0);

  // Calculate final weighted score
  const rawScore = (consistencyScore * 0.4) + (cashFlowScore * 0.4) + (integrityScore * 0.2);
  
  // Scale to 300-850
  const finalScore = Math.round(300 + (rawScore * 550));

  // Save score to DB history
  await db.insert(creditScores).values({
    merchantId,
    score: finalScore,
    factors: {
      activeDays,
      avgDailyVolume,
      errorRate,
      consistencyScore,
      cashFlowScore,
      integrityScore,
    }
  });

  return finalScore;
}
