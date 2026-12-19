import { NextResponse } from 'next/server';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { query, logDbError } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { jsonWithAuthCookie } from '@/lib/auth';
import {
  PASSKEY_CHALLENGE_COOKIE,
  passkeyChallengeCookieOptions,
  readPasskeyChallenge,
  getPasskeyRequestConfig,
} from '@/lib/passkeys';

export async function POST(request) {
  const clearChallenge = (response) => {
    response.cookies.set(PASSKEY_CHALLENGE_COOKIE, '', { ...passkeyChallengeCookieOptions(), maxAge: 0 });
    return response;
  };
  try {
    const limited = checkRateLimit(`passkey-verify:${getClientIp(request)}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (limited) return clearChallenge(NextResponse.json({ error: 'Too many passkey attempts. Try again later.' }, { status: 429 }));
    const body = await request.json();
    if (!body || typeof body.id !== 'string' || body.id.length > 2048) {
      return clearChallenge(NextResponse.json({ error: 'Invalid passkey response.' }, { status: 400 }));
    }
    const token = request.cookies.get(PASSKEY_CHALLENGE_COOKIE)?.value;
    if (!token) return clearChallenge(NextResponse.json({ error: 'Passkey sign-in expired. Try again.' }, { status: 400 }));

    // Resolve the credential before trusting any user identity from the browser.
    const { rows } = await query(
      `SELECT pc.id, pc.user_id, pc.credential_id, pc.public_key, pc.counter,
              pc.transports, u.name, u.email, u.role, u.is_active
       FROM passkey_credentials pc
       JOIN users u ON u.id = pc.user_id
       WHERE pc.credential_id = $1`,
      [body.id]
    );
    const stored = rows[0];
    if (!stored || stored.is_active !== true) {
      return clearChallenge(NextResponse.json({ error: 'Passkey sign-in failed. Use your password instead.' }, { status: 401 }));
    }

    const expectedChallenge = readPasskeyChallenge(token, 'authenticate', stored.user_id);
    if (!expectedChallenge) {
      return clearChallenge(NextResponse.json({ error: 'Passkey sign-in expired. Try again.' }, { status: 400 }));
    }

    const { rpID, origin } = getPasskeyRequestConfig(request);
    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: stored.credential_id,
        publicKey: Buffer.from(stored.public_key, 'base64url'),
        counter: Number(stored.counter),
        transports: stored.transports || [],
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      return clearChallenge(NextResponse.json({ error: 'Passkey verification failed. Use your password instead.' }, { status: 401 }));
    }

    await query(
      'UPDATE passkey_credentials SET counter = $1 WHERE id = $2',
      [verification.authenticationInfo.newCounter, stored.id]
    );

    const safeUser = { id: stored.user_id, name: stored.name, email: stored.email, role: stored.role };
    return clearChallenge(jsonWithAuthCookie({ user: safeUser }, safeUser));
  } catch (err) {
    logDbError('passkeyAuthenticate', err);
    return clearChallenge(NextResponse.json({ error: 'Passkey sign-in failed.' }, { status: 500 }));
  }
}
