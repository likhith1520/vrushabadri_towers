import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, requireAuth } from '@/lib/api-helpers';
import type { Announcement } from '@/types/portal';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const res = await query<Announcement>(
    `SELECT id, title, message, date FROM announcements ORDER BY created_at DESC`
  );
  return NextResponse.json({ announcements: res.rows });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const title = String(body?.title ?? '').trim();
    const message = String(body?.message ?? '').trim();

    if (!title || !message) {
      return jsonError('Title and message are required.');
    }

    const id = `a_${Date.now()}`;
    const date = new Date().toISOString().slice(0, 10);
    await query(
      `INSERT INTO announcements (id, title, message, date) VALUES ($1, $2, $3, $4)`,
      [id, title, message, date]
    );

    return NextResponse.json(
      { announcement: { id, title, message, date } },
      { status: 201 }
    );
  } catch (err) {
    console.error('Create announcement error:', err);
    return jsonError('Failed to publish announcement.', 500);
  }
}
