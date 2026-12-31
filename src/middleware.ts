import { NextRequest, NextResponse } from 'next/server';

function isOriginAllowed(origin: string, host: string | null): boolean {
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (allowedOrigins.includes(origin)) {
    return true;
  }

  if (host) {
    try {
      if (new URL(origin).host === host) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

function applyCorsHeaders(res: NextResponse, origin: string) {
  res.headers.set('Access-Control-Allow-Origin', origin);
  res.headers.set('Access-Control-Allow-Credentials', 'true');
  res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.headers.set('Vary', 'Origin');
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');

  if (origin && !isOriginAllowed(origin, host)) {
    return NextResponse.json(
      { error: 'CORS policy: Origin not allowed.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (req.method === 'OPTIONS') {
    const preflight = new NextResponse(null, { status: 204 });
    if (origin) {
      applyCorsHeaders(preflight, origin);
    }
    preflight.headers.set('Cache-Control', 'no-store');
    return preflight;
  }

  const res = NextResponse.next();
  if (origin) {
    applyCorsHeaders(res, origin);
  }
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export const config = {
  matcher: '/api/:path*',
};
