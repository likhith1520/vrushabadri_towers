import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin } from '@/lib/api-helpers';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM expenses WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Expenditure not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
