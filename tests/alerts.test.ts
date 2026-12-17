import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ensureDbReady, resetDbSingletonForTests } from '@/db';
import { priceAlerts } from '@/db/schema';
import { evaluatePriceAlerts } from '@/lib/alerts/engine';
import { buildBullionSnapshotFromSpot } from '@/lib/providers/bullion';

describe('Price alert evaluation engine', () => {
  beforeEach(() => {
    process.env.DATABASE_URL = 'file::memory:?cache=shared';
    resetDbSingletonForTests();
  });

  afterEach(() => {
    resetDbSingletonForTests();
  });

  it('triggers matching above/below alerts and leaves non-matching alerts active', async () => {
    const db = await ensureDbReady();
    const now = Date.now();

    const snapshot = buildBullionSnapshotFromSpot({
      spot: {
        xauUsdPerOz: 3985,
        xagUsdPerOz: 47.4,
        usdInr: 85.65,
        change24hGoldPct: 0.3,
        change24hSilverPct: 0.4,
        sourceMode: 'derived_spot',
        provider: 'test',
      },
      citySlug: 'mumbai',
      fetchedAt: now,
      expiresAt: now + 60_000,
    });

    const mumbai24k10g = snapshot.gold.per10g24k;

    await db.insert(priceAlerts).values([
      {
        clientToken: 'user-a',
        metal: 'XAU',
        citySlug: 'mumbai',
        purity: '24K_999',
        unit: '10g',
        direction: 'below',
        targetInr: mumbai24k10g + 5000, // current <= target -> should trigger
        webhookType: 'none',
        status: 'active',
        createdAt: now,
      },
      {
        clientToken: 'user-a',
        metal: 'XAU',
        citySlug: 'mumbai',
        purity: '24K_999',
        unit: '10g',
        direction: 'above',
        targetInr: mumbai24k10g + 10000, // current < target -> stays active
        webhookType: 'none',
        status: 'active',
        createdAt: now,
      },
    ]);

    const result = await evaluatePriceAlerts(snapshot, { clientToken: 'user-a' });
    expect(result.checkedCount).toBe(2);
    expect(result.triggered).toHaveLength(1);
    expect(result.triggered[0].status).toBe('triggered');
    expect(result.triggered[0].direction).toBe('below');

    // Second run should only check the remaining 1 active alert
    const secondRun = await evaluatePriceAlerts(snapshot, { clientToken: 'user-a' });
    expect(secondRun.checkedCount).toBe(1);
    expect(secondRun.triggered).toHaveLength(0);
  });
});
