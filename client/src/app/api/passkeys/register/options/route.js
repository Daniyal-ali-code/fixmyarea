import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  PASSKEY_CHALLENGE_COOKIE,
  passkeyChallengeCookieOptions,
  signPasskeyChallenge,
  getPasskeyRequestConfig,
} from '@/lib/passkeys';

export async function POST(request) {
  try {
    const limited = checkRateLimit(`passkey-register:${getClientIp(request)}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (limited) return NextResponse.json({ error: 'Too many setup attempts. Try again later.' }, { status: 429 });

    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in to add a passkey.' }, { status: 401 });

    const body = await request.json();
    if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
      return NextResponse.json({ error: 'Enter your current password to confirm passkey setup.' }, { status: 400 });
    }
    const { rows } = await query(
      'SELECT id, name, email, password_hash FROM users WHERE id = $1',
      [user.id]
    );
    if (!rows[0]) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    const passwordMatches = await bcrypt.compare(body.currentPassword, rows[0].password_hash);
    if (!passwordMatches) return NextResponse.json({ error: 'Your current password is incorrect.' }, { status: 401 });

    const { rows: existing } = await query(
      'SELECT credential_id, transports FROM passkey_credentials WHERE user_id = $1',
      [user.id]
    );
    const { rpName, rpID } = getPasskeyRequestConfig(request);
    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: rows[0].email,
      userDisplayName: rows[0].name,
      userID: Buffer.from(String(user.id)),
      attestationType: 'none',
      excludeCredentials: existing.map((item) => ({
        id: item.credential_id,
        transports: item.transports || [],
      })),
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      timeout: 60000,
    });

    const response = NextResponse.json({ options });
    response.cookies.set(
      PASSKEY_CHALLENGE_COOKIE,
      signPasskeyChallenge({ challenge: options.challenge, userId: user.id, flow: 'register' }),
      passkeyChallengeCookieOptions()
    );
    return response;
  } catch (err) {
    logDbError('passkeyRegistrationOptions', err);
    return NextResponse.json({ error: 'Could not start passkey setup.' }, { status: 500 });
  }
}
