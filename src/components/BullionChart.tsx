'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AreaSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import { formatINR } from '@/lib/pricing/units';
import type {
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

interface TooltipState {
  time: string;
  value: number;
  usdPerOz: number;
  usdInr: number;
  dutyPct: number;
  event?: MarketEventMarker;
}

export function BullionChart({ initialMetal = 'XAU' }: BullionChartProps) {
  const t = useTranslations('chart');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const [metal, setMetal] = useState<MetalType>(initialMetal);
  const [range, setRange] = useState<HistoricalRange>('1Y');
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/history?metal=${metal}&range=${range}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: HistoryResponse | null) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [metal, range]);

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
    const pointMap = new Map<string, HistoricalPoint>();
    for (const pt of sortedPoints) {
      pointMap.set(pt.time, pt);
    }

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
      markers.push({
        time: matched.time as Time,
        position: 'aboveBar',
        color: ev.category === 'policy' ? '#581124' : '#D97706',
        shape: ev.category === 'policy' ? 'square' : 'circle',
        text: locale === 'hi' ? ev.titleHi : ev.titleEn,
      });
    }

    markers.sort((a, b) => String(a.time).localeCompare(String(b.time)));
    if (markers.length > 0) {
      createSeriesMarkers(series, markers);
    }

    chart.timeScale().fitContent();

    const latest = sortedPoints[sortedPoints.length - 1];
    setTooltip({
      time: latest.time,
      value: latest.value,
      usdPerOz: latest.usdPerOz,
      usdInr: latest.usdInr,
      dutyPct: latest.dutyPct,
      event: eventByPointTime.get(latest.time),
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setTooltip({
          time: latest.time,
          value: latest.value,
          usdPerOz: latest.usdPerOz,
          usdInr: latest.usdInr,
          dutyPct: latest.dutyPct,
          event: eventByPointTime.get(latest.time),
        });
        return;
      }
      const key = String(param.time);
      const pt = pointMap.get(key);
      if (pt) {
        setTooltip({
          time: pt.time,
          value: pt.value,
          usdPerOz: pt.usdPerOz,
          usdInr: pt.usdInr,
          dutyPct: pt.dutyPct,
          event: eventByPointTime.get(pt.time),
        });
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [data, metal, locale]);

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
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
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
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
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
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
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
        {!loading && (!data || data.points.length === 0) && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-maroon-700">
            {t('empty')}
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </section>
  );
}
