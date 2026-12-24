import { existsSync } from 'node:fs';
import migration from './assets/001.sql';
import lifecycleMigration from './assets/003.sql';
import focusMigration from './assets/002.sql';
import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';
import { createApp } from './app';
import { database } from './db';

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing ' + name);
  return value;
}

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = required('SUPABASE_URL');
  const key = required('SUPABASE_PUBLISHABLE_KEY');
  if (!key.startsWith('sb_publishable_'))
    throw new Error('Use a Supabase publishable key only');
  const auth = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).auth;
  const pool = new Pool({ connectionString: required('DATABASE_URL'), max: 5 });
  await pool.query(migration);
  await pool.query(focusMigration);
  await pool.query(lifecycleMigration);
  const app = createApp(database(pool), { url, key }, async (token) => {
    const { data, error } = await auth.getUser(token);
    if (error || !data.user?.email_confirmed_at) return undefined;
    return data.user.id;
  });
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, process.env.HOST ?? '127.0.0.1', () =>
    console.log('Execution OS listening on port', port),
  );
}

main().catch((error) => {
  console.error('Startup failed:', error.code ?? error.message);
  process.exit(1);
});
