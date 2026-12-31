import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireAuth } from '@/lib/api-helpers';
import type {
  Announcement,
  Concern,
  ConcernComment,
  ConcernStatus,
  Expense,
  PaymentStatus,
  PortalUser,
  ServiceSchedule,
  UserRole,
  Worker,
} from '@/types/portal';

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const isAdmin = user.role === 'admin';

  const [membersRes, concernsRes, expensesRes, workersRes, announcementsRes, servicesRes] =
    await Promise.all([
      isAdmin
        ? query<{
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
             FROM users WHERE role = 'member' ORDER BY flat ASC, name ASC`
          )
        : Promise.resolve({ rows: [] }),
      query<{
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
      ),
      isAdmin
        ? query<{
            id: string;
            month: string;
            category: string;
            description: string;
            amount: number;
          }>(
            `SELECT id, month, category, description, amount FROM expenses ORDER BY created_at DESC`
          )
        : Promise.resolve({ rows: [] }),
      query<Worker>(`SELECT id, name, role, phone FROM workers ORDER BY created_at ASC`),
      query<Announcement>(
        `SELECT id, title, message, date FROM announcements ORDER BY created_at DESC`
      ),
      query<{
        id: string;
        title: string;
        frequency: string;
        next_date: string;
      }>(`SELECT id, title, frequency, next_date FROM services ORDER BY created_at ASC`),
    ]);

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

  const members: PortalUser[] = membersRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username,
    role: r.role,
    flat: r.flat,
    maintenanceAmount: Number(r.maintenance_amount),
    billingMonth: r.billing_month,
    status: r.status,
  }));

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

  const expenses: Expense[] = expensesRes.rows.map((r) => ({
    id: r.id,
    month: r.month,
    category: r.category,
    description: r.description,
    amount: Number(r.amount),
  }));

  const services: ServiceSchedule[] = servicesRes.rows.map((r) => ({
    id: r.id,
    title: r.title,
    frequency: r.frequency,
    nextDate: r.next_date,
  }));

  return NextResponse.json({
    user,
    members,
    concerns,
    expenses,
    workers: workersRes.rows,
    announcements: announcementsRes.rows,
    services,
  });
}
