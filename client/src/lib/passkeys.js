import 'server-only';
import jwt from 'jsonwebtoken';

export const PASSKEY_CHALLENGE_COOKIE = 'fixmyarea_passkey_challenge';

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }
  return value;
}

export function signPasskeyChallenge({ challenge, userId, flow }) {
  return jwt.sign(
    { challenge, userId, flow, purpose: 'passkey-challenge' },
    secret(),
    { algorithm: 'HS256', expiresIn: '5m' }
  );
}

export function readPasskeyChallenge(token, flow, userId) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    if (
      payload.purpose !== 'passkey-challenge' ||
      payload.flow !== flow ||
      (userId != null && String(payload.userId) !== String(userId))
    ) return null;
    return payload.challenge;
  } catch {
    return null;
  }
}

export function passkeyChallengeCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 5 * 60,
  };
}

export function getPasskeyRequestConfig(request) {
  const url = new URL(request.url);
  return {
    rpName: 'FixMyArea',
    rpID: url.hostname,
    origin: url.origin,
  };
}
