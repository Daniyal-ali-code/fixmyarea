"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import {
  Button,
  Alert,
  PinIcon,
  CheckIcon,
  labelClass,
  inputClass,
  eyebrowClass,
  textLinkClass,
} from "@/components/ui";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Keep submit disabled until React has hydrated, so a fast tap
  // cannot submit empty state before the inputs are wired up.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    if (!loading && user) {
      router.push(user.role === "admin" ? "/admin" : "/");
    }
  }, [loading, user, router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setFieldError("Email is required.");
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setFieldError("");
    setSubmitting(true);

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

      setSent(true);
    } catch (err) {
      console.error("Forgot password error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex items-center justify-center px-4 pt-12 pb-10 md:pt-16">
      <div className="glass-strong rounded-[2rem] p-7 md:p-9 max-w-md w-full animate-pop-in">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-orange-400 to-rose-500 text-white shadow-lg shadow-orange-500/30 animate-float">
            <PinIcon className="w-8 h-8" />
          </span>
          <p className={`${eyebrowClass} justify-center`}>Reset Password</p>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">
            Forgot password?
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2">
            No worries — a fresh code gets you back in.
          </p>
        </div>

        {sent ? (
          <div className="animate-fade-in">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckIcon className="w-7 h-7" />
            </div>
            <Alert tone="success">
              If an account exists for that email, a 6-digit code has
              been sent. The code works for 10 minutes.{" "}
              <Link
                href={`/reset-password?email=${encodeURIComponent(email)}`}
                className="inline-flex items-center min-h-11 py-1 px-1 -mx-1 underline underline-offset-2 font-semibold hover:text-emerald-500 transition"
              >
                Enter your code
              </Link>
              .
            </Alert>
          </div>
        ) : (
          <>
            {error && <Alert className="mb-5">{error}</Alert>}

            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
              Enter the email you signed up with and we will send you a
              6-digit code to reset your password.
            </p>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
                    setFieldError("");
                  }}
                  autoComplete="email"
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? "email-error" : undefined}
                  className={inputClass}
                  placeholder="you@example.com"
                />
                {fieldError && (
                  <p id="email-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400 mt-1.5">
                    {fieldError}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={submitting || !mounted} className="w-full">
                {submitting ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  "Send Reset Code"
                )}
              </Button>
            </form>
          </>
        )}

        <div className="mt-7 pt-6 border-t border-white/40 dark:border-white/10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Remembered your password?{" "}
            <Link href="/login" className={textLinkClass}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
