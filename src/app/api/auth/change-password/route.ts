import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/password';
import { jsonError, requireAuth, verifySameOrigin } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const currentPassword = String(body?.currentPassword ?? '');
    const newPassword = String(body?.newPassword ?? '');

    if (!currentPassword || !newPassword) {
      return jsonError('Current password and new password are required.');
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return jsonError('New password must be between 8 and 128 characters.');
    }

    const res = await query<{ password_hash: string }>(
      `SELECT password_hash FROM users WHERE id = $1 LIMIT 1`,
      [user.id]
    );
    const row = res.rows[0];
    if (!row) {
      return jsonError('User not found.', 404);
    }

    const valid = await verifyPassword(currentPassword, row.password_hash);
    if (!valid) {
      return jsonError('Current password is incorrect.', 400);
    }

    const newHash = await hashPassword(newPassword);
    await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newHash, user.id]);

    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Change password error:', err);
    return jsonError('Failed to update password.', 500);
  }
}
