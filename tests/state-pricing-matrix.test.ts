import { describe, expect, it } from 'vitest';
import {
  INDIAN_CITIES,
  PURITY_FACTORS,
  SILVER_PURITY_FACTORS,
  UNIT_GRAMS,
} from '@/lib/pricing/constants';
import { convertPerGramToUnit } from '@/lib/pricing/units';
import { buildBullionSnapshotFromSpot } from '@/lib/providers/bullion';
import type { GoldPurity, SilverPurity, WeightUnit } from '@/lib/types';

const SAMPLE_SPOT = {
  xauUsdPerOz: 3633.11,
  xagUsdPerOz: 42.08,
  usdInr: 92.1,
  change24hGoldPct: 0.42,
  change24hSilverPct: -0.18,
  sourceMode: 'derived_spot' as const,
  provider: 'test-spot',
};

describe('All-State & UT Bullion Pricing Matrix (39 hubs x all purities x all weights)', () => {
  const mumbaiSnap = buildBullionSnapshotFromSpot({
    spot: SAMPLE_SPOT,
    citySlug: 'mumbai',
    fetchedAt: 1797450000000,
    expiresAt: 1797450900000,
    referenceDate: new Date('2026-12-16T12:00:00Z'),
  });

  const goldPurities: GoldPurity[] = ['24K_999', '24K_995', '22K', '20K', '18K', '14K'];
  const silverPurities: SilverPurity[] = ['999', '925'];
  const weightUnits: WeightUnit[] = ['1g', '8g', '10g', 'tola', '1kg'];

  it('maintains exact purity ratios, weight conversions, and regional spread ordering for every state/UT', () => {
    const mumbaiBase24k = mumbaiSnap.cityRate.gold24kPerGram;
    const mumbaiBaseSilver = mumbaiSnap.cityRate.silver999PerGram;

    for (const city of INDIAN_CITIES) {
      const snap = buildBullionSnapshotFromSpot({
        spot: SAMPLE_SPOT,
        citySlug: city.slug,
        fetchedAt: 1797450000000,
        expiresAt: 1797450900000,
        referenceDate: new Date('2026-12-16T12:00:00Z'),
      });

      // 1. State spread accuracy relative to Mumbai baseline (spreadBps = 0)
      const expectedSpreadFactor = 1 + city.spreadBps / 10_000;
      expect(snap.cityRate.gold24kPerGram).toBeCloseTo(
        mumbaiBase24k * expectedSpreadFactor,
        0
      );
      expect(snap.cityRate.silver999PerGram).toBeCloseTo(
        mumbaiBaseSilver * expectedSpreadFactor,
        0
      );

      // 2. Gold purity ratios & strict monotonic ordering
      const g24 = snap.gold.perGram24k999;
      for (let i = 0; i < goldPurities.length; i++) {
        const purity = goldPurities[i];
        const key =
          purity === '24K_999'
            ? 'perGram24k999'
            : purity === '24K_995'
              ? 'perGram24k995'
              : purity === '22K'
                ? 'perGram22k'
                : purity === '20K'
                  ? 'perGram20k'
                  : purity === '18K'
                    ? 'perGram18k'
                    : 'perGram14k';
        const val = snap.gold[key];
        expect(val).toBeCloseTo(g24 * PURITY_FACTORS[purity], 1);
        if (i > 0) {
          const prevPurity = goldPurities[i - 1];
          const prevKey =
            prevPurity === '24K_999'
              ? 'perGram24k999'
              : prevPurity === '24K_995'
                ? 'perGram24k995'
                : prevPurity === '22K'
                  ? 'perGram22k'
                  : prevPurity === '20K'
                    ? 'perGram20k'
                    : 'perGram18k';
          expect(snap.gold[prevKey]).toBeGreaterThan(val);
        }
      }

      // 3. Silver purity ratios
      for (const sPurity of silverPurities) {
        const sVal = sPurity === '999' ? snap.silver.perGram999 : snap.silver.perGram925;
        expect(sVal).toBeCloseTo(snap.silver.perGram999 * SILVER_PURITY_FACTORS[sPurity], 1);
      }

      // 4. Weight unit scaling across 1g, 8g Pavan, 10g, 11.6638g Tola, 1kg
      for (const unit of weightUnits) {
        const grams = UNIT_GRAMS[unit];
        expect(convertPerGramToUnit(g24, unit)).toBeCloseTo(g24 * grams, 2);
        expect(convertPerGramToUnit(snap.gold.perGram22k, unit)).toBeCloseTo(
          snap.gold.perGram22k * grams,
          2
        );
        expect(convertPerGramToUnit(snap.silver.perGram999, unit)).toBeCloseTo(
          snap.silver.perGram999 * grams,
          2
        );
      }

      // 5. Snapshot per10g / perKg fields match per-gram values cleanly
      expect(snap.gold.per10g24k).toBe(Math.round(snap.gold.perGram24k999 * 10));
      expect(snap.gold.per10g22k).toBe(Math.round(snap.gold.perGram22k * 10));
      expect(snap.gold.per10g18k).toBe(Math.round(snap.gold.perGram18k * 10));
      expect(snap.silver.perKg999).toBe(Math.round(snap.silver.perGram999 * 1000));
    }
  });
});
