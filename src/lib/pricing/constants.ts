import type { CityMetadata, GoldPurity, MuhuratInfo, SilverPurity, WeightUnit } from '@/lib/types';

export const TROY_OUNCE_IN_GRAMS = 31.1034768;
export const TOLA_IN_GRAMS = 11.6638;
export const PAVAN_IN_GRAMS = 8;

export const INDIA_GST_RATE = 0.03;
export const DEFAULT_HALLMARK_FEE_INR = 45;
export const DEFAULT_BULLION_PREMIUM_PCT = 0.012;

export const PURITY_FACTORS: Record<GoldPurity, number> = {
  '24K_999': 1.0,
  '24K_995': 0.996,
  '22K': 22 / 24,
  '20K': 20 / 24,
  '18K': 18 / 24,
  '14K': 14 / 24,
};

export const SILVER_PURITY_FACTORS: Record<SilverPurity, number> = {
  '999': 1.0,
  '925': 0.925,
};

export const UNIT_GRAMS: Record<WeightUnit, number> = {
  '1g': 1,
  '8g': PAVAN_IN_GRAMS,
  '10g': 10,
  tola: TOLA_IN_GRAMS,
  '1kg': 1000,
};

/**
 * Historical Indian customs duty schedule on gold & silver imports:
 * - Pre-2024-07-23: 15% (10% BCD + 5% AIDC)
 * - 2024-07-23 to 2026-04-30: 6% (5% BCD + 1% AIDC, Union Budget July 2024)
 * - 2026-05-01 onward: 15% (10% BCD + 5% AIDC, May 2026 CBIC revision)
 */
export function getIndiaCustomsDutyRate(isoDate: string): number {
  const datePart = isoDate.slice(0, 10);
  if (datePart < '2024-07-23') {
    return 0.15;
  }
  if (datePart <= '2026-04-30') {
    return 0.06;
  }
  return 0.15;
}

