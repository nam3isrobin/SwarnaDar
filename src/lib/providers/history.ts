import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { ensureDbReady } from '@/db';
import { historicalRates, marketEvents, rateSnapshots } from '@/db/schema';
import { buildDeterministicSeedHistory, SEED_MARKET_EVENTS } from '@/db/seed';
import { DEFAULT_BULLION_PREMIUM_PCT, getIndiaCustomsDutyRate } from '@/lib/pricing/constants';
import { calculateIndianLandedPerGram } from '@/lib/pricing/units';
import { getBullionRates } from '@/lib/providers/bullion';
import type {
  BullionRatesSnapshot,
  HistoricalPoint,
  HistoricalRange,
  HistoryResponse,
  MarketEventMarker,
  MetalType,
} from '@/lib/types';

export const HISTORY_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const HISTORY_FETCH_TIMEOUT_MS = 12_000;
const MIN_LIVE_SYNC_POINTS = 10;

type HistoryGranularity = '1d' | '1wk';

interface ParsedHistoryPoint {
  date: string;
  usdPerOz: number;
  usdInr: number;
  dutyPct: number;
  inrPer10g24k: number;
  inrPerKgSilver: number;
}

function getGranularityForRange(range: HistoricalRange): HistoryGranularity {
  return range === '1W' || range === '1M' ? '1d' : '1wk';
}

function getHistoryCacheKey(metal: MetalType, granularity: HistoryGranularity): string {
  return `history_sync_${metal}_${granularity}`;
}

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

async function fetchYahooChart(
  urls: string[],
  fetchImpl: typeof fetch,
  signal: AbortSignal
): Promise<YahooChartResult> {
  let lastError: unknown = new Error('Yahoo Finance historical fetch failed');
  for (const url of urls) {
    try {
      const res = await fetchImpl(url, {
        signal,
        headers: { 'User-Agent': 'SwarnaDar/1.0' },
        cache: 'no-store',
      });
      if (!res.ok) {
        lastError = new Error(`Yahoo Finance HTTP ${res.status}`);
        continue;
      }
      const json = (await res.json()) as YahooChartResult;
      const timestamps = json.chart?.result?.[0]?.timestamp ?? [];
      if (timestamps.length === 0) {
        lastError = new Error('Empty Yahoo chart timestamps');
        continue;
      }
      return json;
    } catch (err) {
      lastError = err;
      if (signal.aborted) {
        throw err;
      }
    }
  }
  throw lastError;
}

