'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, Search } from 'lucide-react';
import { convertPerGramToUnit, formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';
import type { CityRateRow, RegionCode, WeightUnit } from '@/lib/types';

export function CityRatesGrid({
  cities: citiesProp,
  unit: unitProp,
}: {
  cities?: CityRateRow[];
  unit?: WeightUnit;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { snapshot, unit: contextUnit } = useBullion();

  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<'all' | RegionCode>('all');

  const activeUnit = unitProp ?? contextUnit;
  const rows = citiesProp ?? snapshot?.allCities ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((city) => {
      if (region !== 'all' && city.region !== region) return false;
      if (!q) return true;
      return (
        city.nameEn.toLowerCase().includes(q) ||
        city.nameHi.includes(q) ||
        city.stateEn.toLowerCase().includes(q) ||
        city.stateHi.includes(q)
      );
    });
  }, [rows, query, region]);

  const unitLabel = t(`units.short.${activeUnit}`);

  return (
    <section className="bg-ivory-50 border border-gold-300/70 rounded-2xl p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-maroon-950">
            {t('cities.title')}
          </h2>
          <p className="text-xs sm:text-sm text-maroon-700/80 mt-0.5">
            {t('cities.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Region Filter */}
          <div className="flex items-center bg-ivory-100 border border-ivory-200 rounded-lg p-0.5">
            {(['all', 'north', 'west', 'south', 'east'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  region === r
                    ? 'bg-maroon-900 text-gold-100'
                    : 'text-maroon-900 hover:bg-ivory-200/50'
                }`}
              >
                {t(`cities.${r}`)}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-maroon-700 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('cities.searchPlaceholder')}
              className="pl-8 pr-3 py-1.5 text-xs sm:text-sm rounded-lg border border-ivory-200 bg-white text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-maroon-700 py-8 text-center">{t('cities.noResults')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gold-300/60 text-[11px] uppercase tracking-wider text-maroon-700">
                <th className="py-2.5 px-3">{t('cities.cityCol')}</th>
                <th className="py-2.5 px-3 text-right">
                  {t('cities.gold24kCol')} ({unitLabel})
                </th>
                <th className="py-2.5 px-3 text-right">
                  {t('cities.gold22kCol')} ({unitLabel})
                </th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                  {t('cities.gold18kCol')} ({unitLabel})
                </th>
                <th className="py-2.5 px-3 text-right hidden md:table-cell">
                  {t('cities.silverCol')}
                </th>
                <th className="py-2.5 px-3 text-right">{t('cities.viewCity')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 text-sm">
              {filtered.map((city) => {
                const g24 = convertPerGramToUnit(city.gold24kPerGram, activeUnit);
                const g22 = convertPerGramToUnit(city.gold22kPerGram, activeUnit);
                const g18 = convertPerGramToUnit(city.gold18kPerGram, activeUnit);
                return (
                  <tr
                    key={city.slug}
                    className="hover:bg-ivory-100/80 transition-colors group"
                  >
                    <td className="py-3 px-3">
                      <Link
                        href={`/city/${city.slug}`}
                        className="font-semibold text-maroon-950 group-hover:text-maroon-900"
                      >
                        {locale === 'hi' ? city.nameHi : city.nameEn}
                      </Link>
                      <div className="text-xs text-maroon-700/75">
                        {locale === 'hi' ? city.stateHi : city.stateEn}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-inr text-maroon-950">
                      {formatINR(g24)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-inr text-gold-600">
                      {formatINR(g22)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-inr text-maroon-900 hidden sm:table-cell">
                      {formatINR(g18)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-inr text-slate-700 hidden md:table-cell">
                      {formatINR(city.silver999PerKg)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        href={`/city/${city.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-900 hover:text-gold-600"
                      >
                        <span>{t('cities.viewCity')}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
