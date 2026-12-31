import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { initializeDatabase, getPool } from '../lib/db.ts';

function loadEnvFiles() {
  for (const file of ['.env.local', '.env']) {
    const fullPath = resolve(process.cwd(), file);
    if (existsSync(fullPath)) {
      process.loadEnvFile(fullPath);
    }
  }
}

async function main() {
  loadEnvFiles();

  const username = process.env.INITIAL_ADMIN_USERNAME?.trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error(
      'INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD must be set in your .env or .env.local file.'
    );
  }

  console.log(`Initializing Postgres schema and seeding initial admin user "${username}"...`);
  await initializeDatabase();
  console.log(`Database ready. Initial admin user "${username}" ensured.`);
  await getPool().end();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