async function fetchYahooAndFxHistory(
  metal: MetalType,
  granularity: HistoryGranularity = '1wk',
  fetchImpl: typeof fetch = fetch
): Promise<ParsedHistoryPoint[]> {
  const symbol = metal === 'XAU' ? 'GC=F' : 'SI=F';
  const end = new Date();
  const lookbackDays = granularity === '1d' ? 100 : 5 * 365;
  const start = new Date(end.getTime() - lookbackDays * 86_400_000);
  const startIso = start.toISOString().slice(0, 10);
  const endIso = end.toISOString().slice(0, 10);

  const yahooRange = granularity === '1d' ? '3mo' : '5y';
  const yahooPath = `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${yahooRange}&interval=${granularity}`;
  const yahooUrls = [
    `https://query1.finance.yahoo.com${yahooPath}`,
    `https://query2.finance.yahoo.com${yahooPath}`,
  ];
  const fxUrl = `https://api.frankfurter.dev/v1/${startIso}..${endIso}?base=USD&symbols=INR`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HISTORY_FETCH_TIMEOUT_MS);

  try {
    const [yahooJson, fxRes] = await Promise.all([
      fetchYahooChart(yahooUrls, fetchImpl, controller.signal),
      fetchImpl(fxUrl, {
        signal: controller.signal,
        cache: 'no-store',
      }),
    ]);

    if (!fxRes.ok) {
      throw new Error('Upstream FX historical fetch failed');
    }

    const fxJson = (await fxRes.json()) as FrankfurterRangeResult;

    const result = yahooJson.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const fxRates = fxJson.rates ?? {};
    const fxDates = Object.keys(fxRates).sort();

    if (timestamps.length === 0 || fxDates.length === 0) {
      throw new Error('Empty upstream historical series');
    }

    // Seed lastFx with earliest known FX rate so bars preceding the first FX business day stay accurate
    let lastFx = fxRates[fxDates[0]]?.INR ?? 85.0;
    const findNearestFx = (isoDate: string): number => {
      if (fxRates[isoDate]?.INR) {
        lastFx = fxRates[isoDate].INR!;
        return lastFx;
      }
      // Linear scan from latest FX date <= isoDate
      for (let i = fxDates.length - 1; i >= 0; i--) {
        if (fxDates[i] <= isoDate && fxRates[fxDates[i]]?.INR) {
          lastFx = fxRates[fxDates[i]].INR!;
          return lastFx;
        }
      }
      return lastFx;
    };

    const byDate = new Map<string, ParsedHistoryPoint>();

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

/**
 * Applies the city-specific retail spread (in bps) on top of the Mumbai 0-bps DB series
 * and anchors today's ISO date point to the live/cached spot snapshot so the rightmost
 * chart point matches the Hero price card.
 */
function applyCitySpreadAndAnchorToday(
  rawPoints: HistoricalPoint[],
  metal: MetalType,
  spotSnap: BullionRatesSnapshot
): HistoricalPoint[] {
  const spreadFactor = 1 + spotSnap.city.spreadBps / 10_000;
  const scaled = rawPoints.map((pt) => ({
    ...pt,
    value: Math.round(pt.value * spreadFactor),
  }));

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayValue =
    metal === 'XAU' ? spotSnap.gold.per10g24k : spotSnap.silver.perKg999;
  const todayUsdPerOz =
    metal === 'XAU' ? spotSnap.spot.xauUsdPerOz : spotSnap.spot.xagUsdPerOz;

  const todayPoint: HistoricalPoint = {
    time: todayIso,
    value: todayValue,
    usdPerOz: todayUsdPerOz,
    usdInr: spotSnap.spot.usdInr,
    dutyPct: spotSnap.spot.dutyPct,
  };

  const existingIdx = scaled.findIndex((pt) => pt.time === todayIso);
  if (existingIdx >= 0) {
    scaled[existingIdx] = todayPoint;
  } else {
    scaled.push(todayPoint);
    scaled.sort((a, b) => a.time.localeCompare(b.time));
  }

  return scaled;
}

function buildHistoryFallback(
  metal: MetalType,
  range: HistoricalRange,
  livePoints: ParsedHistoryPoint[] | null,
  spotSnap?: BullionRatesSnapshot
): HistoryResponse {
  const cutoffDate = getRangeCutoffDate(range);
  const source: 'live' | 'seed' = livePoints && livePoints.length > 0 ? 'live' : 'seed';
  const baseRows =
    livePoints && livePoints.length > 0
      ? livePoints
      : buildDeterministicSeedHistory().filter((r) => r.metal === metal);

  let filtered = baseRows
    .filter((r) => r.date >= cutoffDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (filtered.length < 4) {
    filtered = baseRows
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-8);
  }

  const rawPoints: HistoricalPoint[] = filtered.map((r) => ({
    time: r.date,
    value: metal === 'XAU' ? r.inrPer10g24k : r.inrPerKgSilver,
    usdPerOz: r.usdPerOz,
    usdInr: r.usdInr,
    dutyPct: r.dutyPct,
  }));

  const points = spotSnap
    ? applyCitySpreadAndAnchorToday(rawPoints, metal, spotSnap)
    : rawPoints;

  const minDate = points[0]?.time ?? cutoffDate;
  const events: MarketEventMarker[] = SEED_MARKET_EVENTS.filter(
    (ev) => ev.eventDate >= minDate
  )
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .map((ev, idx) => ({
      id: idx + 1,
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

export async function getHistoricalRates(
  metal: MetalType = 'XAU',
  range: HistoricalRange = '1Y',
  options?: { forceRefresh?: boolean; fetchImpl?: typeof fetch; citySlug?: string }
): Promise<HistoryResponse> {
  const now = Date.now();
  const granularity = getGranularityForRange(range);
  const cacheKey = getHistoryCacheKey(metal, granularity);
  const weeklyCacheKey = getHistoryCacheKey(metal, '1wk');
  const dailyCacheKey = getHistoryCacheKey(metal, '1d');
  const fetchImpl = options?.fetchImpl ?? fetch;
  const citySlug = options?.citySlug ?? 'mumbai';

  let source: 'live' | 'cache' | 'seed' = 'cache';

  try {
    const [db, spotSnap] = await Promise.all([
      ensureDbReady(),
      getBullionRates(citySlug, { fetchImpl }),
    ]);

    const syncRows = await db
      .select()
      .from(rateSnapshots)
      .where(eq(rateSnapshots.cacheKey, cacheKey))
      .limit(1);

    const otherCacheKey = granularity === '1d' ? weeklyCacheKey : dailyCacheKey;
    const otherSyncRows = await db
      .select()
      .from(rateSnapshots)
      .where(eq(rateSnapshots.cacheKey, otherCacheKey))
      .limit(1);

    const isFresh = syncRows[0] && syncRows[0].expiresAt > now && !options?.forceRefresh;

    if (!isFresh) {
      try {
        const livePoints = await fetchYahooAndFxHistory(metal, granularity, fetchImpl);
        if (livePoints.length >= MIN_LIVE_SYNC_POINTS) {
          source = 'live';

          // Purge seed rows cleanly:
          // - On 1wk (5Y) sync, wipe all rows for this metal and invalidate 1d cache so daily bars re-sync cleanly.
          // - On 1d (3mo) sync, preserve older 5Y live weekly points (< firstLiveDate) if 1wk has already synced;
          //   otherwise wipe all rows for this metal so synthetic seed rows never interleave.
          const hasWeeklyLiveSync = granularity === '1d' && otherSyncRows.length > 0;
          const deleteCondition = hasWeeklyLiveSync
            ? and(eq(historicalRates.metal, metal), gte(historicalRates.date, livePoints[0].date))
            : eq(historicalRates.metal, metal);

          // Batch delete + upserts in chunks of ~50 to minimize Turso HTTP round-trips
          const batchSize = 50;
          for (let i = 0; i < livePoints.length; i += batchSize) {
            const chunk = livePoints.slice(i, i + batchSize);
            const insertStmts = chunk.map((pt) =>
              db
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
                })
            );

            if (i === 0) {
              const deleteStmt = db.delete(historicalRates).where(deleteCondition);
              await db.batch([deleteStmt, ...insertStmts]);
            } else {
              await db.batch(insertStmts as [typeof insertStmts[0], ...typeof insertStmts]);
            }
          }

          if (granularity === '1wk') {
            await db.delete(rateSnapshots).where(eq(rateSnapshots.cacheKey, dailyCacheKey));
          }

          await db
            .insert(rateSnapshots)
            .values({
              cacheKey,
              provider: 'yahoo+frankfurter',
              payloadJson: JSON.stringify({ count: livePoints.length, granularity }),
              fetchedAt: now,
              expiresAt: now + HISTORY_CACHE_TTL_MS,
            })
            .onConflictDoUpdate({
              target: rateSnapshots.cacheKey,
              set: {
                provider: 'yahoo+frankfurter',
                payloadJson: JSON.stringify({ count: livePoints.length, granularity }),
                fetchedAt: now,
                expiresAt: now + HISTORY_CACHE_TTL_MS,
              },
            });
        } else {
          source = syncRows[0] || otherSyncRows[0] ? 'cache' : 'seed';
        }
      } catch {
        source = syncRows[0] || otherSyncRows[0] ? 'cache' : 'seed';
      }
    }

    const cutoffDate = getRangeCutoffDate(range);
    let rows = await db
      .select()
      .from(historicalRates)
      .where(and(eq(historicalRates.metal, metal), gte(historicalRates.date, cutoffDate)))
      .orderBy(asc(historicalRates.date));

    // For short ranges (1W / 1M), if DB points have fewer than 4 points,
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

    const rawPoints: HistoricalPoint[] = rows.map((r) => ({
      time: r.date,
      value: metal === 'XAU' ? r.inrPer10g24k : r.inrPerKgSilver,
      usdPerOz: r.usdPerOz,
      usdInr: r.usdInr,
      dutyPct: r.dutyPct,
    }));

    const points = applyCitySpreadAndAnchorToday(rawPoints, metal, spotSnap);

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
  } catch (err) {
    console.warn('Historical DB query failed, falling back to live/seed:', err);
    let livePoints: ParsedHistoryPoint[] | null = null;
    let spotSnap: BullionRatesSnapshot | undefined;
    try {
      [livePoints, spotSnap] = await Promise.all([
        fetchYahooAndFxHistory(metal, granularity, fetchImpl).catch(() => null),
        getBullionRates(citySlug, { fetchImpl }).catch(() => undefined),
      ]);
    } catch {
      livePoints = null;
    }
    return buildHistoryFallback(metal, range, livePoints, spotSnap);
  }
}