export const INDIAN_CITIES: CityMetadata[] = [
  {
    slug: 'mumbai',
    nameEn: 'Mumbai',
    nameHi: 'मुंबई',
    stateEn: 'Maharashtra',
    stateHi: 'महाराष्ट्र',
    region: 'west',
    spreadBps: 0,
    defaultUnit: '10g',
  },
  {
    slug: 'delhi',
    nameEn: 'New Delhi',
    nameHi: 'नई दिल्ली',
    stateEn: 'Delhi NCR',
    stateHi: 'दिल्ली एनसीआर',
    region: 'north',
    spreadBps: 25,
    defaultUnit: '10g',
  },
  {
    slug: 'chennai',
    nameEn: 'Chennai',
    nameHi: 'चेन्नई',
    stateEn: 'Tamil Nadu',
    stateHi: 'तमिलनाडु',
    region: 'south',
    spreadBps: 65,
    defaultUnit: '8g',
  },
  {
    slug: 'bengaluru',
    nameEn: 'Bengaluru',
    nameHi: 'बेंगलुरु',
    stateEn: 'Karnataka',
    stateHi: 'कर्नाटक',
    region: 'south',
    spreadBps: 30,
    defaultUnit: '10g',
  },
  {
    slug: 'kolkata',
    nameEn: 'Kolkata',
    nameHi: 'कोलकाता',
    stateEn: 'West Bengal',
    stateHi: 'पश्चिम बंगाल',
    region: 'east',
    spreadBps: 20,
    defaultUnit: '10g',
  },
  {
    slug: 'hyderabad',
    nameEn: 'Hyderabad',
    nameHi: 'हैदराबाद',
    stateEn: 'Telangana',
    stateHi: 'तेलंगाना',
    region: 'south',
    spreadBps: 35,
    defaultUnit: '10g',
  },
  {
    slug: 'ahmedabad',
    nameEn: 'Ahmedabad',
    nameHi: 'अहमदाबाद',
    stateEn: 'Gujarat',
    stateHi: 'गुजरात',
    region: 'west',
    spreadBps: 15,
    defaultUnit: '10g',
  },
  {
    slug: 'pune',
    nameEn: 'Pune',
    nameHi: 'पुणे',
    stateEn: 'Maharashtra',
    stateHi: 'महाराष्ट्र',
    region: 'west',
    spreadBps: 15,
    defaultUnit: '10g',
  },
  {
    slug: 'jaipur',
    nameEn: 'Jaipur',
    nameHi: 'जयपुर',
    stateEn: 'Rajasthan',
    stateHi: 'राजस्थान',
    region: 'north',
    spreadBps: 40,
    defaultUnit: '10g',
  },
  {
    slug: 'kochi',
    nameEn: 'Kochi',
    nameHi: 'कोच्चि',
    stateEn: 'Kerala',
    stateHi: 'केरल',
    region: 'south',
    spreadBps: 60,
    defaultUnit: '8g',
  },
  {
    slug: 'coimbatore',
    nameEn: 'Coimbatore',
    nameHi: 'कोयंबटूर',
    stateEn: 'Tamil Nadu',
    stateHi: 'तमिलनाडु',
    region: 'south',
    spreadBps: 60,
    defaultUnit: '8g',
  },
  {
    slug: 'surat',
    nameEn: 'Surat',
    nameHi: 'सूरत',
    stateEn: 'Gujarat',
    stateHi: 'गुजरात',
    region: 'west',
    spreadBps: 15,
    defaultUnit: '10g',
  },
  {
    slug: 'lucknow',
    nameEn: 'Lucknow',
    nameHi: 'लखनऊ',
    stateEn: 'Uttar Pradesh',
    stateHi: 'उत्तर प्रदेश',
    region: 'north',
    spreadBps: 45,
    defaultUnit: '10g',
  },
  {
    slug: 'chandigarh',
    nameEn: 'Chandigarh',
    nameHi: 'चंडीगढ़',
    stateEn: 'Chandigarh',
    stateHi: 'चंडीगढ़',
    region: 'north',
    spreadBps: 35,
    defaultUnit: '10g',
  },
  {
    slug: 'patna',
    nameEn: 'Patna',
    nameHi: 'पटना',
    stateEn: 'Bihar',
    stateHi: 'बिहार',
    region: 'east',
    spreadBps: 50,
    defaultUnit: '10g',
  },
  {
    slug: 'visakhapatnam',
    nameEn: 'Visakhapatnam',
    nameHi: 'विशाखापत्तनम',
    stateEn: 'Andhra Pradesh',
    stateHi: 'आंध्र प्रदेश',
    region: 'south',
    spreadBps: 45,
    defaultUnit: '10g',
  },
  {
    slug: 'itanagar',
    nameEn: 'Itanagar',
    nameHi: 'ईटानगर',
    stateEn: 'Arunachal Pradesh',
    stateHi: 'अरुणाचल प्रदेश',
    region: 'east',
    spreadBps: 80,
    defaultUnit: '10g',
  },
  {
    slug: 'guwahati',
    nameEn: 'Guwahati',
    nameHi: 'गुवाहाटी',
    stateEn: 'Assam',
    stateHi: 'असम',
    region: 'east',
    spreadBps: 60,
    defaultUnit: '10g',
  },
  {
    slug: 'raipur',
    nameEn: 'Raipur',
    nameHi: 'रायपुर',
    stateEn: 'Chhattisgarh',
    stateHi: 'छत्तीसगढ़',
    region: 'east',
    spreadBps: 45,
    defaultUnit: '10g',
  },
  {
    slug: 'panaji',
    nameEn: 'Panaji',
    nameHi: 'पणजी',
    stateEn: 'Goa',
    stateHi: 'गोवा',
    region: 'west',
    spreadBps: 35,
    defaultUnit: '10g',
  },
  {
    slug: 'gurugram',
    nameEn: 'Gurugram',
    nameHi: 'गुरुग्राम',
    stateEn: 'Haryana',
    stateHi: 'हरियाणा',
    region: 'north',
    spreadBps: 25,
    defaultUnit: '10g',
  },
  {
    slug: 'shimla',
    nameEn: 'Shimla',
    nameHi: 'शिमला',
    stateEn: 'Himachal Pradesh',
    stateHi: 'हिमाचल प्रदेश',
    region: 'north',
    spreadBps: 55,
    defaultUnit: '10g',
  },
  {
    slug: 'ranchi',
    nameEn: 'Ranchi',
    nameHi: 'रांची',
    stateEn: 'Jharkhand',
    stateHi: 'झारखंड',
    region: 'east',
    spreadBps: 50,
    defaultUnit: '10g',
  },
  {
    slug: 'indore',
    nameEn: 'Indore',
    nameHi: 'इंदौर',
    stateEn: 'Madhya Pradesh',
    stateHi: 'मध्य प्रदेश',
    region: 'west',
    spreadBps: 35,
    defaultUnit: '10g',
  },
  {
    slug: 'imphal',
    nameEn: 'Imphal',
    nameHi: 'इम्फाल',
    stateEn: 'Manipur',
    stateHi: 'मणिपुर',
    region: 'east',
    spreadBps: 85,
    defaultUnit: '10g',
  },
  {
    slug: 'shillong',
    nameEn: 'Shillong',
    nameHi: 'शिलांग',
    stateEn: 'Meghalaya',
    stateHi: 'मेघालय',
    region: 'east',
    spreadBps: 75,
    defaultUnit: '10g',
  },
  {
    slug: 'aizawl',
    nameEn: 'Aizawl',
    nameHi: 'आइजोल',
    stateEn: 'Mizoram',
    stateHi: 'मिजोरम',
    region: 'east',
    spreadBps: 85,
    defaultUnit: '10g',
  },
  {
    slug: 'kohima',
    nameEn: 'Kohima',
    nameHi: 'कोहिमा',
    stateEn: 'Nagaland',
    stateHi: 'नागालैंड',
    region: 'east',
    spreadBps: 85,
    defaultUnit: '10g',
  },
  {
    slug: 'bhubaneswar',
    nameEn: 'Bhubaneswar',
    nameHi: 'भुवनेश्वर',
    stateEn: 'Odisha',
    stateHi: 'ओडिशा',
    region: 'east',
    spreadBps: 45,
    defaultUnit: '10g',
  },
  {
    slug: 'ludhiana',
    nameEn: 'Ludhiana',
    nameHi: 'लुधियाना',
    stateEn: 'Punjab',
    stateHi: 'पंजाब',
    region: 'north',
    spreadBps: 35,
    defaultUnit: '10g',
  },
  {
    slug: 'gangtok',
    nameEn: 'Gangtok',
    nameHi: 'गंगटोक',
    stateEn: 'Sikkim',
    stateHi: 'सिक्किम',
    region: 'east',
    spreadBps: 75,
    defaultUnit: '10g',
  },
  {
    slug: 'agartala',
    nameEn: 'Agartala',
    nameHi: 'अगरतला',
    stateEn: 'Tripura',
    stateHi: 'त्रिपुरा',
    region: 'east',
    spreadBps: 75,
    defaultUnit: '10g',
  },
  {
    slug: 'dehradun',
    nameEn: 'Dehradun',
    nameHi: 'देहरादून',
    stateEn: 'Uttarakhand',
    stateHi: 'उत्तराखंड',
    region: 'north',
    spreadBps: 50,
    defaultUnit: '10g',
  },
  {
    slug: 'port-blair',
    nameEn: 'Port Blair',
    nameHi: 'पोर्ट ब्लेयर',
    stateEn: 'Andaman & Nicobar',
    stateHi: 'अंडमान और निकोबार',
    region: 'south',
    spreadBps: 95,
    defaultUnit: '10g',
  },
  {
    slug: 'daman',
    nameEn: 'Daman',
    nameHi: 'दमन',
    stateEn: 'Dadra & Nagar Haveli and Daman & Diu',
    stateHi: 'दादरा और नगर हवेली तथा दमन और दीव',
    region: 'west',
    spreadBps: 30,
    defaultUnit: '10g',
  },
  {
    slug: 'srinagar',
    nameEn: 'Srinagar',
    nameHi: 'श्रीनगर',
    stateEn: 'Jammu & Kashmir',
    stateHi: 'जम्मू और कश्मीर',
    region: 'north',
    spreadBps: 70,
    defaultUnit: '10g',
  },
  {
    slug: 'leh',
    nameEn: 'Leh',
    nameHi: 'लेह',
    stateEn: 'Ladakh',
    stateHi: 'लद्दाख',
    region: 'north',
    spreadBps: 95,
    defaultUnit: '10g',
  },
  {
    slug: 'kavaratti',
    nameEn: 'Kavaratti',
    nameHi: 'कवरत्ती',
    stateEn: 'Lakshadweep',
    stateHi: 'लक्षद्वीप',
    region: 'south',
    spreadBps: 100,
    defaultUnit: '8g',
  },
  {
    slug: 'puducherry',
    nameEn: 'Puducherry',
    nameHi: 'पुडुचेरी',
    stateEn: 'Puducherry',
    stateHi: 'पुडुचेरी',
    region: 'south',
    spreadBps: 65,
    defaultUnit: '8g',
  },
];

