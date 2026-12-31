import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { jsonError, requireAdmin, requireAuth, verifySameOrigin } from '@/lib/api-helpers';
import type { PaymentStatus, UserRole } from '@/types/portal';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;

  if (user.role !== 'admin' && user.id !== id) {
    return jsonError('Forbidden', 403);
  }

  try {
    const body = await req.json();

    // Password & name reset path (or partial update)
    if (body?.password !== undefined) {
      const name = String(body?.name ?? '').trim();
      const password = String(body.password);
      if (!name) return jsonError('Account name is required.');
      if (password.length < 8 || password.length > 128) {
        return jsonError('Password must be between 8 and 128 characters.');
      }
      const passwordHash = await hashPassword(password);
      const updated = await query<{
        id: string;
        name: string;
        username: string;
        role: UserRole;
        flat: string;
        maintenance_amount: number;
        billing_month: string;
        status: PaymentStatus;
      }>(
        `UPDATE users SET name = $1, password_hash = $2 WHERE id = $3
         RETURNING id, name, username, role, flat, maintenance_amount, billing_month, status`,
        [name, passwordHash, id]
      );
      if (updated.rowCount === 0) return jsonError('User not found.', 404);
      const r = updated.rows[0];
      return NextResponse.json({
        user: {
          id: r.id,
          name: r.name,
          username: r.username,
          role: r.role,
          flat: r.flat,
          maintenanceAmount: Number(r.maintenance_amount),
          billingMonth: r.billing_month,
          status: r.status,
        },
      });
    }

    // Admin member details edit
    if (user.role !== 'admin') {
      return jsonError('Forbidden', 403);
    }

    const name = String(body?.name ?? '').trim();
    const flat = String(body?.flat ?? '').trim();
    const username = String(body?.username ?? '').trim().toLowerCase();
    const maintenanceAmount = Number(body?.maintenanceAmount ?? 0);
    const billingMonth = String(body?.billingMonth ?? '').trim();
    const status = (body?.status ?? 'Pending') as PaymentStatus;

    if (!name || !flat || !username || !billingMonth) {
      return jsonError('All member fields are required.');
    }
    if (!['Paid', 'Pending', 'Overdue'].includes(status)) {
      return jsonError('Invalid payment status.');
    }

    const conflict = await query(
      `SELECT id FROM users WHERE LOWER(username) = $1 AND id <> $2 LIMIT 1`,
      [username, id]
    );
    if ((conflict.rowCount ?? 0) > 0) {
      return jsonError('Username already in use.', 409);
    }

    const updated = await query<{
      id: string;
      name: string;
      username: string;
      role: UserRole;
      flat: string;
      maintenance_amount: number;
      billing_month: string;
      status: PaymentStatus;
    }>(
      `UPDATE users
       SET name = $1, flat = $2, username = $3, maintenance_amount = $4, billing_month = $5, status = $6
       WHERE id = $7 AND role = 'member'
       RETURNING id, name, username, role, flat, maintenance_amount, billing_month, status`,
      [name, flat, username, maintenanceAmount, billingMonth, status, id]
    );

    if (updated.rowCount === 0) return jsonError('Member not found.', 404);
    const r = updated.rows[0];
    return NextResponse.json({
      user: {
        id: r.id,
        name: r.name,
        username: r.username,
        role: r.role,
        flat: r.flat,
        maintenanceAmount: Number(r.maintenance_amount),
        billingMonth: r.billing_month,
        status: r.status,
      },
    });
  } catch (err) {
    console.error('Update user error:', err);
    return jsonError('Failed to update user.', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  if (id === user.id) {
    return jsonError('Cannot delete your own admin account.', 400);
  }

  const res = await query(
    `DELETE FROM users WHERE id = $1 AND role = 'member'`,
    [id]
  );
  if (res.rowCount === 0) {
    return jsonError('Member not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
