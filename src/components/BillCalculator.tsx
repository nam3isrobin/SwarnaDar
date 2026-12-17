'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Copy, RotateCcw, Scale } from 'lucide-react';
import { calculateJewelleryBill } from '@/lib/pricing/calculator';
import { DEFAULT_HALLMARK_FEE_INR, INDIAN_CITIES } from '@/lib/pricing/constants';
import { formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';
import type { GoldPurity } from '@/lib/types';

const PURITIES: GoldPurity[] = ['24K_999', '24K_995', '22K', '20K', '18K', '14K'];

export function BillCalculator({
  defaultCitySlug,
  hideHeader = false,
}: {
  defaultCitySlug?: string;
  hideHeader?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { snapshot, citySlug: contextCitySlug } = useBullion();

  const [selectedCity, setSelectedCity] = useState<string>(
    defaultCitySlug ?? contextCitySlug ?? 'mumbai'
  );
  const [purity, setPurity] = useState<GoldPurity>('22K');
  const [grossWeight, setGrossWeight] = useState<string>('10');
  const [stoneWeight, setStoneWeight] = useState<string>('0');
  const [makingType, setMakingType] = useState<'percent' | 'per_gram' | 'flat'>('percent');
  const [makingValue, setMakingValue] = useState<string>('12');
  const [wastagePct, setWastagePct] = useState<string>('0');
  const [hallmarkFee, setHallmarkFee] = useState<string>(String(DEFAULT_HALLMARK_FEE_INR));

  const [enableOldGold, setEnableOldGold] = useState<boolean>(false);
  const [oldGoldWeight, setOldGoldWeight] = useState<string>('0');
  const [oldGoldPurity, setOldGoldPurity] = useState<GoldPurity>('22K');
  const [oldGoldLossPct, setOldGoldLossPct] = useState<string>('2');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (defaultCitySlug) {
      setSelectedCity(defaultCitySlug);
    } else if (contextCitySlug) {
      setSelectedCity(contextCitySlug);
    }
  }, [defaultCitySlug, contextCitySlug]);

  const cityRow = useMemo(() => {
    return snapshot?.allCities.find((c) => c.slug === selectedCity) ?? snapshot?.cityRate;
  }, [snapshot, selectedCity]);

  const rate24kPerGram = cityRow?.gold24kPerGram ?? snapshot?.gold.perGram24k999 ?? 12775;

  const breakdown = useMemo(() => {
    return calculateJewelleryBill({
      weightGrams: Number(grossWeight) || 0,
      purity,
      rate24kPerGram,
      makingChargeType: makingType,
      makingChargeValue: Number(makingValue) || 0,
      wastagePct: Number(wastagePct) || 0,
      stoneWeightGrams: Number(stoneWeight) || 0,
      hallmarkingFeeInr: Number(hallmarkFee) || 0,
      oldGoldWeightGrams: enableOldGold ? Number(oldGoldWeight) || 0 : 0,
      oldGoldPurity,
      oldGoldMeltingLossPct: Number(oldGoldLossPct) || 0,
    });
  }, [
    grossWeight,
    purity,
    rate24kPerGram,
    makingType,
    makingValue,
    wastagePct,
    stoneWeight,
    hallmarkFee,
    enableOldGold,
    oldGoldWeight,
    oldGoldPurity,
    oldGoldLossPct,
  ]);

  function handleReset() {
    setPurity('22K');
    setGrossWeight('10');
    setStoneWeight('0');
    setMakingType('percent');
    setMakingValue('12');
    setWastagePct('0');
    setHallmarkFee(String(DEFAULT_HALLMARK_FEE_INR));
    setEnableOldGold(false);
    setOldGoldWeight('0');
    setOldGoldPurity('22K');
    setOldGoldLossPct('2');
  }

  async function handleCopyWhatsapp() {
    const cityMeta = INDIAN_CITIES.find((c) => c.slug === selectedCity) ?? INDIAN_CITIES[0];
    const cityName = locale === 'hi' ? cityMeta.nameHi : cityMeta.nameEn;
    const lines = [
      `*SwarnaDar Jewellery Estimate (${cityName})*`,
      `Purity: ${purity} | Net Gold: ${breakdown.netGoldWeightGrams}g @ ${formatINR(breakdown.effectiveRatePerGram)}/g`,
      `Base Gold Value: ${formatINR(breakdown.baseMetalValue)}`,
      `Making Charges: ${formatINR(breakdown.makingCharges)}`,
      breakdown.wastageValue > 0 ? `Wastage: ${formatINR(breakdown.wastageValue)}` : null,
      `BIS Hallmarking: ${formatINR(breakdown.hallmarkingFee)}`,
      `GST (3%): ${formatINR(breakdown.gstAmount)}`,
      `Gross Total: ${formatINR(breakdown.grossTotal)}`,
      enableOldGold && breakdown.oldGoldNetCredit > 0
        ? `Old Gold Credit: -${formatINR(breakdown.oldGoldNetCredit)}`
        : null,
      `*Final Payable: ${formatINR(breakdown.finalPayable)}*`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Inputs */}
      <div className="lg:col-span-7 bg-ivory-50 border border-gold-300/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className={`flex items-start gap-3 ${hideHeader ? 'justify-end' : 'justify-between'}`}>
          {!hideHeader && (
            <div>
              <h2 className="font-display text-2xl font-bold text-maroon-950">
                {t('calculator.title')}
              </h2>
              <p className="text-xs sm:text-sm text-maroon-700/80 mt-0.5">
                {t('calculator.subtitle')}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-ivory-200 text-xs font-semibold text-maroon-900 hover:bg-ivory-100 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('calculator.reset')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* City */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.city')}
            </label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm text-maroon-950 focus:outline-none focus:border-gold-500"
            >
              {INDIAN_CITIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {locale === 'hi' ? c.nameHi : c.nameEn}
                </option>
              ))}
            </select>
          </div>

          {/* Purity */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.purity')}
            </label>
            <select
              value={purity}
              onChange={(e) => setPurity(e.target.value as GoldPurity)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm text-maroon-950 focus:outline-none focus:border-gold-500"
            >
              {PURITIES.map((p) => (
                <option key={p} value={p}>
                  {t(`purities.${p}`)}
                </option>
              ))}
            </select>
          </div>

          {/* Gross Weight */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.grossWeight')}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={grossWeight}
              onChange={(e) => setGrossWeight(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>

          {/* Stone Weight */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.stoneWeight')}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={stoneWeight}
              onChange={(e) => setStoneWeight(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>

          {/* Making Charge Type */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.makingType')}
            </label>
            <select
              value={makingType}
              onChange={(e) =>
                setMakingType(e.target.value as 'percent' | 'per_gram' | 'flat')
              }
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm text-maroon-950 focus:outline-none focus:border-gold-500"
            >
              <option value="percent">{t('calculator.makingPercent')}</option>
              <option value="per_gram">{t('calculator.makingPerGram')}</option>
              <option value="flat">{t('calculator.makingFlat')}</option>
            </select>
          </div>

          {/* Making Value */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.makingValue')}
            </label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={makingValue}
              onChange={(e) => setMakingValue(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>

          {/* Wastage % */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.wastagePct')}
            </label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={wastagePct}
              onChange={(e) => setWastagePct(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>

          {/* BIS Hallmarking Fee */}
          <div>
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('calculator.hallmarkFee')}
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={hallmarkFee}
              onChange={(e) => setHallmarkFee(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr text-maroon-950 focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>

        {/* Old-Gold Exchange Section */}
        <div className="pt-4 border-t border-ivory-200">
          <label className="inline-flex items-center gap-3 min-h-[44px] py-1.5 pr-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enableOldGold}
              onChange={(e) => setEnableOldGold(e.target.checked)}
              className="w-5 h-5 accent-maroon-900 rounded shrink-0"
            />
            <span className="text-sm font-semibold text-maroon-950">
              {t('calculator.enableOldGold')}
            </span>
          </label>

          {enableOldGold && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 p-4 rounded-xl bg-ivory-100 border border-ivory-200">
              <div>
                <label className="block text-xs font-semibold text-maroon-900 mb-1">
                  {t('calculator.oldGoldWeight')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={oldGoldWeight}
                  onChange={(e) => setOldGoldWeight(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-maroon-900 mb-1">
                  {t('calculator.oldGoldPurity')}
                </label>
                <select
                  value={oldGoldPurity}
                  onChange={(e) => setOldGoldPurity(e.target.value as GoldPurity)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
                >
                  {PURITIES.map((p) => (
                    <option key={p} value={p}>
                      {t(`purities.${p}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-maroon-900 mb-1">
                  {t('calculator.oldGoldDeductionPct')}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={oldGoldLossPct}
                  onChange={(e) => setOldGoldLossPct(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Zaveri Bill Summary */}
      <div className="lg:col-span-5 bg-maroon-950 text-ivory-50 border border-gold-500/50 rounded-2xl p-6 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between border-b border-gold-500/30 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-gold-300" />
              <h3 className="font-display text-xl font-bold text-gold-100">
                {t('calculator.billSummary')}
              </h3>
            </div>
            <span className="text-xs font-mono text-gold-300">
              {breakdown.netGoldWeightGrams}g • {purity}
            </span>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ivory-200/80">
                {t('calculator.baseGoldValue')} ({formatINR(breakdown.effectiveRatePerGram)}/g)
              </dt>
              <dd className="font-mono tabular-inr font-medium">
                {formatINR(breakdown.baseMetalValue)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ivory-200/80">{t('calculator.makingCharges')}</dt>
              <dd className="font-mono tabular-inr font-medium">
                {formatINR(breakdown.makingCharges)}
              </dd>
            </div>
            {breakdown.wastageValue > 0 && (
              <div className="flex justify-between">
                <dt className="text-ivory-200/80">{t('calculator.wastageCharges')}</dt>
                <dd className="font-mono tabular-inr font-medium">
                  {formatINR(breakdown.wastageValue)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ivory-200/80">{t('calculator.hallmarking')}</dt>
              <dd className="font-mono tabular-inr font-medium">
                {formatINR(breakdown.hallmarkingFee)}
              </dd>
            </div>

            <div className="border-t border-maroon-700/60 pt-2.5 flex justify-between">
              <dt className="text-ivory-100 font-medium">{t('calculator.subtotal')}</dt>
              <dd className="font-mono tabular-inr font-semibold">
                {formatINR(breakdown.subtotalBeforeTax)}
              </dd>
            </div>
            <div className="flex justify-between text-gold-300">
              <dt>{t('calculator.gst')}</dt>
              <dd className="font-mono tabular-inr font-semibold">
                {formatINR(breakdown.gstAmount)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-maroon-700/60 pt-2.5">
              <dt className="text-ivory-100 font-semibold">{t('calculator.grossTotal')}</dt>
              <dd className="font-mono tabular-inr font-bold">
                {formatINR(breakdown.grossTotal)}
              </dd>
            </div>

            {enableOldGold && breakdown.oldGoldNetCredit > 0 && (
              <div className="flex justify-between text-emerald-400">
                <dt>{t('calculator.oldGoldCredit')}</dt>
                <dd className="font-mono tabular-inr font-semibold">
                  − {formatINR(breakdown.oldGoldNetCredit)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="mt-6 pt-4 border-t border-gold-500/40">
          <div className="flex items-baseline justify-between mb-4">
            <span className="text-sm uppercase tracking-wider text-gold-300 font-semibold">
              {t('calculator.finalPayable')}
            </span>
            <span className="font-mono text-2xl sm:text-3xl font-bold tabular-inr text-gold-100">
              {formatINR(breakdown.finalPayable)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyWhatsapp}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gold-500 hover:bg-gold-300 text-maroon-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? t('calculator.copied') : t('calculator.copyWhatsapp')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
