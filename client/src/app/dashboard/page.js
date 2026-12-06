"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import Tabs from "@/components/Tabs";
import { useAuth } from "@/components/AuthProvider";
import { Stagger, Reveal, Counter } from "@/components/Motion";
import {
  Alert,
  LoadingNote,
  ReportsSkeleton,
  PinIcon,
  HeartIcon,
  CheckIcon,
  btnPrimary,
  btnSecondary,
  cardClass,
  eyebrowClass,
  h1Class,
  h2Class,
} from "@/components/ui";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/status";

const FILTERS = ["all", ...STATUS_ORDER];

function greetingFor(date) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function initials(name) {
  return (name || "C")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (user.role === "admin") {
      router.push("/admin");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user || user.role === "admin") return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/reports?mine=true", {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to load your reports");
        const data = await res.json();
        if (!cancelled) setReports(data.reports || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const stats = useMemo(() => {
    const resolved = reports.filter((r) => r.status === "resolved").length;
    const open = reports.filter((r) => r.status !== "resolved").length;
    const supportsReceived = reports.reduce(
      (sum, r) => sum + (r.support_count || 0),
      0
    );
    return { total: reports.length, resolved, open, supportsReceived };
  }, [reports]);

  const counts = useMemo(() => {
    const map = { all: reports.length };
    for (const s of STATUS_ORDER) {
      map[s] = reports.filter((r) => r.status === s).length;
    }
    return map;
  }, [reports]);

  const visible = useMemo(
    () =>
      filter === "all"
        ? reports
        : reports.filter((r) => r.status === filter),
    [reports, filter]
  );

  if (authLoading || (!user && !error)) {
    return (
      <main>
        <div className="max-w-6xl mx-auto px-4">
          <LoadingNote>Loading…</LoadingNote>
        </div>
      </main>
    );
  }

  if (!user || user.role === "admin") return null;

  const firstName = (user.name || "there").split(/\s+/)[0];

  const statItems = [
    {
      label: "My Reports",
      value: stats.total,
      icon: <PinIcon className="w-4 h-4" />,
      iconClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    },
    {
      label: "Still Open",
      value: stats.open,
      icon: <span className="live-dot h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />,
      iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Resolved",
      value: stats.resolved,
      icon: <CheckIcon className="w-4 h-4" />,
      iconClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
    },
    {
      label: "Supports Received",
      value: stats.supportsReceived,
      icon: <HeartIcon className="w-4 h-4" filled />,
      iconClass: "bg-rose-500/15 text-rose-500 dark:text-rose-400",
    },
  ];

  const tabs = FILTERS.map((f) => ({
    id: f,
    label: f === "all" ? "All" : STATUS_LABELS[f],
    count: counts[f] ?? 0,
  }));

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-5 pb-6">
        {/* Greeting header */}
        <Reveal>
          <div className={`${cardClass} p-4 mb-3`}>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-500 text-base font-medium text-white"
                aria-hidden="true"
              >
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`${eyebrowClass} mb-1`}>
                  <span className="h-px w-5 bg-orange-500/60" aria-hidden="true" />
                  My Reports
                </p>
                <h1 className={h1Class}>
                  {greetingFor(new Date())}, {firstName}
                </h1>
                <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  {user.email}
                </p>
              </div>
              <Link href="/reports/new" className={`${btnPrimary} shrink-0`}>
                <PinIcon className="w-4 h-4" />
                Report an Issue
              </Link>
            </div>
          </div>
        </Reveal>

        {error && <Alert className="mb-3">{error}</Alert>}

        {/* Impact stats — one slim strip */}
        <div className={`${cardClass} p-3.5 mb-3 grid grid-cols-2 lg:grid-cols-4 gap-3`}>
          {statItems.map((s) => (
            <div key={s.label} className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${s.iconClass}`}
                aria-hidden="true"
              >
                {s.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-xl font-medium leading-none text-slate-900 dark:text-white">
                  <Counter value={s.value} />
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {s.label}
                </span>
              </span>
            </div>
          ))}
        </div>

        {/* Status filter */}
        <div className="mb-3">
          <Tabs
            tabs={tabs}
            active={filter}
            onChange={setFilter}
            label="Filter reports by status"
          />
        </div>

        {loading ? (
          <ReportsSkeleton />
        ) : reports.length === 0 ? (
          <Reveal>
            <div className={`${cardClass} p-4 text-center`}>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full glass text-orange-500">
                <PinIcon className="w-5 h-5" />
              </div>
              <h2 className={`${h2Class} mb-1.5`}>No reports yet</h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-3 leading-relaxed">
                Spotted a pothole, a broken streetlight or a pile of garbage?
                Report it here and track the fix from start to finish.
              </p>
              <Link href="/reports/new" className={btnPrimary}>
                <PinIcon className="w-4 h-4" />
                Report your first issue
              </Link>
            </div>
          </Reveal>
        ) : visible.length === 0 ? (
          <div className={`${cardClass} p-4 text-center animate-fade-in`}>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium mb-3">
              No {STATUS_LABELS[filter]?.toLowerCase()} reports right now.
            </p>
            <button onClick={() => setFilter("all")} className={btnSecondary}>
              Show all reports
            </button>
          </div>
        ) : (
          <Stagger
            key={filter}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {visible.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </Stagger>
        )}
      </div>
    </main>
  );
}
