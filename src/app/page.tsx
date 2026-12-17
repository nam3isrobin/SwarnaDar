'use client';

import React from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  BellRing,
  Calculator,
  Coins,
  MapPin,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useBullion } from '@/components/BullionContext';
import { BullionChartWrapper } from '@/components/BullionChartWrapper';
import { CityRatesGrid } from '@/components/CityRatesGrid';
import { MuhuratBanner } from '@/components/MuhuratBanner';
import { calculateJewelleryBill } from '@/lib/pricing/calculator';
import { convertPerGramToUnit, formatINR } from '@/lib/pricing/units';

export default function HomePage() {
  const t = useTranslations();
  const locale = useLocale();
  const { snapshot, loading, refreshing, refreshRates, citySlug, unit } = useBullion();

  const cityName = snapshot
    ? locale === 'hi'
      ? snapshot.city.nameHi
      : snapshot.city.nameEn
    : t(`cityNames.${citySlug}` as Parameters<typeof t>[0]);

  const unitLabel = t(`units.short.${unit}` as Parameters<typeof t>[0]);

  const sourceLabel =
    snapshot?.sourceMode === 'retail_city_api'
      ? t('hero.sourceDirect')
      : snapshot?.sourceMode === 'cached_fallback'
        ? t('hero.sourceCached')
        : t('hero.sourceDerived');

  const updatedTime = snapshot?.fetchedAt
    ? new Date(snapshot.fetchedAt).toLocaleTimeString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  const goldChange = snapshot?.gold.change24hPct ?? 0;
  const silverChange = snapshot?.silver.change24hPct ?? 0;

  const gold24kVal = snapshot ? convertPerGramToUnit(snapshot.gold.perGram24k999, unit) : 0;
  const gold22kVal = snapshot ? convertPerGramToUnit(snapshot.gold.perGram22k, unit) : 0;
  const gold18kVal = snapshot ? convertPerGramToUnit(snapshot.gold.perGram18k, unit) : 0;
  const silverDisplayUnit = unit === '1kg' ? '1kg' : unit;
  const silver999Val = snapshot
    ? convertPerGramToUnit(snapshot.silver.perGram999, silverDisplayUnit)
    : 0;

  // Quick 10g 22K jewellery bill preview (12% making, ₹45 hallmarking, 3% GST)
  const quickBillPreview = snapshot
    ? calculateJewelleryBill({
        weightGrams: 10,
        purity: '22K',
        rate24kPerGram: snapshot.gold.perGram24k999,
        makingChargeType: 'percent',
        makingChargeValue: 12,
      })
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Hero Bullion Command Section */}
      <section className="rounded-3xl bg-gradient-to-br from-ivory-50 via-gold-100/40 to-ivory-100 border border-gold-300/80 p-5 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-maroon-900 text-gold-100 text-[11px] font-semibold uppercase tracking-wider">
                <Coins className="w-3.5 h-3.5 text-gold-300" />
                {t('hero.badge')}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-ivory-100 border border-gold-300/70 text-xs font-semibold text-maroon-900">
                <MapPin className="w-3.5 h-3.5 text-saffron-600" />
                {cityName}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-gold-100 border border-gold-300 text-xs font-mono font-semibold text-maroon-900">
                {unitLabel}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-maroon-950 tracking-tight">
              {cityName} — {t('app.tagline')}
            </h1>
            <div className="text-xs sm:text-sm text-maroon-700 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span>{sourceLabel}</span>
              <span className="text-gold-600" aria-hidden="true">•</span>
              <span className="font-mono text-xs tabular-inr">
                {t('hero.updatedAt')}: {updatedTime}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-700/10 border border-emerald-700/25 text-[11px] font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-700 animate-pulse" />
                {t('hero.autoRefresh')}
              </span>
              <button
                type="button"
                onClick={() => void refreshRates(citySlug, true)}
                disabled={refreshing || loading}
                aria-label={t('hero.refresh')}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-ivory-50 hover:bg-gold-100 border border-gold-300 text-xs font-semibold text-maroon-900 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-maroon-900 ${refreshing ? 'animate-spin' : ''}`}
                />
                <span>{t('hero.refresh')}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/calculator"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-maroon-900 hover:bg-maroon-700 text-ivory-50 text-xs sm:text-sm font-semibold transition-colors shadow-sm"
            >
              <Calculator className="w-4 h-4 text-gold-300" />
              {t('hero.openCalculator')}
            </Link>
            <Link
              href="/portfolio"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ivory-50 hover:bg-gold-100 border border-gold-500/60 text-maroon-950 text-xs sm:text-sm font-semibold transition-colors"
            >
              <BellRing className="w-4 h-4 text-saffron-600" />
              {t('hero.setPriceAlert')}
            </Link>
            <Link
              href={`/city/${citySlug}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-ivory-100 hover:bg-ivory-200 border border-gold-300/70 text-maroon-900 text-xs sm:text-sm font-semibold transition-colors"
            >
              <span>{t('cities.viewCity')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 4 Hero Bullion Cards: 24K, 22K, 18K Gold + Silver 999 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 24K Gold Card */}
          <div className="rounded-2xl bg-gradient-to-br from-maroon-900 to-maroon-950 text-ivory-50 p-5 border border-gold-500/60 shadow-md flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-300">
                  {t('purities.24K_999')}
                </p>
                <p className="text-xs text-ivory-200/80 mt-0.5">
                  {t('hero.perUnit')} {unitLabel}
                </p>
              </div>
              <ChangeBadge pct={goldChange} dark />
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-gold-100 tabular-inr">
                {loading && !snapshot ? '₹—' : formatINR(gold24kVal, 0)}
              </p>
              <p className="text-[11px] text-ivory-200/75 mt-1">{t('hero.gstNote')}</p>
            </div>
          </div>

          {/* 22K Gold Card */}
          <div className="rounded-2xl bg-ivory-50 p-5 border border-gold-500/60 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-700">
                  {t('purities.22K')}
                </p>
                <p className="text-xs text-maroon-700/80 mt-0.5">
                  {t('hero.perUnit')} {unitLabel}
                </p>
              </div>
              <ChangeBadge pct={goldChange} />
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-maroon-950 tabular-inr">
                {loading && !snapshot ? '₹—' : formatINR(gold22kVal, 0)}
              </p>
              <p className="text-[11px] text-maroon-700/80 mt-1">{t('hero.gstNote')}</p>
            </div>
          </div>

          {/* 18K Gold Card */}
          <div className="rounded-2xl bg-ivory-50 p-5 border border-gold-300/80 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-700">
                  {t('purities.18K')}
                </p>
                <p className="text-xs text-maroon-700/80 mt-0.5">
                  {t('hero.perUnit')} {unitLabel}
                </p>
              </div>
              <ChangeBadge pct={goldChange} />
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-maroon-950 tabular-inr">
                {loading && !snapshot ? '₹—' : formatINR(gold18kVal, 0)}
              </p>
              <p className="text-[11px] text-maroon-700/80 mt-1">{t('hero.gstNote')}</p>
            </div>
          </div>

          {/* Silver 999 Card */}
          <div className="rounded-2xl bg-ivory-100/90 p-5 border border-ivory-200 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-700">
                  {t('purities.silver999')}
                </p>
                <p className="text-xs text-maroon-700/80 mt-0.5">
                  {t('hero.perUnit')} {unitLabel}
                </p>
              </div>
              <ChangeBadge pct={silverChange} />
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-maroon-950 tabular-inr">
                {loading && !snapshot ? '₹—' : formatINR(silver999Val, 0)}
              </p>
              <p className="text-[11px] text-maroon-700/80 mt-1 font-mono tabular-inr">
                1kg: {snapshot ? formatINR(snapshot.silver.perKg999, 0) : '₹—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Muhurat & Import Duty Watch */}
      <MuhuratBanner />

      {/* Historical Bullion Chart */}
      <BullionChartWrapper citySlug={citySlug} />

      {/* Quick Bill Calculator Preview Strip */}
      <section className="rounded-2xl bg-ivory-50 border border-gold-300/80 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-saffron-600">
            <ShieldCheck className="w-4 h-4" />
            {t('calculator.billSummary')}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-maroon-950">
            {t('calculator.title')}
          </h2>
          <p className="text-xs sm:text-sm text-maroon-700">{t('calculator.subtitle')}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {quickBillPreview && (
            <div className="rounded-xl bg-ivory-100 border border-gold-300/70 px-4 py-3 text-xs space-y-1">
              <div className="font-semibold text-maroon-900">
                10g 22K • 12% {t('calculator.makingCharges')} + 3% GST
              </div>
              <div className="font-mono text-lg font-bold text-maroon-950 tabular-inr">
                {formatINR(quickBillPreview.finalPayable, 0)}
              </div>
            </div>
          )}
          <Link
            href="/calculator"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-maroon-900 hover:bg-maroon-700 text-ivory-50 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Calculator className="w-4 h-4 text-gold-300" />
            {t('hero.openCalculator')}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 39-Hub Comparison Grid */}
      <CityRatesGrid />
    </div>
  );
}

function ChangeBadge({ pct, dark = false }: { pct: number; dark?: boolean }) {
  const isUp = pct >= 0;
  const formatted = `${isUp ? '+' : ''}${pct.toFixed(2)}%`;

  if (dark) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-inr ${
          isUp
            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
            : 'bg-red-500/20 text-red-200 border border-red-400/30'
        }`}
      >
        {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {formatted}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-inr ${
        isUp
          ? 'bg-emerald-700/10 text-emerald-700 border border-emerald-700/20'
          : 'bg-crimson-700/10 text-crimson-700 border border-crimson-700/20'
      }`}
    >
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {formatted}
    </span>
  );
}
