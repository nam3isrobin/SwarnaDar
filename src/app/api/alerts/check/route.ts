import { NextRequest, NextResponse } from 'next/server';
import { evaluatePriceAlerts } from '@/lib/alerts/engine';
import { getBullionRates } from '@/lib/providers/bullion';

function resolveClientToken(request: NextRequest): string | undefined {
  return (
    request.headers.get('x-client-token')?.trim() ||
    request.cookies.get('swarnadar_client_token')?.value?.trim() ||
    undefined
  );
}

export async function POST(request: NextRequest) {
  try {
    const clientToken = resolveClientToken(request);
    const snapshot = await getBullionRates('mumbai');
    const result = await evaluatePriceAlerts(snapshot, { clientToken });

    return NextResponse.json({
      checkedCount: result.checkedCount,
      triggeredCount: result.triggered.length,
      triggered: result.triggered,
      fetchedAt: snapshot.fetchedAt,
    });
  } catch (err) {
    console.error('POST /api/alerts/check error:', err);
    return NextResponse.json(
      { error: 'Failed to check alerts' },
      { status: 500 }
    );
  }
}
