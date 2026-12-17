import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureDbReady, resetDbSingletonForTests } from '@/db';
import { historicalRates, rateSnapshots } from '@/db/schema';
import { seedDatabaseIfEmpty } from '@/db/seed';
import {
  BULLION_CACHE_TTL_MS,
  fetchZeroKeyLiveSpot,
  getBullionRates,
} from '@/lib/providers/bullion';
import { getHistoricalRates } from '@/lib/providers/history';

describe('Bullion & history providers', () => {
  beforeEach(() => {
    process.env.DATABASE_URL = 'file::memory:?cache=shared';
    delete process.env.API_MITRA_KEY;
    delete process.env.GOLDAPI_KEY;
    delete process.env.METALS_DEV_KEY;
    resetDbSingletonForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetDbSingletonForTests();
  });

  it('parses zero-key live spot feeds and falls back to open.er-api.com if frankfurter fails', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4000, chp: 0.45 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 48, chp: 0.8 }), { status: 200 });
      }
      if (url.includes('api.frankfurter.dev')) {
        return new Response('down', { status: 503 });
      }
      if (url.includes('open.er-api.com')) {
        return new Response(JSON.stringify({ rates: { INR: 85.5 } }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const spot = await fetchZeroKeyLiveSpot(mockFetch);
    expect(spot.xauUsdPerOz).toBe(4000);
    expect(spot.xagUsdPerOz).toBe(48);
    expect(spot.usdInr).toBe(85.5);
    expect(spot.sourceMode).toBe('derived_spot');
  });

  it('caches national spot in SQLite and serves subsequent city requests without upstream fetch', async () => {
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 3980, chp: 0.25 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 47, chp: 0.5 }), { status: 200 });
      }
      if (url.includes('api.frankfurter.dev')) {
        return new Response(JSON.stringify({ rates: { INR: 85.6 } }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    });
    const mockFetch = fetchSpy as unknown as typeof fetch;

    const mumbai = await getBullionRates('mumbai', { forceRefresh: true, fetchImpl: mockFetch });
    expect(mumbai.city.slug).toBe('mumbai');
    expect(mumbai.sourceMode).toBe('derived_spot');
    expect(mumbai.provider).toBe('gold-api.com+frankfurter.dev');
    expect(mumbai.allCities).toHaveLength(39);
    const callCountAfterFirst = fetchSpy.mock.calls.length;
    expect(callCountAfterFirst).toBe(5);

    // Second call for Chennai should hit SQLite cache and make 0 additional fetch calls
    const chennai = await getBullionRates('chennai', { fetchImpl: mockFetch });
    expect(chennai.city.slug).toBe('chennai');
    expect(chennai.gold.per10g24k).toBeGreaterThan(mumbai.gold.per10g24k);
    expect(fetchSpy.mock.calls.length).toBe(callCountAfterFirst);
  });

  it('gracefully returns calibrated fallback when all upstream fetches fail', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('Network offline');
    }) as unknown as typeof fetch;

    const snap = await getBullionRates('delhi', {
      forceRefresh: true,
      fetchImpl: failingFetch,
    });
    expect(snap.city.slug).toBe('delhi');
    expect(snap.sourceMode).toBe('cached_fallback');
    expect(snap.gold.per10g24k).toBeGreaterThan(100000);
    expect(snap.silver.perKg999).toBeGreaterThan(100000);
  });

  it('serves sorted historical points and market events from seed when offline', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('Offline');
    }) as unknown as typeof fetch;

    const history = await getHistoricalRates('XAU', '5Y', {
      forceRefresh: true,
      fetchImpl: failingFetch,
    });
    expect(history.metal).toBe('XAU');
    expect(history.points.length).toBeGreaterThan(50);
    expect(history.events.length).toBeGreaterThan(0);

    for (let i = 1; i < history.points.length; i++) {
      expect(history.points[i].time >= history.points[i - 1].time).toBe(true);
    }
  });

  it('gracefully falls back to live/seed data when database is unreachable', async () => {
    process.env.DATABASE_URL = 'file:/nonexistent-readonly-dir/forbidden/db.sqlite';
    resetDbSingletonForTests();

    const failingFetch = vi.fn(async () => {
      throw new Error('Offline');
    }) as unknown as typeof fetch;

    const rates = await getBullionRates('mumbai', { fetchImpl: failingFetch });
    expect(rates.gold.per10g24k).toBeGreaterThan(100000);
    expect(rates.silver.perKg999).toBeGreaterThan(100000);

    const history = await getHistoricalRates('XAU', '1Y', { fetchImpl: failingFetch });
    expect(history.points.length).toBeGreaterThan(10);
    expect(history.events.length).toBeGreaterThan(0);
    expect(history.source).toBe('seed');
  });

  it('purges synthetic seed rows on live sync so no sawtooth interleaving remains', async () => {
    const db = await ensureDbReady();
    await db.delete(rateSnapshots);
    await db.delete(historicalRates);
    await seedDatabaseIfEmpty(db);

    const seededRows = await db
      .select()
      .from(historicalRates)
      .where(eq(historicalRates.metal, 'XAU'));
    expect(seededRows.length).toBeGreaterThan(200);

    // Build 15 live weekly points on Mondays (different dates from synthetic seed rows)
    const now = Date.now();
    const liveDates: string[] = [];
    const timestamps: number[] = [];
    const closes: number[] = [];
    const fxRates: Record<string, { INR: number }> = {};

    for (let i = 15; i >= 1; i--) {
      // Shift by 3 days relative to seed schedule so dates would interleave if not purged
      const tsMs = now - (i * 7 + 3) * 86_400_000;
      const iso = new Date(tsMs).toISOString().slice(0, 10);
      liveDates.push(iso);
      timestamps.push(Math.floor(tsMs / 1000));
      closes.push(3500 + (16 - i) * 25);
      fxRates[iso] = { INR: 85.5 };
    }

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('query1.finance.yahoo.com')) {
        expect(url).toContain('range=5y&interval=1wk');
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  timestamp: timestamps,
                  indicators: { quote: [{ close: closes }] },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.frankfurter.dev/v1/latest')) {
        return new Response(JSON.stringify({ rates: { INR: 85.5 } }), { status: 200 });
      }
      if (url.includes('api.frankfurter.dev/v1/')) {
        return new Response(JSON.stringify({ rates: fxRates }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 3900, chp: 0.2 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 47, chp: 0.3 }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const history = await getHistoricalRates('XAU', '1Y', {
      forceRefresh: true,
      fetchImpl: mockFetch,
    });

    expect(history.source).toBe('live');

    const dbRowsAfter = await db
      .select()
      .from(historicalRates)
      .where(eq(historicalRates.metal, 'XAU'));

    // Only the 15 live rows should exist — all synthetic seed rows for XAU were purged
    expect(dbRowsAfter).toHaveLength(15);
    expect(dbRowsAfter.map((r) => r.date).sort()).toEqual([...liveDates].sort());

    // Monotonic live prices in history.points without sawtooth jumps from seed rows
    for (let i = 1; i < history.points.length; i++) {
      expect(history.points[i].value).toBeGreaterThanOrEqual(history.points[i - 1].value);
    }
  });

  it('applies city spread for chennai and anchors today point to live spot', async () => {
    const db = await ensureDbReady();
    await db.delete(rateSnapshots);
    await db.delete(historicalRates);

    const now = Date.now();
    const timestamps: number[] = [];
    const closes: number[] = [];
    const fxRates: Record<string, { INR: number }> = {};

    for (let i = 12; i >= 1; i--) {
      const tsMs = now - i * 7 * 86_400_000;
      const iso = new Date(tsMs).toISOString().slice(0, 10);
      timestamps.push(Math.floor(tsMs / 1000));
      closes.push(3800);
      fxRates[iso] = { INR: 86.0 };
    }

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  timestamp: timestamps,
                  indicators: { quote: [{ close: closes }] },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.frankfurter.dev/v1/latest')) {
        return new Response(JSON.stringify({ rates: { INR: 86.0 } }), { status: 200 });
      }
      if (url.includes('api.frankfurter.dev/v1/')) {
        return new Response(JSON.stringify({ rates: fxRates }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4100, chp: 0.4 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 49, chp: 0.5 }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const mumbaiSpot = await getBullionRates('mumbai', { forceRefresh: true, fetchImpl: mockFetch });
    const chennaiSpot = await getBullionRates('chennai', { fetchImpl: mockFetch });

    const mumbaiHistory = await getHistoricalRates('XAU', '1Y', {
      forceRefresh: true,
      citySlug: 'mumbai',
      fetchImpl: mockFetch,
    });
    const chennaiHistory = await getHistoricalRates('XAU', '1Y', {
      citySlug: 'chennai',
      fetchImpl: mockFetch,
    });

    const todayIso = new Date().toISOString().slice(0, 10);
    const mumbaiLast = mumbaiHistory.points[mumbaiHistory.points.length - 1];
    const chennaiLast = chennaiHistory.points[chennaiHistory.points.length - 1];

    expect(mumbaiLast.time).toBe(todayIso);
    expect(chennaiLast.time).toBe(todayIso);
    expect(mumbaiLast.value).toBe(mumbaiSpot.gold.per10g24k);
    expect(chennaiLast.value).toBe(chennaiSpot.gold.per10g24k);
    expect(chennaiLast.value).toBeGreaterThan(mumbaiLast.value);

    // Historical points are scaled by Chennai's spreadBps on read while DB stays Mumbai 0-bps
    const spreadFactor = 1 + chennaiSpot.city.spreadBps / 10_000;
    expect(chennaiHistory.points[0].value).toBe(
      Math.round(mumbaiHistory.points[0].value * spreadFactor)
    );
    const storedRows = await db
      .select()
      .from(historicalRates)
      .where(eq(historicalRates.metal, 'XAU'));
    expect(storedRows[0].inrPer10g24k).toBe(mumbaiHistory.points[0].value);
  });

  it('uses 1d granularity for 1W/1M, falls back to query2 when query1 fails, and preserves 5Y weekly history', async () => {
    const db = await ensureDbReady();
    await db.delete(rateSnapshots);
    await db.delete(historicalRates);

    const now = Date.now();
    const weeklyTs: number[] = [];
    const weeklyCloses: number[] = [];
    const dailyTs: number[] = [];
    const dailyCloses: number[] = [];
    const fxRates: Record<string, { INR: number }> = {};

    // 15 weekly points going back ~200 days
    for (let i = 15; i >= 1; i--) {
      const tsMs = now - (i * 14) * 86_400_000;
      const iso = new Date(tsMs).toISOString().slice(0, 10);
      weeklyTs.push(Math.floor(tsMs / 1000));
      weeklyCloses.push(3600 + (16 - i) * 15);
      fxRates[iso] = { INR: 85.8 };
    }
    const oldestWeeklyIso = new Date(weeklyTs[0] * 1000).toISOString().slice(0, 10);

    // 15 daily points covering the last 15 days
    for (let i = 15; i >= 1; i--) {
      const tsMs = now - i * 86_400_000;
      const iso = new Date(tsMs).toISOString().slice(0, 10);
      dailyTs.push(Math.floor(tsMs / 1000));
      dailyCloses.push(3950 + (16 - i) * 5);
      fxRates[iso] = { INR: 85.8 };
    }

    const calledUrls: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response('rate limited', { status: 429 });
      }
      if (url.includes('query2.finance.yahoo.com')) {
        const isDaily = url.includes('interval=1d');
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  timestamp: isDaily ? dailyTs : weeklyTs,
                  indicators: { quote: [{ close: isDaily ? dailyCloses : weeklyCloses }] },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.frankfurter.dev/v1/latest')) {
        return new Response(JSON.stringify({ rates: { INR: 85.8 } }), { status: 200 });
      }
      if (url.includes('api.frankfurter.dev/v1/')) {
        return new Response(JSON.stringify({ rates: fxRates }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4030, chp: 0.3 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 48, chp: 0.4 }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const yearly = await getHistoricalRates('XAU', '5Y', {
      forceRefresh: true,
      fetchImpl: mockFetch,
    });
    expect(yearly.source).toBe('live');
    expect(calledUrls.some((u) => u.includes('query2.finance.yahoo.com') && u.includes('range=5y&interval=1wk'))).toBe(true);

    const weekly = await getHistoricalRates('XAU', '1W', {
      fetchImpl: mockFetch,
    });
    expect(weekly.source).toBe('live');
    expect(calledUrls.some((u) => u.includes('query2.finance.yahoo.com') && u.includes('range=3mo&interval=1d'))).toBe(true);
    // 1W should return daily movement (>= 5 points in 7-day window + today anchor)
    expect(weekly.points.length).toBeGreaterThanOrEqual(6);

    // Ensure older 5Y weekly history was NOT wiped when 1W daily sync ran
    const allRows = await db
      .select()
      .from(historicalRates)
      .where(eq(historicalRates.metal, 'XAU'));
    expect(allRows.some((r) => r.date === oldestWeeklyIso)).toBe(true);
  });

  it('uses 60s bullion cache TTL and intraday Yahoo INR=X FX with query2 and frankfurter fallback', async () => {
    expect(BULLION_CACHE_TTL_MS).toBe(60_000);

    // 1. Primary query1 Yahoo INR=X meta.regularMarketPrice succeeds
    const yahooPrimaryFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4050, chp: 0.4 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 49, chp: 0.6 }), { status: 200 });
      }
      if (url.includes('query1.finance.yahoo.com/v8/finance/chart/INR%3DX')) {
        return new Response(
          JSON.stringify({
            chart: { result: [{ meta: { regularMarketPrice: 86.42 } }] },
          }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const primarySpot = await fetchZeroKeyLiveSpot(yahooPrimaryFetch);
    expect(primarySpot.usdInr).toBe(86.42);
    expect(primarySpot.provider).toBe('gold-api.com+yahoo-fx');

    // 2. query1 fails -> falls back to query2 reading latest valid intraday close
    const yahooQuery2Fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4050, chp: 0.4 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 49, chp: 0.6 }), { status: 200 });
      }
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response('upstream error', { status: 503 });
      }
      if (url.includes('query2.finance.yahoo.com/v8/finance/chart/INR%3DX')) {
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  indicators: { quote: [{ close: [86.1, 86.35, null] }] },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const query2Spot = await fetchZeroKeyLiveSpot(yahooQuery2Fetch);
    expect(query2Spot.usdInr).toBe(86.35);
    expect(query2Spot.provider).toBe('gold-api.com+yahoo-fx');

    // 3. Both Yahoo hosts fail -> falls back to frankfurter.dev
    const frankfurterFallbackFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.gold-api.com/price/XAU')) {
        return new Response(JSON.stringify({ price: 4050, chp: 0.4 }), { status: 200 });
      }
      if (url.includes('api.gold-api.com/price/XAG')) {
        return new Response(JSON.stringify({ price: 49, chp: 0.6 }), { status: 200 });
      }
      if (url.includes('finance.yahoo.com')) {
        return new Response('down', { status: 500 });
      }
      if (url.includes('api.frankfurter.dev')) {
        return new Response(JSON.stringify({ rates: { INR: 85.95 } }), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    }) as unknown as typeof fetch;

    const frankfurterSpot = await fetchZeroKeyLiveSpot(frankfurterFallbackFetch);
    expect(frankfurterSpot.usdInr).toBe(85.95);
    expect(frankfurterSpot.provider).toBe('gold-api.com+frankfurter.dev');
  });
});
