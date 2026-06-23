import { db } from '../db';
import { bnplOffers, ledgerEntries } from '../db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { calculateScore } from './credit.service';

const MINIMUM_SCORE_FOR_BNPL = 600;

export async function generateOffers(merchantId: string) {
  const currentScore = await calculateScore(merchantId);

  // If score is too low, disable existing active offers
  if (currentScore < MINIMUM_SCORE_FOR_BNPL) {
    await db.update(bnplOffers)
      .set({ status: 'expired' })
      .where(and(eq(bnplOffers.merchantId, merchantId), eq(bnplOffers.status, 'active')));
    return [];
  }

  // Look at history to find popular purchased items
  const entries = await db.select().from(ledgerEntries)
    .where(and(eq(ledgerEntries.merchantId, merchantId), eq(ledgerEntries.type, 'debit')));

  const itemCounts: Record<string, { count: number, totalCost: number, avgQuantity: number }> = {};
  
  for (const entry of entries) {
    const itemName = entry.item.toLowerCase();
    if (!itemCounts[itemName]) {
      itemCounts[itemName] = { count: 0, totalCost: 0, avgQuantity: 0 };
    }
    itemCounts[itemName].count += 1;
    itemCounts[itemName].totalCost += Number(entry.amountNgn);
    itemCounts[itemName].avgQuantity += Number(entry.quantity);
  }

  // Find top items to offer financing for
  const topItems = Object.entries(itemCounts)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 2);

  // Expire old active offers
  await db.update(bnplOffers)
    .set({ status: 'expired' })
    .where(and(eq(bnplOffers.merchantId, merchantId), eq(bnplOffers.status, 'active')));

  const newOffers = [];

  for (const [itemName, data] of topItems) {
    const avgQty = Math.ceil(data.avgQuantity / data.count);
    const avgCostPerItem = data.totalCost / (data.avgQuantity || 1);
    const suggestedRestockQty = avgQty * 2; // Offer to double their usual restock size
    const totalAmount = suggestedRestockQty * avgCostPerItem;

    if (totalAmount > 0) {
      const insertResult = await db.insert(bnplOffers).values({
        merchantId,
        item: itemName.charAt(0).toUpperCase() + itemName.slice(1),
        quantity: suggestedRestockQty.toString(),
        totalAmount: totalAmount.toString(),
        termDays: 7, // Default 7-day repayment term
      }).returning();
      newOffers.push(insertResult[0]);
    }
  }

  return newOffers;
}
