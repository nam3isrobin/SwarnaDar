export type MetalType = 'XAU' | 'XAG';

export type GoldPurity = '24K_999' | '24K_995' | '22K' | '20K' | '18K' | '14K';

export type SilverPurity = '999' | '925';

export type WeightUnit = '1g' | '10g' | '8g' | 'tola' | '1kg';

export type HistoricalRange = '1W' | '1M' | '3M' | '1Y' | '5Y';

export type SourceMode = 'derived_spot' | 'retail_city_api' | 'cached_fallback';

export type RegionCode = 'north' | 'west' | 'south' | 'east';

export interface CityMetadata {
  slug: string;
  nameEn: string;
  nameHi: string;
  stateEn: string;
  stateHi: string;
  region: RegionCode;
  spreadBps: number;
  defaultUnit: WeightUnit;
}

export interface CityRateRow {
  slug: string;
  nameEn: string;
  nameHi: string;
  stateEn: string;
  stateHi: string;
  region: RegionCode;
  spreadBps: number;
  defaultUnit: WeightUnit;
  gold24kPerGram: number;
  gold22kPerGram: number;
  gold18kPerGram: number;
  gold24kPer10g: number;
  gold22kPer10g: number;
  gold18kPer10g: number;
  silver999PerGram: number;
  silver999Per10g: number;
  silver925Per10g: number;
  silver999PerKg: number;
  change24hPct: number;
  sourceMode: SourceMode;
}

export interface MuhuratInfo {
  slug: string;
  nameEn: string;
  nameHi: string;
  date: string;
  daysRemaining: number;
}

export interface BullionRatesSnapshot {
  city: CityMetadata;
  cityRate: CityRateRow;
  allCities: CityRateRow[];
  spot: {
    xauUsdPerOz: number;
    xagUsdPerOz: number;
    usdInr: number;
    dutyPct: number;
    bullionPremiumPct: number;
  };
  gold: {
    perGram24k999: number;
    perGram24k995: number;
    perGram22k: number;
    perGram20k: number;
    perGram18k: number;
    perGram14k: number;
    per10g24k: number;
    per10g22k: number;
    per10g18k: number;
    change24hPct: number;
  };
  silver: {
    perGram999: number;
    perGram925: number;
    per10g999: number;
    per10g925: number;
    perKg999: number;
    change24hPct: number;
  };
  sourceMode: SourceMode;
  provider: string;
  fetchedAt: number;
  expiresAt: number;
  nextMuhurat: MuhuratInfo;
}

export interface HistoricalPoint {
  time: string;
  value: number;
  usdPerOz: number;
  usdInr: number;
  dutyPct: number;
}

export interface MarketEventMarker {
  id: number;
  eventDate: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  category: 'policy' | 'festival';
  impactNoteEn: string;
  impactNoteHi: string;
}

export interface HistoryResponse {
  metal: MetalType;
  range: HistoricalRange;
  unitLabel: string;
  points: HistoricalPoint[];
  events: MarketEventMarker[];
  source: 'live' | 'cache' | 'seed';
}

export interface JewelleryBillInput {
  weightGrams: number;
  purity: GoldPurity;
  rate24kPerGram: number;
  makingChargeType: 'percent' | 'per_gram' | 'flat';
  makingChargeValue: number;
  wastagePct?: number;
  stoneWeightGrams?: number;
  stoneCostInr?: number;
  hallmarkingFeeInr?: number;
  gstPct?: number;
  oldGoldWeightGrams?: number;
  oldGoldPurity?: GoldPurity;
  oldGoldMeltingLossPct?: number;
}

export interface JewelleryBillBreakdown {
  grossWeightGrams: number;
  stoneWeightGrams: number;
  netGoldWeightGrams: number;
  effectiveRatePerGram: number;
  baseMetalValue: number;
  wastageValue: number;
  makingCharges: number;
  stoneCost: number;
  hallmarkingFee: number;
  subtotalBeforeTax: number;
  gstAmount: number;
  grossTotal: number;
  oldGoldGrossValue: number;
  oldGoldMeltingDeduction: number;
  oldGoldNetCredit: number;
  finalPayable: number;
}

export interface PortfolioHolding {
  id: string;
  label: string;
  category: 'coin_bar' | 'jewellery' | 'digital_gold' | 'etf_sgb';
  metal: MetalType;
  purity: GoldPurity | SilverPurity;
  weightGrams: number;
  buyPriceTotalInr: number;
  buyDate: string;
  notes?: string;
}

export interface PortfolioHoldingValuation {
  holding: PortfolioHolding;
  pureEquivalentGrams: number;
  currentRatePerGram: number;
  currentValueInr: number;
  unrealizedPnlInr: number;
  unrealizedPnlPct: number;
}

export interface PortfolioSummary {
  totalPureGoldGrams: number;
  totalPureSilverGrams: number;
  totalInvestedInr: number;
  totalCurrentValueInr: number;
  totalUnrealizedPnlInr: number;
  totalUnrealizedPnlPct: number;
  holdings: PortfolioHoldingValuation[];
}

export interface PriceAlertRecord {
  id: number;
  clientToken: string;
  metal: MetalType;
  citySlug: string;
  purity: string;
  unit: WeightUnit;
  direction: 'above' | 'below';
  targetInr: number;
  webhookType: 'none' | 'telegram' | 'email';
  webhookTarget: string | null;
  status: 'active' | 'triggered' | 'paused';
  lastCheckedAt: number | null;
  triggeredAt: number | null;
  createdAt: number;
}
