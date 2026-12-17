'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getCityBySlug } from '@/lib/pricing/constants';
import type { BullionRatesSnapshot, WeightUnit } from '@/lib/types';

interface BullionContextValue {
  citySlug: string;
  setCitySlug: (slug: string) => void;
  unit: WeightUnit;
  setUnit: (unit: WeightUnit) => void;
  snapshot: BullionRatesSnapshot | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refreshRates: (slug?: string, forceRefresh?: boolean) => Promise<void>;
  clientToken: string;
}

const BullionContext = createContext<BullionContextValue | null>(null);

const PREFS_KEY = 'swarnadar_prefs_v1';
const TOKEN_KEY = 'swarnadar_client_token_v1';
const RATES_TIMEOUT_MS = 12_000;
const AUTO_REFRESH_INTERVAL_MS = 60_000;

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
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [clientToken, setClientToken] = useState<string>('');
  const requestIdRef = useRef<number>(0);
  const activeControllerRef = useRef<AbortController | null>(null);
  const snapshotRef = useRef<BullionRatesSnapshot | null>(null);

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
    async (slugOverride?: string, forceRefresh?: boolean) => {
      const targetSlug = slugOverride ?? citySlug;
      const requestId = ++requestIdRef.current;

      // Cancel any superseded in-flight request so stale responses never win.
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, RATES_TIMEOUT_MS);

      if (snapshotRef.current !== null) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const url = `/api/rates?city=${encodeURIComponent(targetSlug)}${
          forceRefresh ? '&refresh=true' : ''
        }`;
        const res = await fetch(url, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Failed to fetch rates (HTTP ${res.status})`);
        }
        const data = (await res.json()) as BullionRatesSnapshot;
        if (requestId === requestIdRef.current) {
          snapshotRef.current = data;
          setSnapshot(data);
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        const message = timedOut
          ? 'Live rates request timed out'
          : err instanceof Error
            ? err.message
            : 'Failed to load live rates';
        setError(message);
      } finally {
        clearTimeout(timeoutId);
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [citySlug]
  );

  useEffect(() => {
    void refreshRates(citySlug);
  }, [citySlug, refreshRates]);

  // Poll every 60s when the tab is visible; refresh on return if >= 60s has elapsed.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      void refreshRates(citySlug);
    }, AUTO_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.hidden) return;
      const currentSnapshot = snapshotRef.current;
      if (
        !currentSnapshot ||
        Date.now() - currentSnapshot.fetchedAt >= AUTO_REFRESH_INTERVAL_MS
      ) {
        void refreshRates(citySlug);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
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
        refreshing,
        error,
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
