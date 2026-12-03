"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import Modal from "@/components/Modal";
import { Reveal, Counter } from "@/components/Motion";
import { withGsap } from "@/lib/motion";
import {
  Alert,
  Button,
  LoadingNote,
  StatusBadge,
  CameraIcon,
  CheckIcon,
  XIcon,
  HeartIcon,
  PinIcon,
  textareaClass,
  labelClass,
  helperClass,
  btnPrimary,
  btnDangerSm,
  btnGhost,
  chipActive,
  chipInactive,
  eyebrowClass,
} from "@/components/ui";
import { STATUS_LABELS } from "@/lib/status";

const STATUS_OPTIONS = ["reported", "under_review", "in_progress", "resolved"];
const ACTION_STATUSES = ["reported", "under_review", "in_progress"];

const SORT_COLUMNS = [
  { key: "id", label: "ID", get: (r) => r.id },
  { key: "created_at", label: "Time", get: (r) => new Date(r.created_at).getTime() },
  { key: "title", label: "Title", get: (r) => (r.title || "").toLowerCase() },
  { key: "category_name", label: "Category", get: (r) => (r.category_name || "").toLowerCase() },
  { key: "reporter_name", label: "Reporter", get: (r) => (r.reporter_name || "").toLowerCase() },
  { key: "severity", label: "Severity", get: (r) => r.severity },
  { key: "support_count", label: "Support", get: (r) => r.support_count },
  { key: "priority_score", label: "Priority", get: (r) => Number(r.priority_score) },
  { key: "status", label: "Status", get: (r) => STATUS_OPTIONS.indexOf(r.status) },
];

const SEVERITY_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#fb923c", "#f43f5e"];

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function ageLabel(dateStr) {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day old";
  return `${days} days old`;
}

