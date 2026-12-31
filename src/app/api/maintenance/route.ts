import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { FLAT_OPTIONS } from '@/lib/format';
import { jsonError, requireAdmin, requireAuth, verifySameOrigin } from '@/lib/api-helpers';
import type { MaintenanceRecord, PaymentStatus } from '@/types/portal';

const ALLOWED_FLATS = new Set<string>(FLAT_OPTIONS);

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isAdmin = user.role === 'admin';
  const res = await query<{
    id: string;
    flat: string;
    billing_month: string;
    amount: number;
    status: PaymentStatus;
  }>(
    isAdmin
      ? `SELECT id, flat, billing_month, amount, status
         FROM maintenance_records
         ORDER BY billing_month DESC, flat ASC, created_at DESC`
      : `SELECT id, flat, billing_month, amount, status
         FROM maintenance_records
         WHERE flat = $1
         ORDER BY billing_month DESC, created_at DESC`,
    isAdmin ? [] : [user.flat]
  );

  const maintenanceRecords: MaintenanceRecord[] = res.rows.map((r) => ({
    id: r.id,
    flat: r.flat,
    billingMonth: r.billing_month,
    amount: Number(r.amount),
    status: r.status,
  }));

  return NextResponse.json({ maintenanceRecords });
}

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const flat = String(body?.flat ?? '').trim();
    const billingMonth = String(body?.billingMonth ?? '').trim();
    const amount = Number(body?.amount ?? 0);
    const status = (body?.status ?? 'Paid') as PaymentStatus;

    if (!ALLOWED_FLATS.has(flat)) {
      return jsonError('Please select a valid flat (101-103, 201-203, 301-303, 401-403).');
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

    const id = `m_${Date.now()}`;
    const roundedAmount = Math.round(amount);

    await query(
      `INSERT INTO maintenance_records (id, flat, billing_month, amount, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, flat, billingMonth, roundedAmount, status]
    );

    return NextResponse.json(
      {
        record: {
          id,
          flat,
          billingMonth,
          amount: roundedAmount,
          status,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create maintenance error:', err);
    return jsonError('Failed to save maintenance record.', 500);
  }
}
