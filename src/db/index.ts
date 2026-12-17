import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from '@/db/schema';
import { seedDatabaseIfEmpty } from '@/db/seed';

const DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS rate_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cache_key TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS historical_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    metal TEXT NOT NULL,
    usd_per_oz REAL NOT NULL,
    usd_inr REAL NOT NULL,
    duty_pct REAL NOT NULL,
    inr_per_10g_24k REAL NOT NULL,
    inr_per_kg_silver REAL NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS historical_rates_metal_date_idx ON historical_rates (metal, date)`,
  `CREATE TABLE IF NOT EXISTS market_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_date TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title_en TEXT NOT NULL,
    title_hi TEXT NOT NULL,
    category TEXT NOT NULL,
    impact_note_en TEXT NOT NULL,
    impact_note_hi TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS price_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_token TEXT NOT NULL,
    metal TEXT NOT NULL,
    city_slug TEXT NOT NULL,
    purity TEXT NOT NULL,
    unit TEXT NOT NULL,
    direction TEXT NOT NULL,
    target_inr REAL NOT NULL,
    webhook_type TEXT NOT NULL DEFAULT 'none',
    webhook_target TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    last_checked_at INTEGER,
    triggered_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
];

function ensureLocalDataDir(url: string) {
  if (!url.startsWith('file:')) return;
  const rawPath = url.slice('file:'.length).split('?')[0];
  if (!rawPath || rawPath === ':memory:') return;
  const resolved = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), rawPath);
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const globalForDb = globalThis as unknown as {
  __swarnadarClient?: Client;
  __swarnadarDb?: LibSQLDatabase<typeof schema>;
  __swarnadarInitPromise?: Promise<void>;
  __swarnadarDbUrl?: string;
};

function getDatabaseUrl(): string {
  const configured = (process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || '').trim();
  if (configured) return configured;
  // Vercel serverless filesystem (/var/task) is read-only; /tmp is writable for ephemeral SQLite fallback.
  if (process.env.VERCEL) return 'file:/tmp/swarnadar.db';
  return 'file:./data/swarnadar.db';
}

function getDatabaseAuthToken(): string | undefined {
  const token = (process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || '').trim();
  return token || undefined;
}

export function getDb(): LibSQLDatabase<typeof schema> {
  const url = getDatabaseUrl();
  if (!globalForDb.__swarnadarDb || globalForDb.__swarnadarDbUrl !== url) {
    ensureLocalDataDir(url);
    const client = createClient({
      url,
      authToken: getDatabaseAuthToken(),
    });
    globalForDb.__swarnadarClient = client;
    globalForDb.__swarnadarDb = drizzle(client, { schema });
    globalForDb.__swarnadarDbUrl = url;
    globalForDb.__swarnadarInitPromise = undefined;
  }
  return globalForDb.__swarnadarDb;
}

export async function initializeSchema(
  client: Client,
  dbInstance: LibSQLDatabase<typeof schema>,
  skipSeed: boolean = false
) {
  for (const stmt of DDL_STATEMENTS) {
    await client.execute(stmt);
  }
  if (!skipSeed) {
    await seedDatabaseIfEmpty(dbInstance);
  }
}

export async function ensureDbReady(): Promise<LibSQLDatabase<typeof schema>> {
  const dbInstance = getDb();
  if (!globalForDb.__swarnadarInitPromise) {
    globalForDb.__swarnadarInitPromise = initializeSchema(
      globalForDb.__swarnadarClient!,
      dbInstance
    ).catch((err) => {
      globalForDb.__swarnadarInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__swarnadarInitPromise;
  return dbInstance;
}

export function resetDbSingletonForTests() {
  globalForDb.__swarnadarClient = undefined;
  globalForDb.__swarnadarDb = undefined;
  globalForDb.__swarnadarInitPromise = undefined;
  globalForDb.__swarnadarDbUrl = undefined;
}
