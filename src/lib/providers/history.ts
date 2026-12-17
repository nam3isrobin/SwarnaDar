import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { ensureDbReady } from '@/db';
import { historicalRates, marketEvents, rateSnapshots } from '@/db/schema';
import { DEFAULT_BULLION_PREMIUM_PCT, getIndiaCustomsDutyRate } from '@/lib/pricing/constants';
import { calculateIndianLandedPerGram } from '@/lib/pricing/units';
import type {
  HistoricalPoint,
  HistoricalRange,
  HistoryResponse,
  MarketEventMarker,
  MetalType,
} from '@/lib/types';

export const HISTORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function getRangeDays(range: HistoricalRange): number {
  switch (range) {
    case '1W':
      return 7;
    case '1M':
      return 30;
    case '3M':
      return 90;
    case '1Y':
      return 365;
    case '5Y':
    default:
      return 365 * 5;
  }
}

function getRangeCutoffDate(range: HistoricalRange, now: Date = new Date()): string {
  const days = getRangeDays(range);
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  return cutoff.toISOString().slice(0, 10);
}

interface YahooChartResult {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
        }>;
      };
    }>;
  };
}

interface FrankfurterRangeResult {
  rates?: Record<string, { INR?: number }>;
}

async function fetchYahooAndFxHistory(
  metal: MetalType,
  fetchImpl: typeof fetch = fetch
): Promise<
  Array<{
    date: string;
    usdPerOz: number;
    usdInr: number;
    dutyPct: number;
    inrPer10g24k: number;
    inrPerKgSilver: number;
  }>
> {
  const symbol = metal === 'XAU' ? 'GC=F' : 'SI=F';
  const end = new Date();
  const start = new Date(end.getTime() - 5 * 365 * 86_400_000);
  const startIso = start.toISOString().slice(0, 10);
  const endIso = end.toISOString().slice(0, 10);

  const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=5y&interval=1wk`;
  const fxUrl = `https://api.frankfurter.dev/v1/${startIso}..${endIso}?base=USD&symbols=INR`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const [yahooRes, fxRes] = await Promise.all([
      fetchImpl(yahooUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'SwarnaDar/1.0' },
        cache: 'no-store',
      }),
      fetchImpl(fxUrl, {
        signal: controller.signal,
        cache: 'no-store',
      }),
    ]);

    if (!yahooRes.ok || !fxRes.ok) {
      throw new Error('Upstream historical fetch failed');
    }

    const yahooJson = (await yahooRes.json()) as YahooChartResult;
    const fxJson = (await fxRes.json()) as FrankfurterRangeResult;

    const result = yahooJson.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const fxRates = fxJson.rates ?? {};
    const fxDates = Object.keys(fxRates).sort();

    if (timestamps.length === 0 || fxDates.length === 0) {
      throw new Error('Empty upstream historical series');
    }

    let lastFx = 85.0;
    const findNearestFx = (isoDate: string): number => {
      if (fxRates[isoDate]?.INR) {
        lastFx = fxRates[isoDate].INR!;
        return lastFx;
      }
      // Binary/linear search nearest prior date
      for (let i = fxDates.length - 1; i >= 0; i--) {
        if (fxDates[i] <= isoDate && fxRates[fxDates[i]]?.INR) {
          lastFx = fxRates[fxDates[i]].INR!;
          return lastFx;
        }
      }
      return lastFx;
    };

    const byDate = new Map<
      string,
      {
        date: string;
        usdPerOz: number;
        usdInr: number;
        dutyPct: number;
        inrPer10g24k: number;
        inrPerKgSilver: number;
      }
    >();

    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      const close = closes[i];
      if (typeof ts !== 'number' || typeof close !== 'number' || !Number.isFinite(close) || close <= 0) {
        continue;
      }
      const isoDate = new Date(ts * 1000).toISOString().slice(0, 10);
      const usdInr = findNearestFx(isoDate);
      const dutyPct = getIndiaCustomsDutyRate(isoDate);
      const perGram = calculateIndianLandedPerGram(
        close,
        usdInr,
        isoDate,
        DEFAULT_BULLION_PREMIUM_PCT,
        0
      );

      byDate.set(isoDate, {
        date: isoDate,
        usdPerOz: Math.round(close * 100) / 100,
        usdInr: Math.round(usdInr * 100) / 100,
        dutyPct,
        inrPer10g24k: metal === 'XAU' ? Math.round(perGram * 10) : 0,
        inrPerKgSilver: metal === 'XAG' ? Math.round(perGram * 1000) : 0,
      });
    }

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  } finally {
    clearTimeout(timer);
  }
}

