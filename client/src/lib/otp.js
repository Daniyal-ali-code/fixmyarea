// Helpers for the forgot-password OTP flow.
//
// The raw 6-digit code is shown to the user exactly once (inside the
// emailed message) and never stored: only its keyed HMAC digest goes
// in the password_reset_otps table, so a database-only leak does not
// enable offline guessing of the code. Codes are single-use, expire after
// 10 minutes, and allow at most 5 verify attempts.
import crypto from 'crypto';

function getOtpHashSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured before hashing password-reset codes');
  }
  return secret;
}

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

// Generate a new code. Returns { otp, otpHash }: the raw code goes
// in the email, the hash goes in the database. crypto.randomInt
// gives a uniform 6-digit number (100000–999999, leading zeros
// impossible by construction).
export function generateOtp() {
  const otp = String(crypto.randomInt(100000, 1000000));
  return { otp, otpHash: hashOtp(otp) };
}

// Keyed HMAC prevents a database-only leak from enabling a fast offline
// brute-force of the 6-digit code space. JWT_SECRET is server-only and
// already required by the authentication system.
export function hashOtp(otp) {
  return crypto.createHmac('sha256', getOtpHashSecret()).update(otp).digest('hex');
}

// Constant-time comparison of two hex digests. Returns false when
// the inputs differ in length instead of throwing.
export function hashesEqual(a, b) {
  const bufA = Buffer.from(a || '', 'utf8');
  const bufB = Buffer.from(b || '', 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Accept the legacy unkeyed digest only during the 10-minute OTP TTL
// after deployment, so codes already emailed before the HMAC upgrade remain usable.
export function verifyOtpHash(storedHash, otp) {
  const keyed = hashOtp(otp);
  const legacy = crypto.createHash('sha256').update(otp).digest('hex');
  return hashesEqual(storedHash, keyed) || hashesEqual(storedHash, legacy);
}

// A code is exactly 6 digits. Malformed input cannot match a stored
// hash; reject it before any database work.
export function isWellFormedOtp(otp) {
  return typeof otp === 'string' && /^\d{6}$/.test(otp);
}
