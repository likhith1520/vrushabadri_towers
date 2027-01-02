import cron, { type ScheduledTask } from 'node-cron';
import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';
import { query } from './db';

declare global {
  // eslint-disable-next-line no-var
  var __monthlyEmailTask: ScheduledTask | undefined;
}

function getRequiredEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`${name} environment variable is not set.`);
  }
  return val;
}

export function getRecipientEmails(): string[] {
  const raw = process.env.MONTHLY_REPORT_EMAILS || '';
  return raw
    .split(',')
    .map((email) => email.trim())
    .filter((email) => email.includes('@'));
}

export function isLastDayOfMonth(date: Date = new Date()): boolean {
  const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return tomorrow.getDate() === 1;
}

export function getPreviousMonth(date: Date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  const year = prev.getFullYear();
  const month = String(prev.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatINR(n: number): string {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function formatShortMonth(ym: string): string {
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function createSmtpTransporter() {
  const host = getRequiredEnv('SMTP_HOST');
  const port = Number(getRequiredEnv('SMTP_PORT'));
  const secure = process.env.SMTP_SECURE === 'true';
  const user = getRequiredEnv('SMTP_USER');
  const pass = getRequiredEnv('SMTP_PASS');

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
}

export async function sendMonthlySummaryEmail(targetMonth?: string): Promise<{
  sentTo: string[];
  month: string;
}> {
  const recipients = getRecipientEmails();
  if (recipients.length === 0) {
    throw new Error('MONTHLY_REPORT_EMAILS has no valid recipient email addresses.');
  }

  const month = targetMonth || new Date().toISOString().slice(0, 7);
  const monthLabel = formatMonthLabel(month);
  const shortMonth = formatShortMonth(month);

  const [
    maintRes,
    expRes,
    workersRes,
    concernsMonthRes,
    corpusRes,
    openConcernsRes,
    announcementsRes,
  ] = await Promise.all([
    query<{
      flat: string;
      billing_month: string;
      amount: number;
      status: string;
    }>(
      `SELECT flat, billing_month, amount, status
       FROM maintenance_records
       WHERE billing_month = $1
       ORDER BY flat ASC, created_at DESC`,
      [month]
    ),
    query<{
      month: string;
      category: string;
      description: string;
      amount: number;
    }>(
      `SELECT month, category, description, amount
       FROM expenses
       WHERE month = $1
       ORDER BY created_at DESC`,
      [month]
    ),
    query<{ name: string; role: string; phone: string }>(
      `SELECT name, role, phone FROM workers ORDER BY created_at ASC`
    ),
    query<{
      id: string;
      flat: string;
      author_name: string;
      category: string;
      subject: string;
      status: string;
      created_at: string;
    }>(
      `SELECT id, flat, author_name, category, subject, status, created_at
       FROM concerns
       WHERE created_at LIKE $1
       ORDER BY created_ts DESC`,
      [`${month}%`]
    ),
    query<{ amount: number; note: string; updated_at: string }>(
      `SELECT amount, note, updated_at FROM corpus_fund WHERE id = 'main' LIMIT 1`
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM concerns WHERE status <> 'Resolved'`
    ),
    query<{ title: string; message: string; date: string }>(
      `SELECT title, message, date FROM announcements ORDER BY created_at DESC LIMIT 3`
    ),
  ]);

  const totalCollected = maintRes.rows
    .filter((r) => r.status === 'Paid')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalExpenses = expRes.rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const netBalance = totalCollected - totalExpenses;
  const corpusAmount = Number(corpusRes.rows[0]?.amount ?? 0);
  const corpusNote = corpusRes.rows[0]?.note || '';
  const corpusUpdatedAt = corpusRes.rows[0]?.updated_at || month;
  const openConcerns = Number(openConcernsRes.rows[0]?.count ?? 0);

  // Build Excel workbook matching the portal's Export .xlsx format
  const wb = XLSX.utils.book_new();

  const maintRows = maintRes.rows.map((r) => ({
    Flat: r.flat,
    'Month / Year': formatShortMonth(r.billing_month),
    'Amount Paid (INR)': Number(r.amount),
    Status: r.status,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(maintRows), 'Monthly Maintenance');

  const expRows = expRes.rows.map((e) => ({
    Month: formatShortMonth(e.month),
    Category: e.category,
    Description: e.description,
    'Amount (INR)': Number(e.amount),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), 'Monthly Expenditures');

  const workerRows = workersRes.rows.map((w) => ({
    Name: w.name,
    Role: w.role,
    Phone: w.phone,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workerRows), 'Worker Contacts');

  const concernRows = concernsMonthRes.rows.map((c) => ({
    Ticket: c.id,
    Flat: c.flat,
    Member: c.author_name,
    Category: c.category,
    Subject: c.subject,
    Status: c.status,
    Created: c.created_at,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(concernRows), 'Concerns');

  const corpusRows = [
    {
      'Corpus Fund (INR)': corpusAmount,
      Note: corpusNote || '—',
      'Last Updated': corpusUpdatedAt,
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(corpusRows), 'Corpus Fund');

  const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  const filename = `VRUSHABADRI_TOWERS_${month}.xlsx`;

  const announcementRowsHtml =
    announcementsRes.rows.length > 0
      ? announcementsRes.rows
          .map(
            (a) =>
              `<li style="margin-bottom:8px;"><strong>${a.title}</strong> (${a.date}): ${a.message}</li>`
          )
          .join('')
      : '<li>No recent announcements.</li>';

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">VRUSHABADRI TOWERS</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #99f6e4;">Monthly Maintenance &amp; Building Summary — ${monthLabel}</p>
      </div>
      <div style="padding: 20px 24px; background: #ffffff;">
        <p style="margin: 0 0 14px; font-size: 13px; color: #334155;">
          Please find attached the Excel report (<strong>${filename}</strong>) for <strong>${shortMonth}</strong>.
        </p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Collected Maintenance (${monthLabel})</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold;">${formatINR(totalCollected)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Monthly Expenditures (${monthLabel})</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold;">${formatINR(totalExpenses)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Net Balance</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold;">${formatINR(netBalance)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Corpus Fund${corpusNote ? ` (${corpusNote})` : ''}</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: bold; color: #0d9488;">${formatINR(corpusAmount)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #475569;">Open Resident Concerns</td>
            <td style="padding: 8px 0; text-align: right; font-weight: bold;">${openConcerns}</td>
          </tr>
        </table>

        <h3 style="margin: 20px 0 8px; font-size: 14px; color: #0f172a;">Recent Announcements</h3>
        <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #334155;">
          ${announcementRowsHtml}
        </ul>
      </div>
      <div style="background: #f8fafc; padding: 12px 24px; font-size: 11px; color: #64748b; text-align: center;">
        VRUSHABADRI TOWERS • Automated Monthly Building Update
      </div>
    </div>
  `;

  const text = [
    `VRUSHABADRI TOWERS — Monthly Summary (${monthLabel})`,
    `Attached: ${filename}`,
    `Collected Maintenance: ${formatINR(totalCollected)}`,
    `Monthly Expenditures: ${formatINR(totalExpenses)}`,
    `Net Balance: ${formatINR(netBalance)}`,
    `Corpus Fund: ${formatINR(corpusAmount)}${corpusNote ? ` (${corpusNote})` : ''}`,
    `Open Concerns: ${openConcerns}`,
  ].join('\n');

  const transporter = createSmtpTransporter();
  const from = getRequiredEnv('SMTP_FROM');

  await transporter.sendMail({
    from,
    bcc: recipients,
    subject: `VRUSHABADRI TOWERS — Monthly Report (${monthLabel})`,
    text,
    html,
    attachments: [
      {
        filename,
        content: excelBuffer,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    ],
  });

  return { sentTo: recipients, month };
}

/**
 * Starts the email cron job using node-cron.
 * Schedule and timezone are read from MONTHLY_EMAIL_CRON and CRON_TIMEZONE env vars.
 * If MONTHLY_EMAIL_ONLY_LAST_DAY="true", it only sends on the last day of the month.
 */
export function startMonthlyEmailCron(): void {
  if (global.__monthlyEmailTask) {
    return;
  }

  const schedule = process.env.MONTHLY_EMAIL_CRON?.trim();
  if (!schedule) {
    return;
  }

  if (!cron.validate(schedule)) {
    console.error(`Invalid MONTHLY_EMAIL_CRON expression: "${schedule}"`);
    return;
  }

  const timezone = process.env.CRON_TIMEZONE?.trim();
  const onlyLastDay = process.env.MONTHLY_EMAIL_ONLY_LAST_DAY === 'true';
  const useCurrentMonth = process.env.MONTHLY_EMAIL_TARGET_MONTH === 'current';

  global.__monthlyEmailTask = cron.schedule(
    schedule,
    async () => {
      if (onlyLastDay && !isLastDayOfMonth(new Date())) {
        return;
      }
      try {
        const targetMonth = useCurrentMonth ? undefined : getPreviousMonth(new Date());
        const result = await sendMonthlySummaryEmail(targetMonth);
        console.log(
          `[Monthly Email Cron] Sent ${result.month} Excel report to ${result.sentTo.length} recipient(s).`
        );
      } catch (err) {
        console.error('[Monthly Email Cron] Failed to send monthly report:', err);
      }
    },
    timezone ? { timezone } : undefined
  );

  console.log(
    `[Monthly Email Cron] Scheduled (${schedule}${timezone ? ` • ${timezone}` : ''} • ${useCurrentMonth ? 'current-month' : 'previous-month'}${onlyLastDay ? ' • last-day-only' : ''}).`
  );
}
