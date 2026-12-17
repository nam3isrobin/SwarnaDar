'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AreaSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import { useBullion } from '@/components/BullionContext';
import { formatINR } from '@/lib/pricing/units';
import type {
  BullionRatesSnapshot,
  HistoricalPoint,
  HistoricalRange,
  HistoryResponse,
  MarketEventMarker,
  MetalType,
} from '@/lib/types';

export interface BullionChartProps {
  initialMetal?: MetalType;
  citySlug?: string;
}

const RANGES: HistoricalRange[] = ['1W', '1M', '3M', '1Y', '5Y'];
const HISTORY_TIMEOUT_MS = 12_000;

interface TooltipState {
  time: string;
  value: number;
  usdPerOz: number;
  usdInr: number;
  dutyPct: number;
  event?: MarketEventMarker;
}

function buildTodaySpotPoint(
  snap: BullionRatesSnapshot,
  metal: MetalType,
  lastExistingTime?: string
): HistoricalPoint {
  const todayIso = new Date(snap.fetchedAt || Date.now()).toISOString().slice(0, 10);
  // Guard against minor client/server clock skew so lightweight-charts never receives time < lastBarTime.
  const targetTime = lastExistingTime && lastExistingTime > todayIso ? lastExistingTime : todayIso;
  return {
    time: targetTime,
    value: metal === 'XAU' ? snap.gold.per10g24k : snap.silver.perKg999,
    usdPerOz: metal === 'XAU' ? snap.spot.xauUsdPerOz : snap.spot.xagUsdPerOz,
    usdInr: snap.spot.usdInr,
    dutyPct: snap.spot.dutyPct,
  };
}

