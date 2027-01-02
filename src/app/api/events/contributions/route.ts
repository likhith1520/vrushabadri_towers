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
    const flat = String(body?.flat ?? '').trim();
    const contributorName = String(body?.contributorName ?? '').trim();
    const amount = Number(body?.amount ?? 0);
    const date = String(body?.date ?? '').trim() || new Date().toISOString().slice(0, 10);

    if (!ALLOWED_EVENTS.has(eventName)) {
      return jsonError('Please select a valid event.');
    }
    if (!flat || !contributorName) {
      return jsonError('Flat number and Name are required.');
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return jsonError('Amount given must be greater than 0.');
    }

    const id = `ec_${Date.now()}`;
    const roundedAmount = Math.round(amount);

    await query(
      `INSERT INTO event_contributions (id, event_name, flat, contributor_name, amount, date)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, eventName, flat, contributorName, roundedAmount, date]
    );

    return NextResponse.json(
      {
        contribution: {
          id,
          eventName,
          flat,
          contributorName,
          amount: roundedAmount,
          date,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create event contribution error:', err);
    return jsonError('Failed to save contribution.', 500);
  }
}
