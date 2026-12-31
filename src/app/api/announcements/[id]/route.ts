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
    const message = String(body?.message ?? '').trim();
    if (!title || !message) {
      return jsonError('Title and message are required.');
    }

    const res = await query(
      `UPDATE announcements SET title = $1, message = $2 WHERE id = $3`,
      [title, message, id]
    );
    if (res.rowCount === 0) {
      return jsonError('Announcement not found.', 404);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update announcement error:', err);
    return jsonError('Failed to update announcement.', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM announcements WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Announcement not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
