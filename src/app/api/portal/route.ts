import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireAuth } from '@/lib/api-helpers';
import type {
  Announcement,
  Concern,
  ConcernComment,
  ConcernStatus,
  CorpusFund,
  EventContribution,
  EventExpense,
  EventName,
  Expense,
  MaintenanceRecord,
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

  const [
    usersRes,
    maintenanceRes,
    concernsRes,
    expensesRes,
    corpusRes,
    workersRes,
    announcementsRes,
    servicesRes,
    eventContribRes,
    eventExpRes,
  ] = await Promise.all([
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
           FROM users ORDER BY role ASC, flat ASC, name ASC`
        )
      : Promise.resolve({ rows: [] }),
    query<{
      id: string;
      flat: string;
      billing_month: string;
      amount: number;
      status: PaymentStatus;
    }>(
      isAdmin
        ? `SELECT id, flat, billing_month, amount, status
           FROM maintenance_records ORDER BY billing_month DESC, flat ASC, created_at DESC`
        : `SELECT id, flat, billing_month, amount, status
           FROM maintenance_records WHERE flat = $1 ORDER BY billing_month DESC, created_at DESC`,
      isAdmin ? [] : [user.flat]
    ),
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
      query<{
        id: string;
        month: string;
        category: string;
        description: string;
        amount: number;
      }>(
        `SELECT id, month, category, description, amount FROM expenses ORDER BY created_at DESC`
      ),
      query<{
        amount: number;
        note: string;
        updated_at: string;
      }>(`SELECT amount, note, updated_at FROM corpus_fund WHERE id = 'main' LIMIT 1`),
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
      query<{
        id: string;
        event_name: EventName;
        flat: string;
        contributor_name: string;
        amount: number;
        date: string;
      }>(`SELECT id, event_name, flat, contributor_name, amount, date FROM event_contributions ORDER BY created_at DESC`),
      query<{
        id: string;
        event_name: EventName;
        description: string;
        amount: number;
        date: string;
      }>(`SELECT id, event_name, description, amount, date FROM event_expenses ORDER BY created_at DESC`),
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

  const allUsers: PortalUser[] = usersRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username,
    role: r.role,
    flat: r.flat,
    maintenanceAmount: Number(r.maintenance_amount),
    billingMonth: r.billing_month,
    status: r.status,
  }));

  const members = allUsers.filter((u) => u.role === 'member');
  const admins = allUsers.filter((u) => u.role === 'admin');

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

  const corpusRow = corpusRes.rows[0];
  const corpusFund: CorpusFund = corpusRow
    ? {
        amount: Number(corpusRow.amount),
        note: corpusRow.note,
        updatedAt: corpusRow.updated_at,
      }
    : {
        amount: 0,
        note: '',
        updatedAt: new Date().toISOString().slice(0, 10),
      };

  const services: ServiceSchedule[] = servicesRes.rows.map((r) => ({
    id: r.id,
    title: r.title,
    frequency: r.frequency,
    nextDate: r.next_date,
  }));

  const maintenanceRecords: MaintenanceRecord[] = maintenanceRes.rows.map((r) => ({
    id: r.id,
    flat: r.flat,
    billingMonth: r.billing_month,
    amount: Number(r.amount),
    status: r.status,
  }));

  const eventContributions: EventContribution[] = eventContribRes.rows.map((r) => ({
    id: r.id,
    eventName: r.event_name,
    flat: r.flat,
    contributorName: r.contributor_name,
    amount: Number(r.amount),
    date: r.date,
  }));

  const eventExpenses: EventExpense[] = eventExpRes.rows.map((r) => ({
    id: r.id,
    eventName: r.event_name,
    description: r.description,
    amount: Number(r.amount),
    date: r.date,
  }));

  return NextResponse.json({
    user,
    members,
    admins,
    maintenanceRecords,
    concerns,
    expenses,
    corpusFund,
    workers: workersRes.rows,
    announcements: announcementsRes.rows,
    services,
    eventContributions,
    eventExpenses,
  });
}
