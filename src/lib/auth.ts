import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { query } from './db';
import type { PortalUser, UserRole } from '@/types/portal';

const COOKIE_NAME = 'vt_session';
const JWT_ISSUER = 'vrushabadri-towers-portal';
const JWT_AUDIENCE = 'vrushabadri-towers-users';
const SESSION_DURATION_SECONDS = 60 * 60 * 24; // 24 hours

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error('JWT_SECRET environment variable is not set.');
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  role: UserRole;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ userId: payload.userId, role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (
      typeof payload.userId !== 'string' ||
      (payload.role !== 'admin' && payload.role !== 'member')
    ) {
      return null;
    }
    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
}

function getCookieOptions() {
  const secureEnv = process.env.COOKIE_SECURE;
  const secure =
    secureEnv !== undefined
      ? secureEnv === 'true'
      : process.env.NODE_ENV === 'production';

  const sameSiteEnv = process.env.COOKIE_SAME_SITE?.toLowerCase();
  const sameSite: 'lax' | 'strict' | 'none' =
    sameSiteEnv === 'strict' || sameSiteEnv === 'none' ? sameSiteEnv : 'lax';

  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;

  return {
    httpOnly: true,
    sameSite,
    secure,
    path: '/',
    ...(domain ? { domain } : {}),
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, '', {
    ...getCookieOptions(),
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<PortalUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const res = await query<{
    id: string;
    name: string;
    username: string;
    role: UserRole;
    flat: string;
    maintenance_amount: number;
    billing_month: string;
    status: 'Paid' | 'Pending' | 'Overdue';
  }>(
    `SELECT id, name, username, role, flat, maintenance_amount, billing_month, status
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [session.userId]
  );

  const row = res.rows[0];
  if (!row) return null;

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
