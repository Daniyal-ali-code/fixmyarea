import { NextResponse } from 'next/server';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import {
  PASSKEY_CHALLENGE_COOKIE,
  passkeyChallengeCookieOptions,
  readPasskeyChallenge,
  getPasskeyRequestConfig,
} from '@/lib/passkeys';

export async function POST(request) {
  const responseCookie = { name: PASSKEY_CHALLENGE_COOKIE, value: '', options: { ...passkeyChallengeCookieOptions(), maxAge: 0 } };
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in to add a passkey.' }, { status: 401 });

    const token = request.cookies.get(PASSKEY_CHALLENGE_COOKIE)?.value;
    const expectedChallenge = readPasskeyChallenge(token, 'register', user.id);
    if (!expectedChallenge) {
      const response = NextResponse.json({ error: 'Passkey setup expired. Please try again.' }, { status: 400 });
      response.cookies.set(responseCookie.name, responseCookie.value, responseCookie.options);
      return response;
    }

    const body = await request.json();
    const { rpID, origin } = getPasskeyRequestConfig(request);
    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });

    if (!verification.verified || !verification.registrationInfo) {
      const response = NextResponse.json({ error: 'Your device could not verify this passkey.' }, { status: 400 });
      response.cookies.set(responseCookie.name, responseCookie.value, responseCookie.options);
      return response;
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const { rows: inserted } = await query(
      `INSERT INTO passkey_credentials
        (user_id, credential_id, public_key, counter, transports, device_type, backed_up)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (credential_id) DO NOTHING
       RETURNING id`,
      [
        user.id,
        credential.id,
        Buffer.from(credential.publicKey).toString('base64url'),
        credential.counter,
        credential.transports || [],
        credentialDeviceType || null,
        Boolean(credentialBackedUp),
      ]
    );
    if (!inserted.length) {
      const response = NextResponse.json({ error: 'This passkey is already linked to an account.' }, { status: 409 });
      response.cookies.set(responseCookie.name, responseCookie.value, responseCookie.options);
      return response;
    }

    const response = NextResponse.json({ verified: true });
    response.cookies.set(responseCookie.name, responseCookie.value, responseCookie.options);
    return response;
  } catch (err) {
    logDbError('passkeyRegistrationVerify', err);
    const response = NextResponse.json({ error: 'Passkey registration failed.' }, { status: 500 });
    response.cookies.set(responseCookie.name, responseCookie.value, responseCookie.options);
    return response;
  }
}
