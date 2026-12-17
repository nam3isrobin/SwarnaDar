import { count } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { DEFAULT_BULLION_PREMIUM_PCT, getIndiaCustomsDutyRate } from '@/lib/pricing/constants';
import { calculateIndianLandedPerGram } from '@/lib/pricing/units';
import * as schema from '@/db/schema';
import { historicalRates, marketEvents } from '@/db/schema';

export const SEED_MARKET_EVENTS = [
  {
    eventDate: '2024-07-23',
    slug: 'budget-2024-duty-cut',
    titleEn: 'Union Budget: Customs Duty Cut to 6%',
    titleHi: 'केंद्रीय बजट: सीमा शुल्क 6% किया गया',
    category: 'policy',
    impactNoteEn: 'Customs duty reduced from 15% to 6% (5% BCD + 1% AIDC), causing a sharp domestic correction.',
    impactNoteHi: 'सीमा शुल्क 15% से घटाकर 6% किया गया, जिससे घरेलू कीमतों में तेज गिरावट आई।',
  },
  {
    eventDate: '2024-10-29',
    slug: 'dhanteras-2024',
    titleEn: 'Dhanteras 2024',
    titleHi: 'धनतेरस 2024',
    category: 'festival',
    impactNoteEn: 'Peak festive jewellery & coin demand across Indian bullion hubs.',
    impactNoteHi: 'देश भर के सर्राफा बाजारों में धनतेरस पर आभूषण और सिक्कों की भारी मांग।',
  },
  {
    eventDate: '2025-04-30',
    slug: 'akshaya-tritiya-2025',
    titleEn: 'Akshaya Tritiya 2025',
    titleHi: 'अक्षय तृतीया 2025',
    category: 'festival',
    impactNoteEn: 'Auspicious gold-buying Muhurat supporting retail premiums.',
    impactNoteHi: 'अक्षय तृतीया शुभ मुहूर्त पर खुदरा मांग में मजबूती।',
  },
  {
    eventDate: '2025-10-18',
    slug: 'dhanteras-2025',
    titleEn: 'Dhanteras 2025',
    titleHi: 'धनतेरस 2025',
    category: 'festival',
    impactNoteEn: 'Strong festive buying across 22K ornaments and 24K coins.',
    impactNoteHi: '22K आभूषण और 24K सिक्कों की मजबूत त्योहारी खरीदारी।',
  },
  {
    eventDate: '2026-04-19',
    slug: 'akshaya-tritiya-2026',
    titleEn: 'Akshaya Tritiya 2026',
    titleHi: 'अक्षय तृतीया 2026',
    category: 'festival',
    impactNoteEn: 'High festive retail volume prior to May duty revision.',
    impactNoteHi: 'मई शुल्क संशोधन से पहले उच्च त्योहारी खुदरा कारोबार।',
  },
  {
    eventDate: '2026-05-01',
    slug: 'may-2026-duty-reversion',
    titleEn: 'CBIC Duty Revision: 15% Restored',
    titleHi: 'सीमा शुल्क संशोधन: 15% बहाल',
    category: 'policy',
    impactNoteEn: 'Import duty restored to 15% (10% BCD + 5% AIDC), lifting Indian landed bullion prices.',
    impactNoteHi: 'आयात शुल्क 15% (10% BCD + 5% AIDC) बहाल होने से घरेलू दरों में उछाल।',
  },
  {
    eventDate: '2026-11-06',
    slug: 'dhanteras-2026',
    titleEn: 'Dhanteras 2026',
    titleHi: 'धनतेरस 2026',
    category: 'festival',
    impactNoteEn: 'Peak auspicious bullion & jewellery buying season.',
    impactNoteHi: 'सोने-चांदी की खरीदारी का प्रमुख शुभ त्योहार।',
  },
];

/**
 * Generates deterministic 5-year weekly baseline points ending at referenceDate
 * so charts work immediately offline or in sandboxed environments.
 */
export function buildDeterministicSeedHistory(referenceDate: Date = new Date()) {
  const rows: Array<{
    date: string;
    metal: 'XAU' | 'XAG';
    usdPerOz: number;
    usdInr: number;
    dutyPct: number;
    inrPer10g24k: number;
    inrPerKgSilver: number;
    updatedAt: number;
  }> = [];

  const totalWeeks = 260; // ~5 years
  const nowMs = Date.now();
  const refTime = referenceDate.getTime();

  for (let i = totalWeeks; i >= 0; i--) {
    const d = new Date(refTime - i * 7 * 86_400_000);
    const isoDate = d.toISOString().slice(0, 10);
    const progress = (totalWeeks - i) / totalWeeks; // 0 -> 1

    // Smooth macro curve from 2021 (~$1,800 XAU, ₹74/$) to late 2026 (~$3,980 XAU, ₹85.6/$)
    const wave = Math.sin(i * 0.25) * 45 + Math.cos(i * 0.09) * 65;
    const xauUsd = Math.round((1800 + progress * 2180 + wave) * 100) / 100;
    const xagUsd = Math.round((22.5 + progress * 24.8 + Math.sin(i * 0.22) * 1.1) * 100) / 100;
    const usdInr = Math.round((74.2 + progress * 11.4 + Math.sin(i * 0.14) * 0.35) * 100) / 100;

    const dutyPct = getIndiaCustomsDutyRate(isoDate);
    const goldPerGram = calculateIndianLandedPerGram(
      xauUsd,
      usdInr,
      isoDate,
      DEFAULT_BULLION_PREMIUM_PCT,
      0
    );
    const silverPerGram = calculateIndianLandedPerGram(
      xagUsd,
      usdInr,
      isoDate,
      DEFAULT_BULLION_PREMIUM_PCT,
      0
    );

    const inrPer10g24k = Math.round(goldPerGram * 10);
    const inrPerKgSilver = Math.round(silverPerGram * 1000);

    rows.push({
      date: isoDate,
      metal: 'XAU',
      usdPerOz: xauUsd,
      usdInr,
      dutyPct,
      inrPer10g24k,
      inrPerKgSilver,
      updatedAt: nowMs,
    });

    rows.push({
      date: isoDate,
      metal: 'XAG',
      usdPerOz: xagUsd,
      usdInr,
      dutyPct,
      inrPer10g24k,
      inrPerKgSilver,
      updatedAt: nowMs,
    });
  }

  return rows;
}

export async function seedDatabaseIfEmpty(db: LibSQLDatabase<typeof schema>) {
  const [{ value: eventCount }] = await db.select({ value: count() }).from(marketEvents);
  if (eventCount === 0) {
    for (const ev of SEED_MARKET_EVENTS) {
      await db
        .insert(marketEvents)
        .values(ev)
        .onConflictDoNothing({ target: marketEvents.slug });
    }
  }

  const [{ value: histCount }] = await db.select({ value: count() }).from(historicalRates);
  if (histCount === 0) {
    const seedRows = buildDeterministicSeedHistory();
    // Insert in chunks to stay well under SQLite variable limits
    const chunkSize = 100;
    for (let i = 0; i < seedRows.length; i += chunkSize) {
      const chunk = seedRows.slice(i, i + chunkSize);
      await db
        .insert(historicalRates)
        .values(chunk)
        .onConflictDoNothing();
    }
  }
}
