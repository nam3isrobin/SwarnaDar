import { eq } from 'drizzle-orm';
import { ensureDbReady } from '@/db';
import { rateSnapshots } from '@/db/schema';
import {
  DEFAULT_BULLION_PREMIUM_PCT,
  INDIAN_CITIES,
  TROY_OUNCE_IN_GRAMS,
  getCityBySlug,
  getIndiaCustomsDutyRate,
  getNextAuspiciousMuhurat,
} from '@/lib/pricing/constants';
import {
  calculateIndianLandedPerGram,
  deriveKaratPerGram,
  deriveSilverPerGram,
} from '@/lib/pricing/units';
import type { BullionRatesSnapshot, CityRateRow, SourceMode } from '@/lib/types';

export const BULLION_CACHE_TTL_MS = 60 * 1000; // 60 seconds
const NATIONAL_CACHE_KEY = 'national_spot_v1';

export interface SpotQuotePayload {
  xauUsdPerOz: number;
  xagUsdPerOz: number;
  usdInr: number;
  change24hGoldPct: number;
  change24hSilverPct: number;
  sourceMode: SourceMode;
  provider: string;
  cityOverrides?: Record<
    string,
    {
      gold24kPer10g?: number;
      gold22kPer10g?: number;
      gold18kPer10g?: number;
      silver999PerKg?: number;
    }
  >;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildBullionSnapshotFromSpot(params: {
  spot: SpotQuotePayload;
  citySlug?: string;
  fetchedAt: number;
  expiresAt: number;
  referenceDate?: Date;
}): BullionRatesSnapshot {
  const { spot, citySlug, fetchedAt, expiresAt, referenceDate = new Date() } = params;
  const isoDate = referenceDate.toISOString().slice(0, 10);
  const dutyPct = getIndiaCustomsDutyRate(isoDate);

  const allCities: CityRateRow[] = INDIAN_CITIES.map((city) => {
    const override = spot.cityOverrides?.[city.slug];
    const gold24kPerGram =
      override?.gold24kPer10g !== undefined
        ? round2(override.gold24kPer10g / 10)
        : calculateIndianLandedPerGram(
            spot.xauUsdPerOz,
            spot.usdInr,
            isoDate,
            DEFAULT_BULLION_PREMIUM_PCT,
            city.spreadBps
          );

    const gold22kPerGram =
      override?.gold22kPer10g !== undefined
        ? round2(override.gold22kPer10g / 10)
        : round2(deriveKaratPerGram(gold24kPerGram, '22K'));

    const gold18kPerGram =
      override?.gold18kPer10g !== undefined
        ? round2(override.gold18kPer10g / 10)
        : round2(deriveKaratPerGram(gold24kPerGram, '18K'));

    const silver999PerGram =
      override?.silver999PerKg !== undefined
        ? round2(override.silver999PerKg / 1000)
        : calculateIndianLandedPerGram(
            spot.xagUsdPerOz,
            spot.usdInr,
            isoDate,
            DEFAULT_BULLION_PREMIUM_PCT,
            city.spreadBps
          );

    const silver925PerGram = round2(deriveSilverPerGram(silver999PerGram, '925'));

    return {
      slug: city.slug,
      nameEn: city.nameEn,
      nameHi: city.nameHi,
      stateEn: city.stateEn,
      stateHi: city.stateHi,
      region: city.region,
      spreadBps: city.spreadBps,
      defaultUnit: city.defaultUnit,
      gold24kPerGram,
      gold22kPerGram,
      gold18kPerGram,
      gold24kPer10g: Math.round(gold24kPerGram * 10),
      gold22kPer10g: Math.round(gold22kPerGram * 10),
      gold18kPer10g: Math.round(gold18kPerGram * 10),
      silver999PerGram,
      silver999Per10g: Math.round(silver999PerGram * 10),
      silver925Per10g: Math.round(silver925PerGram * 10),
      silver999PerKg: Math.round(silver999PerGram * 1000),
      change24hPct: spot.change24hGoldPct,
      sourceMode: spot.sourceMode,
    };
  });

  const city = getCityBySlug(citySlug);
  const cityRate = allCities.find((c) => c.slug === city.slug) ?? allCities[0];

  const perGram24k999 = cityRate.gold24kPerGram;
  const perGram24k995 = round2(deriveKaratPerGram(perGram24k999, '24K_995'));
  const perGram22k = cityRate.gold22kPerGram;
  const perGram20k = round2(deriveKaratPerGram(perGram24k999, '20K'));
  const perGram18k = cityRate.gold18kPerGram;
  const perGram14k = round2(deriveKaratPerGram(perGram24k999, '14K'));

  const silver999PerGram = cityRate.silver999PerGram;
  const silver925PerGram = round2(deriveSilverPerGram(silver999PerGram, '925'));

  return {
    city,
    cityRate,
    allCities,
    spot: {
      xauUsdPerOz: round2(spot.xauUsdPerOz),
      xagUsdPerOz: round2(spot.xagUsdPerOz),
      usdInr: round2(spot.usdInr),
      dutyPct,
      bullionPremiumPct: DEFAULT_BULLION_PREMIUM_PCT,
    },
    gold: {
      perGram24k999,
      perGram24k995,
      perGram22k,
      perGram20k,
      perGram18k,
      perGram14k,
      per10g24k: cityRate.gold24kPer10g,
      per10g22k: cityRate.gold22kPer10g,
      per10g18k: cityRate.gold18kPer10g,
      change24hPct: spot.change24hGoldPct,
    },
    silver: {
      perGram999: silver999PerGram,
      perGram925: silver925PerGram,
      per10g999: cityRate.silver999Per10g,
      per10g925: cityRate.silver925Per10g,
      perKg999: cityRate.silver999PerKg,
      change24hPct: spot.change24hSilverPct,
    },
    sourceMode: spot.sourceMode,
    provider: spot.provider,
    fetchedAt,
    expiresAt,
    nextMuhurat: getNextAuspiciousMuhurat(referenceDate),
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch,
  init?: RequestInit,
  timeoutMs: number = 6000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface YahooFxChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
      };
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
        }>;
      };
    }>;
  };
}

