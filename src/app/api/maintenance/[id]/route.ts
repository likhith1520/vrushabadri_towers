import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { FLAT_OPTIONS } from '@/lib/format';
import { jsonError, requireAdmin, verifySameOrigin } from '@/lib/api-helpers';
import type { PaymentStatus } from '@/types/portal';

const ALLOWED_FLATS = new Set<string>(FLAT_OPTIONS);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const flat = String(body?.flat ?? '').trim();
    const billingMonth = String(body?.billingMonth ?? '').trim();
    const amount = Number(body?.amount ?? 0);
    const status = (body?.status ?? 'Paid') as PaymentStatus;

    if (!ALLOWED_FLATS.has(flat)) {
      return jsonError('Please select a valid flat.');
    }
    if (!/^\d{4}-\d{2}$/.test(billingMonth)) {
      return jsonError('Valid Month & Year is required.');
    }
    if (!Number.isFinite(amount) || amount < 0) {
      return jsonError('Amount must be a valid non-negative number.');
    }
    if (!['Paid', 'Pending', 'Overdue'].includes(status)) {
      return jsonError('Invalid payment status.');
    }

    const roundedAmount = Math.round(amount);
    const res = await query(
      `UPDATE maintenance_records
       SET flat = $1, billing_month = $2, amount = $3, status = $4
       WHERE id = $5`,
      [flat, billingMonth, roundedAmount, status, id]
    );
    if (res.rowCount === 0) {
      return jsonError('Maintenance record not found.', 404);
    }

    return NextResponse.json({
      record: {
        id,
        flat,
        billingMonth,
        amount: roundedAmount,
        status,
      },
    });
  } catch (err) {
    console.error('Update maintenance error:', err);
    return jsonError('Failed to update maintenance record.', 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM maintenance_records WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Maintenance record not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
