"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Button,
  Alert,
  PinIcon,
  CheckIcon,
  labelClass,
  inputClass,
  eyebrowClass,
} from "@/components/ui";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [otp, setOtp] = useState("");
  // Step 1: verify the code. Step 2: choose a new password. The
  // password fields are not shown (or submitted) until the code is
  // verified — that is the point of the two-step flow.
  const [step, setStep] = useState(1);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Keep submit disabled until React has hydrated, so a fast tap
  // cannot submit empty state before the inputs are wired up.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [resendMessage, setResendMessage] = useState("");
  const [resending, setResending] = useState(false);

  async function handleVerifyCode(e) {
    e.preventDefault();
    setError("");
    setResendMessage("");

    const errs = {};
    if (!email.trim()) errs.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim()))
      errs.email = "Enter a valid email address.";
    if (!/^\d{6}$/.test(otp.trim())) {
      errs.otp = "Enter the 6-digit code from your email.";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/verify-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: otp.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong. Try again.");
        return;
      }

      // The code is verified but NOT consumed — the reset endpoint
      // verifies it again and marks it used with the password
      // change, so the security invariant does not change.
      setStep(2);
    } catch (err) {
      console.error("Verify code error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError("");

    const errs = {};
    if (password.length < 8 || password.length > 72) {
      errs.password = "Password must be between 8 and 72 characters.";
    }
    if (password !== confirm) {
      errs.confirm = "Passwords do not match.";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: otp.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong. Try again.");
        // A rejected code (expired, or used up by then) sends the
        // user back to step 1 to enter a fresh code.
        if (data.error === "Invalid or expired code") {
          setStep(1);
        }
        return;
      }

      setDone(true);
    } catch (err) {
      console.error("Reset password error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError("");
    setResendMessage("");
    if (!email.trim()) {
      setFieldErrors({ email: "Enter your email first, then request a new code." });
      return;
    }
    setFieldErrors({});
    setResending(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Try again.");
        return;
      }
      setResendMessage(
        "If an account exists for that email, a new 6-digit code has been sent."
      );
    } catch (err) {
      console.error("Resend code error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setResending(false);
    }
  }

  function handleBackToCode() {
    setError("");
    setFieldErrors({});
    setPassword("");
    setConfirm("");
    setStep(1);
  }

  const passwordOk = password.length >= 8 && password.length <= 72;
  const confirmOk = confirm.length > 0 && password === confirm;

  return (
    <main className="flex items-center justify-center px-4 pt-12 pb-10 md:pt-16">
      <div className="glass-strong rounded-[2rem] p-7 md:p-9 max-w-md w-full animate-pop-in">
        <div className="mb-7 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-orange-400 to-rose-500 text-white shadow-lg shadow-orange-500/30 animate-float">
            <PinIcon className="w-8 h-8" />
          </span>
          <p className={`${eyebrowClass} justify-center`}>Reset Password</p>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">
            {done
              ? "Password reset"
              : step === 1
                ? "Enter your code"
                : "Choose a new password"}
          </h1>
          {!done && (
            <div className="mt-4" aria-label={`Step ${step} of 2`}>
              <div className="flex justify-center gap-2" aria-hidden="true">
                <span
                  className={`h-2 rounded-full transition-all duration-500 ${
                    step >= 1 ? "w-10 bg-orange-500" : "w-5 bg-slate-900/10 dark:bg-white/15"
                  }`}
                />
                <span
                  className={`h-2 rounded-full transition-all duration-500 ${
                    step >= 2 ? "w-10 bg-orange-500" : "w-5 bg-slate-900/10 dark:bg-white/15"
                  }`}
                />
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Step {step} of 2
              </p>
            </div>
          )}
        </div>

        {done ? (
          <div className="animate-fade-in">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckIcon className="w-7 h-7" />
            </div>
            <Alert tone="success">
              Your password has been reset.{" "}
              <Link
                href="/login"
                className="inline-flex items-center min-h-11 py-1 px-1 -mx-1 underline underline-offset-2 font-semibold hover:text-emerald-500 transition"
              >
                Sign in with your new password
              </Link>
              .
            </Alert>
          </div>
        ) : (
          <>
            {error && <Alert className="mb-5">{error}</Alert>}
            {resendMessage && (
              <Alert tone="success" className="mb-5">
                {resendMessage}
              </Alert>
            )}

            {step === 1 ? (
              <div className="animate-fade-in">
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
                  Enter the 6-digit code we emailed you. The code works
                  for 10 minutes.
                </p>

                <form onSubmit={handleVerifyCode} noValidate className="space-y-5">
                  <div>
                    <label htmlFor="email" className={labelClass}>
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setFieldErrors((p) => ({ ...p, email: undefined }));
                      }}
                      autoComplete="email"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "email-error" : undefined}
                      className={inputClass}
                      placeholder="you@example.com"
                    />
                    {fieldErrors.email && (
                      <p id="email-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400 mt-1.5">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="otp" className={labelClass}>
                      6-Digit Code
                    </label>
                    <input
                      id="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                        setFieldErrors((p) => ({ ...p, otp: undefined }));
                      }}
                      aria-invalid={Boolean(fieldErrors.otp)}
                      aria-describedby={fieldErrors.otp ? "otp-error" : undefined}
                      className={`${inputClass} text-center text-2xl font-bold tracking-[0.45em] pl-[calc(1.25rem+0.45em)]`}
                      placeholder="123456"
                    />
                    {fieldErrors.otp && (
                      <p id="otp-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400 mt-1.5">
                        {fieldErrors.otp}
                      </p>
                    )}
                  </div>

                  <Button type="submit" disabled={submitting || !mounted} className="w-full">
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                        Verifying…
                      </>
                    ) : (
                      "Verify Code"
                    )}
                  </Button>
                </form>
              </div>
            ) : (
              <div className="animate-fade-in">
                <Alert tone="success" className="mb-5 flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Code verified — now choose a new password for{" "}
                    <span className="font-semibold">{email}</span>.
                  </span>
                </Alert>

                <form onSubmit={handleResetPassword} noValidate className="space-y-5">
                  <div>
                    <label htmlFor="password" className={labelClass}>
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setFieldErrors((p) => ({ ...p, password: undefined }));
                        }}
                        autoComplete="new-password"
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
                        className={`${inputClass} pr-14`}
                        placeholder="At least 8 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white transition active:scale-95"
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p id="password-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400 mt-1.5">
                        {fieldErrors.password}
                      </p>
                    ) : (
                      <p
                        id="password-hint"
                        className={`flex items-center gap-1.5 text-xs font-medium mt-1.5 transition ${
                          passwordOk
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full transition ${
                            passwordOk
                              ? "bg-emerald-500 text-white"
                              : "bg-slate-900/10 dark:bg-white/15 text-transparent"
                          }`}
                          aria-hidden="true"
                        >
                          <CheckIcon className="w-3 h-3" />
                        </span>
                        8 to 72 characters
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="confirm" className={labelClass}>
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="confirm"
                        type={showConfirm ? "text" : "password"}
                        value={confirm}
                        onChange={(e) => {
                          setConfirm(e.target.value);
                          setFieldErrors((p) => ({ ...p, confirm: undefined }));
                        }}
                        autoComplete="new-password"
                        aria-invalid={Boolean(fieldErrors.confirm)}
                        aria-describedby={fieldErrors.confirm ? "confirm-error" : confirmOk ? "confirm-hint" : undefined}
                        className={`${inputClass} pr-14`}
                        placeholder="Repeat your new password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? "Hide password" : "Show password"}
                        aria-pressed={showConfirm}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-11 w-11 flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white transition active:scale-95"
                      >
                        {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {fieldErrors.confirm ? (
                      <p id="confirm-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400 mt-1.5">
                        {fieldErrors.confirm}
                      </p>
                    ) : (
                      confirmOk && (
                        <p id="confirm-hint" className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-1.5">
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white" aria-hidden="true">
                            <CheckIcon className="w-3 h-3" />
                          </span>
                          Passwords match
                        </p>
                      )
                    )}
                  </div>

                  <Button type="submit" disabled={submitting || !mounted} className="w-full">
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                        Resetting…
                      </>
                    ) : (
                      "Reset Password"
                    )}
                  </Button>
                </form>

                <p className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={handleBackToCode}
                    className="inline-flex items-center gap-1.5 min-h-11 py-1 px-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 underline underline-offset-4 transition"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
                      <path d="m12 19-7-7 7-7" />
                      <path d="M19 12H5" />
                    </svg>
                    Back to code
                  </button>
                </p>
              </div>
            )}
          </>
        )}

        {step === 1 && !done && (
          <div className="mt-7 pt-6 border-t border-white/40 dark:border-white/10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Didn&apos;t get a code?{" "}
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex items-center min-h-11 py-1 px-1 -mx-1 font-medium text-orange-600 dark:text-orange-400 hover:text-orange-500 underline underline-offset-4 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resending ? "Sending…" : "Resend code"}
              </button>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
      <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
      <path d="M10.73 5.08a10.43 10.43 0 0 1 11.21 6.92 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2.06 12a1 1 0 0 0 0 .7 10.75 10.75 0 0 0 19.88 0 1 1 0 0 0 0-.7 10.4 10.4 0 0 0-1.67-2.68" />
      <path d="M14.12 14.12A3 3 0 1 1 9.88 9.88" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
