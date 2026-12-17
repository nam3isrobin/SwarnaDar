'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { MapPin, Scale, Languages, ChevronDown } from 'lucide-react';
import { INDIAN_CITIES } from '@/lib/pricing/constants';
import type { WeightUnit } from '@/lib/types';
import { useBullion } from '@/components/BullionContext';

const UNIT_OPTIONS: WeightUnit[] = ['1g', '10g', '8g', 'tola'];

export function HeaderControls() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { citySlug, setCitySlug, unit, setUnit } = useBullion();
  const [isPending, startTransition] = useTransition();
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [search, setSearch] = useState('');

  const currentCity = INDIAN_CITIES.find((c) => c.slug === citySlug) ?? INDIAN_CITIES[0];

  const filteredCities = INDIAN_CITIES.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.nameEn.toLowerCase().includes(q) ||
      c.nameHi.includes(q) ||
      c.stateEn.toLowerCase().includes(q)
    );
  });

  async function toggleLocale(nextLocale: 'en' | 'hi') {
    if (nextLocale === locale) return;
    await fetch('/api/locale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: nextLocale }),
    });
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="bg-ivory-100/95 backdrop-blur-md border-b border-ivory-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* City Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setCityDropdownOpen((v) => !v)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-ivory-50 border border-gold-300/80 text-maroon-950 hover:border-gold-500 transition-colors text-sm font-medium shadow-2xs"
            aria-label={t('controls.cityLabel')}
          >
            <MapPin className="w-4 h-4 text-maroon-900 shrink-0" />
            <span className="text-xs uppercase tracking-wider text-maroon-700 hidden sm:inline">
              {t('controls.cityLabel')}:
            </span>
            <span className="font-semibold">
              {locale === 'hi' ? currentCity.nameHi : currentCity.nameEn}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-maroon-700" />
          </button>

          {cityDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setCityDropdownOpen(false)}
              />
              <div className="absolute left-0 mt-1.5 w-64 rounded-xl bg-ivory-50 border border-gold-300 shadow-xl z-50 p-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('controls.searchCity')}
                  className="w-full px-2.5 py-1.5 mb-2 text-sm rounded-lg border border-ivory-200 bg-white text-maroon-950 focus:outline-none focus:border-gold-500"
                />
                <div className="max-h-60 overflow-y-auto space-y-0.5">
                  {filteredCities.map((city) => {
                    const active = city.slug === citySlug;
                    return (
                      <button
                        key={city.slug}
                        type="button"
                        onClick={() => {
                          setCitySlug(city.slug);
                          setCityDropdownOpen(false);
                          setSearch('');
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-sm flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-maroon-900 text-ivory-50 font-semibold'
                            : 'hover:bg-ivory-100 text-maroon-950'
                        }`}
                      >
                        <span>{locale === 'hi' ? city.nameHi : city.nameEn}</span>
                        <span
                          className={`text-xs ${
                            active ? 'text-gold-300' : 'text-maroon-700/70'
                          }`}
                        >
                          {locale === 'hi' ? city.stateHi : city.stateEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Weight Unit Switcher + Language Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex items-center bg-ivory-50 border border-ivory-200 rounded-lg p-0.5"
            role="group"
            aria-label={t('controls.unitLabel')}
          >
            <Scale className="w-3.5 h-3.5 text-gold-600 mx-2 hidden sm:block" />
            {UNIT_OPTIONS.map((u) => {
              const active = unit === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                    active
                      ? 'bg-maroon-900 text-gold-100 shadow-xs'
                      : 'text-maroon-900 hover:bg-ivory-100'
                  }`}
                >
                  {t(`units.short.${u}`)}
                </button>
              );
            })}
          </div>

          {/* Bilingual EN / हिं Toggle */}
          <div
            className="flex items-center bg-ivory-50 border border-gold-300/80 rounded-lg p-0.5"
            role="group"
            aria-label={t('controls.languageLabel')}
          >
            <Languages className="w-3.5 h-3.5 text-maroon-700 mx-1.5 hidden sm:block" />
            <button
              type="button"
              disabled={isPending}
              onClick={() => toggleLocale('en')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                locale === 'en'
                  ? 'bg-gold-500 text-maroon-950 shadow-xs'
                  : 'text-maroon-900 hover:bg-ivory-100'
              }`}
            >
              {t('controls.switchToEn')}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => toggleLocale('hi')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                locale === 'hi'
                  ? 'bg-gold-500 text-maroon-950 shadow-xs'
                  : 'text-maroon-900 hover:bg-ivory-100'
              }`}
            >
              {t('controls.switchToHi')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
