"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

// Inline SVG icons — no icon library, stroke inherits the tab color.
function Icon({ d, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  home: "M3 11.5 12 3l9 8.5M5.5 10.5V21h13v-10.5",
  reports: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  plus: "M12 5v14M5 12h14",
  user: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 21a7 7 0 0 1 14 0",
  login: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
  shield: "M12 3l7 3v5c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V6l7-3zM9 12l2 2 4-4",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
};

// One tab: icon + label inside a springy glass pill when active.
function Tab({ href, label, icon, active }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] rounded-full text-[11px] leading-none transition-all duration-300 active:scale-95 ${
        active
          ? "text-orange-600 dark:text-orange-400 font-bold"
          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full transition-all duration-300 ${
          active
            ? "bg-orange-500/15 scale-100 opacity-100"
            : "bg-transparent scale-75 opacity-0"
        }`}
      />
      <Icon
        d={ICONS[icon]}
        className={`relative w-6 h-6 transition-transform duration-300 ${active ? "-translate-y-0.5 scale-110" : ""}`}
      />
      <span className="relative">{label}</span>
    </Link>
  );
}

// Center action: the glowing orange "report" orb.
function CenterAction({ href, label, icon, active }) {
  return (
    <div className="relative flex flex-col items-center justify-center">
      <Link
        href={href}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className="btn-glow absolute -top-7 left-1/2 -translate-x-1/2 flex items-center justify-center w-14 h-14 rounded-full text-white ring-4 ring-white/50 dark:ring-white/10"
      >
        <Icon d={ICONS[icon]} className="w-7 h-7" />
      </Link>
      <span
        className={`mt-8 text-[11px] leading-none ${
          active
            ? "text-orange-600 dark:text-orange-400 font-bold"
            : "text-slate-500 dark:text-slate-400 font-medium"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

// iOS-style floating glass tab bar.
export default function BottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const isHome = pathname === "/";
  const isReports = pathname === "/reports" || pathname.startsWith("/reports/");
  const isNewReport = pathname === "/reports/new";
  const isDashboard = pathname === "/dashboard";
  const isProfile = pathname === "/profile";
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin");
  const isLogin = pathname === "/login";

  const shell = (children, cols) => (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pointer-events-none"
    >
      <div
        className={`glass-nav pointer-events-auto mx-auto max-w-xl rounded-full p-1.5 grid ${cols} min-h-[62px]`}
      >
        {children}
      </div>
    </nav>
  );

  if (loading) {
    return shell(<div className="min-h-[54px]" aria-hidden="true" />, "grid-cols-1");
  }

  if (!user) {
    return shell(
      <>
        <Tab href="/" label="Home" icon="home" active={isHome} />
        <Tab href="/reports" label="Reports" icon="reports" active={isReports} />
        <Tab href="/login" label="Login" icon="login" active={isLogin} />
      </>,
      "grid-cols-3"
    );
  }

  const center =
    user.role === "admin"
      ? { href: "/admin", label: "Admin", icon: "shield", active: isAdmin }
      : { href: "/reports/new", label: "Report", icon: "plus", active: isNewReport };

  return shell(
    <>
      <Tab href="/" label="Home" icon="home" active={isHome} />
      <Tab href="/reports" label="Reports" icon="reports" active={isReports && !isNewReport} />
      <CenterAction {...center} />
      <Tab
        href="/dashboard"
        label="My Reports"
        icon="user"
        active={isDashboard || isProfile}
      />
    </>,
    "grid-cols-4"
  );
}
