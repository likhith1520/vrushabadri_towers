import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verifyPassword } from '@/lib/password';
import { createSessionToken, setSessionCookie } from '@/lib/auth';
import { jsonError, verifySameOrigin } from '@/lib/api-helpers';
import type { PaymentStatus, UserRole } from '@/types/portal';

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;

interface RateEntry {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, RateEntry>();

function getRateLimitKey(req: NextRequest, username: string): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return `${forwarded}:${username}`;
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (now > entry.resetAt) {
    loginAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailedAttempt(key: string) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  try {
    const body = await req.json();
    const username = String(body?.username ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!username || !password || username.length > 64 || password.length > 128) {
      return jsonError('Invalid username or password.', 401);
    }

    const rateKey = getRateLimitKey(req, username);
    if (isRateLimited(rateKey)) {
      return jsonError('Too many failed login attempts. Please try again in 15 minutes.', 429);
    }

    const res = await query<{
      id: string;
      name: string;
      username: string;
      password_hash: string;
      role: UserRole;
      flat: string;
      maintenance_amount: number;
      billing_month: string;
      status: PaymentStatus;
    }>(
      `SELECT id, name, username, password_hash, role, flat, maintenance_amount, billing_month, status
       FROM users
       WHERE LOWER(username) = $1
       LIMIT 1`,
      [username]
    );

    const row = res.rows[0];
    const valid = row ? await verifyPassword(password, row.password_hash) : false;

    if (!row || !valid) {
      recordFailedAttempt(rateKey);
      return jsonError('Invalid username or password.', 401);
    }

    loginAttempts.delete(rateKey);

    const token = await createSessionToken({ userId: row.id, role: row.role });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: {
          id: row.id,
          name: row.name,
          username: row.username,
          role: row.role,
          flat: row.flat,
          maintenanceAmount: Number(row.maintenance_amount),
          billingMonth: row.billing_month,
          status: row.status,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Login error:', err);
    return jsonError('Failed to sign in.', 500);
  }
}