export async function getHistoricalRates(
  metal: MetalType = 'XAU',
  range: HistoricalRange = '1Y',
  options?: { forceRefresh?: boolean; fetchImpl?: typeof fetch }
): Promise<HistoryResponse> {
  const db = await ensureDbReady();
  const now = Date.now();
  const cacheKey = `history_sync_${metal}`;
  const fetchImpl = options?.fetchImpl ?? fetch;

  let source: 'live' | 'cache' | 'seed' = 'cache';

  const syncRows = await db
    .select()
    .from(rateSnapshots)
    .where(eq(rateSnapshots.cacheKey, cacheKey))
    .limit(1);

  const isFresh = syncRows[0] && syncRows[0].expiresAt > now && !options?.forceRefresh;

  if (!isFresh) {
    try {
      const livePoints = await fetchYahooAndFxHistory(metal, fetchImpl);
      if (livePoints.length > 0) {
        source = 'live';
        for (const pt of livePoints) {
          await db
            .insert(historicalRates)
            .values({
              date: pt.date,
              metal,
              usdPerOz: pt.usdPerOz,
              usdInr: pt.usdInr,
              dutyPct: pt.dutyPct,
              inrPer10g24k: pt.inrPer10g24k,
              inrPerKgSilver: pt.inrPerKgSilver,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [historicalRates.metal, historicalRates.date],
              set: {
                usdPerOz: pt.usdPerOz,
                usdInr: pt.usdInr,
                dutyPct: pt.dutyPct,
                inrPer10g24k: pt.inrPer10g24k,
                inrPerKgSilver: pt.inrPerKgSilver,
                updatedAt: now,
              },
            });
        }

        await db
          .insert(rateSnapshots)
          .values({
            cacheKey,
            provider: 'yahoo+frankfurter',
            payloadJson: JSON.stringify({ count: livePoints.length }),
            fetchedAt: now,
            expiresAt: now + HISTORY_CACHE_TTL_MS,
          })
          .onConflictDoUpdate({
            target: rateSnapshots.cacheKey,
            set: {
              provider: 'yahoo+frankfurter',
              payloadJson: JSON.stringify({ count: livePoints.length }),
              fetchedAt: now,
              expiresAt: now + HISTORY_CACHE_TTL_MS,
            },
          });
      }
    } catch {
      source = syncRows[0] ? 'cache' : 'seed';
    }
  }

  const cutoffDate = getRangeCutoffDate(range);
  let rows = await db
    .select()
    .from(historicalRates)
    .where(and(eq(historicalRates.metal, metal), gte(historicalRates.date, cutoffDate)))
    .orderBy(asc(historicalRates.date));

  // For short ranges (1W / 1M), if weekly DB points have fewer than 4 points,
  // pull the most recent 8 points so the chart always has a smooth line.
  if (rows.length < 4) {
    const recentDesc = await db
      .select()
      .from(historicalRates)
      .where(eq(historicalRates.metal, metal))
      .orderBy(desc(historicalRates.date))
      .limit(8);
    rows = recentDesc.reverse();
  }

  const points: HistoricalPoint[] = rows.map((r) => ({
    time: r.date,
    value: metal === 'XAU' ? r.inrPer10g24k : r.inrPerKgSilver,
    usdPerOz: r.usdPerOz,
    usdInr: r.usdInr,
    dutyPct: r.dutyPct,
  }));

  const minDate = points[0]?.time ?? cutoffDate;
  const eventRows = await db
    .select()
    .from(marketEvents)
    .where(gte(marketEvents.eventDate, minDate))
    .orderBy(asc(marketEvents.eventDate));

  const events: MarketEventMarker[] = eventRows.map((ev) => ({
    id: ev.id,
    eventDate: ev.eventDate,
    slug: ev.slug,
    titleEn: ev.titleEn,
    titleHi: ev.titleHi,
    category: ev.category === 'policy' ? 'policy' : 'festival',
    impactNoteEn: ev.impactNoteEn,
    impactNoteHi: ev.impactNoteHi,
  }));

  return {
    metal,
    range,
    unitLabel: metal === 'XAU' ? '₹ / 10g (24K)' : '₹ / 1kg (999)',
    points,
    events,
    source,
  };
}
