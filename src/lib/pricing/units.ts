import {
  DEFAULT_BULLION_PREMIUM_PCT,
  PURITY_FACTORS,
  SILVER_PURITY_FACTORS,
  TROY_OUNCE_IN_GRAMS,
  UNIT_GRAMS,
  getIndiaCustomsDutyRate,
} from '@/lib/pricing/constants';
import type { GoldPurity, SilverPurity, WeightUnit } from '@/lib/types';

export function convertPerGramToUnit(perGramInr: number, unit: WeightUnit): number {
  const grams = UNIT_GRAMS[unit] ?? 1;
  return perGramInr * grams;
}

export function deriveKaratPerGram(rate24kPerGram: number, purity: GoldPurity): number {
  const factor = PURITY_FACTORS[purity] ?? 1;
  return rate24kPerGram * factor;
}

export function deriveSilverPerGram(rate999PerGram: number, purity: SilverPurity): number {
  const factor = SILVER_PURITY_FACTORS[purity] ?? 1;
  return rate999PerGram * factor;
}

export function calculateIndianLandedPerGram(
  spotUsdPerOz: number,
  usdInr: number,
  isoDate: string = new Date().toISOString().slice(0, 10),
  bullionPremiumPct: number = DEFAULT_BULLION_PREMIUM_PCT,
  spreadBps: number = 0
): number {
  const duty = getIndiaCustomsDutyRate(isoDate);
  const basePerGram = (spotUsdPerOz * usdInr) / TROY_OUNCE_IN_GRAMS;
  const landed = basePerGram * (1 + duty) * (1 + bullionPremiumPct) * (1 + spreadBps / 10_000);
  return Math.round(landed * 100) / 100;
}

export function formatINR(amount: number, decimals: number = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatIndianNumber(amount: number, decimals: number = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}
