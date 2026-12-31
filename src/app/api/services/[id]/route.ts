import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin } from '@/lib/api-helpers';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const title = String(body?.title ?? '').trim();
    const frequency = String(body?.frequency ?? '').trim();
    const nextDate = String(body?.nextDate ?? '').trim();
    if (!title || !frequency || !nextDate) {
      return jsonError('Title, frequency, and next date are required.');
    }

    const res = await query(
      `UPDATE services SET title = $1, frequency = $2, next_date = $3 WHERE id = $4`,
      [title, frequency, nextDate, id]
    );
    if (res.rowCount === 0) {
      return jsonError('Schedule not found.', 404);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update service error:', err);
    return jsonError('Failed to update schedule.', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM services WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Schedule not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
