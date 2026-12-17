import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { evaluatePriceAlerts } from '@/lib/alerts/engine';
import { isValidCitySlug } from '@/lib/pricing/constants';
import { getBullionRates } from '@/lib/providers/bullion';

const querySchema = z.object({
  city: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .default('mumbai')
    .refine((val) => isValidCitySlug(val), {
      message: 'Unsupported city slug',
    }),
  refresh: z
    .enum(['true', 'false', '1', '0'])
    .optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const parsed = querySchema.safeParse({
      city: searchParams.get('city') ?? undefined,
      refresh: searchParams.get('refresh') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const forceRefresh = parsed.data.refresh === 'true' || parsed.data.refresh === '1';
    const snapshot = await getBullionRates(parsed.data.city, { forceRefresh });

    // Non-blocking alert evaluation
    void evaluatePriceAlerts(snapshot).catch(() => {});

    return NextResponse.json(snapshot, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('GET /api/rates error:', err);
    return NextResponse.json(
      { error: 'Failed to fetch bullion rates' },
      { status: 500 }
    );
  }
}
