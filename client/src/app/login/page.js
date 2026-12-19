"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { startAuthentication } from "@simplewebauthn/browser";
import { useAuth } from "@/components/AuthProvider";
import {
  Button,
  Alert,
  PinIcon,
  labelClass,
  inputClass,
  cardClass,
  eyebrowClass,
  textLinkClass,
} from "@/components/ui";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [passkeySubmitting, setPasskeySubmitting] = useState(false);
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
    if (!email.trim()) errs.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim()))
      errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Password is required.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }

      login(data.user);

      // Role-based landing
      if (data.user.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/");
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasskeyLogin() {
    setError("");
    setFieldErrors({});
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      setFieldErrors({ email: "Enter your account email to use a passkey." });
      return;
    }
    if (!window.isSecureContext || !window.PublicKeyCredential) {
      setError("Passkey sign-in requires a supported browser and a secure connection (HTTPS).");
      return;
    }

    setPasskeySubmitting(true);
    try {
      const optionsResponse = await fetch("/api/passkeys/authentication-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const optionsData = await optionsResponse.json();
      if (!optionsResponse.ok) throw new Error(optionsData.error || "Could not start passkey sign-in.");

      const credential = await startAuthentication({ optionsJSON: optionsData.options });
      const verifyResponse = await fetch("/api/passkeys/authenticate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(credential),
      });
      const result = await verifyResponse.json();
      if (!verifyResponse.ok) throw new Error(result.error || "Passkey sign-in failed.");

      login(result.user);
      router.push(result.user.role === "admin" ? "/admin" : "/");
    } catch (err) {
      if (err.name === "NotAllowedError" || err.name === "AbortError") {
        setError("Passkey sign-in was cancelled or timed out. You can try again or use your password.");
      } else {
        setError(err.message || "Passkey sign-in failed. Use your password instead.");
      }
    } finally {
      setPasskeySubmitting(false);
    }
  }

  return (
    <main className="flex items-center justify-center px-4 pt-8 pb-8 md:pt-10">
      <div className={`${cardClass} p-5 max-w-sm w-full animate-pop-in`}>
        <div className="mb-4 text-center">
          <span className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-xl btn-glow">
            <PinIcon className="w-5 h-5" />
          </span>
          <p className={`${eyebrowClass} justify-center`}>Welcome Back</p>
          <h1 className="text-xl font-medium tracking-tight text-slate-900 dark:text-white mt-1.5">
            Sign in
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Pick up right where you left your city.
          </p>
        </div>

        {error && <Alert className="mb-3">{error}</Alert>}

        <form onSubmit={handleSubmit} noValidate className="space-y-3">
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
                autoComplete="current-password"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "password-error" : undefined}
                className={`${inputClass} pr-14`}
                placeholder="••••••••"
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
            {fieldErrors.password && (
              <p id="password-error" role="alert" className="text-[13px] font-medium text-red-600 dark:text-red-400 mt-1">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="text-right -mt-1">
            <Link href="/forgot-password" className={textLinkClass}>
              Forgot password?
            </Link>
          </div>

          <Button type="submit" disabled={submitting || !mounted} className="w-full">
            {submitting ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              "Sign In"
            )}
          </Button>

          <div className="flex items-center gap-3 py-1" aria-hidden="true">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">or</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>

          <button
            type="button"
            onClick={handlePasskeyLogin}
            disabled={passkeySubmitting || submitting || !mounted || !email.trim()}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {passkeySubmitting ? (
              <span className="h-4 w-4 rounded-full border-2 border-current/30 border-t-current animate-spin" aria-hidden="true" />
            ) : (
              <FingerprintIcon />
            )}
            {passkeySubmitting ? "Verifying…" : "Sign in with fingerprint or Face ID"}
          </button>
        </form>

        <div className="mt-4 pt-3 border-t border-white/40 dark:border-white/10 text-center">
          <p className="text-[13px] text-slate-600 dark:text-slate-300">
            Don&apos;t have an account?{" "}
            <Link href="/register" className={textLinkClass}>
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

function FingerprintIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
      <path d="M12 11a2 2 0 0 0-2 2c0 3.5-.5 6-1.5 8" />
      <path d="M14 13c0 4-.4 6.5-1.2 9" />
      <path d="M8 13a4 4 0 0 1 8 0c0 2.5-.2 4.5-.7 6.5" />
      <path d="M6 13a6 6 0 0 1 12 0" />
      <path d="M4 13a8 8 0 0 1 16 0" />
      <path d="M12 3a10 10 0 0 1 10 10" />
    </svg>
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
