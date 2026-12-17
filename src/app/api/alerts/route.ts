import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDbReady } from '@/db';
import { priceAlerts } from '@/db/schema';
import { isValidCitySlug } from '@/lib/pricing/constants';

function resolveClientToken(request: NextRequest): string {
  return (
    request.headers.get('x-client-token')?.trim() ||
    request.cookies.get('swarnadar_client_token')?.value?.trim() ||
    'anonymous'
  );
}

const createAlertSchema = z.object({
  metal: z.enum(['XAU', 'XAG']),
  citySlug: z
    .string()
    .trim()
    .toLowerCase()
    .refine((val) => isValidCitySlug(val), { message: 'Invalid citySlug' }),
  purity: z.string().trim().min(2).max(16),
  unit: z.enum(['1g', '10g', '8g', 'tola', '1kg']),
  direction: z.enum(['above', 'below']),
  targetInr: z.number().positive(),
  webhookType: z.enum(['none', 'telegram', 'email']).optional().default('none'),
  webhookTarget: z.string().trim().max(200).nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const db = await ensureDbReady();
    const clientToken = resolveClientToken(request);

    const rows = await db
      .select()
      .from(priceAlerts)
      .where(eq(priceAlerts.clientToken, clientToken))
      .orderBy(desc(priceAlerts.createdAt));

    return NextResponse.json({ alerts: rows });
  } catch (err) {
    console.error('GET /api/alerts error:', err);
    return NextResponse.json({ error: 'Failed to load alerts' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createAlertSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid alert payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const clientToken = resolveClientToken(request);
    const now = Date.now();

    const [created] = await db
      .insert(priceAlerts)
      .values({
        clientToken,
        metal: parsed.data.metal,
        citySlug: parsed.data.citySlug,
        purity: parsed.data.purity,
        unit: parsed.data.unit,
        direction: parsed.data.direction,
        targetInr: parsed.data.targetInr,
        webhookType: parsed.data.webhookType,
        webhookTarget: parsed.data.webhookTarget ?? null,
        status: 'active',
        createdAt: now,
      })
      .returning();

    return NextResponse.json({ alert: created }, { status: 201 });
  } catch (err) {
    console.error('POST /api/alerts error:', err);
    return NextResponse.json({ error: 'Failed to create alert' }, { status: 500 });
  }
}
