import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft, Coins, MapPin, TrendingDown, TrendingUp } from 'lucide-react';
import { BillCalculator } from '@/components/BillCalculator';
import { BullionChartWrapper } from '@/components/BullionChartWrapper';
import { getCityBySlug, isValidCitySlug } from '@/lib/pricing/constants';
import { convertPerGramToUnit, formatINR } from '@/lib/pricing/units';
import { getBullionRates } from '@/lib/providers/bullion';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidCitySlug(slug)) {
    return {
      title: 'City Not Found — SwarnaDar',
    };
  }

  const city = getCityBySlug(slug);
  const snapshot = await getBullionRates(city.slug);
  const g24 = formatINR(snapshot.gold.per10g24k, 0);
  const g22 = formatINR(snapshot.gold.per10g22k, 0);
  const s1kg = formatINR(snapshot.silver.perKg999, 0);

  return {
    title: `${city.nameEn} Gold & Silver Rate Today (${city.nameHi}) — 24K ${g24} | SwarnaDar`,
    description: `Live ${city.nameEn} (${city.stateEn}) bullion rates: 24K Gold ${g24}/10g, 22K Gold ${g22}/10g, Silver 999 ${s1kg}/1kg. Includes 1g, 8g Pavan, 10g, 1 Tola matrix & GST bill calculator.`,
  };
}

