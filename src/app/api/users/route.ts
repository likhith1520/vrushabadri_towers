import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { jsonError, requireAdmin, requireAuth, verifySameOrigin } from '@/lib/api-helpers';
import type { PaymentStatus, PortalUser, UserRole } from '@/types/portal';

function mapUserRow(row: {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  flat: string;
  maintenance_amount: number;
  billing_month: string;
  status: PaymentStatus;
}): PortalUser {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    flat: row.flat,
    maintenanceAmount: Number(row.maintenance_amount),
    billingMonth: row.billing_month,
    status: row.status,
  };
}

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  if (user.role !== 'admin') {
    return NextResponse.json({ users: [user] });
  }

  const res = await query<{
    id: string;
    name: string;
    username: string;
    role: UserRole;
    flat: string;
    maintenance_amount: number;
    billing_month: string;
    status: PaymentStatus;
  }>(
    `SELECT id, name, username, role, flat, maintenance_amount, billing_month, status
     FROM users
     WHERE role = 'member'
     ORDER BY flat ASC, name ASC`
  );

  return NextResponse.json({ users: res.rows.map(mapUserRow) });
}

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body?.name ?? '').trim();
    const flat = String(body?.flat ?? '').trim();
    const username = String(body?.username ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');
    const maintenanceAmount = Number(body?.maintenanceAmount ?? 0);
    const billingMonth = String(body?.billingMonth ?? '').trim();
    const status = (body?.status ?? 'Pending') as PaymentStatus;

    if (!name || !flat || !username || !billingMonth) {
      return jsonError('All member fields are required.');
    }
    if (password.length < 8 || password.length > 128) {
      return jsonError('Password must be between 8 and 128 characters.');
    }
    if (!Number.isFinite(maintenanceAmount) || maintenanceAmount < 0) {
      return jsonError('Maintenance amount must be a valid non-negative number.');
    }
    if (!['Paid', 'Pending', 'Overdue'].includes(status)) {
      return jsonError('Invalid payment status.');
    }

    const existing = await query(
      `SELECT id FROM users WHERE LOWER(username) = $1 LIMIT 1`,
      [username]
    );
    if ((existing.rowCount ?? 0) > 0) {
      return jsonError('Username already exists.', 409);
    }

    const id = `u_${Date.now()}`;
    const passwordHash = await hashPassword(password);

    const inserted = await query<{
      id: string;
      name: string;
      username: string;
      role: UserRole;
      flat: string;
      maintenance_amount: number;
      billing_month: string;
      status: PaymentStatus;
    }>(
      `INSERT INTO users (id, name, username, password_hash, role, flat, maintenance_amount, billing_month, status)
       VALUES ($1, $2, $3, $4, 'member', $5, $6, $7, $8)
       RETURNING id, name, username, role, flat, maintenance_amount, billing_month, status`,
      [id, name, username, passwordHash, flat, maintenanceAmount, billingMonth, status]
    );

    return NextResponse.json({ user: mapUserRow(inserted.rows[0]) }, { status: 201 });
  } catch (err) {
    console.error('Create member error:', err);
    return jsonError('Failed to create member.', 500);
  }
}
