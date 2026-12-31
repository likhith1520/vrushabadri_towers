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

    // Admin user details edit (member or admin)
    if (user.role !== 'admin') {
      return jsonError('Forbidden', 403);
    }

    const existingRes = await query<{ role: UserRole }>(
      `SELECT role FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    const targetRow = existingRes.rows[0];
    if (!targetRow) return jsonError('User not found.', 404);

    const targetRole: UserRole =
      body?.role === 'admin' || body?.role === 'member' ? body.role : targetRow.role;

    if (id === user.id && targetRole !== 'admin') {
      return jsonError('You cannot remove your own admin role.', 400);
    }

    const name = String(body?.name ?? '').trim();
    const username = String(body?.username ?? '').trim().toLowerCase();
    const flat =
      targetRole === 'admin'
        ? String(body?.flat ?? '').trim() || 'Office'
        : String(body?.flat ?? '').trim();
    const maintenanceAmount =
      targetRole === 'admin' ? 0 : Number(body?.maintenanceAmount ?? 0);
    const billingMonth =
      targetRole === 'admin' ? '' : String(body?.billingMonth ?? '').trim();
    const status: PaymentStatus =
      targetRole === 'admin' ? 'Paid' : ((body?.status ?? 'Pending') as PaymentStatus);

    if (!name || !username) {
      return jsonError('Name and username are required.');
    }
    if (targetRole === 'member' && (!flat || !billingMonth)) {
      return jsonError('Flat and billing month are required for members.');
    }
    if (targetRole === 'member' && (!Number.isFinite(maintenanceAmount) || maintenanceAmount < 0)) {
      return jsonError('Maintenance amount must be a valid non-negative number.');
    }
    if (targetRole === 'member' && !['Paid', 'Pending', 'Overdue'].includes(status)) {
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
       SET name = $1, flat = $2, username = $3, role = $4, maintenance_amount = $5, billing_month = $6, status = $7
       WHERE id = $8
       RETURNING id, name, username, role, flat, maintenance_amount, billing_month, status`,
      [name, flat, username, targetRole, maintenanceAmount, billingMonth, status, id]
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
  } catch (err) {
    console.error('Update user error:', err);
    return jsonError('Failed to update user.', 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireAdmin();
  if (error) return error;

  const { id } = await context.params;
  if (id === user.id) {
    return jsonError('Cannot delete your own admin account.', 400);
  }

  const res = await query(`DELETE FROM users WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return jsonError('User not found.', 404);
  }
  return NextResponse.json({ ok: true });
}