export default async function CityBullionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidCitySlug(slug)) {
    notFound();
  }

  const [snapshot, locale, t] = await Promise.all([
    getBullionRates(slug),
    getLocale(),
    getTranslations(),
  ]);

  const { city, gold, silver } = snapshot;
  const cityName = locale === 'hi' ? city.nameHi : city.nameEn;
  const stateName = locale === 'hi' ? city.stateHi : city.stateEn;

  const matrixRows: Array<{ label: string; grams: number; unitKey?: '1g' | '8g' | '10g' | 'tola' }> =
    [
      { label: t('units.1g'), grams: 1, unitKey: '1g' },
      { label: t('units.8g'), grams: 8, unitKey: '8g' },
      { label: t('units.10g'), grams: 10, unitKey: '10g' },
      { label: t('units.tola'), grams: 11.6638, unitKey: 'tola' },
      { label: '100 Grams', grams: 100 },
    ];

  const isUp = gold.change24hPct >= 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Breadcrumb & City Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-900 to-maroon-950 text-ivory-50 p-6 sm:p-8 border border-gold-500/40 shadow-md space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-300 hover:text-gold-100 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('nav.dashboard')}
        </Link>

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold-500/20 border border-gold-300/40 text-gold-300 text-xs font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                {stateName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-ivory-50/10 text-ivory-100 text-xs font-mono">
                {t('cities.spreadCol')}: +{city.spreadBps} bps
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold ${
                  isUp ? 'bg-emerald-500/20 text-emerald-200' : 'bg-red-500/20 text-red-200'
                }`}
              >
                {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {isUp ? '+' : ''}
                {gold.change24hPct.toFixed(2)}%
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-gold-100">
              {cityName} — {t('hero.badge')}
            </h1>
          </div>

          <div className="flex flex-wrap gap-4 text-left md:text-right">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gold-300">
                {t('purities.24K_999')} (10g)
              </p>
              <p className="font-mono text-2xl font-bold text-gold-100 tabular-inr">
                {formatINR(gold.per10g24k, 0)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gold-300">
                {t('purities.22K')} (10g)
              </p>
              <p className="font-mono text-2xl font-bold text-ivory-50 tabular-inr">
                {formatINR(gold.per10g22k, 0)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Gold Weight Matrix + Silver City Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-ivory-50 border border-gold-300/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-maroon-950">
              {cityName} Gold Rate Matrix
            </h2>
            <span className="text-xs text-maroon-700">{t('hero.gstNote')}</span>
          </div>

          {/* Mobile Card Stack (< sm) */}
          <div className="space-y-2.5 sm:hidden">
            {matrixRows.map((row) => {
              const g24 = row.unitKey
                ? convertPerGramToUnit(gold.perGram24k999, row.unitKey)
                : gold.perGram24k999 * row.grams;
              const g22 = row.unitKey
                ? convertPerGramToUnit(gold.perGram22k, row.unitKey)
                : gold.perGram22k * row.grams;
              const g18 = row.unitKey
                ? convertPerGramToUnit(gold.perGram18k, row.unitKey)
                : gold.perGram18k * row.grams;

              return (
                <div
                  key={row.label}
                  className="rounded-xl border border-ivory-200 bg-white p-3.5 space-y-2"
                >
                  <div className="text-sm font-semibold text-maroon-950">{row.label}</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-maroon-700/80 truncate">
                        {t('cities.gold24kCol')}
                      </div>
                      <div className="text-xs font-mono font-semibold text-maroon-950 tabular-inr">
                        {formatINR(g24, 0)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-maroon-700/80 truncate">
                        {t('cities.gold22kCol')}
                      </div>
                      <div className="text-xs font-mono font-semibold text-maroon-900 tabular-inr">
                        {formatINR(g22, 0)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-maroon-700/80 truncate">
                        {t('cities.gold18kCol')}
                      </div>
                      <div className="text-xs font-mono text-maroon-700 tabular-inr">
                        {formatINR(g18, 0)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ivory-200 text-xs uppercase tracking-wider text-maroon-700">
                  <th className="py-2.5 px-3 text-left">{t('controls.unitLabel')}</th>
                  <th className="py-2.5 px-3 text-right">{t('cities.gold24kCol')}</th>
                  <th className="py-2.5 px-3 text-right">{t('cities.gold22kCol')}</th>
                  <th className="py-2.5 px-3 text-right">{t('cities.gold18kCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200/70">
                {matrixRows.map((row) => {
                  const g24 = row.unitKey
                    ? convertPerGramToUnit(gold.perGram24k999, row.unitKey)
                    : gold.perGram24k999 * row.grams;
                  const g22 = row.unitKey
                    ? convertPerGramToUnit(gold.perGram22k, row.unitKey)
                    : gold.perGram22k * row.grams;
                  const g18 = row.unitKey
                    ? convertPerGramToUnit(gold.perGram18k, row.unitKey)
                    : gold.perGram18k * row.grams;

                  return (
                    <tr key={row.label} className="hover:bg-gold-100/30">
                      <td className="py-3 px-3 font-semibold text-maroon-950">{row.label}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-maroon-950 tabular-inr">
                        {formatINR(g24, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-maroon-900 tabular-inr">
                        {formatINR(g22, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-maroon-700 tabular-inr">
                        {formatINR(g18, 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Silver City Rate Card */}
        <section className="bg-ivory-50 border border-gold-300/80 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-gold-600" />
              <h2 className="font-display text-xl font-bold text-maroon-950">
                {cityName} {t('purities.silver999')}
              </h2>
            </div>

            <div className="rounded-xl bg-ivory-100 border border-ivory-200 p-4 space-y-1">
              <p className="text-xs text-maroon-700 uppercase tracking-wider font-semibold">
                {t('units.1kg')} (999)
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-maroon-950 tabular-inr">
                {formatINR(silver.perKg999, 0)}
              </p>
            </div>

            <dl className="divide-y divide-ivory-200 text-sm">
              <div className="py-2.5 flex justify-between">
                <dt className="text-maroon-700">1g (999 Fine)</dt>
                <dd className="font-mono font-semibold text-maroon-950 tabular-inr">
                  {formatINR(silver.perGram999, 2)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-maroon-700">10g (999 Fine)</dt>
                <dd className="font-mono font-semibold text-maroon-950 tabular-inr">
                  {formatINR(silver.per10g999, 0)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-maroon-700">100g (999 Fine)</dt>
                <dd className="font-mono font-semibold text-maroon-950 tabular-inr">
                  {formatINR(silver.perGram999 * 100, 0)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-maroon-700">10g ({t('purities.silver925')})</dt>
                <dd className="font-mono font-semibold text-maroon-900 tabular-inr">
                  {formatINR(silver.per10g925, 0)}
                </dd>
              </div>
            </dl>
          </div>

          <p className="text-[11px] text-maroon-700/80">{t('hero.gstNote')}</p>
        </section>
      </div>

      {/* Historical Chart for City */}
      <BullionChartWrapper citySlug={city.slug} />

      {/* Pre-filled Jewellery Bill Calculator */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-maroon-950">
            {cityName} — {t('calculator.title')}
          </h2>
          <p className="text-xs sm:text-sm text-maroon-700">{t('calculator.subtitle')}</p>
        </div>
        <BillCalculator defaultCitySlug={city.slug} hideHeader />
      </section>
    </div>
  );
}