export function BullionChart({ initialMetal = 'XAU', citySlug }: BullionChartProps) {
  const t = useTranslations('chart');
  const locale = useLocale();
  const { citySlug: contextCitySlug, snapshot } = useBullion();
  const activeCitySlug = citySlug ?? contextCitySlug;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const pointMapRef = useRef<Map<string, HistoricalPoint>>(new Map());
  const latestPointRef = useRef<HistoricalPoint | null>(null);
  const eventByPointTimeRef = useRef<Map<string, MarketEventMarker>>(new Map());
  const snapshotRef = useRef<BullionRatesSnapshot | null>(snapshot);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  const [metal, setMetal] = useState<MetalType>(initialMetal);
  const [range, setRange] = useState<HistoricalRange>('1Y');
  const [retryCount, setRetryCount] = useState<number>(0);
  const requestKey = `${metal}:${range}:${activeCitySlug}:${retryCount}`;
  const [fetchState, setFetchState] = useState<{
    key: string;
    data: HistoryResponse | null;
    error: string | null;
  }>({
    key: '',
    data: null,
    error: null,
  });
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [hoveredTooltip, setHoveredTooltip] = useState<TooltipState | null>(null);

  const loading = fetchState.key !== requestKey;
  const data = fetchState.key === requestKey ? fetchState.data : null;
  const error = fetchState.key === requestKey ? fetchState.error : null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(max-width: 639px)');
    const updateMobile = () => setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener('change', updateMobile);
    return () => mediaQuery.removeEventListener('change', updateMobile);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timedOut = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, HISTORY_TIMEOUT_MS);

    fetch(
      `/api/history?metal=${metal}&range=${range}&city=${encodeURIComponent(activeCitySlug)}`,
      {
        cache: 'no-store',
        signal: controller.signal,
      }
    )
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return (await res.json()) as HistoryResponse;
      })
      .then((json) => {
        if (!cancelled) {
          setFetchState({ key: requestKey, data: json, error: null });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchState({
            key: requestKey,
            data: null,
            error: timedOut
              ? locale === 'hi'
                ? 'चार्ट डेटा लोड होने में समय समाप्त हो गया।'
                : 'Chart request timed out. Please retry.'
              : locale === 'hi'
                ? 'ऐतिहासिक चार्ट डेटा लोड नहीं हो सका।'
                : 'Unable to load historical chart data.',
          });
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [metal, range, activeCitySlug, requestKey, locale]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !data || data.points.length === 0) return;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#FCF8F1' },
        textColor: '#581124',
        fontFamily: 'var(--font-jakarta), system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: '#E5D8C0' },
        horzLines: { color: '#E5D8C0' },
      },
      rightPriceScale: {
        borderColor: '#E5D8C0',
      },
      timeScale: {
        rightOffset: 2,
        borderColor: '#E5D8C0',
        timeVisible: false,
      },
      crosshair: {
        vertLine: { color: '#C59B27', width: 1, labelBackgroundColor: '#581124' },
        horzLine: { color: '#C59B27', width: 1, labelBackgroundColor: '#581124' },
      },
    });
    chartRef.current = chart;

    const isGold = metal === 'XAU';
    const series = chart.addSeries(AreaSeries, {
      lineColor: isGold ? '#A67C10' : '#475569',
      topColor: isGold ? 'rgba(197, 155, 39, 0.35)' : 'rgba(100, 116, 139, 0.3)',
      bottomColor: isGold ? 'rgba(197, 155, 39, 0.02)' : 'rgba(100, 116, 139, 0.02)',
      lineWidth: 2,
      priceFormat: {
        type: 'custom',
        formatter: (price: number) => formatINR(price),
      },
    });

    const sortedPoints = [...data.points].sort((a, b) => a.time.localeCompare(b.time));
    const currentSnap = snapshotRef.current;
    if (currentSnap && currentSnap.city.slug === activeCitySlug) {
      const todayPt = buildTodaySpotPoint(
        currentSnap,
        metal,
        sortedPoints[sortedPoints.length - 1]?.time
      );
      const existingIdx = sortedPoints.findIndex((pt) => pt.time === todayPt.time);
      if (existingIdx >= 0) {
        sortedPoints[existingIdx] = todayPt;
      } else {
        sortedPoints.push(todayPt);
      }
    }

    const pointMap = new Map<string, HistoricalPoint>();
    for (const pt of sortedPoints) {
      pointMap.set(pt.time, pt);
    }

    seriesRef.current = series;
    pointMapRef.current = pointMap;

    series.setData(
      sortedPoints.map((pt) => ({
        time: pt.time as Time,
        value: pt.value,
      }))
    );

    const eventByPointTime = new Map<string, MarketEventMarker>();
    const markers: SeriesMarker<Time>[] = [];
    const firstTime = sortedPoints[0].time;
    const lastTime = sortedPoints[sortedPoints.length - 1].time;

    for (const ev of data.events) {
      if (ev.eventDate < firstTime || ev.eventDate > lastTime) continue;
      // Snap eventDate to nearest existing point >= eventDate (or last point)
      const matched =
        sortedPoints.find((p) => p.time >= ev.eventDate) ?? sortedPoints[sortedPoints.length - 1];
      if (!matched) continue;
      eventByPointTime.set(matched.time, ev);
      // Omit verbose canvas marker text on mobile (<640px) to avoid right-edge clipping;
      // full event details remain visible in the crosshair readout bar.
      markers.push({
        time: matched.time as Time,
        position: 'aboveBar',
        color: ev.category === 'policy' ? '#581124' : '#D97706',
        shape: ev.category === 'policy' ? 'square' : 'circle',
        ...(isMobile ? {} : { text: locale === 'hi' ? ev.titleHi : ev.titleEn }),
      });
    }

    markers.sort((a, b) => String(a.time).localeCompare(String(b.time)));
    if (markers.length > 0) {
      createSeriesMarkers(series, markers);
    }

    eventByPointTimeRef.current = eventByPointTime;
    latestPointRef.current = sortedPoints[sortedPoints.length - 1];

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoveredTooltip(null);
        return;
      }
      const key = String(param.time);
      const pt = pointMapRef.current.get(key);
      if (pt) {
        setHoveredTooltip({
          time: pt.time,
          value: pt.value,
          usdPerOz: pt.usdPerOz,
          usdInr: pt.usdInr,
          dutyPct: pt.dutyPct,
          event: eventByPointTimeRef.current.get(pt.time),
        });
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      pointMapRef.current = new Map();
      latestPointRef.current = null;
      eventByPointTimeRef.current = new Map();
    };
  }, [data, metal, locale, isMobile, activeCitySlug]);

  // Apply 60s live snapshot updates directly onto the mounted chart series without re-fetching /api/history.
  useEffect(() => {
    if (!snapshot || snapshot.city.slug !== activeCitySlug) return;
    const series = seriesRef.current;
    if (!series || !data || data.points.length === 0) return;

    const todayPt = buildTodaySpotPoint(snapshot, metal, latestPointRef.current?.time);
    pointMapRef.current.set(todayPt.time, todayPt);
    latestPointRef.current = todayPt;
    series.update({
      time: todayPt.time as Time,
      value: todayPt.value,
    });
  }, [snapshot, activeCitySlug, metal, data]);

  const defaultTooltip = useMemo<TooltipState | null>(() => {
    if (!data || data.points.length === 0) return null;
    const sorted = [...data.points].sort((a, b) => a.time.localeCompare(b.time));
    let latest = sorted[sorted.length - 1];
    if (snapshot && snapshot.city.slug === activeCitySlug) {
      latest = buildTodaySpotPoint(snapshot, metal, latest.time);
    }
    const matchedEvent = data.events.find((ev) => {
      if (ev.eventDate < sorted[0].time || ev.eventDate > latest.time) return false;
      const snapped = sorted.find((p) => p.time >= ev.eventDate) ?? latest;
      return snapped.time === latest.time;
    });
    return {
      time: latest.time,
      value: latest.value,
      usdPerOz: latest.usdPerOz,
      usdInr: latest.usdInr,
      dutyPct: latest.dutyPct,
      event: matchedEvent,
    };
  }, [data, snapshot, activeCitySlug, metal]);

  const tooltip = hoveredTooltip ?? defaultTooltip;

  return (
    <section className="bg-ivory-50 border border-gold-300/70 rounded-2xl p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-maroon-950">{t('title')}</h2>
          <p className="text-xs sm:text-sm text-maroon-700/80 mt-0.5">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metal Switcher */}
          <div className="flex items-center bg-ivory-100 border border-ivory-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setMetal('XAU')}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                metal === 'XAU'
                  ? 'bg-maroon-900 text-gold-100'
                  : 'text-maroon-900 hover:bg-ivory-200/50'
              }`}
            >
              {t('gold')}
            </button>
            <button
              type="button"
              onClick={() => setMetal('XAG')}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                metal === 'XAG'
                  ? 'bg-maroon-900 text-gold-100'
                  : 'text-maroon-900 hover:bg-ivory-200/50'
              }`}
            >
              {t('silver')}
            </button>
          </div>

          {/* Range Switcher */}
          <div className="flex items-center bg-ivory-100 border border-ivory-200 rounded-lg p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  range === r
                    ? 'bg-gold-500 text-maroon-950'
                    : 'text-maroon-900 hover:bg-ivory-200/50'
                }`}
              >
                {t(`ranges.${r}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Crosshair Readout Bar */}
      {tooltip && (
        <div className="flex flex-wrap items-center gap-4 px-3.5 py-2 mb-3 rounded-xl bg-ivory-100 border border-ivory-200 text-xs">
          <span className="font-mono font-semibold text-maroon-900">{tooltip.time}</span>
          <span>
            {t('tooltip.inrRate')}:{' '}
            <strong className="font-mono tabular-inr text-maroon-950">
              {formatINR(tooltip.value)}
            </strong>
          </span>
          <span>
            {t('tooltip.usdSpot')}:{' '}
            <strong className="font-mono tabular-inr text-maroon-950">
              ${tooltip.usdPerOz.toFixed(1)}
            </strong>
          </span>
          <span>
            {t('tooltip.usdInr')}:{' '}
            <strong className="font-mono tabular-inr text-maroon-950">
              ₹{tooltip.usdInr.toFixed(2)}
            </strong>
          </span>
          <span>
            {t('tooltip.duty')}:{' '}
            <strong className="font-mono text-maroon-900">
              {Math.round(tooltip.dutyPct * 100)}%
            </strong>
          </span>
          {tooltip.event && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-saffron-600/15 text-saffron-600 font-semibold">
              {locale === 'hi' ? tooltip.event.titleHi : tooltip.event.titleEn}
            </span>
          )}
        </div>
      )}

      {/* Chart Container */}
      <div className="relative w-full h-[320px] sm:h-[360px]">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-ivory-50/80 z-10 text-sm text-maroon-700">
            {t('loading')}
          </div>
        )}
        {!loading && error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center bg-ivory-50/95 z-10">
            <p className="text-sm font-medium text-crimson-700">{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-maroon-900 hover:bg-maroon-700 text-gold-100 text-xs font-semibold transition-colors"
            >
              {locale === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}
            </button>
          </div>
        )}
        {!loading && !error && (!data || data.points.length === 0) && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-maroon-700">
            {t('empty')}
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </section>
  );
}
