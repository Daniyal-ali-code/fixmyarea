"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import NotificationsBell from "./NotificationsBell";
import { useAuth } from "./AuthProvider";
import { PinIcon } from "./ui";

// Compact floating glass header: brand, theme, notifications, account.
export default function Header() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  function handleLogout() {
    logout();
    router.push("/");
  }

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div className="glass-nav max-w-6xl mx-auto rounded-full pl-2.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 min-h-9 rounded-full pr-1.5 group"
          aria-label="FixMyArea home"
        >
          <span className="btn-glow flex h-8 w-8 items-center justify-center rounded-full text-white transition group-active:scale-95">
            <PinIcon className="w-4 h-4" />
          </span>
          <span className="text-[15px] font-medium tracking-tight text-slate-900 dark:text-white max-[399px]:hidden">
            FixMyArea
          </span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <ThemeToggle />
          <NotificationsBell />

          {loading ? (
            <div className="h-9 w-20 shimmer rounded-full" aria-hidden="true" />
          ) : user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2 min-h-9 rounded-full pl-1 pr-1 sm:pr-2.5 hover:bg-white/60 dark:hover:bg-white/10 transition active:scale-95"
                aria-label={`Profile of ${user.name}`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[11px] font-medium text-white">
                  {initials}
                </span>
                <span className="hidden sm:block text-[13px] font-medium text-slate-800 dark:text-slate-100 max-w-28 truncate">
                  {user.name}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                aria-label="Log out"
                className="inline-flex h-9 w-9 sm:w-auto items-center justify-center gap-1.5 px-0 sm:px-3 text-[13px] font-medium rounded-full glass text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-white/15 transition active:scale-95"
              >
                <svg className="w-4 h-4 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3 py-1.5 min-h-9 inline-flex items-center text-[13px] font-medium rounded-full glass text-slate-800 dark:text-slate-100 hover:bg-white/80 dark:hover:bg-white/15 transition active:scale-95"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="btn-glow px-4 py-1.5 min-h-9 hidden sm:inline-flex items-center text-[13px] font-medium rounded-full"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
