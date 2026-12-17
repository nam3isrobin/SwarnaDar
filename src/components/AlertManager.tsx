'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Bell, BellRing, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { INDIAN_CITIES } from '@/lib/pricing/constants';
import { formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';
import type { MetalType, PriceAlertRecord, WeightUnit } from '@/lib/types';

export function AlertManager() {
  const t = useTranslations('alerts');
  const locale = useLocale();
  const { clientToken, citySlug } = useBullion();

  const [alerts, setAlerts] = useState<PriceAlertRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('default');

  const [metal, setMetal] = useState<MetalType>('XAU');
  const [alertCity, setAlertCity] = useState<string>(citySlug);
  const [purity, setPurity] = useState<string>('24K_999');
  const [unit, setUnit] = useState<WeightUnit>('10g');
  const [direction, setDirection] = useState<'below' | 'above'>('below');
  const [targetInr, setTargetInr] = useState<string>('125000');
  const [webhookType, setWebhookType] = useState<'none' | 'telegram' | 'email'>('none');
  const [webhookTarget, setWebhookTarget] = useState<string>('');

  useEffect(() => {
    setAlertCity(citySlug);
  }, [citySlug]);

  useEffect(() => {
    if (typeof Notification === 'undefined') {
      setNotifPerm('unsupported');
    } else {
      setNotifPerm(Notification.permission);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    if (!clientToken || clientToken === 'ssr') return;
    setLoading(true);
    try {
      const res = await fetch('/api/alerts', {
        headers: { 'x-client-token': clientToken },
      });
      if (res.ok) {
        const data = (await res.json()) as { alerts?: PriceAlertRecord[] };
        setAlerts(data.alerts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [clientToken]);

  useEffect(() => {
    void fetchAlerts();
  }, [fetchAlerts]);

  async function handleRequestPush() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  }

  async function handleCreateAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!clientToken || clientToken === 'ssr') return;
    const res = await fetch('/api/alerts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-token': clientToken,
      },
      body: JSON.stringify({
        metal,
        citySlug: alertCity,
        purity,
        unit,
        direction,
        targetInr: Number(targetInr) || 0,
        webhookType,
        webhookTarget: webhookType === 'none' ? null : webhookTarget.trim() || null,
      }),
    });
    if (res.ok) {
      await fetchAlerts();
    }
  }

  async function handleDeleteAlert(id: number) {
    if (!clientToken) return;
    await fetch(`/api/alerts/${id}`, {
      method: 'DELETE',
      headers: { 'x-client-token': clientToken },
    });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleCheckNow() {
    if (!clientToken) return;
    await fetch('/api/alerts/check', {
      method: 'POST',
      headers: { 'x-client-token': clientToken },
    });
    await fetchAlerts();
  }

  return (
    <section className="bg-ivory-50 border border-gold-300/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-maroon-950">{t('title')}</h2>
          <p className="text-xs sm:text-sm text-maroon-700/80 mt-0.5">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={handleRequestPush}
              disabled={notifPerm === 'granted'}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border ${
                notifPerm === 'granted'
                  ? 'bg-emerald-700/10 border-emerald-700/30 text-emerald-700'
                  : 'bg-ivory-100 border-gold-300 text-maroon-950 hover:bg-gold-100'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              {notifPerm === 'granted'
                ? t('pushEnabled')
                : notifPerm === 'denied'
                  ? t('pushDenied')
                  : t('enablePush')}
            </button>
          )}
          <button
            type="button"
            onClick={handleCheckNow}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-ivory-200 bg-white text-xs font-semibold text-maroon-900 hover:bg-ivory-100"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('checkNow')}
          </button>
        </div>
      </div>

      {/* Create Alert Form */}
      <form
        onSubmit={handleCreateAlert}
        className="p-4 rounded-xl bg-ivory-100 border border-ivory-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('metal')}
          </label>
          <select
            value={metal}
            onChange={(e) => {
              const next = e.target.value as MetalType;
              setMetal(next);
              if (next === 'XAG') {
                setPurity('999');
                setUnit('1kg');
              } else {
                setPurity('24K_999');
                setUnit('10g');
              }
            }}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            <option value="XAU">{t('gold')}</option>
            <option value="XAG">{t('silver')}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('city')}
          </label>
          <select
            value={alertCity}
            onChange={(e) => setAlertCity(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            {INDIAN_CITIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {locale === 'hi' ? c.nameHi : c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('direction')}
          </label>
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as 'below' | 'above')}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            <option value="below">{t('below')}</option>
            <option value="above">{t('above')}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('targetInr')} ({unit})
          </label>
          <input
            type="number"
            min="1"
            step="1"
            required
            value={targetInr}
            onChange={(e) => setTargetInr(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm font-mono tabular-inr"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-maroon-900 mb-1">
            {t('webhookType')}
          </label>
          <select
            value={webhookType}
            onChange={(e) =>
              setWebhookType(e.target.value as 'none' | 'telegram' | 'email')
            }
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
          >
            <option value="none">{t('webhookNone')}</option>
            <option value="telegram">{t('webhookTelegram')}</option>
            <option value="email">{t('webhookEmail')}</option>
          </select>
        </div>

        {webhookType !== 'none' && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-maroon-900 mb-1">
              {t('webhookTarget')}
            </label>
            <input
              type="text"
              required
              value={webhookTarget}
              onChange={(e) => setWebhookTarget(e.target.value)}
              placeholder={webhookType === 'telegram' ? '123456789' : 'you@example.com'}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-ivory-200 bg-white text-sm"
            />
          </div>
        )}

        <div className="lg:col-span-1">
          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-maroon-900 hover:bg-maroon-700 text-gold-100 text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('saveAlert')}
          </button>
        </div>
      </form>

      {/* Alerts List */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-maroon-700">
          {t('activeAlerts')}
        </h3>
        {alerts.length === 0 ? (
          <p className="text-sm text-maroon-700 py-4 text-center">{t('noAlerts')}</p>
        ) : (
          <div className="divide-y divide-ivory-200 border border-ivory-200 rounded-xl bg-white">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-gold-600 shrink-0" />
                  <div>
                    <div className="font-semibold text-maroon-950">
                      {alert.metal === 'XAU' ? t('gold') : t('silver')} ({alert.purity}) •{' '}
                      {alert.citySlug}
                    </div>
                    <div className="text-xs text-maroon-700 font-mono tabular-inr">
                      {alert.direction === 'below' ? '≤' : '≥'} {formatINR(alert.targetInr)} /{' '}
                      {alert.unit}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      alert.status === 'triggered'
                        ? 'bg-emerald-700/15 text-emerald-700'
                        : alert.status === 'active'
                          ? 'bg-gold-100 text-gold-600'
                          : 'bg-ivory-200 text-maroon-700'
                    }`}
                  >
                    {alert.status === 'triggered'
                      ? t('statusTriggered')
                      : alert.status === 'active'
                        ? t('statusActive')
                        : t('statusPaused')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAlert(alert.id)}
                    className="text-maroon-700 hover:text-crimson-700 p-1"
                    aria-label="Delete alert"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