interface FxFetchResult {
  usdInr: number;
  fxProvider: 'yahoo-fx' | 'frankfurter.dev' | 'open.er-api.com';
}

async function fetchYahooIntradayUsdInr(fetchImpl: typeof fetch): Promise<number> {
  const path = '/v8/finance/chart/INR%3DX?range=1d&interval=5m';
  const hosts = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
  let lastError: unknown = new Error('Yahoo intraday FX failed');

  for (const host of hosts) {
    try {
      const data = await fetchJsonWithTimeout<YahooFxChartResponse>(
        `${host}${path}`,
        fetchImpl,
        { headers: { 'User-Agent': 'SwarnaDar/1.0' } },
        6000
      );
      const result = data?.chart?.result?.[0];
      const metaPrice = Number(result?.meta?.regularMarketPrice);
      if (Number.isFinite(metaPrice) && metaPrice > 0) {
        return metaPrice;
      }

      const closes = result?.indicators?.quote?.[0]?.close ?? [];
      for (let i = closes.length - 1; i >= 0; i--) {
        const val = closes[i];
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          return val;
        }
      }
      lastError = new Error('No valid USD/INR price in Yahoo FX response');
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError;
}

async function fetchLiveUsdInr(fetchImpl: typeof fetch): Promise<FxFetchResult> {
  try {
    const usdInr = await fetchYahooIntradayUsdInr(fetchImpl);
    return { usdInr, fxProvider: 'yahoo-fx' };
  } catch {
    // Fall back to daily Frankfurter reference rate if Yahoo intraday FX is unavailable
  }

  try {
    const frankfurter = await fetchJsonWithTimeout<{ rates?: { INR?: number } }>(
      'https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR',
      fetchImpl
    );
    const rate = Number(frankfurter?.rates?.INR);
    if (Number.isFinite(rate) && rate > 0) {
      return { usdInr: rate, fxProvider: 'frankfurter.dev' };
    }
  } catch {
    // Fall through to open.er-api.com
  }

  const openEr = await fetchJsonWithTimeout<{ rates?: { INR?: number } }>(
    'https://open.er-api.com/v6/latest/USD',
    fetchImpl
  );
  const openRate = Number(openEr?.rates?.INR);
  if (!Number.isFinite(openRate) || openRate <= 0) {
    throw new Error('Invalid USD/INR rate from FX provider');
  }
  return { usdInr: openRate, fxProvider: 'open.er-api.com' };
}

export async function fetchZeroKeyLiveSpot(
  fetchImpl: typeof fetch = fetch
): Promise<SpotQuotePayload> {
  const [xauRes, xagRes, fxResult] = await Promise.all([
    fetchJsonWithTimeout<{ price?: number; chp?: number }>(
      'https://api.gold-api.com/price/XAU',
      fetchImpl
    ),
    fetchJsonWithTimeout<{ price?: number; chp?: number }>(
      'https://api.gold-api.com/price/XAG',
      fetchImpl
    ),
    fetchLiveUsdInr(fetchImpl),
  ]);

  const xauUsdPerOz = Number(xauRes?.price);
  const xagUsdPerOz = Number(xagRes?.price);
  const usdInr = fxResult.usdInr;

  if (!Number.isFinite(xauUsdPerOz) || xauUsdPerOz <= 0) {
    throw new Error('Invalid XAU spot price from gold-api.com');
  }
  if (!Number.isFinite(xagUsdPerOz) || xagUsdPerOz <= 0) {
    throw new Error('Invalid XAG spot price from gold-api.com');
  }
  if (!Number.isFinite(usdInr) || usdInr <= 0) {
    throw new Error('Invalid USD/INR rate from FX provider');
  }

  return {
    xauUsdPerOz,
    xagUsdPerOz,
    usdInr,
    change24hGoldPct: Number.isFinite(Number(xauRes?.chp)) ? round2(Number(xauRes.chp)) : 0.34,
    change24hSilverPct: Number.isFinite(Number(xagRes?.chp)) ? round2(Number(xagRes.chp)) : 0.52,
    sourceMode: 'derived_spot',
    provider: `gold-api.com+${fxResult.fxProvider}`,
  };
}

async function fetchTier1ApiMitra(
  citySlug: string,
  apiKey: string,
  fetchImpl: typeof fetch
): Promise<SpotQuotePayload | null> {
  try {
    const data = await fetchJsonWithTimeout<{
      gold_24k_10g?: number;
      gold_22k_10g?: number;
      gold_18k_10g?: number;
      silver_1kg?: number;
      usd_inr?: number;
    }>(
      `https://api.apimitra.in/commodities?metal=gold&city=${encodeURIComponent(citySlug)}`,
      fetchImpl,
      {
        headers: {
          'x-api-key': apiKey,
        },
      }
    );

    if (!data?.gold_24k_10g) return null;
    const usdInr = data.usd_inr ?? 85.65;
    const duty = getIndiaCustomsDutyRate(new Date().toISOString().slice(0, 10));
    const perGram24k = data.gold_24k_10g / 10;
    const xauUsdPerOz =
      (perGram24k * TROY_OUNCE_IN_GRAMS) / (usdInr * (1 + duty) * (1 + DEFAULT_BULLION_PREMIUM_PCT));
    const xagUsdPerOz = data.silver_1kg
      ? ((data.silver_1kg / 1000) * TROY_OUNCE_IN_GRAMS) /
        (usdInr * (1 + duty) * (1 + DEFAULT_BULLION_PREMIUM_PCT))
      : 47.4;

    return {
      xauUsdPerOz,
      xagUsdPerOz,
      usdInr,
      change24hGoldPct: 0.3,
      change24hSilverPct: 0.45,
      sourceMode: 'retail_city_api',
      provider: 'apimitra.in',
      cityOverrides: {
        [citySlug]: {
          gold24kPer10g: data.gold_24k_10g,
          gold22kPer10g: data.gold_22k_10g,
          gold18kPer10g: data.gold_18k_10g,
          silver999PerKg: data.silver_1kg,
        },
      },
    };
  } catch {
    return null;
  }
}

async function fetchTier2SpotKey(fetchImpl: typeof fetch): Promise<SpotQuotePayload | null> {
  const goldApiKey = process.env.GOLDAPI_KEY;
  if (goldApiKey) {
    try {
      const [xauInr, xagInr, fxRes] = await Promise.all([
        fetchJsonWithTimeout<{ price?: number; chp?: number }>(
          'https://www.goldapi.io/api/XAU/INR',
          fetchImpl,
          { headers: { 'x-access-token': goldApiKey } }
        ),
        fetchJsonWithTimeout<{ price?: number; chp?: number }>(
          'https://www.goldapi.io/api/XAG/INR',
          fetchImpl,
          { headers: { 'x-access-token': goldApiKey } }
        ),
        fetchJsonWithTimeout<{ rates?: { INR?: number } }>(
          'https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR',
          fetchImpl
        ).catch(() => ({ rates: { INR: 85.65 } })),
      ]);

      const usdInr = Number(fxRes?.rates?.INR ?? 85.65);
      if (xauInr?.price && xagInr?.price) {
        return {
          xauUsdPerOz: Number(xauInr.price) / usdInr,
          xagUsdPerOz: Number(xagInr.price) / usdInr,
          usdInr,
          change24hGoldPct: round2(Number(xauInr.chp ?? 0.3)),
          change24hSilverPct: round2(Number(xagInr.chp ?? 0.4)),
          sourceMode: 'derived_spot',
          provider: 'goldapi.io',
        };
      }
    } catch {
      // fall through
    }
  }

  const metalsDevKey = process.env.METALS_DEV_KEY;
  if (metalsDevKey) {
    try {
      const data = await fetchJsonWithTimeout<{
        metals?: { gold?: number; silver?: number };
        currencies?: { INR?: number };
      }>(
        `https://api.metals.dev/v1/latest?api_key=${encodeURIComponent(metalsDevKey)}&currency=USD&unit=toz`,
        fetchImpl
      );
      const goldUsd = Number(data?.metals?.gold);
      const silverUsd = Number(data?.metals?.silver);
      const usdInr = Number(data?.currencies?.INR ?? 85.65);
      if (goldUsd > 0 && silverUsd > 0) {
        return {
          xauUsdPerOz: goldUsd,
          xagUsdPerOz: silverUsd,
          usdInr,
          change24hGoldPct: 0.25,
          change24hSilverPct: 0.4,
          sourceMode: 'derived_spot',
          provider: 'metals.dev',
        };
      }
    } catch {
      // fall through
    }
  }

  return null;
}

const CALIBRATED_OFFLINE_FALLBACK: SpotQuotePayload = {
  xauUsdPerOz: 3985.0,
  xagUsdPerOz: 47.4,
  usdInr: 85.65,
  change24hGoldPct: 0.32,
  change24hSilverPct: 0.48,
  sourceMode: 'cached_fallback',
  provider: 'offline_calibrated_fallback',
};

export async function getBullionRates(
  citySlug: string = 'mumbai',
  options?: { forceRefresh?: boolean; fetchImpl?: typeof fetch }
): Promise<BullionRatesSnapshot> {
  const now = Date.now();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const normalizedCity = getCityBySlug(citySlug).slug;

  let db: Awaited<ReturnType<typeof ensureDbReady>> | null = null;
  let cachedRow: typeof rateSnapshots.$inferSelect | undefined;

  try {
    db = await ensureDbReady();
    const existing = await db
      .select()
      .from(rateSnapshots)
      .where(eq(rateSnapshots.cacheKey, NATIONAL_CACHE_KEY))
      .limit(1);

    cachedRow = existing[0];
    if (cachedRow && !options?.forceRefresh && cachedRow.expiresAt > now) {
      const spot = JSON.parse(cachedRow.payloadJson) as SpotQuotePayload;
      return buildBullionSnapshotFromSpot({
        spot,
        citySlug: normalizedCity,
        fetchedAt: cachedRow.fetchedAt,
        expiresAt: cachedRow.expiresAt,
      });
    }
  } catch (err) {
    console.warn('Bullion DB cache read failed, continuing with live providers:', err);
  }

  let freshSpot: SpotQuotePayload | null = null;

  if (process.env.API_MITRA_KEY) {
    freshSpot = await fetchTier1ApiMitra(normalizedCity, process.env.API_MITRA_KEY, fetchImpl);
  }
  if (!freshSpot) {
    freshSpot = await fetchTier2SpotKey(fetchImpl);
  }
  if (!freshSpot) {
    try {
      freshSpot = await fetchZeroKeyLiveSpot(fetchImpl);
    } catch {
      freshSpot = null;
    }
  }

  if (freshSpot) {
    const expiresAt = now + BULLION_CACHE_TTL_MS;
    if (db) {
      try {
        await db
          .insert(rateSnapshots)
          .values({
            cacheKey: NATIONAL_CACHE_KEY,
            provider: freshSpot.provider,
            payloadJson: JSON.stringify(freshSpot),
            fetchedAt: now,
            expiresAt,
          })
          .onConflictDoUpdate({
            target: rateSnapshots.cacheKey,
            set: {
              provider: freshSpot.provider,
              payloadJson: JSON.stringify(freshSpot),
              fetchedAt: now,
              expiresAt,
            },
          });
      } catch (err) {
        console.warn('Bullion DB cache write failed:', err);
      }
    }

    return buildBullionSnapshotFromSpot({
      spot: freshSpot,
      citySlug: normalizedCity,
      fetchedAt: now,
      expiresAt,
    });
  }

  // Fallback to stale cached snapshot if available
  if (cachedRow) {
    const staleSpot = JSON.parse(cachedRow.payloadJson) as SpotQuotePayload;
    return buildBullionSnapshotFromSpot({
      spot: { ...staleSpot, sourceMode: 'cached_fallback' },
      citySlug: normalizedCity,
      fetchedAt: cachedRow.fetchedAt,
      expiresAt: now + 60_000,
    });
  }

  return buildBullionSnapshotFromSpot({
    spot: CALIBRATED_OFFLINE_FALLBACK,
    citySlug: normalizedCity,
    fetchedAt: now,
    expiresAt: now + 60_000,
  });
}
