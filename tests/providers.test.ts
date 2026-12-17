import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDbSingletonForTests } from '@/db';
import {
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
    expect(mumbai.allCities).toHaveLength(39);
    const callCountAfterFirst = fetchSpy.mock.calls.length;
    expect(callCountAfterFirst).toBe(3);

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
});
