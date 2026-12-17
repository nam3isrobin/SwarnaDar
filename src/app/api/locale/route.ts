import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const localeSchema = z.object({
  locale: z.enum(['en', 'hi']),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = localeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid locale', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const response = NextResponse.json({ ok: true, locale: parsed.data.locale });
    const cookieOpts = {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax' as const,
    };

    response.cookies.set('NEXT_LOCALE', parsed.data.locale, cookieOpts);
    response.cookies.set('locale', parsed.data.locale, cookieOpts);

    return response;
  } catch (err) {
    console.error('POST /api/locale error:', err);
    return NextResponse.json({ error: 'Failed to set locale' }, { status: 500 });
  }
}
