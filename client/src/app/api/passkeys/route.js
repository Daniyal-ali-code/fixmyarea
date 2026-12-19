import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    const { rows } = await query(
      'SELECT id, device_type, backed_up, created_at FROM passkey_credentials WHERE user_id = $1 ORDER BY created_at DESC',
      [user.id]
    );
    return NextResponse.json({ passkeys: rows });
  } catch (err) {
    logDbError('listPasskeys', err);
    return NextResponse.json({ error: 'Could not load passkeys.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json({ error: 'Invalid passkey.' }, { status: 400 });
    }
    const { rowCount } = await query(
      'DELETE FROM passkey_credentials WHERE id = $1 AND user_id = $2',
      [id, user.id]
    );
    if (!rowCount) return NextResponse.json({ error: 'Passkey not found.' }, { status: 404 });
    return NextResponse.json({ removed: true });
  } catch (err) {
    logDbError('removePasskey', err);
    return NextResponse.json({ error: 'Could not remove passkey.' }, { status: 500 });
  }
}
