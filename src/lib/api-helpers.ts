import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from './auth';
import type { PortalUser } from '@/types/portal';

export function jsonError(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}

/**
 * Defense-in-depth CSRF check: when an Origin header is present on mutating requests,
 * ensure it matches the Host header or an explicitly allowlisted origin in ALLOWED_ORIGIN.
 */
export function verifySameOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin) return null;

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (allowedOrigins.includes(origin)) {
    return null;
  }

  if (host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return null;
      }
    } catch {
      return jsonError('Invalid request origin.', 403);
    }
  }

  return jsonError('Invalid request origin.', 403);
}

export async function requireAuth(): Promise<
  { user: PortalUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return { user: null, error: jsonError('Unauthorized', 401) };
  }
  return { user, error: null };
}

export async function requireAdmin(): Promise<
  { user: PortalUser; error: null } | { user: null; error: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (auth.user.role !== 'admin') {
    return { user: null, error: jsonError('Forbidden: Admin access required', 403) };
  }
  return auth;
}
