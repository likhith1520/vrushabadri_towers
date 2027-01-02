import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, verifySameOrigin } from '@/lib/api-helpers';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  const res = await query(`DELETE FROM event_contributions WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('Contribution not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
