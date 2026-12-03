"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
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
  chipActive,
  chipInactive,
  eyebrowClass,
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

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-6 md:pt-14">
        {/* Greeting header */}
        <Reveal>
          <div className="glass-card p-6 md:p-8 mb-6">
            <div className="flex flex-wrap items-center gap-4 md:gap-5">
              <span
                className="flex h-16 w-16 md:h-20 md:w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-500 text-xl md:text-2xl font-extrabold text-white shadow-lg shadow-orange-500/30"
                aria-hidden="true"
              >
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className={eyebrowClass}>
                  <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                  My Reports
                </p>
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight mt-1.5">
                  {greetingFor(new Date())}, {firstName}
                </h1>
                <p className="text-slate-600 dark:text-slate-300 mt-1 truncate">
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

        {error && <Alert className="mb-6">{error}</Alert>}

        {/* Impact stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="My Reports"
            value={stats.total}
            icon={<PinIcon className="w-5 h-5" />}
            iconClass="bg-sky-500/15 text-sky-600 dark:text-sky-400"
            delay={0}
          />
          <StatCard
            label="Still Open"
            value={stats.open}
            icon={<span className="live-dot h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />}
            iconClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            delay={70}
          />
          <StatCard
            label="Resolved"
            value={stats.resolved}
            icon={<CheckIcon className="w-5 h-5" />}
            iconClass="bg-teal-500/15 text-teal-600 dark:text-teal-400"
            delay={140}
          />
          <StatCard
            label="Supports Received"
            value={stats.supportsReceived}
            icon={<HeartIcon className="w-5 h-5" filled />}
            iconClass="bg-rose-500/15 text-rose-500 dark:text-rose-400"
            delay={210}
          />
        </div>

        {/* Status filter */}
        <div
          className="flex gap-2 overflow-x-auto pb-2 mb-5 -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap"
          role="tablist"
          aria-label="Filter reports by status"
        >
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f)}
                className={`${active ? chipActive : chipInactive} min-h-11 shrink-0`}
              >
                {f === "all" ? "All" : STATUS_LABELS[f]}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {counts[f] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <ReportsSkeleton />
        ) : reports.length === 0 ? (
          <Reveal>
            <div className="glass-card p-10 md:p-14 text-center">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full glass text-orange-500 animate-float">
                <PinIcon className="w-9 h-9" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
                No reports yet
              </h2>
              <p className="text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-6 leading-relaxed">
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
          <div className="glass-card p-10 text-center animate-fade-in">
            <p className="text-slate-600 dark:text-slate-300 font-medium mb-5">
              No {STATUS_LABELS[filter]?.toLowerCase()} reports right now.
            </p>
            <button onClick={() => setFilter("all")} className={btnSecondary}>
              Show all reports
            </button>
          </div>
        ) : (
          <Stagger
            key={filter}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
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

function StatCard({ label, value, icon, iconClass, delay }) {
  return (
    <Reveal delay={delay}>
      <div className="glass-card glass-card-hover p-5 h-full">
        <span
          className={`mb-3 flex h-11 w-11 items-center justify-center rounded-2xl ${iconClass}`}
          aria-hidden="true"
        >
          {icon}
        </span>
        <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          <Counter value={value} />
        </p>
        <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
          {label}
        </p>
      </div>
    </Reveal>
  );
}
