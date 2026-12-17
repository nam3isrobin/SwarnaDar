'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';

export function LiveTickerRibbon() {
  const t = useTranslations('ticker');
  const { snapshot, loading } = useBullion();

  if (loading && !snapshot) {
    return (
      <div className="bg-maroon-950 text-gold-100/80 text-xs py-1.5 border-b border-gold-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4 animate-pulse">
          <span className="h-3 w-32 bg-maroon-700/50 rounded" />
          <span className="h-3 w-28 bg-maroon-700/50 rounded" />
          <span className="h-3 w-28 bg-maroon-700/50 rounded" />
        </div>
      </div>
    );
  }

  if (!snapshot) return null;

  const isCached = snapshot.sourceMode === 'cached_fallback';

  return (
    <div className="bg-maroon-950 text-ivory-50 text-xs py-1.5 border-b border-gold-500/30 overflow-x-auto no-scrollbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 whitespace-nowrap">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/40 text-gold-300 font-semibold tracking-wide">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isCached ? 'bg-saffron-600' : 'bg-emerald-500 animate-pulse'
              }`}
            />
            {isCached ? t('cached') : t('live')}
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-gold-300/80">{t('gold24k')}:</span>
            <span className="font-mono font-semibold tabular-inr text-gold-100">
              {formatINR(snapshot.gold.per10g24k)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-gold-300/80">{t('gold22k')}:</span>
            <span className="font-mono font-semibold tabular-inr text-gold-100">
              {formatINR(snapshot.gold.per10g22k)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-gold-300/80">{t('silver999')}:</span>
            <span className="font-mono font-semibold tabular-inr text-ivory-100">
              {formatINR(snapshot.silver.perKg999)}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-4 text-gold-300/90">
          <span>
            {t('spotXau')}:{' '}
            <strong className="font-mono tabular-inr text-ivory-50">
              ${snapshot.spot.xauUsdPerOz.toFixed(1)}/oz
            </strong>
          </span>
          <span>
            {t('usdInr')}:{' '}
            <strong className="font-mono tabular-inr text-ivory-50">
              ₹{snapshot.spot.usdInr.toFixed(2)}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
