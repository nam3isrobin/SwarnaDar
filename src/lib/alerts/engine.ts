import { and, eq } from 'drizzle-orm';
import { ensureDbReady } from '@/db';
import { priceAlerts } from '@/db/schema';
import { PURITY_FACTORS, SILVER_PURITY_FACTORS } from '@/lib/pricing/constants';
import {
  convertPerGramToUnit,
  deriveKaratPerGram,
  deriveSilverPerGram,
  formatINR,
} from '@/lib/pricing/units';
import type {
  BullionRatesSnapshot,
  GoldPurity,
  PriceAlertRecord,
  SilverPurity,
  WeightUnit,
} from '@/lib/types';

export function computeAlertCurrentPriceInr(
  alert: Pick<PriceAlertRecord, 'metal' | 'citySlug' | 'purity' | 'unit'>,
  snapshot: BullionRatesSnapshot
): number {
  const cityRow =
    snapshot.allCities.find((c) => c.slug === alert.citySlug) ?? snapshot.cityRate;

  let perGram = 0;
  if (alert.metal === 'XAU') {
    const purity = (
      alert.purity in PURITY_FACTORS ? alert.purity : '24K_999'
    ) as GoldPurity;
    perGram = deriveKaratPerGram(cityRow.gold24kPerGram, purity);
  } else {
    const purity = (
      alert.purity in SILVER_PURITY_FACTORS ? alert.purity : '999'
    ) as SilverPurity;
    perGram = deriveSilverPerGram(cityRow.silver999PerGram, purity);
  }

  return Math.round(convertPerGramToUnit(perGram, alert.unit as WeightUnit) * 100) / 100;
}

async function dispatchWebhookNotification(
  alert: PriceAlertRecord,
  currentInr: number,
  fetchImpl: typeof fetch
): Promise<void> {
  if (alert.webhookType === 'none' || !alert.webhookTarget) return;

  const metalLabel = alert.metal === 'XAU' ? 'Gold' : 'Silver';
  const dirLabel = alert.direction === 'above' ? 'rose above' : 'dropped below';
  const message = `SwarnaDar Alert: ${metalLabel} (${alert.purity}, ${alert.unit}) in ${alert.citySlug} ${dirLabel} ${formatINR(alert.targetInr)}. Current rate: ${formatINR(currentInr)}.`;

  if (alert.webhookType === 'telegram' && process.env.TELEGRAM_BOT_TOKEN) {
    try {
      await fetchImpl(
        `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: alert.webhookTarget,
            text: message,
          }),
        }
      );
    } catch {
      // Ignore webhook delivery failures
    }
  } else if (alert.webhookType === 'email' && process.env.RESEND_API_KEY) {
    try {
      await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: 'SwarnaDar Alerts <alerts@swarnadar.in>',
          to: [alert.webhookTarget],
          subject: `SwarnaDar Price Alert: ${metalLabel} ${formatINR(currentInr)}`,
          text: message,
        }),
      });
    } catch {
      // Ignore webhook delivery failures
    }
  }
}

export async function evaluatePriceAlerts(
  snapshot: BullionRatesSnapshot,
  options?: { clientToken?: string; fetchImpl?: typeof fetch }
): Promise<{ checkedCount: number; triggered: PriceAlertRecord[] }> {
  const db = await ensureDbReady();
  const now = Date.now();
  const fetchImpl = options?.fetchImpl ?? fetch;

  const whereClause = options?.clientToken
    ? and(eq(priceAlerts.status, 'active'), eq(priceAlerts.clientToken, options.clientToken))
    : eq(priceAlerts.status, 'active');

  const activeRows = await db.select().from(priceAlerts).where(whereClause);
  const triggered: PriceAlertRecord[] = [];

  for (const row of activeRows) {
    const record: PriceAlertRecord = {
      id: row.id,
      clientToken: row.clientToken,
      metal: row.metal === 'XAG' ? 'XAG' : 'XAU',
      citySlug: row.citySlug,
      purity: row.purity,
      unit: row.unit as WeightUnit,
      direction: row.direction === 'below' ? 'below' : 'above',
      targetInr: row.targetInr,
      webhookType:
        row.webhookType === 'telegram' || row.webhookType === 'email'
          ? row.webhookType
          : 'none',
      webhookTarget: row.webhookTarget,
      status:
        row.status === 'triggered' || row.status === 'paused' ? row.status : 'active',
      lastCheckedAt: row.lastCheckedAt,
      triggeredAt: row.triggeredAt,
      createdAt: row.createdAt,
    };

    const currentInr = computeAlertCurrentPriceInr(record, snapshot);
    const hit =
      record.direction === 'above'
        ? currentInr >= record.targetInr
        : currentInr <= record.targetInr;

    if (hit) {
      await db
        .update(priceAlerts)
        .set({
          status: 'triggered',
          lastCheckedAt: now,
          triggeredAt: now,
        })
        .where(eq(priceAlerts.id, record.id));

      const updated: PriceAlertRecord = {
        ...record,
        status: 'triggered',
        lastCheckedAt: now,
        triggeredAt: now,
      };
      triggered.push(updated);
      await dispatchWebhookNotification(updated, currentInr, fetchImpl);
    } else {
      await db
        .update(priceAlerts)
        .set({ lastCheckedAt: now })
        .where(eq(priceAlerts.id, record.id));
    }
  }

  return {
    checkedCount: activeRows.length,
    triggered,
  };
}
