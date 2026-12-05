import { NextResponse } from 'next/server';
import { checkDbHealth } from '@/lib/db';

// Coarse liveness probe for operators: is the database reachable
// and is the full schema present? Returns no hosts, credentials,
// or row data — only state and, on failure, the Postgres error
// code (or 'unreachable' / 'not_configured') plus which required
// tables are missing, so a broken deployment can be diagnosed
// from outside without log access.
export async function GET() {
  const health = await checkDbHealth();
  if (health.ok) {
    return NextResponse.json({ ok: true, db: 'ok' });
  }
  return NextResponse.json(
    {
      ok: false,
      db: 'error',
      code: health.code || 'schema_incomplete',
      missing_tables: health.missingTables,
    },
    { status: 503 }
  );
}
