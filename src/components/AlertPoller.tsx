'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BellRing, X } from 'lucide-react';
import { formatINR } from '@/lib/pricing/units';
import { useBullion } from '@/components/BullionContext';
import type { PriceAlertRecord } from '@/lib/types';

export function AlertPoller() {
  const t = useTranslations('alerts');
  const { clientToken } = useBullion();
  const [triggeredAlerts, setTriggeredAlerts] = useState<PriceAlertRecord[]>([]);

  useEffect(() => {
    if (!clientToken || clientToken === 'ssr') return;

    let cancelled = false;

    async function checkAlerts() {
      try {
        const res = await fetch('/api/alerts/check', {
          method: 'POST',
          headers: {
            'x-client-token': clientToken,
          },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { triggered?: PriceAlertRecord[] };
        if (cancelled || !data.triggered || data.triggered.length === 0) return;

        setTriggeredAlerts((prev) => {
          const seen = new Set(prev.map((a) => a.id));
          const fresh = data.triggered!.filter((a) => !seen.has(a.id));
          if (fresh.length > 0 && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            for (const alert of fresh) {
              new Notification(`SwarnaDar: ${t('triggeredToast')}`, {
                body: `${alert.metal} (${alert.purity}) ${alert.direction === 'below' ? '≤' : '≥'} ${formatINR(alert.targetInr)} in ${alert.citySlug}`,
              });
            }
          }
          return [...prev, ...fresh];
        });
      } catch {
        // ignore polling errors
      }
    }

    void checkAlerts();
    const timer = window.setInterval(checkAlerts, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [clientToken, t]);

  if (triggeredAlerts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0">
      {triggeredAlerts.map((alert) => (
        <div
          key={alert.id}
          className="bg-maroon-900 text-ivory-50 border border-gold-500 rounded-xl p-4 shadow-2xl flex items-start gap-3"
        >
          <BellRing className="w-5 h-5 text-gold-300 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gold-100">{t('triggeredToast')}</p>
            <p className="text-xs text-ivory-100/90 mt-0.5">
              {alert.metal === 'XAU' ? 'Gold' : 'Silver'} ({alert.purity}) • {alert.citySlug} •{' '}
              <span className="font-mono font-semibold tabular-inr">
                {alert.direction === 'below' ? '≤' : '≥'} {formatINR(alert.targetInr)} / {alert.unit}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setTriggeredAlerts((prev) => prev.filter((item) => item.id !== alert.id))
            }
            aria-label={t('dismiss')}
            className="text-gold-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
