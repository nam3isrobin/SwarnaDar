import { describe, expect, it } from 'vitest';
import {
  calculateJewelleryBill,
  calculatePortfolioValuation,
} from '@/lib/pricing/calculator';
import type { PortfolioHolding } from '@/lib/types';

describe('Jewellery bill & portfolio calculator', () => {
  it('computes 22K necklace bill with percentage making charges, hallmarking ₹45, and 3% GST', () => {
    // 24K = 12,000/g -> 22K = 11,000/g
    // 10g 22K => base = 1,10,000
    // 12% making => 13,200
    // hallmarking => 45
    // subtotal = 1,23,245
    // 3% GST = 3,697.35
    // grossTotal = 1,26,942.35
    const bill = calculateJewelleryBill({
      weightGrams: 10,
      purity: '22K',
      rate24kPerGram: 12000,
      makingChargeType: 'percent',
      makingChargeValue: 12,
    });

    expect(bill.netGoldWeightGrams).toBe(10);
    expect(bill.effectiveRatePerGram).toBe(11000);
    expect(bill.baseMetalValue).toBe(110000);
    expect(bill.makingCharges).toBe(13200);
    expect(bill.hallmarkingFee).toBe(45);
    expect(bill.subtotalBeforeTax).toBe(123245);
    expect(bill.gstAmount).toBe(3697.35);
    expect(bill.grossTotal).toBe(126942.35);
    expect(bill.finalPayable).toBe(126942.35);
  });

  it('computes per-gram making charges, stone deduction, and old gold melting loss trade-in', () => {
    // Gross 12g, 2g stones => net 10g 22K @ 11,000/g = 1,10,000
    // Making ₹600/g => 6,000; stone cost 4,000; hallmarking 45
    // Subtotal = 1,20,045; 3% GST = 3,601.35; grossTotal = 1,23,646.35
    // Old gold: 5g 22K = 55,000, melting loss 2% = 1,100 => net credit = 53,900
    // Final payable = 1,23,646.35 - 53,900 = 69,746.35
    const bill = calculateJewelleryBill({
      weightGrams: 12,
      stoneWeightGrams: 2,
      stoneCostInr: 4000,
      purity: '22K',
      rate24kPerGram: 12000,
      makingChargeType: 'per_gram',
      makingChargeValue: 600,
      oldGoldWeightGrams: 5,
      oldGoldPurity: '22K',
      oldGoldMeltingLossPct: 2,
    });

    expect(bill.netGoldWeightGrams).toBe(10);
    expect(bill.makingCharges).toBe(6000);
    expect(bill.oldGoldGrossValue).toBe(55000);
    expect(bill.oldGoldMeltingDeduction).toBe(1100);
    expect(bill.oldGoldNetCredit).toBe(53900);
    expect(bill.finalPayable).toBe(69746.35);
  });

  it('values a mixed gold and silver portfolio with pure equivalent grams and P&L', () => {
    const holdings: PortfolioHolding[] = [
      {
        id: '1',
        label: '24K Coin',
        category: 'coin_bar',
        metal: 'XAU',
        purity: '24K_999',
        weightGrams: 10,
        buyPriceTotalInr: 100000,
        buyDate: '2025-01-01',
      },
      {
        id: '2',
        label: 'Silver Bar',
        category: 'coin_bar',
        metal: 'XAG',
        purity: '999',
        weightGrams: 1000,
        buyPriceTotalInr: 120000,
        buyDate: '2025-02-01',
      },
    ];

    const summary = calculatePortfolioValuation(holdings, {
      gold24kPerGram: 12500,
      silver999PerGram: 150,
    });

    expect(summary.totalPureGoldGrams).toBe(10);
    expect(summary.totalPureSilverGrams).toBe(1000);
    expect(summary.totalInvestedInr).toBe(220000);
    expect(summary.totalCurrentValueInr).toBe(275000);
    expect(summary.totalUnrealizedPnlInr).toBe(55000);
    expect(summary.totalUnrealizedPnlPct).toBe(25);
  });
});
