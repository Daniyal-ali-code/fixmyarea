"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { Reveal } from "@/components/Motion";
import {
  Alert,
  Button,
  EmptyState,
  LoadingNote,
  BellIcon,
  CheckIcon,
  ChatIcon,
  HeartIcon,
  PinIcon,
  btnGhost,
  eyebrowClass,
} from "@/components/ui";
import { STATUS_LABELS } from "@/lib/status";

function timeAgo(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function label(n) {
  if (n.type === "status_changed") {
    const status = STATUS_LABELS[n.payload?.new_status] || n.payload?.new_status;
    return `Status updated to ${status}`;
  }
  if (n.type === "comment") return "New comment on your report";
  if (n.type === "support") return "Someone supported your report";
  if (n.type === "new_report") return "New report filed";
  return "Update on your report";
}

function TypeIcon({ type }) {
  const cls = "w-5 h-5";
  if (type === "comment") return <ChatIcon className={cls} />;
  if (type === "support") return <HeartIcon className={cls} />;
  if (type === "new_report") return <PinIcon className={cls} />;
  return <CheckIcon className={cls} />;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/notifications", { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load notifications");
        const data = await res.json();
        if (cancelled) return;
        setNotifications(data.notifications || []);
        setUnread(data.unread || 0);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, router]);

  async function markRead(id) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnread((c) => Math.max(0, c - 1));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {
      // silent — the list refreshes on next visit
    }
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      // silent
    }
  }

  if (authLoading || loading) {
    return (
      <main>
        <div className="max-w-3xl mx-auto px-4 pt-10">
          <LoadingNote>Loading notifications…</LoadingNote>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className="max-w-3xl mx-auto px-4 pt-10 pb-8 md:pt-14">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className={eyebrowClass}>
                <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                Inbox
              </p>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05] mt-2">
                Notifications
              </h1>
              <p className="mt-2 text-slate-600 dark:text-slate-300">
                {unread > 0 ? `${unread} unread` : "All caught up"}
              </p>
            </div>
            {unread > 0 && (
              <Button variant="secondary" onClick={markAllRead}>
                Mark all read
              </Button>
            )}
          </div>
        </Reveal>

        {error && <Alert>{error}</Alert>}

        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications yet"
            action={
              <Link href="/reports" className={btnGhost}>
                Browse reports
              </Link>
            }
          >
            When an admin updates one of your reports, or a neighbour comments or
            supports it, you will see it here.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {notifications.map((n) => (
              <li key={n.id}>
                <div
                  className={`glass-card flex items-start gap-4 p-5 transition ${
                    n.is_read ? "opacity-70" : "ring-1 ring-orange-500/30"
                  }`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                      n.is_read
                        ? "bg-slate-500/10 text-slate-500 dark:text-slate-400"
                        : "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                    }`}
                  >
                    <TypeIcon type={n.type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {label(n)}
                    </p>
                    {n.report_title && (
                      <p className="mt-0.5 truncate text-sm text-slate-600 dark:text-slate-300">
                        {n.report_title}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500" suppressHydrationWarning>
                      {timeAgo(n.created_at)}
                    </p>
                    {n.report_id && (
                      <Link
                        href={`/reports/${n.report_id}`}
                        className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-orange-600 hover:underline dark:text-orange-400"
                      >
                        View report
                      </Link>
                    )}
                  </div>
                  {!n.is_read && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-slate-600 transition hover:text-orange-600 active:scale-95 dark:text-slate-300 dark:hover:text-orange-400"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
