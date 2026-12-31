import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-helpers';

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;
  return NextResponse.json({ user });
}
