// ============================================================
// MarketBook — Mock AI Pipeline (Phase 1)
// ============================================================

import type { AIExtractionResult } from '../types';

/**
 * Mock Nigerian market product catalogue for realistic demo data.
 */
const MOCK_PRODUCTS = [
  { item: 'Indomie Noodles', unit: 'carton', minQty: 1, maxQty: 10, minPrice: 4500, maxPrice: 18000 },
  { item: 'Peak Milk', unit: 'carton', minQty: 1, maxQty: 5, minPrice: 8500, maxPrice: 14400 },
  { item: 'Golden Penny Flour', unit: 'bag', minQty: 1, maxQty: 3, minPrice: 22000, maxPrice: 35000 },
  { item: 'Milo', unit: 'tin', minQty: 1, maxQty: 12, minPrice: 2800, maxPrice: 5600 },
  { item: 'Dangote Sugar', unit: 'bag', minQty: 1, maxQty: 5, minPrice: 32000, maxPrice: 42000 },
  { item: 'Kings Oil', unit: 'bottle', minQty: 1, maxQty: 12, minPrice: 1800, maxPrice: 4200 },
  { item: 'Bournvita', unit: 'tin', minQty: 1, maxQty: 6, minPrice: 3200, maxPrice: 6800 },
  { item: 'Dano Milk', unit: 'sachet', minQty: 5, maxQty: 50, minPrice: 200, maxPrice: 500 },
  { item: 'Maggi Cube', unit: 'carton', minQty: 1, maxQty: 5, minPrice: 5500, maxPrice: 12000 },
  { item: 'Coca-Cola', unit: 'crate', minQty: 1, maxQty: 10, minPrice: 3500, maxPrice: 6000 },
  { item: 'Malta Guinness', unit: 'crate', minQty: 1, maxQty: 5, minPrice: 4200, maxPrice: 7500 },
  { item: 'Omo Detergent', unit: 'bag', minQty: 1, maxQty: 6, minPrice: 3800, maxPrice: 8500 },
  { item: 'Honeywell Spaghetti', unit: 'carton', minQty: 1, maxQty: 8, minPrice: 4000, maxPrice: 14000 },
  { item: 'Tomato Paste', unit: 'carton', minQty: 1, maxQty: 5, minPrice: 8000, maxPrice: 16000 },
  { item: 'Groundnut Oil', unit: 'keg', minQty: 1, maxQty: 3, minPrice: 18000, maxPrice: 35000 },
  { item: 'Rice (Local)', unit: 'bag', minQty: 1, maxQty: 5, minPrice: 42000, maxPrice: 65000 },
  { item: 'Garri', unit: 'bag', minQty: 1, maxQty: 5, minPrice: 15000, maxPrice: 28000 },
  { item: 'Cement', unit: 'bag', minQty: 1, maxQty: 20, minPrice: 5500, maxPrice: 7000 },
];

/**
 * Mock Nigerian Pidgin-style raw transcription texts.
 */
const MOCK_RAW_TEXTS: Record<string, string[]> = {
  credit: [
    'I sell {qty} {unit} of {item} for {amount} naira',
    'Customer buy {qty} {unit} {item}, e pay me {amount}',
    'Na {amount} naira I collect for {qty} {unit} {item}',
    'Dem pay {amount} for {qty} {unit} {item}',
    'I don sell {qty} {unit} {item} today, na {amount}',
  ],
  debit: [
    'I buy {qty} {unit} of {item} for {amount} naira',
    'I restock {qty} {unit} {item}, e cost {amount}',
    'Na {amount} I pay for {qty} {unit} {item}',
    'I purchase {qty} {unit} {item} for {amount} naira',
    'Supplier charge me {amount} for {qty} {unit} {item}',
  ],
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Simulate the AI pipeline processing an audio blob.
 * Returns a structured extraction result after a realistic delay.
 *
 * @param _audioBlob - The audio recording (content is ignored in mock)
 * @returns Structured extraction result
 */
export async function processAudio(_audioBlob: Blob): Promise<AIExtractionResult> {
  // Simulate processing delay (1-3 seconds)
  const delay = randomInt(1000, 3000);
  await new Promise((resolve) => setTimeout(resolve, delay));

  // Pick a random product
  const product = randomChoice(MOCK_PRODUCTS);
  const qty = randomInt(product.minQty, product.maxQty);
  const unitPrice = randomInt(product.minPrice, product.maxPrice);
  const totalAmount = qty * unitPrice;

  // Randomly decide credit (sale) or debit (purchase) — 70% sales
  const type = Math.random() < 0.7 ? 'credit' : 'debit';

  // Generate mock raw text
  const templates = MOCK_RAW_TEXTS[type];
  const rawText = randomChoice(templates)
    .replace('{qty}', qty.toString())
    .replace('{unit}', product.unit)
    .replace('{item}', product.item)
    .replace('{amount}', totalAmount.toLocaleString());

  // Random confidence score — weighted toward higher values
  // but ~20% of the time below the 0.75 threshold
  const confidence = Math.random() < 0.2
    ? parseFloat((0.5 + Math.random() * 0.25).toFixed(2))  // 0.50–0.75
    : parseFloat((0.75 + Math.random() * 0.24).toFixed(2)); // 0.75–0.99

  return {
    type,
    item: product.item,
    quantity: qty,
    unit: product.unit,
    amount_ngn: totalAmount,
    raw_text: rawText,
    confidence,
  };
}

/**
 * Confidence threshold for auto-confirmation.
 * Entries below this require user confirmation.
 */
export const CONFIDENCE_THRESHOLD = 0.75;
