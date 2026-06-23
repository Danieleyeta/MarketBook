import { pgTable, uuid, text, numeric, integer, timestamp, jsonb, varchar } from 'drizzle-orm/pg-core';

export const merchants = pgTable('merchants', {
  id: uuid('id').defaultRandom().primaryKey(),
  phone: varchar('phone', { length: 20 }).notNull().unique(),
  displayName: text('display_name').notNull(),
  marketName: text('market_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ledgerEntries = pgTable('ledger_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  merchantId: uuid('merchant_id').references(() => merchants.id).notNull(),
  type: varchar('type', { length: 10 }).notNull(), // 'credit' or 'debit'
  item: text('item').notNull(),
  quantity: numeric('quantity').notNull(),
  unit: text('unit'),
  amountNgn: numeric('amount_ngn').notNull(),
  rawText: text('raw_text'),
  confidence: numeric('confidence').notNull().default('1.0'),
  status: varchar('status', { length: 20 }).notNull().default('pending'), // 'pending', 'confirmed', 'corrected', 'reversing'
  correctedBy: uuid('corrected_by'), // Self-referential UUID for the correcting entry
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  merchantId: uuid('merchant_id').references(() => merchants.id).notNull(),
  actionType: varchar('action_type', { length: 50 }).notNull(),
  details: jsonb('details'),
  previousHash: text('previous_hash'), // Simple mock of chain hashing
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const creditScores = pgTable('credit_scores', {
  id: uuid('id').defaultRandom().primaryKey(),
  merchantId: uuid('merchant_id').references(() => merchants.id).notNull(),
  score: integer('score').notNull(), // 0 - 850
  factors: jsonb('factors').notNull(), // Store consistency, cashFlow, dataIntegrity
  calculatedAt: timestamp('calculated_at').defaultNow().notNull(),
});

export const bnplOffers = pgTable('bnpl_offers', {
  id: uuid('id').defaultRandom().primaryKey(),
  merchantId: uuid('merchant_id').references(() => merchants.id).notNull(),
  item: text('item').notNull(),
  quantity: numeric('quantity').notNull(),
  totalAmount: numeric('total_amount').notNull(),
  termDays: integer('term_days').notNull(), // 7, 14, 30 days
  status: varchar('status', { length: 20 }).notNull().default('active'), // 'active', 'accepted', 'expired'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bnplLoans = pgTable('bnpl_loans', {
  id: uuid('id').defaultRandom().primaryKey(),
  merchantId: uuid('merchant_id').references(() => merchants.id).notNull(),
  offerId: uuid('offer_id').references(() => bnplOffers.id).notNull(),
  amountDue: numeric('amount_due').notNull(),
  amountPaid: numeric('amount_paid').notNull().default('0'),
  dueDate: timestamp('due_date').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'), // 'active', 'repaid', 'defaulted'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
