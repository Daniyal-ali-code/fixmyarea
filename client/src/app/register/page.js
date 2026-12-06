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
  cardClass,
  eyebrowClass,
  textLinkClass,
} from "@/components/ui";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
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

  function validate() {
    const errs = {};
    if (!name.trim()) errs.name = "Your name is required.";
    if (!email.trim()) errs.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim()))
      errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Password is required.";
    else if (password.length < 8)
      errs.password = "Password must be at least 8 characters.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }

      login(data.user);
      router.push("/");
    } catch (err) {
      console.error("Register error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const passwordOk = password.length >= 8;

  return (
    <main className="flex items-center justify-center px-4 pt-8 pb-8 md:pt-10">
      <div className={`${cardClass} p-5 max-w-sm w-full animate-pop-in`}>
        <div className="mb-4 text-center">
          <span className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-xl btn-glow">
            <PinIcon className="w-5 h-5" />
          </span>
          <p className={`${eyebrowClass} justify-center`}>Join the Community</p>
          <h1 className="text-xl font-medium tracking-tight text-slate-900 dark:text-white mt-1.5">
            Create an account
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Report issues, back your neighbours, watch fixes happen.
          </p>
        </div>

        {error && <Alert className="mb-3">{error}</Alert>}

        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <div>
            <label htmlFor="name" className={labelClass}>
              Full Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "name-error" : undefined}
              className={inputClass}
              placeholder="Your name"
            />
            {fieldErrors.name && (
              <p id="name-error" role="alert" className="text-[13px] font-medium text-red-600 dark:text-red-400 mt-1">
                {fieldErrors.name}
              </p>
            )}
          </div>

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
              <p id="email-error" role="alert" className="text-[13px] font-medium text-red-600 dark:text-red-400 mt-1">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="password" className={labelClass}>
              Password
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
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white transition active:scale-95"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
            {fieldErrors.password ? (
              <p id="password-error" role="alert" className="text-[13px] font-medium text-red-600 dark:text-red-400 mt-1">
                {fieldErrors.password}
              </p>
            ) : (
              <p
                id="password-hint"
                className={`flex items-center gap-1.5 text-xs font-medium mt-1 transition ${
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
                At least 8 characters
              </p>
            )}
          </div>

          <Button type="submit" disabled={submitting || !mounted} className="w-full">
            {submitting ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                Creating account…
              </>
            ) : (
              "Create Account"
            )}
          </Button>
        </form>

        <div className="mt-4 pt-3 border-t border-white/40 dark:border-white/10 text-center">
          <p className="text-[13px] text-slate-600 dark:text-slate-300">
            Already have an account?{" "}
            <Link href="/login" className={textLinkClass}>
              Sign in
            </Link>
          </p>
        </div>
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
