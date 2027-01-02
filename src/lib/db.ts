import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { hashPassword } from './password.ts';

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __dbInitPromise: Promise<void> | undefined;
}

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  return url;
}

export function getPool(): Pool {
  if (!global.__pgPool) {
    const rawUrl = getDatabaseUrl();
    const parsed = new URL(rawUrl);
    const isLocal =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';

    // Remove sslmode from the URL so pg-connection-string does not override
    // our explicit ssl config or emit libpq deprecation warnings.
    parsed.searchParams.delete('sslmode');

    const caCert = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n');
    const ssl = isLocal
      ? false
      : caCert
      ? { ca: caCert, rejectUnauthorized: true }
      : { rejectUnauthorized: false };

    const poolMax = Number(process.env.DATABASE_POOL_MAX) || 2;

    global.__pgPool = new Pool({
      connectionString: parsed.toString(),
      ssl,
      max: poolMax,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: true,
    });
  }
  return global.__pgPool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  flat TEXT NOT NULL,
  maintenance_amount INTEGER NOT NULL DEFAULT 0,
  billing_month TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Paid', 'Pending', 'Overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS concerns (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  flat TEXT NOT NULL,
  author_name TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
  assigned_worker_id TEXT REFERENCES workers(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  photo TEXT,
  created_ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS concern_comments (
  id SERIAL PRIMARY KEY,
  concern_id TEXT NOT NULL REFERENCES concerns(id) ON DELETE CASCADE,
  by_name TEXT NOT NULL,
  text TEXT NOT NULL,
  at TEXT NOT NULL,
  created_ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  frequency TEXT NOT NULL,
  next_date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS corpus_fund (
  id TEXT PRIMARY KEY,
  amount INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id TEXT PRIMARY KEY,
  flat TEXT NOT NULL,
  billing_month TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Paid' CHECK (status IN ('Paid', 'Pending', 'Overdue')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_contributions (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  flat TEXT NOT NULL,
  contributor_name TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_expenses (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function initializeDatabase(): Promise<void> {
  const pool = getPool();
  await pool.query(SCHEMA_SQL);

  // Ensure default corpus_fund row exists
  const existingCorpus = await pool.query(
    `SELECT id FROM corpus_fund WHERE id = 'main' LIMIT 1`
  );
  if (existingCorpus.rowCount === 0) {
    await pool.query(
      `INSERT INTO corpus_fund (id, amount, note, updated_at) VALUES ($1, $2, $3, $4)`,
      ['main', 0, 'Initial building reserve', new Date().toISOString().slice(0, 10)]
    );
  }

  // Seed initial admin user from environment variables if not already present
  const adminUsername = process.env.INITIAL_ADMIN_USERNAME?.trim().toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;

  if (adminUsername && adminPassword) {
    const existing = await pool.query(
      `SELECT id FROM users WHERE LOWER(username) = $1 LIMIT 1`,
      [adminUsername]
    );
    if (existing.rowCount === 0) {
      const passwordHash = await hashPassword(adminPassword);
      const currentMonth = new Date().toISOString().slice(0, 7);
      await pool.query(
        `INSERT INTO users (id, name, username, password_hash, role, flat, maintenance_amount, billing_month, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        ['u_admin', 'Managing Admin', adminUsername, passwordHash, 'admin', 'Office', 0, currentMonth, 'Paid']
      );
    }
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!global.__dbInitPromise) {
    global.__dbInitPromise = initializeDatabase().catch((err) => {
      global.__dbInitPromise = undefined;
      throw err;
    });
  }
  await global.__dbInitPromise;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  await ensureDbReady();
  return getPool().query<T>(text, params);
}
