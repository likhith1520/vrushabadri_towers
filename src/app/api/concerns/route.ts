import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { jsonError, requireAuth, verifySameOrigin } from '@/lib/api-helpers';
import type { Concern, ConcernComment, ConcernStatus } from '@/types/portal';

const MAX_PHOTO_LENGTH = 2_800_000; // ~2MB binary as base64 data URL
const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isAdmin = user.role === 'admin';
  const concernsRes = await query<{
    id: string;
    user_id: string;
    flat: string;
    author_name: string;
    category: string;
    subject: string;
    details: string;
    status: ConcernStatus;
    assigned_worker_id: string | null;
    created_at: string;
    photo: string | null;
  }>(
    isAdmin
      ? `SELECT id, user_id, flat, author_name, category, subject, details, status, assigned_worker_id, created_at, photo
         FROM concerns ORDER BY created_ts DESC`
      : `SELECT id, user_id, flat, author_name, category, subject, details, status, assigned_worker_id, created_at, photo
         FROM concerns WHERE user_id = $1 ORDER BY created_ts DESC`,
    isAdmin ? [] : [user.id]
  );

  const concernIds = concernsRes.rows.map((r) => r.id);
  const commentsByConcern = new Map<string, ConcernComment[]>();

  if (concernIds.length > 0) {
    const commentsRes = await query<{
      id: number;
      concern_id: string;
      by_name: string;
      text: string;
      at: string;
    }>(
      `SELECT id, concern_id, by_name, text, at
       FROM concern_comments
       WHERE concern_id = ANY($1::text[])
       ORDER BY id ASC`,
      [concernIds]
    );

    for (const c of commentsRes.rows) {
      const list = commentsByConcern.get(c.concern_id) ?? [];
      list.push({ id: c.id, by: c.by_name, text: c.text, at: c.at });
      commentsByConcern.set(c.concern_id, list);
    }
  }

  const concerns: Concern[] = concernsRes.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    flat: r.flat,
    authorName: r.author_name,
    category: r.category,
    subject: r.subject,
    details: r.details,
    status: r.status,
    assignedWorkerId: r.assigned_worker_id ?? '',
    createdAt: r.created_at,
    photo: r.photo,
    comments: commentsByConcern.get(r.id) ?? [],
  }));

  return NextResponse.json({ concerns });
}

export async function POST(req: NextRequest) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const category = String(body?.category ?? '').trim();
    const subject = String(body?.subject ?? '').trim();
    const details = String(body?.details ?? '').trim();
    const photo = body?.photo ? String(body.photo) : null;

    if (!category || !subject || !details) {
      return jsonError('Category, subject, and details are required.');
    }

    if (photo) {
      if (!SAFE_IMAGE_DATA_URL.test(photo)) {
        return jsonError('Invalid photo format. Only PNG, JPEG, WEBP, or GIF images are allowed.');
      }
      if (photo.length > MAX_PHOTO_LENGTH) {
        return jsonError('Photo is too large. Please upload an image under 2 MB.');
      }
    }

    // Generate unique VT-XXXX ticket ID
    let id = `VT-${Math.floor(1000 + Math.random() * 9000)}`;
    const dup = await query(`SELECT 1 FROM concerns WHERE id = $1`, [id]);
    if ((dup.rowCount ?? 0) > 0) {
      id = `VT-${Date.now().toString().slice(-6)}`;
    }

    const createdAt = new Date().toISOString().slice(0, 10);

    await query(
      `INSERT INTO concerns (id, user_id, flat, author_name, category, subject, details, status, assigned_worker_id, created_at, photo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Open', NULL, $8, $9)`,
      [id, user.id, user.flat, user.name, category, subject, details, createdAt, photo]
    );

    const concern: Concern = {
      id,
      userId: user.id,
      flat: user.flat,
      authorName: user.name,
      category,
      subject,
      details,
      status: 'Open',
      assignedWorkerId: '',
      createdAt,
      photo,
      comments: [],
    };

    return NextResponse.json({ concern }, { status: 201 });
  } catch (err) {
    console.error('Create concern error:', err);
    return jsonError('Failed to submit concern.', 500);
  }
}
