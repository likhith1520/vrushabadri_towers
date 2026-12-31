import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
