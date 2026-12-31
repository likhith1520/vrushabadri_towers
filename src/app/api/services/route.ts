import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, requireAuth } from '@/lib/api-helpers';
import type { ServiceSchedule } from '@/types/portal';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const res = await query<{
    id: string;
    title: string;
    frequency: string;
    next_date: string;
  }>(`SELECT id, title, frequency, next_date FROM services ORDER BY created_at ASC`);

  const services: ServiceSchedule[] = res.rows.map((r) => ({
    id: r.id,
    title: r.title,
    frequency: r.frequency,
    nextDate: r.next_date,
  }));
  return NextResponse.json({ services });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const title = String(body?.title ?? '').trim();
    const frequency = String(body?.frequency ?? '').trim();
    const nextDate = String(body?.nextDate ?? '').trim();

    if (!title || !frequency || !nextDate) {
      return jsonError('Title, frequency, and next date are required.');
    }

    const id = `s_${Date.now()}`;
    await query(
      `INSERT INTO services (id, title, frequency, next_date) VALUES ($1, $2, $3, $4)`,
      [id, title, frequency, nextDate]
    );

    return NextResponse.json(
      { service: { id, title, frequency, nextDate } },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create service error:', err);
    return jsonError('Failed to add schedule.', 500);
  }
}
