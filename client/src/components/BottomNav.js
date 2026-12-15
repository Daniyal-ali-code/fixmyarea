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
  dashboard: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6",
  clipboard: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6v4H9zM9 12h6M9 16h6",
};

// One tab: icon + label inside a glass pill when active.
function Tab({ href, label, icon, active }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-full text-[11px] font-medium leading-none transition-colors duration-200 active:scale-95 ${
        active
          ? "text-orange-600 dark:text-orange-400"
          : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-full transition-opacity duration-200 ${
          active ? "bg-orange-500/15 opacity-100" : "bg-transparent opacity-0"
        }`}
      />
      <Icon d={ICONS[icon]} className="relative w-5 h-5" />
      <span className="relative">{label}</span>
    </Link>
  );
}

// Center action: the orange "report" orb.
function CenterAction({ href, label, icon, active }) {
  return (
    <div className="relative flex flex-col items-center justify-center">
      <Link
        href={href}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className="btn-glow absolute -top-6 left-1/2 -translate-x-1/2 flex items-center justify-center w-12 h-12 rounded-full text-white ring-4 ring-white/50 dark:ring-white/10"
      >
        <Icon d={ICONS[icon]} className="w-6 h-6" />
      </Link>
      <span
        className={`mt-7 text-[11px] font-medium leading-none ${
          active
            ? "text-orange-600 dark:text-orange-400"
            : "text-slate-500 dark:text-slate-400"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

// Compact floating glass tab bar.
export default function BottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const isHome = pathname === "/";
  const isReports = pathname === "/reports" || pathname.startsWith("/reports/");
  const isNewReport = pathname === "/reports/new";
  const isDashboard = pathname === "/dashboard";
  const isProfile = pathname === "/profile";
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin");
  const isAdminUsers = pathname === "/admin/users";
  const isLogin = pathname === "/login";

  const shell = (children, cols) => (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pointer-events-none"
    >
      <div
        className={`glass-nav pointer-events-auto mx-auto max-w-xl rounded-full p-1 grid ${cols} min-h-[56px]`}
      >
        {children}
      </div>
    </nav>
  );

  if (loading) {
    return shell(<div className="min-h-[48px]" aria-hidden="true" />, "grid-cols-1");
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

  if (user.role === "admin") {
    return shell(
      <>
        <Tab href="/admin?tab=reports" label="All Reports" icon="clipboard" active={isAdmin && typeof window !== "undefined" && window.location.search.includes("tab=reports")} />
        <Tab href="/admin/users" label="Users" icon="users" active={isAdminUsers} />
        <CenterAction href="/admin" label="Dashboard" icon="dashboard" active={isAdmin && !isAdminUsers && !(typeof window !== "undefined" && window.location.search.includes("tab=reports"))} />
        <Tab href="/profile" label="My Profile" icon="user" active={isProfile} />
      </>,
      "grid-cols-4"
    );
  }

  const center = { href: "/reports/new", label: "Report", icon: "plus", active: isNewReport };

  return shell(
    <>
      <Tab href="/" label="Home" icon="home" active={isHome} />
      <Tab href="/reports" label="Reports" icon="reports" active={isReports && !isNewReport} />
      <CenterAction {...center} />
      <Tab href="/dashboard" label="My Reports" icon="user" active={isDashboard || isProfile} />
    </>,
    "grid-cols-4"
  );
}
