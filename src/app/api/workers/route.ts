import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAdmin, requireAuth } from '@/lib/api-helpers';
import type { Worker } from '@/types/portal';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const res = await query<Worker>(
    `SELECT id, name, role, phone FROM workers ORDER BY created_at ASC`
  );
  return NextResponse.json({ workers: res.rows });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body?.name ?? '').trim();
    const role = String(body?.role ?? '').trim();
    const phone = String(body?.phone ?? '').trim();

    if (!name || !role || !phone) {
      return jsonError('Name, role, and phone are required.');
    }

    const id = `w_${Date.now()}`;
    await query(
      `INSERT INTO workers (id, name, role, phone) VALUES ($1, $2, $3, $4)`,
      [id, name, role, phone]
    );

    return NextResponse.json({ worker: { id, name, role, phone } }, { status: 201 });
  } catch (err) {
    console.error('Create worker error:', err);
    return jsonError('Failed to add worker.', 500);
  }
}
