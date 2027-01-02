import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { EVENT_OPTIONS } from '@/lib/format';
import { jsonError, requireAdmin, verifySameOrigin } from '@/lib/api-helpers';
import type { EventName } from '@/types/portal';

const ALLOWED_EVENTS = new Set<string>(EVENT_OPTIONS);

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const eventName = String(body?.eventName ?? '').trim() as EventName;
    const description = String(body?.description ?? '').trim();
    const amount = Number(body?.amount ?? 0);
    const date = String(body?.date ?? '').trim() || new Date().toISOString().slice(0, 10);

    if (!ALLOWED_EVENTS.has(eventName)) {
      return jsonError('Please select a valid event.');
    }
    if (!description) {
      return jsonError('Expense description is required.');
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return jsonError('Expense amount must be greater than 0.');
    }

    const id = `ee_${Date.now()}`;
    const roundedAmount = Math.round(amount);

    await query(
      `INSERT INTO event_expenses (id, event_name, description, amount, date)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, eventName, description, roundedAmount, date]
    );

    return NextResponse.json(
      {
        expense: {
          id,
          eventName,
          description,
          amount: roundedAmount,
          date,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create event expense error:', err);
    return jsonError('Failed to save event expense.', 500);
  }
}
