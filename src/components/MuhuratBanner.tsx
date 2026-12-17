'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarHeart, ShieldAlert, Sparkles } from 'lucide-react';
import { getNextAuspiciousMuhurat } from '@/lib/pricing/constants';
import { useBullion } from '@/components/BullionContext';
import type { MuhuratInfo } from '@/lib/types';

export function MuhuratBanner({
  muhurat,
  dutyPct,
}: {
  muhurat?: MuhuratInfo;
  dutyPct?: number;
}) {
  const t = useTranslations('muhurat');
  const locale = useLocale();
  const { snapshot } = useBullion();

  const activeMuhurat = muhurat ?? snapshot?.nextMuhurat ?? getNextAuspiciousMuhurat();
  const effectiveDuty = dutyPct ?? snapshot?.spot.dutyPct ?? 0.15;
  const isAkshaya = activeMuhurat.slug.includes('akshaya');

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Auspicious Muhurat Card */}
      <div className="rounded-2xl bg-gradient-to-br from-maroon-900 via-maroon-900 to-maroon-950 text-ivory-50 p-5 border border-gold-500/40 shadow-sm flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-gold-500/20 border border-gold-300/40 flex items-center justify-center shrink-0">
          <CalendarHeart className="w-5 h-5 text-gold-300" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gold-300">
              <Sparkles className="w-3.5 h-3.5" />
              {t('nextMuhurat')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-maroon-950 text-xs font-bold tabular-inr">
              {activeMuhurat.daysRemaining === 0
                ? t('today')
                : t('daysLeft', { days: activeMuhurat.daysRemaining })}
            </span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-gold-100 mt-1">
            {locale === 'hi' ? activeMuhurat.nameHi : activeMuhurat.nameEn}
          </h3>
          <p className="text-xs text-ivory-200/85 mt-1 leading-relaxed">
            {isAkshaya ? t('akshayaNote') : t('dhanterasNote')} ({activeMuhurat.date})
          </p>
        </div>
      </div>

      {/* India 15% Import Duty Context Card */}
      <div className="rounded-2xl bg-ivory-100 border border-gold-300/80 p-5 shadow-sm flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-saffron-600/15 border border-saffron-600/30 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5 text-saffron-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-maroon-700">
              {t('dutyTitle')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-maroon-900 text-gold-100 text-xs font-bold font-mono">
              {Math.round(effectiveDuty * 100)}% ({t('dutyRate')})
            </span>
          </div>
          <p className="text-xs sm:text-sm text-maroon-950 mt-2 leading-relaxed">
            {t('dutyBreakdown')}
          </p>
        </div>
      </div>
    </section>
  );
}
