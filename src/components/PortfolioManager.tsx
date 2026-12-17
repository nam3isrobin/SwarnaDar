'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { calculatePortfolioValuation } from '@/lib/pricing/calculator';
import { formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';
import type { GoldPurity, MetalType, PortfolioHolding, SilverPurity } from '@/lib/types';

const STORAGE_KEY = 'swarnadar_portfolio_v1';

export function PortfolioManager({ hideHeader = false }: { hideHeader?: boolean } = {}) {
  const t = useTranslations('portfolio');
  const tPurities = useTranslations('purities');
  const { snapshot } = useBullion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [holdings, setHoldings] = useState<PortfolioHolding[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Form state
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<PortfolioHolding['category']>('coin_bar');
  const [metal, setMetal] = useState<MetalType>('XAU');
  const [purity, setPurity] = useState<GoldPurity | SilverPurity>('24K_999');
  const [weightGrams, setWeightGrams] = useState('10');
  const [buyPriceTotalInr, setBuyPriceTotalInr] = useState('120000');
  const [buyDate, setBuyDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHoldings(parsed as PortfolioHolding[]);
        }
      }
    } catch {
      // ignore invalid JSON
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
    } catch {
      // ignore storage quota
    }
  }, [holdings, hydrated]);

  const currentRates = useMemo(
    () => ({
      gold24kPerGram: snapshot?.gold.perGram24k999 ?? 12775,
      silver999PerGram: snapshot?.silver.perGram999 ?? 152,
    }),
    [snapshot]
  );

  const summary = useMemo(
    () => calculatePortfolioValuation(holdings, currentRates),
    [holdings, currentRates]
  );

  function handleAddHolding(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    const item: PortfolioHolding = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: label.trim(),
      category,
      metal,
      purity,
      weightGrams: Math.max(0, Number(weightGrams) || 0),
      buyPriceTotalInr: Math.max(0, Number(buyPriceTotalInr) || 0),
      buyDate,
    };
    setHoldings((prev) => [item, ...prev]);
    setLabel('');
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(holdings, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swarnadar-locker-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setHoldings(parsed as PortfolioHolding[]);
        }
      } catch {
        // ignore invalid file
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <section className="bg-ivory-50 border border-gold-300/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-6">
      <div className={`flex flex-wrap items-start gap-4 ${hideHeader ? 'justify-end' : 'justify-between'}`}>
        {!hideHeader && (
          <div>
            <h2 className="font-display text-2xl font-bold text-maroon-950">{t('title')}</h2>
            <p className="text-xs sm:text-sm text-maroon-700/80 mt-0.5">{t('subtitle')}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-gold-300 bg-ivory-100 text-xs font-semibold text-maroon-950 hover:bg-gold-100"
          >
            <Download className="w-3.5 h-3.5" />
            {t('exportJson')}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-gold-300 bg-ivory-100 text-xs font-semibold text-maroon-950 hover:bg-gold-100"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('importJson')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
          {holdings.length > 0 && (
            <button
              type="button"
              onClick={() => setHoldings([])}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-crimson-700/30 text-xs font-semibold text-crimson-700 hover:bg-crimson-700/10"
            >
              {t('clearAll')}
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-maroon-900 text-ivory-50">
          <div className="text-xs text-gold-300">{t('totalValue')}</div>
          <div className="font-mono text-xl font-bold tabular-inr mt-1">
            {formatINR(summary.totalCurrentValueInr)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-200">
          <div className="text-xs text-maroon-700">{t('totalInvested')}</div>
          <div className="font-mono text-xl font-bold tabular-inr text-maroon-950 mt-1">
            {formatINR(summary.totalInvestedInr)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-200">
          <div className="text-xs text-maroon-700">{t('netPnl')}</div>
          <div
            className={`font-mono text-xl font-bold tabular-inr mt-1 ${
              summary.totalUnrealizedPnlInr >= 0 ? 'text-emerald-700' : 'text-crimson-700'
            }`}
          >
            {summary.totalUnrealizedPnlInr >= 0 ? '+' : ''}
            {formatINR(summary.totalUnrealizedPnlInr)} ({summary.totalUnrealizedPnlPct}%)
          </div>
        </div>
        <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-200">
          <div className="text-xs text-maroon-700">{t('totalPureGold')}</div>
          <div className="font-mono text-xl font-bold tabular-inr text-maroon-950 mt-1">
            {summary.totalPureGoldGrams.toFixed(2)} g
          </div>
        </div>
      </div>

      {/* Add Holding Form */}
      <form
        onSubmit={handleAddHolding}
        className="p-4 rounded-xl bg-ivory-100 border border-ivory-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
      >
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('form.label')}
          </label>
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Tanishq 22K Bangle"
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('form.category')}
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PortfolioHolding['category'])}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            <option value="coin_bar">{t('categories.coin_bar')}</option>
            <option value="jewellery">{t('categories.jewellery')}</option>
            <option value="digital_gold">{t('categories.digital_gold')}</option>
            <option value="etf_sgb">{t('categories.etf_sgb')}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('form.purity')}
          </label>
          <select
            value={purity}
            onChange={(e) => {
              const val = e.target.value as GoldPurity | SilverPurity;
              setPurity(val);
              setMetal(val === '999' || val === '925' ? 'XAG' : 'XAU');
            }}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            <option value="24K_999">{tPurities('24K_999')}</option>
            <option value="22K">{tPurities('22K')}</option>
            <option value="18K">{tPurities('18K')}</option>
            <option value="999">{tPurities('silver999')}</option>
            <option value="925">{tPurities('silver925')}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('form.weightGrams')}
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('form.buyPriceTotal')}
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={buyPriceTotalInr}
            onChange={(e) => setBuyPriceTotalInr(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-maroon-900">
              {t('form.buyDate')}:
            </label>
            <input
              type="date"
              value={buyDate}
              onChange={(e) => setBuyDate(e.target.value)}
              className="min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-xs sm:text-sm font-mono"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-maroon-900 hover:bg-maroon-700 text-gold-100 text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('form.save')}
          </button>
        </div>
      </form>

      {/* Holdings List */}
      {summary.holdings.length === 0 ? (
        <p className="text-sm text-maroon-700 py-6 text-center">{t('empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gold-300/60 text-[11px] uppercase tracking-wider text-maroon-700">
                <th className="py-2 px-3">{t('form.label')}</th>
                <th className="py-2 px-3 text-right">{t('form.weightGrams')}</th>
                <th className="py-2 px-3 text-right">{t('totalInvested')}</th>
                <th className="py-2 px-3 text-right">{t('totalValue')}</th>
                <th className="py-2 px-3 text-right">{t('netPnl')}</th>
                <th className="py-2 px-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {summary.holdings.map((row) => (
                <tr key={row.holding.id}>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-maroon-950">{row.holding.label}</div>
                    <div className="text-xs text-maroon-700/75">
                      {t(`categories.${row.holding.category}`)} • {row.holding.purity} •{' '}
                      {row.holding.buyDate}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-inr">
                    {row.holding.weightGrams}g
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-inr">
                    {formatINR(row.holding.buyPriceTotalInr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-inr">
                    {formatINR(row.currentValueInr)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold tabular-inr ${
                      row.unrealizedPnlInr >= 0 ? 'text-emerald-700' : 'text-crimson-700'
                    }`}
                  >
                    {row.unrealizedPnlInr >= 0 ? '+' : ''}
                    {formatINR(row.unrealizedPnlInr)} ({row.unrealizedPnlPct}%)
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setHoldings((prev) => prev.filter((h) => h.id !== row.holding.id))
                      }
                      aria-label={t('delete')}
                      className="text-maroon-700 hover:text-crimson-700 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-maroon-700/75">{t('privacyNote')}</p>
    </section>
  );
}