export default function AdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [reports, setReports] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [sortStack, setSortStack] = useState([{ key: "created_at", dir: "desc" }]);

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolutionImage, setResolutionImage] = useState(null);
  const [resolutionImagePreview, setResolutionImagePreview] = useState(null);
  const [resolutionSubmitting, setResolutionSubmitting] = useState(false);
  const [resolutionError, setResolutionError] = useState("");
  const previewRef = useRef(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
    }
    // Signed-in non-admins stay and see the "Admins only" card below
    // instead of a blank page followed by a surprise redirect.
  }, [user, authLoading, router]);

  async function refreshAnalytics() {
    try {
      const res = await fetch("/api/admin/analytics", { credentials: "include" });
      if (!res.ok) return;
      setAnalytics(await res.json());
      setAnalyticsError("");
    } catch (err) {
      console.error("Failed to refresh analytics:", err);
    }
  }

  useEffect(() => {
    if (!user || user?.role !== "admin") return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const [r1, r2] = await Promise.all([
          fetch("/api/admin/reports", { credentials: "include" }),
          fetch("/api/admin/analytics", { credentials: "include" }),
        ]);

        if (!r1.ok) {
          const body = await r1.json().catch(() => ({}));
          throw new Error(body.error || "Failed to load reports");
        }

        const reportsData = await r1.json();
        if (!cancelled) setReports(reportsData.reports || []);

        if (!r2.ok) {
          if (!cancelled) setAnalyticsError("Analytics could not be loaded.");
        } else {
          const analyticsData = await r2.json();
          if (!cancelled) setAnalytics(analyticsData);
        }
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

  // Escape closes the resolve modal.
  useEffect(() => {
    if (!resolveTarget) return;
    function onKeyDown(e) {
      if (e.key === "Escape") closeResolveModal();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resolveTarget]);

  async function changeStatus(id, status) {
    if (status === "resolved") {
      const target = reports.find((r) => r.id === id);
      openResolveModal(target);
      return;
    }

    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/reports/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: data.new_status } : r))
      );
      refreshAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function openResolveModal(report) {
    if (!report) return;
    setResolveTarget(report);
    setResolutionNote("");
    setResolutionImage(null);
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setResolutionImagePreview(null);
    setResolutionError("");
  }

  function closeResolveModal() {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setResolveTarget(null);
    setResolutionNote("");
    setResolutionImage(null);
    setResolutionImagePreview(null);
    setResolutionError("");
  }

  function handleResolutionImageChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setResolutionError("Image must be JPEG, PNG, or WEBP");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResolutionError("Image must be 5 MB or smaller");
      return;
    }
    setResolutionError("");
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setResolutionImage(file);
    setResolutionImagePreview(url);
  }

  async function submitResolution(e) {
    e.preventDefault();
    if (!resolveTarget) return;
    setResolutionError("");

    if (!resolutionNote.trim() || resolutionNote.trim().length < 5) {
      setResolutionError("Please write a note (at least 5 characters) describing the fix.");
      return;
    }
    if (!resolutionImage) {
      setResolutionError("Please upload a photo showing the fixed issue.");
      return;
    }

    setResolutionSubmitting(true);
    setBusyId(resolveTarget.id);

    try {
      const form = new FormData();
      form.append("status", "resolved");
      form.append("resolution_note", resolutionNote.trim());
      form.append("resolution_image", resolutionImage);

      const res = await fetch(`/api/admin/reports/${resolveTarget.id}/status`, {
        method: "PATCH",
        credentials: "include",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to mark as resolved");

      setReports((prev) =>
        prev.map((r) =>
          r.id === resolveTarget.id ? { ...r, ...data.report } : r
        )
      );
      refreshAnalytics();
      closeResolveModal();
    } catch (err) {
      setResolutionError(err.message);
    } finally {
      setResolutionSubmitting(false);
      setBusyId(null);
    }
  }

  async function deleteReport(id, title) {
    if (!confirm(`Delete report "${title}"? This cannot be undone.`)) return;
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setReports((prev) => prev.filter((r) => r.id !== id));
      refreshAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleSort(key, shiftKey) {
    setSortStack((prev) => {
      const existingIdx = prev.findIndex((s) => s.key === key);
      // Re-adding a column that is already sorted flips its direction
      // instead of resetting to asc — including Shift+click secondary sorts.
      const dir =
        existingIdx !== -1 && prev[existingIdx].dir === "asc"
          ? "desc"
          : "asc";
      if (!shiftKey) {
        return [{ key, dir }];
      }
      const without = prev.filter((s) => s.key !== key);
      return [...without, { key, dir }];
    });
  }

  const sortedReports = useMemo(() => {
    if (sortStack.length === 0) return reports;
    const copy = [...reports];
    copy.sort((a, b) => {
      for (const { key, dir } of sortStack) {
        const col = SORT_COLUMNS.find((c) => c.key === key);
        if (!col) continue;
        const av = col.get(a);
        const bv = col.get(b);
        if (av === bv) continue;
        const cmp = av < bv ? -1 : 1;
        return dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });
    return copy;
  }, [reports, sortStack]);

  if (authLoading) {
    return (
      <main>
        <div className="max-w-6xl mx-auto px-4">
          <LoadingNote>Loading…</LoadingNote>
        </div>
      </main>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <main>
        <div className="max-w-xl mx-auto px-4 pt-16 pb-10">
          <div className="glass-card p-10 text-center">
            <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <PinIcon className="w-7 h-7" />
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Admins only
            </h1>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              This console is for the FixMyArea admin team. Your reports and
              their progress live on your dashboard.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/dashboard" className={btnPrimary}>
                My reports
              </Link>
              <Link href="/reports" className={btnGhost}>
                Browse reports
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const summary = analytics?.summary;

  return (
    <main>
      {/* Admin keeps max-w-7xl deliberately — the analytics grid and
          report cards use the width; every other page is max-w-6xl. */}
      <div className="max-w-7xl mx-auto px-4 pt-10 pb-6 md:pt-14">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className={eyebrowClass}>
                <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                Admin Console
              </p>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05] mt-2">
                City pulse
              </h1>
              <p className="text-slate-600 dark:text-slate-300 mt-2">
                {user.name} · {user.email}
              </p>
            </div>
            <Link href="/" className={btnGhost}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
              Home
            </Link>
          </div>
        </Reveal>

        {error && <Alert className="mb-6">{error}</Alert>}
        {analyticsError && <Alert className="mb-6">{analyticsError}</Alert>}

        {loading && !analytics && <LoadingNote>Loading dashboard…</LoadingNote>}

        {/* ---------- Analytics ---------- */}
        {summary && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
              <StatCard label="Total Reports" value={summary.total} delay={0} />
              <StatCard label="Pending" value={summary.pending} delay={60} />
              <StatCard
                label="Resolution Rate"
                value={summary.resolution_rate}
                suffix="%"
                decimal
                delay={120}
              />
              <StatCard
                label="Avg. Resolution"
                value={summary.avg_resolution_hours}
                suffix="h"
                decimal
                delay={180}
              />
              <StatCard
                label="New (7 days)"
                value={summary.last_7_days}
                delay={240}
              />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
              <Reveal className="xl:col-span-2">
                <div className="glass-card p-5 md:p-6 h-full">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Last 14 days
                    </h2>
                    <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-sky-500" aria-hidden="true" />
                        Created
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        Resolved
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    Reports filed vs reports resolved each day.
                  </p>
                  <TrendChart trend={analytics.trend_14_days || []} />
                </div>
              </Reveal>

              <Reveal delay={100}>
                <div className="glass-card p-5 md:p-6 h-full">
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white mb-1">
                    Severity mix
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                    How serious the reported issues are.
                  </p>
                  <SeverityBars bySeverity={analytics.by_severity || []} />
                </div>
              </Reveal>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
              <Reveal>
                <div className="glass-card p-5 md:p-6 h-full">
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white mb-1">
                    Category performance
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                    Resolved out of total, per category.
                  </p>
                  <CategoryBars byCategory={analytics.by_category || []} />
                </div>
              </Reveal>

              <Reveal delay={80}>
                <div className="glass-card p-5 md:p-6 h-full">
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white mb-1">
                    Oldest pending
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    Waiting the longest for a fix.
                  </p>
                  {(analytics.oldest_pending || []).length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Nothing pending — the city is clear.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {analytics.oldest_pending.map((r) => (
                        <li key={r.id}>
                          <Link
                            href={`/reports/${r.id}`}
                            className="flex items-center gap-3 rounded-2xl px-3 py-2.5 min-h-11 transition hover:bg-white/60 dark:hover:bg-white/10"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {r.title}
                              </span>
                              <span className="block text-xs text-slate-500 dark:text-slate-400">
                                {r.category_name} · {ageLabel(r.created_at)}
                              </span>
                            </span>
                            <StatusBadge status={r.status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>

              <Reveal delay={160}>
                <div className="glass-card p-5 md:p-6 h-full">
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white mb-1">
                    Top reporters
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    Citizens keeping the city honest.
                  </p>
                  {(analytics.top_reporters || []).length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No reports yet.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {analytics.top_reporters.map((t, i) => (
                        <li
                          key={`${t.name}-${i}`}
                          className="flex items-center gap-3 rounded-2xl px-3 py-2.5 min-h-11"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-xs font-bold text-white">
                            {(t.name || "A").slice(0, 1).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {t.name}
                          </span>
                          <span className="rounded-full bg-orange-500/15 px-2.5 py-1 text-xs font-bold text-orange-600 dark:text-orange-400">
                            {t.reports}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>
            </div>
          </>
        )}

        {/* ---------- Report management ---------- */}
        <Reveal>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-4">
            Manage reports
          </h2>
        </Reveal>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 mr-1">
            Sort by
          </span>
          {SORT_COLUMNS.map((col) => {
            const idx = sortStack.findIndex((s) => s.key === col.key);
            const active = idx !== -1;
            const sortEntry = active ? sortStack[idx] : null;
            return (
              <button
                key={col.key}
                onClick={(e) => handleSort(col.key, e.shiftKey)}
                className={`${active ? chipActive : chipInactive} min-h-11`}
                title="Click to sort · Shift+click to add as secondary sort"
                aria-pressed={active}
              >
                {col.label}
                {active && (
                  <span className="ml-0.5 flex items-center" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`w-3 h-3 ${sortEntry.dir === "asc" ? "" : "rotate-180"}`}>
                      <path d="m18 15-6-6-6 6" />
                    </svg>
                    {sortStack.length > 1 && (
                      <sup className="ml-0.5 text-[10px]">{idx + 1}</sup>
                    )}
                  </span>
                )}
              </button>
            );
          })}
          {sortStack.length > 1 && (
            <button
              onClick={() => setSortStack([{ key: "created_at", dir: "desc" }])}
              className="ml-1 min-h-11 px-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 underline underline-offset-4 transition"
            >
              reset
            </button>
          )}
        </div>
        <p className="mb-5 text-[13px] text-slate-500 dark:text-slate-400">
          Click to sort by one column. Shift+click another column to add a secondary sort. Click the same column again to flip direction.
        </p>

        {sortedReports.length === 0 && !loading ? (
          <div className="glass-card p-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full glass text-orange-500">
              <PinIcon className="w-7 h-7" />
            </div>
            <p className="text-slate-600 dark:text-slate-300 font-medium">
              No reports yet.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {sortedReports.map((r) => (
              <ReportRow
                key={r.id}
                report={r}
                busy={busyId === r.id}
                onStatus={changeStatus}
                onDelete={deleteReport}
              />
            ))}
          </div>
        )}
      </div>

      {resolveTarget && (
        <Modal onClose={closeResolveModal} label="Mark as Resolved">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="min-w-0">
                <p className={eyebrowClass}>Resolve Report</p>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1.5">
                  Mark as Resolved
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {resolveTarget.title}
                </p>
              </div>
              <button
                onClick={closeResolveModal}
                className="h-11 w-11 -mr-2 -mt-1 flex items-center justify-center shrink-0 rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition active:scale-95"
                aria-label="Close"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
              Upload a photo showing the fixed issue and write a short note. This proof will be visible to the community.
            </p>

            {resolutionError && <Alert className="mb-4">{resolutionError}</Alert>}

            <form onSubmit={submitResolution} className="space-y-5">
              <div>
                <label className={labelClass}>
                  Proof Photo *
                </label>

                {resolutionImagePreview ? (
                  <div className="relative aspect-video glass rounded-3xl overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolutionImagePreview}
                      alt="Resolution preview"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (previewRef.current) {
                          URL.revokeObjectURL(previewRef.current);
                          previewRef.current = null;
                        }
                        setResolutionImage(null);
                        setResolutionImagePreview(null);
                      }}
                      className="absolute top-2.5 right-2.5 h-11 w-11 flex items-center justify-center bg-slate-950/60 backdrop-blur-md text-white rounded-full hover:bg-red-500/80 transition active:scale-95"
                      aria-label="Remove photo"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex min-h-24 items-center justify-center gap-2 px-4 py-6 text-center text-sm font-semibold text-slate-700 dark:text-slate-200 glass rounded-3xl border-dashed hover:bg-white/60 dark:hover:bg-white/10 transition cursor-pointer">
                    <CameraIcon className="w-5 h-5 text-orange-500" /> Click to upload proof photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleResolutionImageChange}
                      className="hidden"
                    />
                  </label>
                )}
                <p className={helperClass}>
                  JPEG, PNG, or WEBP · max 5 MB
                </p>
              </div>

              <div>
                <label htmlFor="resolutionNote" className={labelClass}>
                  What was fixed? *
                </label>
                <textarea
                  id="resolutionNote"
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  rows={3}
                  maxLength={500}
                  className={textareaClass}
                  placeholder="e.g. Pothole filled and asphalt leveled by the municipal team."
                />
                <p className={helperClass}>
                  {resolutionNote.length}/500 characters
                </p>
              </div>

              <div className="flex gap-3 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeResolveModal}
                  disabled={resolutionSubmitting}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={resolutionSubmitting}
                  className="flex-1"
                >
                  {resolutionSubmitting ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                      Marking…
                    </>
                  ) : (
                    "Mark Resolved"
                  )}
                </Button>
              </div>
            </form>
        </Modal>
      )}
    </main>
  );
}

function StatCard({ label, value, suffix = "", decimal = false, delay }) {
  return (
    <Reveal delay={delay}>
      <div className="glass-card glass-card-hover p-5 h-full">
        <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          {decimal ? (
            <>
              {Number(value).toLocaleString(undefined, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              {suffix}
            </>
          ) : (
            <Counter value={value} suffix={suffix} />
          )}
        </p>
        <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mt-2">
          {label}
        </p>
      </div>
    </Reveal>
  );
}

function SeverityDots({ severity }) {
  return (
    <span className="flex items-center gap-1" aria-label={`Severity ${severity} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`h-1.5 rounded-full ${
            n <= severity
              ? "w-3.5 bg-orange-500"
              : "w-1.5 bg-slate-300/70 dark:bg-white/20"
          }`}
        />
      ))}
    </span>
  );
}

function ReportRow({ report: r, busy, onStatus, onDelete }) {
  return (
    <article className="glass-card glass-card-hover p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="rounded-full bg-slate-900/5 dark:bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              #{r.id}
            </span>
            <StatusBadge status={r.status} />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {timeAgo(r.created_at)}
            </span>
          </div>
          <h3 className="text-lg font-bold tracking-tight leading-snug">
            <Link
              href={`/reports/${r.id}`}
              className="inline-flex min-h-11 items-center text-slate-900 dark:text-white hover:text-orange-600 dark:hover:text-orange-400 transition"
            >
              {r.title}
            </Link>
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{r.category_name}</span>
            <span>by {r.reporter_name}</span>
            {r.address && (
              <span className="flex items-center gap-1 min-w-0">
                <PinIcon className="w-3.5 h-3.5 shrink-0 text-orange-500" />
                <span className="truncate max-w-56">{r.address}</span>
              </span>
            )}
            <SeverityDots severity={r.severity} />
            <span className="flex items-center gap-1 font-semibold">
              <HeartIcon className="w-4 h-4 text-rose-500" filled={r.support_count > 0} />
              {r.support_count ?? 0}
            </span>
            <span>
              Priority{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {Number(r.priority_score).toFixed(1)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-white/40 dark:border-white/10 flex flex-wrap items-center gap-2">
        {ACTION_STATUSES.map((s) => {
          const active = r.status === s;
          return (
            <button
              key={s}
              onClick={() => onStatus(r.id, s)}
              disabled={busy || active}
              aria-pressed={active}
              aria-label={`Set status of report ${r.id} to ${STATUS_LABELS[s]}`}
              className={`${active ? chipActive : chipInactive} min-h-11 disabled:cursor-default disabled:opacity-60`}
            >
              {STATUS_LABELS[s]}
            </button>
          );
        })}
        {r.status === "resolved" ? (
          <span className={`${chipActive} min-h-11 cursor-default`} aria-current="true">
            <CheckIcon className="w-3.5 h-3.5" />
            Resolved
          </span>
        ) : (
          <button
            onClick={() => onStatus(r.id, "resolved")}
            disabled={busy}
            className={`${btnPrimary} min-h-11 px-5 py-2 text-[13px]`}
            aria-label={`Resolve report ${r.id}: ${r.title}`}
          >
            <CheckIcon className="w-4 h-4" />
            Resolve
          </button>
        )}
        <span className="flex-1" />
        <button
          onClick={() => onDelete(r.id, r.title)}
          disabled={busy}
          className={btnDangerSm}
          aria-label={`Delete report ${r.id}: ${r.title}`}
        >
          Delete
        </button>
      </div>
    </article>
  );
}

// Smooth SVG area/line chart: created (sky) vs resolved (emerald)
// over the last 14 days. Paths draw themselves in on mount.
const CHART_W = 640;
const CHART_H = 220;
const CHART_PAD = { top: 14, right: 14, bottom: 28, left: 30 };

function TrendChart({ trend }) {
  const ref = useRef(null);
  const W = CHART_W;
  const H = CHART_H;
  const PAD = CHART_PAD;

  const { createdPath, resolvedPath, createdArea, resolvedArea, points, max } =
    useMemo(() => {
      const days = trend.length || 14;
      const maxV = Math.max(1, ...trend.map((d) => Math.max(d.created, d.resolved)));
      const x = (i) => PAD.left + (i / Math.max(1, days - 1)) * (W - PAD.left - PAD.right);
      const y = (v) => PAD.top + (1 - v / maxV) * (H - PAD.top - PAD.bottom);
      const pts = (key) => trend.map((d, i) => [x(i), y(d[key])]);
      const smooth = (p) => {
        if (p.length === 0) return "";
        if (p.length === 1) return `M ${p[0][0]} ${p[0][1]}`;
        let d = `M ${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
        for (let i = 0; i < p.length - 1; i++) {
          const p0 = p[i - 1] || p[i];
          const p1 = p[i];
          const p2 = p[i + 1];
          const p3 = p[i + 2] || p2;
          const c1x = p1[0] + (p2[0] - p0[0]) / 6;
          const c1y = p1[1] + (p2[1] - p0[1]) / 6;
          const c2x = p2[0] - (p3[0] - p1[0]) / 6;
          const c2y = p2[1] - (p3[1] - p1[1]) / 6;
          d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
        }
        return d;
      };
      const area = (p) =>
        p.length === 0
          ? ""
          : `${smooth(p)} L ${p[p.length - 1][0].toFixed(1)} ${H - PAD.bottom} L ${p[0][0].toFixed(1)} ${H - PAD.bottom} Z`;
      const cp = pts("created");
      const rp = pts("resolved");
      return {
        createdPath: smooth(cp),
        resolvedPath: smooth(rp),
        createdArea: area(cp),
        resolvedArea: area(rp),
        points: { created: cp, resolved: rp },
        max: maxV,
      };
    }, [trend, W, H, PAD]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    withGsap((gsap) => {
      const lines = el.querySelectorAll("[data-chart-line]");
      const areas = el.querySelectorAll("[data-chart-area]");
      const dots = el.querySelectorAll("[data-chart-dot]");
      gsap.fromTo(
        lines,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1.1, ease: "power2.out", stagger: 0.15, overwrite: true }
      );
      gsap.fromTo(
        areas,
        { opacity: 0 },
        { opacity: 1, duration: 0.9, delay: 0.35, ease: "power1.out", overwrite: true }
      );
      gsap.fromTo(
        dots,
        { scale: 0, transformOrigin: "center" },
        { scale: 1, duration: 0.35, delay: 0.5, stagger: 0.03, ease: "back.out(2)", overwrite: true, clearProps: "transform" }
      );
    });
  }, [trend]);

  const dayLabel = (day) =>
    new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });

  return (
    <div ref={ref}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="img"
        aria-label={`Line chart of reports created and resolved over the last 14 days. Peak ${max} in one day.`}
      >
        <defs>
          <linearGradient id="trend-created" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="trend-resolved" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((f) => {
          const yy = PAD.top + (1 - f) * (H - PAD.top - PAD.bottom);
          return (
            <g key={f}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yy}
                y2={yy}
                className="stroke-slate-400/25 dark:stroke-white/10"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
              <text
                x={PAD.left - 8}
                y={yy + 4}
                textAnchor="end"
                fontSize="11"
                className="fill-slate-500 dark:fill-slate-400"
              >
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}

        <path data-chart-area d={createdArea} fill="url(#trend-created)" />
        <path data-chart-area d={resolvedArea} fill="url(#trend-resolved)" />
        <path
          data-chart-line
          d={createdPath}
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray="1"
        />
        <path
          data-chart-line
          d={resolvedPath}
          fill="none"
          stroke="#10b981"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray="1"
        />
        {points.created.map(([cx, cy], i) => (
          <circle key={`c${i}`} data-chart-dot cx={cx} cy={cy} r="3.5" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
        ))}
        {points.resolved.map(([cx, cy], i) => (
          <circle key={`r${i}`} data-chart-dot cx={cx} cy={cy} r="3.5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
        ))}

        {trend.length > 0 && (
          <>
            <text x={PAD.left} y={H - 8} fontSize="11" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[0].day)}
            </text>
            <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="11" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[Math.floor(trend.length / 2)].day)}
            </text>
            <text x={W - PAD.right} y={H - 8} textAnchor="end" fontSize="11" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[trend.length - 1].day)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

function CategoryBars({ byCategory }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(t);
  }, []);

  if (byCategory.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No categories yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {byCategory.map((c) => {
        const pct = c.total === 0 ? 0 : Math.round((c.resolved / c.total) * 100);
        return (
          <li key={c.id}>
            <div className="flex items-baseline justify-between gap-3 mb-1.5">
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {c.name}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                {c.resolved}/{c.total} · {pct}%
              </span>
            </div>
            <div
              className="h-2.5 rounded-full bg-slate-900/5 dark:bg-white/10 overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${c.name}: ${c.resolved} of ${c.total} resolved`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-[width] duration-700 ease-out"
                style={{ width: mounted ? `${pct}%` : "0%" }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SeverityBars({ bySeverity }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const counts = [1, 2, 3, 4, 5].map((sev) => ({
    sev,
    count: bySeverity.find((s) => s.severity === sev)?.count ?? 0,
  }));
  const max = Math.max(1, ...counts.map((c) => c.count));

  return (
    <ul className="flex flex-col gap-3.5">
      {counts.map(({ sev, count }) => (
        <li key={sev} className="flex items-center gap-3">
          <span className="w-14 shrink-0 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
            Level {sev}
          </span>
          <div
            className="h-2.5 flex-1 rounded-full bg-slate-900/5 dark:bg-white/10 overflow-hidden"
            role="progressbar"
            aria-valuenow={count}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-label={`Severity ${sev}: ${count} reports`}
          >
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{
                width: mounted ? `${(count / max) * 100}%` : "0%",
                backgroundColor: SEVERITY_COLORS[sev - 1],
              }}
            />
          </div>
          <span className="w-8 shrink-0 text-right text-sm font-bold text-slate-900 dark:text-white">
            {count}
          </span>
        </li>
      ))}
    </ul>
  );
}
