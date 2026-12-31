import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, requireAuth, verifySameOrigin } from '@/lib/api-helpers';
import type { CorpusFund } from '@/types/portal';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const res = await query<{
    amount: number;
    note: string;
    updated_at: string;
  }>(`SELECT amount, note, updated_at FROM corpus_fund WHERE id = 'main' LIMIT 1`);

  const row = res.rows[0];
  const corpusFund: CorpusFund = row
    ? {
        amount: Number(row.amount),
        note: row.note,
        updatedAt: row.updated_at,
      }
    : {
        amount: 0,
        note: '',
        updatedAt: new Date().toISOString().slice(0, 10),
      };

  return NextResponse.json({ corpusFund });
}

export async function PUT(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const amount = Number(body?.amount);
    const note = String(body?.note ?? '').trim();

    if (!Number.isFinite(amount) || amount < 0) {
      return jsonError('Corpus Fund amount must be a valid non-negative number.');
    }

    const updatedAt = new Date().toISOString().slice(0, 10);
    const roundedAmount = Math.round(amount);

    await query(
      `INSERT INTO corpus_fund (id, amount, note, updated_at)
       VALUES ('main', $1, $2, $3)
       ON CONFLICT (id) DO UPDATE
       SET amount = EXCLUDED.amount, note = EXCLUDED.note, updated_at = EXCLUDED.updated_at`,
      [roundedAmount, note, updatedAt]
    );

    return NextResponse.json({
      corpusFund: {
        amount: roundedAmount,
        note,
        updatedAt,
      },
    });
  } catch (err) {
    console.error('Update corpus fund error:', err);
    return jsonError('Failed to update Corpus Fund.', 500);
  }
}
