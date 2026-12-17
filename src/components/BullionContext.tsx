'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getCityBySlug } from '@/lib/pricing/constants';
import type { BullionRatesSnapshot, WeightUnit } from '@/lib/types';

interface BullionContextValue {
  citySlug: string;
  setCitySlug: (slug: string) => void;
  unit: WeightUnit;
  setUnit: (unit: WeightUnit) => void;
  snapshot: BullionRatesSnapshot | null;
  loading: boolean;
  refreshRates: (slug?: string) => Promise<void>;
  clientToken: string;
}

const BullionContext = createContext<BullionContextValue | null>(null);

const PREFS_KEY = 'swarnadar_prefs_v1';
const TOKEN_KEY = 'swarnadar_client_token_v1';

function getOrCreateClientToken(): string {
  if (typeof window === 'undefined') return 'ssr';
  let token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function BullionProvider({ children }: { children: React.ReactNode }) {
  const [citySlug, setCitySlugState] = useState<string>('mumbai');
  const [unit, setUnitState] = useState<WeightUnit>('10g');
  const [snapshot, setSnapshot] = useState<BullionRatesSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [clientToken, setClientToken] = useState<string>('');

  useEffect(() => {
    setClientToken(getOrCreateClientToken());
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { citySlug?: string; unit?: WeightUnit };
        if (parsed.citySlug) {
          setCitySlugState(getCityBySlug(parsed.citySlug).slug);
        }
        if (parsed.unit && ['1g', '10g', '8g', 'tola', '1kg'].includes(parsed.unit)) {
          setUnitState(parsed.unit);
        }
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  const persistPrefs = useCallback((nextCity: string, nextUnit: WeightUnit) => {
    try {
      window.localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ citySlug: nextCity, unit: nextUnit })
      );
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshRates = useCallback(
    async (slugOverride?: string) => {
      const targetSlug = slugOverride ?? citySlug;
      setLoading(true);
      try {
        const res = await fetch(`/api/rates?city=${encodeURIComponent(targetSlug)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as BullionRatesSnapshot;
          setSnapshot(data);
        }
      } catch {
        // fail gracefully
      } finally {
        setLoading(false);
      }
    },
    [citySlug]
  );

  useEffect(() => {
    void refreshRates(citySlug);
  }, [citySlug, refreshRates]);

  const setCitySlug = useCallback(
    (slug: string) => {
      const valid = getCityBySlug(slug);
      setCitySlugState(valid.slug);
      persistPrefs(valid.slug, unit);
    },
    [unit, persistPrefs]
  );

  const setUnit = useCallback(
    (nextUnit: WeightUnit) => {
      setUnitState(nextUnit);
      persistPrefs(citySlug, nextUnit);
    },
    [citySlug, persistPrefs]
  );

  return (
    <BullionContext.Provider
      value={{
        citySlug,
        setCitySlug,
        unit,
        setUnit,
        snapshot,
        loading,
        refreshRates,
        clientToken,
      }}
    >
      {children}
    </BullionContext.Provider>
  );
}

export function useBullion() {
  const ctx = useContext(BullionContext);
  if (!ctx) {
    throw new Error('useBullion must be used inside BullionProvider');
  }
  return ctx;
}
