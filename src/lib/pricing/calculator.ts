import {
  DEFAULT_HALLMARK_FEE_INR,
  INDIA_GST_RATE,
  PURITY_FACTORS,
  SILVER_PURITY_FACTORS,
} from '@/lib/pricing/constants';
import { deriveKaratPerGram, deriveSilverPerGram } from '@/lib/pricing/units';
import type {
  GoldPurity,
  JewelleryBillBreakdown,
  JewelleryBillInput,
  PortfolioHolding,
  PortfolioHoldingValuation,
  PortfolioSummary,
  SilverPurity,
} from '@/lib/types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes an itemized Indian jewellery bill including purity scaling,
 * stone weight deduction, wastage, making charges (% / per-gram / flat),
 * BIS hallmarking fee (default ₹45), 3% GST on (gold + wastage + making + stone + hallmarking),
 * and old-gold exchange trade-in deduction.
 */
export function calculateJewelleryBill(input: JewelleryBillInput): JewelleryBillBreakdown {
  const grossWeightGrams = Math.max(0, input.weightGrams);
  const stoneWeightGrams = Math.max(0, Math.min(grossWeightGrams, input.stoneWeightGrams ?? 0));
  const netGoldWeightGrams = round2(Math.max(0, grossWeightGrams - stoneWeightGrams));

  const effectiveRatePerGram = round2(
    deriveKaratPerGram(Math.max(0, input.rate24kPerGram), input.purity)
  );
  const baseMetalValue = round2(netGoldWeightGrams * effectiveRatePerGram);

  const wastagePct = Math.max(0, input.wastagePct ?? 0);
  const wastageValue = round2(baseMetalValue * (wastagePct / 100));

  let makingCharges = 0;
  const mcVal = Math.max(0, input.makingChargeValue);
  if (input.makingChargeType === 'percent') {
    makingCharges = round2(baseMetalValue * (mcVal / 100));
  } else if (input.makingChargeType === 'per_gram') {
    makingCharges = round2(netGoldWeightGrams * mcVal);
  } else {
    makingCharges = round2(mcVal);
  }

  const stoneCost = round2(Math.max(0, input.stoneCostInr ?? 0));
  const hallmarkingFee =
    netGoldWeightGrams > 0 ? round2(Math.max(0, input.hallmarkingFeeInr ?? DEFAULT_HALLMARK_FEE_INR)) : 0;

  const subtotalBeforeTax = round2(
    baseMetalValue + wastageValue + makingCharges + stoneCost + hallmarkingFee
  );

  const gstRate = input.gstPct !== undefined ? Math.max(0, input.gstPct) / 100 : INDIA_GST_RATE;
  const gstAmount = round2(subtotalBeforeTax * gstRate);
  const grossTotal = round2(subtotalBeforeTax + gstAmount);

  const oldGoldWeight = Math.max(0, input.oldGoldWeightGrams ?? 0);
  const oldGoldPurity: GoldPurity = input.oldGoldPurity ?? '22K';
  const oldGoldRate = deriveKaratPerGram(Math.max(0, input.rate24kPerGram), oldGoldPurity);
  const oldGoldGrossValue = round2(oldGoldWeight * oldGoldRate);
  const meltingLossPct = Math.max(0, Math.min(100, input.oldGoldMeltingLossPct ?? 0));
  const oldGoldMeltingDeduction = round2(oldGoldGrossValue * (meltingLossPct / 100));
  const oldGoldNetCredit = round2(Math.max(0, oldGoldGrossValue - oldGoldMeltingDeduction));

  const finalPayable = round2(Math.max(0, grossTotal - oldGoldNetCredit));

  return {
    grossWeightGrams: round2(grossWeightGrams),
    stoneWeightGrams: round2(stoneWeightGrams),
    netGoldWeightGrams,
    effectiveRatePerGram,
    baseMetalValue,
    wastageValue,
    makingCharges,
    stoneCost,
    hallmarkingFee,
    subtotalBeforeTax,
    gstAmount,
    grossTotal,
    oldGoldGrossValue,
    oldGoldMeltingDeduction,
    oldGoldNetCredit,
    finalPayable,
  };
}

export function calculatePortfolioValuation(
  holdings: PortfolioHolding[],
  currentRates: { gold24kPerGram: number; silver999PerGram: number }
): PortfolioSummary {
  let totalPureGoldGrams = 0;
  let totalPureSilverGrams = 0;
  let totalInvestedInr = 0;
  let totalCurrentValueInr = 0;

  const valuedHoldings: PortfolioHoldingValuation[] = holdings.map((holding) => {
    const weight = Math.max(0, holding.weightGrams);
    const invested = Math.max(0, holding.buyPriceTotalInr);

    let purityFactor = 1;
    let currentRatePerGram = 0;

    if (holding.metal === 'XAU') {
      const gp = (holding.purity in PURITY_FACTORS ? holding.purity : '24K_999') as GoldPurity;
      purityFactor = PURITY_FACTORS[gp];
      currentRatePerGram = round2(deriveKaratPerGram(currentRates.gold24kPerGram, gp));
      totalPureGoldGrams += weight * purityFactor;
    } else {
      const sp = (holding.purity in SILVER_PURITY_FACTORS ? holding.purity : '999') as SilverPurity;
      purityFactor = SILVER_PURITY_FACTORS[sp];
      currentRatePerGram = round2(deriveSilverPerGram(currentRates.silver999PerGram, sp));
      totalPureSilverGrams += weight * purityFactor;
    }

    const pureEquivalentGrams = round2(weight * purityFactor);
    const currentValueInr = round2(weight * currentRatePerGram);
    const unrealizedPnlInr = round2(currentValueInr - invested);
    const unrealizedPnlPct = invested > 0 ? round2((unrealizedPnlInr / invested) * 100) : 0;

    totalInvestedInr += invested;
    totalCurrentValueInr += currentValueInr;

    return {
      holding,
      pureEquivalentGrams,
      currentRatePerGram,
      currentValueInr,
      unrealizedPnlInr,
      unrealizedPnlPct,
    };
  });

  const totalUnrealizedPnlInr = round2(totalCurrentValueInr - totalInvestedInr);
  const totalUnrealizedPnlPct =
    totalInvestedInr > 0 ? round2((totalUnrealizedPnlInr / totalInvestedInr) * 100) : 0;

  return {
    totalPureGoldGrams: round2(totalPureGoldGrams),
    totalPureSilverGrams: round2(totalPureSilverGrams),
    totalInvestedInr: round2(totalInvestedInr),
    totalCurrentValueInr: round2(totalCurrentValueInr),
    totalUnrealizedPnlInr,
    totalUnrealizedPnlPct,
    holdings: valuedHoldings,
  };
}
