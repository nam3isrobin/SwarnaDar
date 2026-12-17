import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const rateSnapshots = sqliteTable('rate_snapshots', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  cacheKey: text('cache_key').notNull().unique(),
  provider: text('provider').notNull(),
  payloadJson: text('payload_json').notNull(),
  fetchedAt: integer('fetched_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const historicalRates = sqliteTable(
  'historical_rates',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    metal: text('metal').notNull(), // 'XAU' | 'XAG'
    usdPerOz: real('usd_per_oz').notNull(),
    usdInr: real('usd_inr').notNull(),
    dutyPct: real('duty_pct').notNull(),
    inrPer10g24k: real('inr_per_10g_24k').notNull(),
    inrPerKgSilver: real('inr_per_kg_silver').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('historical_rates_metal_date_idx').on(table.metal, table.date),
  ]
);

export const marketEvents = sqliteTable('market_events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventDate: text('event_date').notNull(),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleHi: text('title_hi').notNull(),
  category: text('category').notNull(), // 'policy' | 'festival'
  impactNoteEn: text('impact_note_en').notNull(),
  impactNoteHi: text('impact_note_hi').notNull(),
});

export const priceAlerts = sqliteTable('price_alerts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientToken: text('client_token').notNull(),
  metal: text('metal').notNull(), // 'XAU' | 'XAG'
  citySlug: text('city_slug').notNull(),
  purity: text('purity').notNull(),
  unit: text('unit').notNull(),
  direction: text('direction').notNull(), // 'above' | 'below'
  targetInr: real('target_inr').notNull(),
  webhookType: text('webhook_type').notNull().default('none'), // 'none' | 'telegram' | 'email'
  webhookTarget: text('webhook_target'),
  status: text('status').notNull().default('active'), // 'active' | 'triggered' | 'paused'
  lastCheckedAt: integer('last_checked_at'),
  triggeredAt: integer('triggered_at'),
  createdAt: integer('created_at').notNull(),
});
