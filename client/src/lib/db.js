import 'server-only';
import pg from 'pg';

const { Pool } = pg;

// The pool is created lazily on first use, not at import time: Next.js
// imports every route module while collecting page data during `next build`,
// and a throw at import would fail the build in any environment where the
// env var is not set (CI, a fresh checkout). The first real query still
// fails fast with a clear error when DATABASE_URL is missing.
let pool = null;

function getPool() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set');
  }
  // Supabase's PgBouncer pooler (port 6543) requires SSL. Its
  // connection string may or may not carry ?sslmode=require
  // depending on where it was copied from, and node-postgres does
  // not reliably apply sslmode for pooled connections — so pass ssl
  // explicitly whenever the target is Supabase (pooler or direct)
  // or the string asks for it. An explicit sslmode=disable wins.
  const url = process.env.DATABASE_URL;
  const needsSsl =
    !/sslmode=disable/.test(url) &&
    (/sslmode=require/.test(url) || /\.supabase\.(co|com)/.test(url));
  pool = new Pool({
    connectionString: url,
    max: 10,
    // Release idle clients quickly: on serverless each warm instance
    // holds its own pool, and the pooler reaps idle server
    // connections anyway — a stale client only surfaces as a
    // "connection terminated" error on the next query.
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    query_timeout: 10000,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  pool.on('error', (err) => {
    logDbError('pool', err);
  });
  return pool;
}

// One greppable line per database failure: route, Postgres error
// code (or OS errno for connection failures), and the message.
// Messages are scrubbed of anything that looks like a credentialed
// connection URL so logs never carry secrets.
export function logDbError(route, err) {
  const code = err?.code || err?.errno || 'unknown';
  const message = String(err?.message || err || 'unknown error').replace(
    /postgres(?:ql)?:\/\/[^\s'"]+/gi,
    'postgres://<redacted>'
  );
  console.error(`[db] ${route} code=${code} message=${message}`);
}

export async function query(text, params) {
  try {
    return await getPool().query(text, params);
  } catch (err) {
    // Log the failing statement's head so the cause is visible in
    // platform logs even if a route's catch forgets to log.
    const head = String(text).replace(/\s+/g, ' ').trim().slice(0, 80);
    logDbError(`query "${head}"`, err);
    throw err;
  }
}

// Run fn(client) inside a single transaction. Rolls back on error.
export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Tables the app cannot run without. Used by /api/health to report
// schema state without exposing any row data.
export const REQUIRED_TABLES = [
  'users',
  'categories',
  'reports',
  'report_images',
  'supports',
  'status_history',
  'password_reset_otps',
  'comments',
  'notifications',
  'admin_activity_logs',
  'passkey_credentials',
];

// Probe the database for /api/health. Returns only coarse state:
// { ok: true, missingTables: [] } when reachable, otherwise
// { ok: false, code } where code is the Postgres SQLSTATE (e.g.
// 28P01 bad password, 3D000 database missing) or 'unreachable' /
// 'not_configured'. Never returns hosts, users, or messages.
export async function checkDbHealth() {
  if (!process.env.DATABASE_URL) {
    return { ok: false, code: 'not_configured', missingTables: REQUIRED_TABLES };
  }
  try {
    const { rows } = await getPool().query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ANY($1)`,
      [REQUIRED_TABLES]
    );
    const present = new Set(rows.map((r) => r.table_name));
    const missingTables = REQUIRED_TABLES.filter((t) => !present.has(t));
    return { ok: missingTables.length === 0, code: null, missingTables };
  } catch (err) {
    logDbError('health', err);
    const code =
      err?.code && /^[0-9A-Z]{5}$/.test(err.code) ? err.code : 'unreachable';
    return { ok: false, code, missingTables: REQUIRED_TABLES };
  }
}
