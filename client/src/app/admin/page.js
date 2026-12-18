"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useAuth } from "@/components/AuthProvider";
import Modal from "@/components/Modal";
import Tabs from "@/components/Tabs";
import AdminActivityLog from "@/components/AdminActivityLog";
import ConfirmModal from "@/components/ConfirmModal";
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
  ArrowLeftIcon,
  textareaClass,
  labelClass,
  helperClass,
  btnPrimary,
  btnDangerSm,
  btnGhost,
  chipActive,
  chipInactive,
  cardClass,
  eyebrowClass,
  h1Class,
  h2Class,
  h3Class,
} from "@/components/ui";
import { STATUS_LABELS } from "@/lib/status";

const AdminReportsMap = dynamic(() => import("@/components/ReportsMap"), {
  ssr: false,
  loading: () => <div className="map-reports glass-card shimmer" aria-hidden="true" />,
});

const STATUS_OPTIONS = ["reported", "under_review", "in_progress", "resolved"];
const ACTION_STATUSES = ["reported", "under_review", "in_progress"];

const REPORTS_PAGE_SIZE = 50;

const SORT_COLUMNS = [
  { key: "id", label: "ID", get: (r) => r.id },
  { key: "created_at", label: "Time", get: (r) => new Date(r.created_at).getTime() },
  { key: "title", label: "Title", get: (r) => (r.title || "").toLowerCase() },
  { key: "category_name", label: "Category", get: (r) => (r.category_name || "").toLowerCase() },
  { key: "reporter_name", label: "Reporter", get: (r) => (r.reporter_name || "").toLowerCase() },
  { key: "severity", label: "Severity", get: (r) => r.severity },
  { key: "support_count", label: "Support", get: (r) => r.support_count },
  { key: "priority_rank", label: "Priority", get: (r) => Number(r.priority_rank) },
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
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuth();

  const [reports, setReports] = useState([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [mapReports, setMapReports] = useState([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    setActiveTab(pathname === "/admin/reports" ? "reports" : "overview");
  }, [pathname]);
  const [sortStack, setSortStack] = useState([{ key: "priority_rank", dir: "desc" }]);

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resolutionImage, setResolutionImage] = useState(null);
  const [resolutionImagePreview, setResolutionImagePreview] = useState(null);
  const [resolutionSubmitting, setResolutionSubmitting] = useState(false);
  const [resolutionError, setResolutionError] = useState("");
  const previewRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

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
        const [r2, r3] = await Promise.all([
          fetch("/api/admin/analytics", { credentials: "include" }),
          fetch("/api/admin/map-reports", { credentials: "include" }),
        ]);

        if (!r2.ok) {
          if (!cancelled) setAnalyticsError("Analytics could not be loaded.");
        } else {
          const analyticsData = await r2.json();
          if (!cancelled) setAnalytics(analyticsData);
        }

        if (!r3.ok) {
          if (!cancelled) setMapError("The report locations map could not be loaded.");
        } else {
          const mapData = await r3.json();
          if (!cancelled) setMapReports(mapData.reports || []);
        }
        if (!cancelled) setMapLoading(false);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setMapLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    let cancelled = false;

    (async () => {
      setReportsLoading(true);
      try {
        const offset = (reportsPage - 1) * REPORTS_PAGE_SIZE;
        const res = await fetch(
          `/api/admin/reports?limit=${REPORTS_PAGE_SIZE}&offset=${offset}`,
          { credentials: "include" }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load reports");
        if (!cancelled) {
          setReports(data.reports || []);
          setReportsTotal(data.total || 0);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setReportsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, reportsPage]);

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

  function requestDelete(id, title) {
    setDeleteTarget({ id, title });
  }

  function closeDeleteConfirm() {
    if (deleteBusy) return;
    setDeleteTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteBusy) return;
    const { id } = deleteTarget;
    setDeleteBusy(true);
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
      setReportsTotal((prev) => Math.max(0, prev - 1));
      if (reports.length === 1 && reportsPage > 1) setReportsPage((page) => page - 1);
      setDeleteTarget(null);
      refreshAnalytics();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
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
        if (av === bv) {
          if (key === "priority_rank") {
            const supportDiff = Number(b.support_count || 0) - Number(a.support_count || 0);
            if (supportDiff !== 0) return dir === "desc" ? supportDiff : -supportDiff;
            const ageDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            if (ageDiff !== 0) return dir === "desc" ? ageDiff : -ageDiff;
          }
          continue;
        }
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
        <div className="max-w-xl mx-auto px-4 pt-8 pb-10">
          <div className={`${cardClass} p-8 text-center`}>
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <PinIcon className="w-5 h-5" />
            </span>
            <h1 className={h2Class}>
              Admins only
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              This console is for the FixMyArea admin team. Your reports and
              their progress live on your dashboard.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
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

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "reports", label: "Reports", count: reports.length },
    { id: "insights", label: "Insights" },
    { id: "maps", label: "Maps" },
    { id: "activity", label: "Activity Log" },
  ];

  return (
    <main>
      {/* Admin keeps max-w-7xl deliberately — the analytics grid and
          report cards use the width; every other page is max-w-6xl. */}
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-6 md:pt-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <div>
              <p className={eyebrowClass}>
                <span className="h-px w-5 bg-orange-500/60" aria-hidden="true" />
                Admin Console
              </p>
              <h1 className={`${h1Class} mt-1.5`}>
                City pulse
              </h1>
              <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1">
                {user.name} · {user.email}
              </p>
            </div>
            <Link href="/" className={btnGhost}>
              <ArrowLeftIcon className="w-4 h-4" />
              Home
            </Link>
          </div>
        </Reveal>

        {error && <Alert className="mb-3">{error}</Alert>}
        {analyticsError && <Alert className="mb-3">{analyticsError}</Alert>}

        <div className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-30 mb-4">
          <div className="glass-nav inline-flex max-w-full rounded-full p-1">
            <Tabs
              tabs={tabs}
              active={activeTab}
              onChange={setActiveTab}
              label="Admin sections"
            />
          </div>
        </div>

        {/* ---------- Activity Log ---------- */}
        {activeTab === "activity" && <AdminActivityLog />}

        {/* ---------- Overview ---------- */}
        {activeTab === "overview" && (
          <section aria-label="Overview">
            {loading && !analytics ? (
              <LoadingNote>Loading dashboard…</LoadingNote>
            ) : summary ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-3">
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

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
                  <Reveal className="xl:col-span-2">
                    <div className={`${cardClass} p-4 h-full`}>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-0.5">
                        <h2 className={h3Class}>
                          Last 14 days
                        </h2>
                        <div className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                            Created
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                            Resolved
                          </span>
                        </div>
                      </div>
                      <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3">
                        Reports filed vs reports resolved each day.
                      </p>
                      <TrendChart trend={analytics.trend_14_days || []} />
                    </div>
                  </Reveal>

                  <Reveal delay={100}>
                    <div className={`${cardClass} p-4 h-full`}>
                      <h2 className={h3Class}>
                        Oldest pending
                      </h2>
                      <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                        Waiting the longest for a fix.
                      </p>
                      {(analytics.oldest_pending || []).length === 0 ? (
                        <p className="text-[13px] text-slate-500 dark:text-slate-400">
                          Nothing pending — the city is clear.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1">
                          {analytics.oldest_pending.map((r) => (
                            <li key={r.id}>
                              <Link
                                href={`/reports/${r.id}`}
                                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 min-h-9 transition hover:bg-white/60 dark:hover:bg-white/10"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[13px] font-medium text-slate-900 dark:text-white truncate">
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
                </div>


              </>
            ) : (
              <div className={`${cardClass} p-8 text-center`}>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Analytics unavailable right now. Report management is on the
                  Reports tab.
                </p>
              </div>
            )}
          </section>
        )}

        {/* ---------- Maps ---------- */}
        {activeTab === "maps" && (
          <section aria-label="Report locations">
            <h2 className={`${h2Class} mb-3`}>Report locations</h2>
                <Reveal delay={160} className="mt-3">
                  <div className={`${cardClass} p-4`}>
                    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h2 className={h3Class}>Report locations</h2>
                        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                          Explore reported issues across the city. Select a pin to view its report.
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {mapReports.length} mapped reports
                      </span>
                    </div>
                    {mapError ? (
                      <p className="text-sm text-rose-600 dark:text-rose-400">{mapError}</p>
                    ) : mapLoading ? (
                      <LoadingNote>Loading report locations…</LoadingNote>
                    ) : mapReports.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No reports with map coordinates are available yet.
                      </p>
                    ) : (
                      <>
                        <AdminReportsMap reports={mapReports} />
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="mr-0.5 text-xs text-slate-500 dark:text-slate-400">Pin colors:</span>
                          <span className="rounded-full bg-sky-500/10 px-2 py-1 text-xs text-sky-700 dark:text-sky-300">Reported</span>
                          <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs text-amber-700 dark:text-amber-300">Under review</span>
                          <span className="rounded-full bg-violet-500/10 px-2 py-1 text-xs text-violet-700 dark:text-violet-300">In progress</span>
                          <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-emerald-700 dark:text-emerald-300">Resolved</span>
                        </div>
                      </>
                    )}
                  </div>
                </Reveal>
          </section>
        )}

        {/* ---------- Reports ---------- */}
        {activeTab === "reports" && (
          <section aria-label="Manage reports">
            <h2 className={`${h2Class} mb-3`}>
              Manage reports
            </h2>

            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 mr-1">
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
                    className={active ? chipActive : chipInactive}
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
                  onClick={() => setSortStack([{ key: "priority_rank", dir: "desc" }])}
                  className="ml-1 min-h-9 px-2 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 underline underline-offset-4 transition"
                >
                  reset
                </button>
              )}
            </div>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Click to sort by one column. Shift+click another column to add a secondary sort. Click the same column again to flip direction.
            </p>

            {(loading || reportsLoading) && reports.length === 0 ? (
              <LoadingNote>Loading reports…</LoadingNote>
            ) : sortedReports.length === 0 && !loading && !reportsLoading ? (
              <div className={`${cardClass} p-8 text-center`}>
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full glass text-orange-500">
                  <PinIcon className="w-5 h-5" />
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                  No reports yet.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {sortedReports.map((r) => (
                  <ReportRow
                    key={r.id}
                    report={r}
                    busy={busyId === r.id}
                    onStatus={changeStatus}
                    onDelete={requestDelete}
                  />
                ))}
              </div>
            )}
            {reportsTotal > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Showing {(reportsPage - 1) * REPORTS_PAGE_SIZE + 1}–
                  {Math.min(reportsPage * REPORTS_PAGE_SIZE, reportsTotal)} of {reportsTotal} reports
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReportsPage((page) => Math.max(1, page - 1))}
                    disabled={reportsPage === 1 || reportsLoading}
                    className={chipInactive}
                  >
                    Previous
                  </button>
                  <span className="min-w-20 text-center text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Page {reportsPage} of {Math.max(1, Math.ceil(reportsTotal / REPORTS_PAGE_SIZE))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReportsPage((page) => page + 1)}
                    disabled={reportsPage >= Math.ceil(reportsTotal / REPORTS_PAGE_SIZE) || reportsLoading}
                    className={chipInactive}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ---------- Insights ---------- */}
        {activeTab === "insights" && (
          <section aria-label="Insights">
            {loading && !analytics ? (
              <LoadingNote>Loading dashboard…</LoadingNote>
            ) : analytics ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                <Reveal>
                  <div className={`${cardClass} p-4 h-full`}>
                    <h2 className={h3Class}>
                      Category performance
                    </h2>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                      Resolved out of total, per category.
                    </p>
                    <CategoryBars byCategory={analytics.by_category || []} />
                  </div>
                </Reveal>

                <Reveal delay={80}>
                  <div className={`${cardClass} p-4 h-full`}>
                    <h2 className={h3Class}>
                      Severity mix
                    </h2>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                      How serious the reported issues are.
                    </p>
                    <SeverityBars bySeverity={analytics.by_severity || []} />
                  </div>
                </Reveal>

                <Reveal delay={160}>
                  <div className={`${cardClass} p-4 h-full`}>
                    <h2 className={h3Class}>
                      Top reporters
                    </h2>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                      Citizens keeping the city honest.
                    </p>
                    {(analytics.top_reporters || []).length === 0 ? (
                      <p className="text-[13px] text-slate-500 dark:text-slate-400">
                        No reports yet.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {analytics.top_reporters.map((t, i) => (
                          <li
                            key={`${t.name}-${i}`}
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 min-h-9"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[11px] font-medium text-white">
                              {(t.name || "A").slice(0, 1).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-900 dark:text-white">
                              {t.name}
                            </span>
                            <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-medium text-orange-600 dark:text-orange-400">
                              {t.reports}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Reveal>
              </div>
            ) : (
              <div className={`${cardClass} p-8 text-center`}>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Analytics unavailable right now. Report management is on the
                  Reports tab.
                </p>
              </div>
            )}
          </section>
        )}
      </div>

      {resolveTarget && (
        <Modal onClose={closeResolveModal} label="Mark as Resolved">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <p className={eyebrowClass}>Resolve Report</p>
                <h2 className={`${h2Class} mt-1`}>
                  Mark as Resolved
                </h2>
                <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {resolveTarget.title}
                </p>
              </div>
              <button
                onClick={closeResolveModal}
                className="h-9 w-9 -mr-1.5 -mt-0.5 flex items-center justify-center shrink-0 rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition active:scale-95"
                aria-label="Close"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13px] text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
              Upload a photo showing the fixed issue. You can also add an optional note describing the fix. This proof will be visible to the community.
            </p>

            {resolutionError && <Alert className="mb-3">{resolutionError}</Alert>}

            <form onSubmit={submitResolution} className="space-y-4">
              <div>
                <label className={labelClass}>
                  Proof Photo *
                </label>

                {resolutionImagePreview ? (
                  <div className="relative aspect-video glass rounded-2xl overflow-hidden">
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
                      className="absolute top-2 right-2 h-9 w-9 flex items-center justify-center bg-slate-950/60 text-white rounded-full hover:bg-red-500/80 transition active:scale-95"
                      aria-label="Remove photo"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex min-h-20 items-center justify-center gap-2 px-4 py-4 text-center text-[13px] font-medium text-slate-700 dark:text-slate-200 glass rounded-2xl border-dashed hover:bg-white/60 dark:hover:bg-white/10 transition cursor-pointer">
                    <CameraIcon className="w-4 h-4 text-orange-500" /> Click to upload proof photo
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
                  What was fixed? (Optional)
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

              <div className="flex gap-2 pt-0.5">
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

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete report?"
        message={
          deleteTarget
            ? `Delete report "${deleteTarget.title}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onClose={closeDeleteConfirm}
      />
    </main>
  );
}

function StatCard({ label, value, suffix = "", decimal = false, delay }) {
  return (
    <Reveal delay={delay}>
      <div className={`${cardClass} glass-card-hover p-3.5 h-full`}>
        <p className="text-xl font-medium tracking-tight text-slate-900 dark:text-white leading-none">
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
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 mt-1.5">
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
    <article className={`${cardClass} glass-card-hover p-3.5`}>
      <div className="flex items-start gap-3">
        <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
          <PinIcon className="h-7 w-7 text-slate-400 dark:text-slate-500" />
          {r.image_url && (
            <img
              src={r.image_url}
              alt={`Photo for ${r.title}`}
              loading="lazy"
              decoding="async"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="rounded-full bg-slate-900/5 dark:bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              #{r.id}
            </span>
            <StatusBadge status={r.status} />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {timeAgo(r.created_at)}
            </span>
          </div>
          <h3 className="text-[15px] font-medium tracking-tight leading-snug">
            <Link
              href={`/reports/${r.id}`}
              className="inline-flex min-h-9 items-center text-slate-900 dark:text-white hover:text-orange-600 dark:hover:text-orange-400 transition"
            >
              {r.title}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-medium text-slate-700 dark:text-slate-200">{r.category_name}</span>
            <span>by {r.reporter_name}</span>
            {r.address && (
              <span className="flex items-center gap-1 min-w-0">
                <PinIcon className="w-3.5 h-3.5 shrink-0 text-orange-500" />
                <span className="truncate max-w-56">{r.address}</span>
              </span>
            )}
            <SeverityDots severity={r.severity} />
            <span className="flex items-center gap-1 font-medium">
              <HeartIcon className="w-3.5 h-3.5 text-rose-500" filled={r.support_count > 0} />
              {r.support_count ?? 0}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                r.priority_label === "High"
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                  : r.priority_label === "Medium"
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
              title={`Priority: ${r.priority_label}. Based on reported severity.`}
            >
              {r.priority_label} priority
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-white/40 dark:border-white/10 flex flex-wrap items-center gap-1.5">
        {ACTION_STATUSES.map((s) => {
          const active = r.status === s;
          return (
            <button
              key={s}
              onClick={() => onStatus(r.id, s)}
              disabled={busy || active}
              aria-pressed={active}
              aria-label={`Set status of report ${r.id} to ${STATUS_LABELS[s]}`}
              className={`${active ? chipActive : chipInactive} disabled:cursor-default disabled:opacity-60`}
            >
              {STATUS_LABELS[s]}
            </button>
          );
        })}
        {r.status === "resolved" ? (
          <span className={`${chipActive} cursor-default`} aria-current="true">
            <CheckIcon className="w-3.5 h-3.5" />
            Resolved
          </span>
        ) : (
          <button
            onClick={() => onStatus(r.id, "resolved")}
            disabled={busy}
            className={btnPrimary}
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
const CHART_H = 190;
const CHART_PAD = { top: 14, right: 14, bottom: 28, left: 30 };

function TrendChart({ trend }) {
  const ref = useRef(null);
  const popupRef = useRef(null);
  const [activePoint, setActivePoint] = useState(null);
  const [popupPosition, setPopupPosition] = useState(null);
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
      gsap.fromTo(lines, { strokeDashoffset: 1 }, {
        strokeDashoffset: 0, duration: 1.1, ease: "power2.out", stagger: 0.15, overwrite: true
      });
      gsap.fromTo(areas, { opacity: 0 }, {
        opacity: 1, duration: 0.9, delay: 0.35, ease: "power1.out", overwrite: true
      });
      gsap.fromTo(dots, { scale: 0, transformOrigin: "center" }, {
        scale: 1, duration: 0.35, delay: 0.5, stagger: 0.03, ease: "back.out(2)",
        overwrite: true, clearProps: "transform"
      });
    });
  }, [trend]);

  const dayLabel = (day) =>
    new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });

  const choosePoint = (day, series, x, y) => {
    setActivePoint({ day, series, x, y });
  };
  const activeDay = activePoint && trend.find((d) => d.day === activePoint.day);
  const activeReports = activeDay
    ? activeDay[`${activePoint.series}_reports`] || []
    : [];

  useEffect(() => {
    if (!activePoint) {
      setPopupPosition(null);
      return;
    }

    function positionPopup() {
      const svg = ref.current?.querySelector("svg");
      const matrix = svg?.getScreenCTM();
      if (!svg || !matrix) return;

      // Convert the selected SVG data point to its real on-screen position.
      // This remains accurate when the chart is scaled to the mobile viewport.
      const svgPoint = svg.createSVGPoint();
      svgPoint.x = activePoint.x;
      svgPoint.y = activePoint.y;
      const anchor = svgPoint.matrixTransform(matrix);
      const anchorX = anchor.x;
      const anchorY = anchor.y;

      if (window.innerWidth < 768) {
        const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
        const popupWidth = Math.min(420, viewportWidth - 24);
        const popupLeft = 12;
        const initialArrowLeft = Math.max(10, Math.min(
          anchorX - popupLeft - 10,
          popupWidth - 30
        ));
        setPopupPosition({
          left: `${popupLeft}px`,
          top: `${anchorY - 12}px`,
          transform: "translate(0, -100%)",
          arrowLeft: `${initialArrowLeft}px`,
          arrowDirection: "bottom",
        });
        return;
      }

      const left = Math.max(220, Math.min(anchorX, window.innerWidth - 220));
      const maxPopupHeight = Math.min(window.innerHeight * 0.75, 560);
      const top = Math.max(maxPopupHeight + 20, Math.min(anchorY - 14, window.innerHeight - 20));

      setPopupPosition({
        left: `${left}px`,
        top: `${top}px`,
        transform: "translate(-50%, -100%)",
      });
    }

    positionPopup();
    window.addEventListener("resize", positionPopup);
    window.addEventListener("scroll", positionPopup, true);
    return () => {
      window.removeEventListener("resize", positionPopup);
      window.removeEventListener("scroll", positionPopup, true);
    };
  }, [activePoint, activeDay, W, H]);

  useLayoutEffect(() => {
    if (!activePoint || !popupPosition || window.innerWidth >= 768) return;

    const popup = popupRef.current;
    const svg = ref.current?.querySelector("svg");
    if (!popup || !svg) return;

    const matrix = svg.getScreenCTM();
    if (!matrix) return;

    const svgPoint = svg.createSVGPoint();
    svgPoint.x = activePoint.x;
    svgPoint.y = activePoint.y;
    const anchor = svgPoint.matrixTransform(matrix);
    const anchorX = anchor.x;
    const anchorY = anchor.y;
    const popupRect = popup.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 12;
    const gap = 10;

    // Clamp the popup itself to the viewport, then move only the arrow so it
    // points back to the exact chart point even when the popup is edge-aligned.
    const left = Math.max(margin, Math.min(
      anchorX - popupRect.width / 2,
      viewportWidth - popupRect.width - margin
    ));
    const arrowLeft = Math.max(8, Math.min(anchorX - left - 9, popupRect.width - 26));
    const spaceAbove = Math.max(0, anchorY - margin - gap);
    const spaceBelow = Math.max(0, viewportHeight - anchorY - margin - gap);
    const placeAbove = popupRect.height <= spaceAbove || spaceAbove >= spaceBelow;
    const availableHeight = Math.max(80, Math.min(
      viewportHeight * 0.75,
      placeAbove ? spaceAbove : spaceBelow
    ));
    const top = placeAbove ? anchorY - gap : anchorY + gap;

    setPopupPosition({
      left: `${left}px`,
      top: `${top}px`,
      transform: placeAbove ? "translate(0, -100%)" : "translate(0, 0)",
      maxHeight: `${availableHeight}px`,
      arrowLeft: `${arrowLeft}px`,
      arrowDirection: placeAbove ? "bottom" : "top",
    });
  }, [activePoint, popupPosition?.left, popupPosition?.top, popupPosition?.transform, activeReports.length, W, H]);

  return (
    <div
      ref={ref}
      className="relative"
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto overflow-visible"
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
                x1={PAD.left} x2={W - PAD.right} y1={yy} y2={yy}
                className="stroke-slate-400/25 dark:stroke-white/10"
                strokeWidth="1" strokeDasharray="3 5"
              />
              <text
                x={PAD.left - 8} y={yy + 4} textAnchor="end"
                fontSize="11" fontWeight="500"
                className="fill-slate-500 dark:fill-slate-400"
              >
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}

        <path data-chart-area d={createdArea} fill="url(#trend-created)" />
        <path data-chart-area d={resolvedArea} fill="url(#trend-resolved)" />
        <path data-chart-line d={createdPath} fill="none" stroke="#0ea5e9"
          strokeWidth="2.5" strokeLinecap="round" pathLength="1" strokeDasharray="1" />
        <path data-chart-line d={resolvedPath} fill="none" stroke="#10b981"
          strokeWidth="2.5" strokeLinecap="round" pathLength="1" strokeDasharray="1" />

        {points.created.map(([cx, cy], i) => {
          const day = trend[i];
          return (
            <g key={`created-${day.day}`}>
              <circle
                cx={cx - 3} cy={cy} r="9" fill="transparent" role="button" tabIndex="0"
                aria-label={`${day.created} reports created on ${dayLabel(day.day)}. Show report details.`}
                onMouseEnter={() => setActivePoint({ day: day.day, series: "created", x: cx - 3, y: cy })}
                onFocus={() => setActivePoint({ day: day.day, series: "created", x: cx - 3, y: cy })}
                onClick={() => choosePoint(day.day, "created", cx - 3, cy)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choosePoint(day.day, "created", cx - 3, cy);
                  }
                }}
                style={{ cursor: "pointer", outline: "none" }}
              />
              <circle data-chart-dot cx={cx - 3} cy={cy} r="3" fill="#0ea5e9"
                stroke="#fff" strokeWidth="1.5" pointerEvents="none" />
            </g>
          );
        })}
        {points.resolved.map(([cx, cy], i) => {
          const day = trend[i];
          return (
            <g key={`resolved-${day.day}`}>
              <circle
                cx={cx + 3} cy={cy} r="9" fill="transparent" role="button" tabIndex="0"
                aria-label={`${day.resolved} reports resolved on ${dayLabel(day.day)}. Show report details.`}
                onMouseEnter={() => setActivePoint({ day: day.day, series: "resolved", x: cx + 3, y: cy })}
                onFocus={() => setActivePoint({ day: day.day, series: "resolved", x: cx + 3, y: cy })}
                onClick={() => choosePoint(day.day, "resolved", cx + 3, cy)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choosePoint(day.day, "resolved", cx + 3, cy);
                  }
                }}
                style={{ cursor: "pointer", outline: "none" }}
              />
              <circle data-chart-dot cx={cx + 3} cy={cy} r="3" fill="#10b981"
                stroke="#fff" strokeWidth="1.5" pointerEvents="none" />
            </g>
          );
        })}

        {trend.length > 0 && (
          <>
            <text x={PAD.left} y={H - 8} fontSize="11" fontWeight="500" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[0].day)}
            </text>
            <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="11" fontWeight="500" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[Math.floor(trend.length / 2)].day)}
            </text>
            <text x={W - PAD.right} y={H - 8} textAnchor="end" fontSize="11" fontWeight="500" className="fill-slate-500 dark:fill-slate-400">
              {dayLabel(trend[trend.length - 1].day)}
            </text>
          </>
        )}
      </svg>

      {activePoint && activeDay && popupPosition && typeof document !== "undefined" && createPortal(
        <>
          <div
            className="fixed inset-0 z-[999] bg-black/40 md:bg-transparent"
            onClick={() => setActivePoint(null)}
            aria-hidden="true"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${activePoint.series === "created" ? "Reports created" : "Reports resolved"} on ${dayLabel(activeDay.day)}`}
            ref={popupRef}
            className="fixed z-[1000] flex w-[min(420px,calc(100vw-24px))] max-h-[min(75vh,560px)] flex-col overflow-visible rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            style={popupPosition}
          >
          {window.innerWidth < 768 && (
            <svg
              aria-hidden="true"
              width="20"
              height="10"
              viewBox="0 0 20 10"
              className={`pointer-events-none absolute z-10 ${popupPosition.arrowDirection === "bottom" ? "-bottom-[9px]" : "-top-[9px] rotate-180"}`}
              style={{ left: popupPosition.arrowLeft }}
            >
              <path d="M1 0 L10 9 L19 0 Z" className="fill-white dark:fill-slate-900" />
              <path d="M1 0 L10 9 L19 0" fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="1.25" strokeLinejoin="round" />
            </svg>
          )}
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {activePoint.series === "created" ? "Reports created" : "Reports resolved"}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {dayLabel(activeDay.day)} · {activeReports.length} {activeReports.length === 1 ? "report" : "reports"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePoint(null)}
              className="rounded-md px-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close report details"
            >
              ×
            </button>
          </div>
          {activeReports.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No reports for this point.</p>
          ) : (
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain">
              {activeReports.map((report) => (
                <Link
                  key={report.id}
                  href={`/reports/${report.id}`}
                  className="flex gap-2 rounded-lg p-1.5 no-underline transition hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {report.image_url ? (
                    <img src={report.image_url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] text-slate-400 dark:bg-slate-800">
                      No image
                    </div>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {report.title}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                      {report.description}
                    </span>
                    <span className="mt-1 block truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {report.address || "Location not provided"} · {report.reporter_name || "Unknown reporter"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
          </section>
        </>,
        document.body
      )}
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
    return <p className="text-[13px] text-slate-500 dark:text-slate-400">No categories yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {byCategory.map((c) => {
        const pct = c.total === 0 ? 0 : Math.round((c.resolved / c.total) * 100);
        return (
          <li key={c.id}>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className="text-[13px] font-medium text-slate-900 dark:text-white truncate">
                {c.name}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                {c.resolved}/{c.total} · {pct}%
              </span>
            </div>
            <div
              className="h-2 rounded-full bg-slate-900/5 dark:bg-white/10 overflow-hidden"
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
    <ul className="flex flex-col gap-2.5">
      {counts.map(({ sev, count }) => (
        <li key={sev} className="flex items-center gap-2.5">
          <span className="w-12 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
            Level {sev}
          </span>
          <div
            className="h-2 flex-1 rounded-full bg-slate-900/5 dark:bg-white/10 overflow-hidden"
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
          <span className="w-7 shrink-0 text-right text-[13px] font-medium text-slate-900 dark:text-white">
            {count}
          </span>
        </li>
      ))}
    </ul>
  );
}
