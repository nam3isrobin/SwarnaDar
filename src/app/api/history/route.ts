import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isValidCitySlug } from '@/lib/pricing/constants';
import { getHistoricalRates } from '@/lib/providers/history';

const historyQuerySchema = z.object({
  metal: z.enum(['XAU', 'XAG']).optional().default('XAU'),
  range: z.enum(['1W', '1M', '3M', '1Y', '5Y']).optional().default('1Y'),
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
    const parsed = historyQuerySchema.safeParse({
      metal: searchParams.get('metal')?.toUpperCase() ?? undefined,
      range: searchParams.get('range')?.toUpperCase() ?? undefined,
      city: searchParams.get('city') ?? undefined,
      refresh: searchParams.get('refresh')?.toLowerCase() ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid history query parameters', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const forceRefresh = parsed.data.refresh === 'true' || parsed.data.refresh === '1';
    const data = await getHistoricalRates(parsed.data.metal, parsed.data.range, {
      forceRefresh,
      citySlug: parsed.data.city,
    });
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('GET /api/history error:', err);
    return NextResponse.json(
      { error: 'Failed to fetch historical rates' },
      { status: 500 }
    );
  }
}
