import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, requireAuth } from '@/lib/api-helpers';
import type { Expense } from '@/types/portal';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const res = await query<{
    id: string;
    month: string;
    category: string;
    description: string;
    amount: number;
  }>(
    `SELECT id, month, category, description, amount
     FROM expenses
     ORDER BY created_at DESC`
  );

  const expenses: Expense[] = res.rows.map((r) => ({
    id: r.id,
    month: r.month,
    category: r.category,
    description: r.description,
    amount: Number(r.amount),
  }));

  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const month = String(body?.month ?? '').trim();
    const category = String(body?.category ?? '').trim();
    const description = String(body?.description ?? '').trim();
    const amount = Number(body?.amount ?? 0);

    if (!month || !category || !description || amount <= 0) {
      return jsonError('Valid month, category, description, and amount are required.');
    }

    const id = `e_${Date.now()}`;
    await query(
      `INSERT INTO expenses (id, month, category, description, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, month, category, description, amount]
    );

    return NextResponse.json(
      { expense: { id, month, category, description, amount } },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create expense error:', err);
    return jsonError('Failed to save expenditure.', 500);
  }
}
