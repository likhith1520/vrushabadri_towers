import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAuth } from '@/lib/api-helpers';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const text = String(body?.text ?? '').trim();
    if (!text) {
      return jsonError('Comment text is required.');
    }

    const concernRes = await query<{ user_id: string }>(
      `SELECT user_id FROM concerns WHERE id = $1 LIMIT 1`,
      [id]
    );
    const concern = concernRes.rows[0];
    if (!concern) {
      return jsonError('Concern not found.', 404);
    }
    if (user.role !== 'admin' && concern.user_id !== user.id) {
      return jsonError('Forbidden', 403);
    }

    const at = new Date().toISOString().slice(0, 10);
    const inserted = await query<{ id: number }>(
      `INSERT INTO concern_comments (concern_id, by_name, text, at)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [id, user.name, text, at]
    );

    return NextResponse.json(
      {
        comment: {
          id: inserted.rows[0].id,
          by: user.name,
          text,
          at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Add comment error:', err);
    return jsonError('Failed to post comment.', 500);
  }
}
