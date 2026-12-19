import { NextResponse } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { logDbError } from '@/lib/db';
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

    const { rpID } = getPasskeyRequestConfig(request);
    // Discoverable credentials let the authenticator identify the account,
    // so users do not need to type their email before using a passkey.
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      timeout: 60000,
    });

    const response = NextResponse.json({ options });
    response.cookies.set(
      PASSKEY_CHALLENGE_COOKIE,
      signPasskeyChallenge({ challenge: options.challenge, userId: null, flow: 'authenticate' }),
      passkeyChallengeCookieOptions()
    );
    return response;
  } catch (err) {
    logDbError('passkeyAuthenticationOptions', err);
    return NextResponse.json({ error: 'Could not start passkey sign-in.' }, { status: 500 });
  }
}
