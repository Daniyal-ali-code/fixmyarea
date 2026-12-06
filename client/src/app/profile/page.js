"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import Tabs from "@/components/Tabs";
import { useAuth } from "@/components/AuthProvider";
import { Reveal, Stagger, Counter } from "@/components/Motion";
import {
  Alert,
  LoadingNote,
  PinIcon,
  HeartIcon,
  CheckIcon,
  ChatIcon,
  btnPrimary,
  btnSecondary,
  cardClass,
  eyebrowClass,
  h1Class,
  h2Class,
  h3Class,
  labelClass,
} from "@/components/ui";
import { STATUS_LABELS } from "@/lib/status";

function initials(name) {
  return (name || "C")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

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

// Same wording as the notification bell, so activity reads the same
// everywhere in the app.
function activityLabel(n) {
  if (n.type === "status_changed") {
    const status = STATUS_LABELS[n.payload?.new_status] || n.payload?.new_status;
    return `Status updated to ${status}`;
  }
  if (n.type === "comment") return "New comment on your report";
  if (n.type === "support") return "Someone supported your report";
  return "Update on your report";
}

function ActivityIcon({ item }) {
  if (item.type === "comment") return <ChatIcon className="w-4 h-4" />;
  if (item.type === "support") return <HeartIcon className="w-4 h-4" filled />;
  if (item.type === "status_changed" && item.payload?.new_status === "resolved") {
    return <CheckIcon className="w-4 h-4" />;
  }
  return <PinIcon className="w-4 h-4" />;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.push("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Failed to load your profile");
        const data = await res.json();
        if (!cancelled) setProfile(data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, router]);

  if (authLoading || (loading && !profile && !error)) {
    return (
      <main>
        <div className="max-w-6xl mx-auto px-4">
          <LoadingNote>Loading your profile…</LoadingNote>
        </div>
      </main>
    );
  }

  if (!user) return null;

  const pUser = profile?.user || user;
  const stats = profile?.stats || {};
  const myReports = (profile?.my_reports || []).map((r) => ({
    ...r,
    reporter_name: pUser.name,
  }));
  const supported = profile?.supported_reports || [];
  const activity = profile?.activity || [];
  const isAdmin = pUser.role === "admin";

  const statItems = [
    {
      label: "Reports Filed",
      value: stats.reports_count ?? 0,
      icon: <PinIcon className="w-4 h-4" />,
      iconClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    },
    {
      label: "Resolved",
      value: stats.resolved_count ?? 0,
      icon: <CheckIcon className="w-4 h-4" />,
      iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Supports Given",
      value: stats.supports_given ?? 0,
      icon: <HeartIcon className="w-4 h-4" filled />,
      iconClass: "bg-rose-500/15 text-rose-500 dark:text-rose-400",
    },
    {
      label: "Supports Received",
      value: stats.supports_received ?? 0,
      icon: <HeartIcon className="w-4 h-4" />,
      iconClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
    },
    {
      label: "Comments",
      value: stats.comments_count ?? 0,
      icon: <ChatIcon className="w-4 h-4" />,
      iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    },
  ];

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "reports", label: "My reports", count: myReports.length },
    { id: "supported", label: "Supported", count: supported.length },
    { id: "activity", label: "Activity", count: activity.length },
  ];

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-5 pb-6">
        {error && <Alert className="mb-3">{error}</Alert>}

        {/* Profile hero */}
        <Reveal>
          <section className={`${cardClass} p-4 mb-3`}>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-violet-500 text-lg font-medium text-white"
                aria-hidden="true"
              >
                {initials(pUser.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`${eyebrowClass} mb-1`}>
                  <span className="h-px w-5 bg-orange-500/60" aria-hidden="true" />
                  Your Profile
                </p>
                <h1 className={h1Class}>{pUser.name}</h1>
                <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  {pUser.email}
                </p>
                <span
                  className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isAdmin
                      ? "bg-violet-500/12 text-violet-700 border-violet-500/30 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/30"
                      : "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/30"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
                  {isAdmin ? "Admin" : "Citizen"}
                </span>
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
                <Link href="/reports/new" className={`${btnPrimary} flex-1 justify-center sm:flex-none`}>
                  <PinIcon className="w-4 h-4" />
                  Report an Issue
                </Link>
                <Link href={isAdmin ? "/admin" : "/dashboard"} className={`${btnSecondary} flex-1 justify-center sm:flex-none`}>
                  {isAdmin ? "Admin Console" : "My Dashboard"}
                </Link>
              </div>
            </div>
          </section>
        </Reveal>

        <div className="mb-3">
          <Tabs tabs={tabs} active={tab} onChange={setTab} label="Profile sections" />
        </div>

        {tab === "overview" && (
          <div>
            {/* Impact stats — one slim strip */}
            <div className={`${cardClass} p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3`}>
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

            {/* Account details */}
            <div className={`${cardClass} p-4 mt-3`}>
              <h2 className={`${h3Class} mb-3`}>Account details</h2>
              <dl className="grid gap-3 sm:grid-cols-3">
                <div className="min-w-0">
                  <dt className={labelClass}>Name</dt>
                  <dd className="text-[13px] font-medium text-slate-900 dark:text-white truncate">
                    {pUser.name}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className={labelClass}>Email</dt>
                  <dd className="text-[13px] font-medium text-slate-900 dark:text-white truncate">
                    {pUser.email}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className={labelClass}>Role</dt>
                  <dd className="text-[13px] font-medium text-slate-900 dark:text-white">
                    {isAdmin ? "Admin" : "Citizen"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {tab === "reports" && (
          <div>
            <SectionHeading
              title="My reports"
              sub="Issues you reported to the city."
            />
            {myReports.length === 0 ? (
              <EmptyCard
                message="You haven't reported any issues yet. Your first report could be the fix your street needs."
                action={
                  <Link href="/reports/new" className={btnPrimary}>
                    <PinIcon className="w-4 h-4" />
                    Report your first issue
                  </Link>
                }
              />
            ) : (
              <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {myReports.map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </Stagger>
            )}
          </div>
        )}

        {tab === "supported" && (
          <div>
            <SectionHeading
              title="Reports I support"
              sub="Issues you backed with a support."
            />
            {supported.length === 0 ? (
              <EmptyCard
                message="You haven't supported any reports yet. A support tells the city an issue matters."
                action={
                  <Link href="/" className={btnSecondary}>
                    Browse reports
                  </Link>
                }
              />
            ) : (
              <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {supported.map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </Stagger>
            )}
          </div>
        )}

        {tab === "activity" && (
          <div>
            <SectionHeading
              title="Recent activity"
              sub="The latest updates on your reports."
            />
            <div className={`${cardClass} p-3`}>
              {activity.length === 0 ? (
                <p className="px-3 py-6 text-center text-[13px] text-slate-500 dark:text-slate-400 font-medium">
                  No activity yet. Updates on your reports will land here.
                </p>
              ) : (
                <ul className="flex flex-col">
                  {activity.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.report_id ? `/reports/${n.report_id}` : "/dashboard"}
                        className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 min-h-11 transition hover:bg-white/60 dark:hover:bg-white/10"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
                          <ActivityIcon item={n} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-medium text-slate-900 dark:text-white leading-snug">
                            {activityLabel(n)}
                          </span>
                          {n.report_title && (
                            <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                              {n.report_title}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500" suppressHydrationWarning>
                          {timeAgo(n.created_at)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function SectionHeading({ title, sub }) {
  return (
    <div className="mb-3">
      <h2 className={h2Class}>{title}</h2>
      <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{sub}</p>
    </div>
  );
}

function EmptyCard({ message, action }) {
  return (
    <div className={`${cardClass} p-4 text-center`}>
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full glass text-orange-500">
        <PinIcon className="w-5 h-5" />
      </div>
      <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium max-w-md mx-auto mb-3 leading-relaxed">
        {message}
      </p>
      {action}
    </div>
  );
}
