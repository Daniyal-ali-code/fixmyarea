import { NextResponse } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { query, logDbError } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  PASSKEY_CHALLENGE_COOKIE,
  passkeyChallengeCookieOptions,
  signPasskeyChallenge,
  getPasskeyRequestConfig,
} from '@/lib/passkeys';

export async function POST(request) {
  try {
    const limited = checkRateLimit(`passkey-login:${getClientIp(request)}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (limited) return NextResponse.json({ error: 'Too many passkey attempts. Try again later.' }, { status: 429 });
    const body = await request.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
      return NextResponse.json({ error: 'Enter your account email first.' }, { status: 400 });
    }

    const { rows: users } = await query(
      'SELECT id, is_active FROM users WHERE email = $1',
      [email]
    );
    if (!users[0] || users[0].is_active !== true) {
      return NextResponse.json({ error: 'Passkey sign-in is unavailable for this account.' }, { status: 404 });
    }

    const { rows: credentials } = await query(
      'SELECT credential_id, transports FROM passkey_credentials WHERE user_id = $1',
      [users[0].id]
    );
    if (!credentials.length) {
      return NextResponse.json({ error: 'No passkey is registered for this account. Use your password to sign in.' }, { status: 404 });
    }

    const { rpID } = getPasskeyRequestConfig(request);
    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: credentials.map((item) => ({
        id: item.credential_id,
        transports: item.transports || [],
      })),
      userVerification: 'preferred',
      timeout: 60000,
    });

    const response = NextResponse.json({ options });
    response.cookies.set(
      PASSKEY_CHALLENGE_COOKIE,
      signPasskeyChallenge({ challenge: options.challenge, userId: users[0].id, flow: 'authenticate' }),
      passkeyChallengeCookieOptions()
    );
    return response;
  } catch (err) {
    logDbError('passkeyAuthenticationOptions', err);
    return NextResponse.json({ error: 'Could not start passkey sign-in.' }, { status: 500 });
  }
}
