import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireAdmin, verifySameOrigin } from '@/lib/api-helpers';
import { sendMonthlySummaryEmail } from '@/lib/mail';

export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get('authorization');
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!isCronAuthorized) {
    const originError = verifySameOrigin(req);
    if (originError) return originError;

    const { error } = await requireAdmin();
    if (error) return error;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const month = typeof body?.month === 'string' && /^\d{4}-\d{2}$/.test(body.month)
      ? body.month
      : undefined;

    const result = await sendMonthlySummaryEmail(month);
    return NextResponse.json({
      ok: true,
      month: result.month,
      recipientCount: result.sentTo.length,
    });
  } catch (err) {
    console.error('Send monthly email error:', err);
    return jsonError((err as Error).message || 'Failed to send monthly email.', 500);
  }
}
