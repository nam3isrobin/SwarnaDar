import { and, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDbReady } from '@/db';
import { priceAlerts } from '@/db/schema';

function resolveClientToken(request: NextRequest): string {
  return (
    request.headers.get('x-client-token')?.trim() ||
    request.cookies.get('swarnadar_client_token')?.value?.trim() ||
    'anonymous'
  );
}

const patchAlertSchema = z.object({
  status: z.enum(['active', 'paused', 'triggered']).optional(),
  targetInr: z.number().positive().optional(),
  direction: z.enum(['above', 'below']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const alertId = Number(id);
    if (!Number.isInteger(alertId) || alertId <= 0) {
      return NextResponse.json({ error: 'Invalid alert id' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = patchAlertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid update payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const clientToken = resolveClientToken(request);

    const updates: Partial<typeof priceAlerts.$inferInsert> = {};
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.targetInr !== undefined) updates.targetInr = parsed.data.targetInr;
    if (parsed.data.direction !== undefined) updates.direction = parsed.data.direction;

    const [updated] = await db
      .update(priceAlerts)
      .set(updates)
      .where(and(eq(priceAlerts.id, alertId), eq(priceAlerts.clientToken, clientToken)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: 'Alert not found' }, { status: 404 });
    }

    return NextResponse.json({ alert: updated });
  } catch (err) {
    console.error('PATCH /api/alerts/[id] error:', err);
    return NextResponse.json({ error: 'Failed to update alert' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const alertId = Number(id);
    if (!Number.isInteger(alertId) || alertId <= 0) {
      return NextResponse.json({ error: 'Invalid alert id' }, { status: 400 });
    }

    const db = await ensureDbReady();
    const clientToken = resolveClientToken(request);

    const [deleted] = await db
      .delete(priceAlerts)
      .where(and(eq(priceAlerts.id, alertId), eq(priceAlerts.clientToken, clientToken)))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: 'Alert not found' }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (err) {
    console.error('DELETE /api/alerts/[id] error:', err);
    return NextResponse.json({ error: 'Failed to delete alert' }, { status: 500 });
  }
}
