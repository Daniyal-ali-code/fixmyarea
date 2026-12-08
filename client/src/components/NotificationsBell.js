"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { BellIcon, CheckIcon, ChatIcon, PinIcon } from "./ui";
import { STATUS_LABELS } from "@/lib/status";

// Notification bell: unread badge, glass dropdown panel, mark-all
// read. Polls every 30s while signed in.
export default function NotificationsBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [panelPosition, setPanelPosition] = useState({ left: 16, top: 72, width: 320 });
  const ref = useRef(null);

  const updatePanelPosition = useCallback(() => {
    const trigger = ref.current?.querySelector("button");
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, Math.max(0, window.innerWidth - 32));
    const left = Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
    setPanelPosition({ left, top: rect.bottom + 8, width });
  }, []);

  // Used by event handlers (panel open, mark-all rollback). The
  // polling effect below runs its own fetch so it can cancel cleanly.
  async function load() {
    try {
      const res = await fetch("/api/notifications", { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.notifications || []);
      setUnread(data.unread || 0);
      setLoaded(true);
    } catch {
      // silent — the bell just stays as-is
    }
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch("/api/notifications", { credentials: "include" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setItems(data.notifications || []);
        setUnread(data.unread || 0);
        setLoaded(true);
      } catch {
        // silent — the bell just stays as-is
      }
    }

    poll();
    const t = setInterval(poll, 30000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    updatePanelPosition();
    window.addEventListener("resize", updatePanelPosition);
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("resize", updatePanelPosition);
    };
  }, [open, updatePanelPosition]);

  if (!user) return null;

  async function markAllRead() {
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      load();
    }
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

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          if (!open) {
            updatePanelPosition();
            load();
          }
          setOpen((v) => !v);
        }}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative h-9 w-9 flex items-center justify-center rounded-full glass text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/15 transition active:scale-95"
      >
        <BellIcon className="w-4.5 h-4.5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-medium text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="animate-pop-in fixed rounded-2xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-950/95 shadow-2xl backdrop-blur-xl supports-[backdrop-filter]:bg-white/95 dark:supports-[backdrop-filter]:bg-slate-950/95 p-1.5 z-[60] max-h-[min(70vh,32rem)] overflow-y-auto overscroll-contain"
          style={{ left: panelPosition.left, top: panelPosition.top, width: panelPosition.width }}
        >
          <div className="flex items-center justify-between px-2.5 pt-1.5 pb-1">
            <p className="text-sm font-medium tracking-tight text-slate-900 dark:text-white">
              Notifications
            </p>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline min-h-8 px-1"
              >
                Mark all read
              </button>
            )}
          </div>
          {!loaded ? (
            <p className="px-3 py-5 text-[13px] text-slate-500 dark:text-slate-400 text-center">
              Loading…
            </p>
          ) : items.length === 0 ? (
            <p className="px-3 py-5 text-[13px] text-slate-500 dark:text-slate-400 text-center">
              No notifications yet. Updates on your reports will land here.
            </p>
          ) : (
            <ul className="flex flex-col">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.report_id ? `/reports/${n.report_id}` : "/dashboard"}
                    onClick={() => setOpen(false)}
                    className={`flex gap-2.5 rounded-xl px-2.5 py-2.5 transition hover:bg-white/60 dark:hover:bg-white/10 ${
                      n.is_read ? "opacity-70" : ""
                    }`}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
                      {n.type === "comment" ? (
                        <ChatIcon className="w-4 h-4" />
                      ) : n.type === "status_changed" && n.payload?.new_status === "resolved" ? (
                        <CheckIcon className="w-4 h-4" />
                      ) : (
                        <PinIcon className="w-4 h-4" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-slate-900 dark:text-white leading-snug">
                        {label(n)}
                      </span>
                      {n.report_title && (
                        <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                          {n.report_title}
                        </span>
                      )}
                      <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        {new Date(n.created_at).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </span>
                    {!n.is_read && (
                      <span className="ml-auto mt-2 h-2 w-2 shrink-0 rounded-full bg-orange-500" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="mt-1 flex min-h-10 items-center justify-center rounded-xl text-[13px] font-medium text-orange-600 transition hover:bg-white/60 active:scale-95 dark:text-orange-400 dark:hover:bg-white/10"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
