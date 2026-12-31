import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin } from '@/lib/api-helpers';
import type { ConcernStatus } from '@/types/portal';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const updates: string[] = [];
    const values: unknown[] = [];

    if (body?.status !== undefined) {
      const status = String(body.status) as ConcernStatus;
      if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
        return jsonError('Invalid status.');
      }
      values.push(status);
      updates.push(`status = $${values.length}`);
    }

    if (body?.assignedWorkerId !== undefined) {
      const workerId = body.assignedWorkerId ? String(body.assignedWorkerId) : null;
      values.push(workerId);
      updates.push(`assigned_worker_id = $${values.length}`);
    }

    if (updates.length === 0) {
      return jsonError('Nothing to update.');
    }

    values.push(id);
    const res = await query(
      `UPDATE concerns SET ${updates.join(', ')} WHERE id = $${values.length}`,
      values
    );

    if (res.rowCount === 0) {
      return jsonError('Concern not found.', 404);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update concern error:', err);
    return jsonError('Failed to update concern.', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM concerns WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Concern not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