export const CITY_MAP: Record<string, CityMetadata> = Object.fromEntries(
  INDIAN_CITIES.map((city) => [city.slug, city])
);

export function isValidCitySlug(slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(CITY_MAP, slug.toLowerCase());
}

export function getCityBySlug(slug?: string | null): CityMetadata {
  if (!slug) return CITY_MAP.mumbai;
  const normalized = slug.toLowerCase().trim();
  return CITY_MAP[normalized] ?? CITY_MAP.mumbai;
}

const UPCOMING_MUHURATS: Array<{ slug: string; nameEn: string; nameHi: string; date: string }> = [
  {
    slug: 'akshaya-tritiya-2026',
    nameEn: 'Akshaya Tritiya 2026',
    nameHi: 'अक्षय तृतीया 2026',
    date: '2026-04-19',
  },
  {
    slug: 'dhanteras-2026',
    nameEn: 'Dhanteras 2026',
    nameHi: 'धनतेरस 2026',
    date: '2026-11-06',
  },
  {
    slug: 'makar-sankranti-2027',
    nameEn: 'Makar Sankranti 2027',
    nameHi: 'मकर संक्रांति 2027',
    date: '2027-01-14',
  },
  {
    slug: 'gudi-padwa-2027',
    nameEn: 'Gudi Padwa / Ugadi 2027',
    nameHi: 'गुड़ी पड़वा / उगादि 2027',
    date: '2027-04-07',
  },
  {
    slug: 'akshaya-tritiya-2027',
    nameEn: 'Akshaya Tritiya 2027',
    nameHi: 'अक्षय तृतीया 2027',
    date: '2027-05-09',
  },
  {
    slug: 'dhanteras-2027',
    nameEn: 'Dhanteras 2027',
    nameHi: 'धनतेरस 2027',
    date: '2027-10-27',
  },
];

export function getNextAuspiciousMuhurat(referenceDate: Date = new Date()): MuhuratInfo {
  const refIso = referenceDate.toISOString().slice(0, 10);
  const found =
    UPCOMING_MUHURATS.find((m) => m.date >= refIso) ??
    UPCOMING_MUHURATS[UPCOMING_MUHURATS.length - 1];

  const refMs = Date.parse(`${refIso}T00:00:00Z`);
  const targetMs = Date.parse(`${found.date}T00:00:00Z`);
  const daysRemaining = Math.max(0, Math.round((targetMs - refMs) / 86_400_000));

  return {
    ...found,
    daysRemaining,
  };
}
