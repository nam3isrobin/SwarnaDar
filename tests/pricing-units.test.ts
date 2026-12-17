import { describe, expect, it } from 'vitest';
import {
  INDIAN_CITIES,
  getCityBySlug,
  getIndiaCustomsDutyRate,
  isValidCitySlug,
} from '@/lib/pricing/constants';
import {
  calculateIndianLandedPerGram,
  convertPerGramToUnit,
  deriveKaratPerGram,
  deriveSilverPerGram,
  formatINR,
  formatIndianNumber,
} from '@/lib/pricing/units';

describe('Pricing constants & unit conversions', () => {
  it('formats INR with en-IN lakh/crore grouping', () => {
    expect(formatINR(127750)).toBe('₹1,27,750');
    expect(formatINR(12500000)).toBe('₹1,25,00,000');
    expect(formatIndianNumber(151800)).toBe('1,51,800');
  });

  it('derives gold purities accurately from 24K per-gram rate', () => {
    const rate24k = 12000;
    expect(deriveKaratPerGram(rate24k, '24K_999')).toBe(12000);
    expect(deriveKaratPerGram(rate24k, '24K_995')).toBeCloseTo(11952, 2);
    expect(deriveKaratPerGram(rate24k, '22K')).toBeCloseTo(11000, 2);
    expect(deriveKaratPerGram(rate24k, '20K')).toBeCloseTo(10000, 2);
    expect(deriveKaratPerGram(rate24k, '18K')).toBeCloseTo(9000, 2);
    expect(deriveKaratPerGram(rate24k, '14K')).toBeCloseTo(7000, 2);
  });

  it('derives silver purities accurately', () => {
    expect(deriveSilverPerGram(150, '999')).toBe(150);
    expect(deriveSilverPerGram(150, '925')).toBeCloseTo(138.75, 2);
  });

  it('converts per-gram rate across 1g, 8g Pavan, 10g, 11.6638g Tola, and 1kg', () => {
    const perGram = 12750;
    expect(convertPerGramToUnit(perGram, '1g')).toBe(12750);
    expect(convertPerGramToUnit(perGram, '8g')).toBe(102000);
    expect(convertPerGramToUnit(perGram, '10g')).toBe(127500);
    expect(convertPerGramToUnit(perGram, 'tola')).toBeCloseTo(148713.45, 2);
    expect(convertPerGramToUnit(perGram, '1kg')).toBe(12750000);
  });

  it('applies historical Indian customs duty schedule accurately', () => {
    expect(getIndiaCustomsDutyRate('2024-07-22')).toBe(0.15);
    expect(getIndiaCustomsDutyRate('2024-07-23')).toBe(0.06);
    expect(getIndiaCustomsDutyRate('2025-10-18')).toBe(0.06);
    expect(getIndiaCustomsDutyRate('2026-04-30')).toBe(0.06);
    expect(getIndiaCustomsDutyRate('2026-05-01')).toBe(0.15);
    expect(getIndiaCustomsDutyRate('2026-12-16')).toBe(0.15);
  });

  it('computes Indian landed bullion per gram with duty and city spread', () => {
    const mumbai = calculateIndianLandedPerGram(3985, 85.65, '2026-12-16', 0.012, 0);
    const chennai = calculateIndianLandedPerGram(3985, 85.65, '2026-12-16', 0.012, 65);
    expect(mumbai).toBeGreaterThan(12000);
    expect(chennai).toBeGreaterThan(mumbai);
  });

  it('exposes all 39 Indian bullion hubs covering all 28 states and 8 UTs', () => {
    expect(INDIAN_CITIES).toHaveLength(39);
    const uniqueStatesAndUTs = new Set(INDIAN_CITIES.map((c) => c.stateEn));
    expect(uniqueStatesAndUTs.size).toBe(36);
    expect(isValidCitySlug('mumbai')).toBe(true);
    expect(isValidCitySlug('coimbatore')).toBe(true);
    expect(isValidCitySlug('leh')).toBe(true);
    expect(isValidCitySlug('guwahati')).toBe(true);
    expect(isValidCitySlug('atlantis')).toBe(false);
    expect(getCityBySlug('chennai').defaultUnit).toBe('8g');
    expect(getCityBySlug('unknown').slug).toBe('mumbai');
  });
});
