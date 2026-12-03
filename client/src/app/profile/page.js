"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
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
  eyebrowClass,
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
  if (item.type === "comment") return <ChatIcon className="w-4.5 h-4.5" />;
  if (item.type === "support") return <HeartIcon className="w-4.5 h-4.5" filled />;
  if (item.type === "status_changed" && item.payload?.new_status === "resolved") {
    return <CheckIcon className="w-4.5 h-4.5" />;
  }
  return <PinIcon className="w-4.5 h-4.5" />;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-6 md:pt-14">
        {error && <Alert className="mb-6">{error}</Alert>}

        {/* Profile hero */}
        <Reveal>
          <section className="glass-card p-6 md:p-10 mb-6 relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-orange-400/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-wrap items-center gap-5 md:gap-7">
              <span
                className="flex h-24 w-24 md:h-28 md:w-28 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-violet-500 text-3xl md:text-4xl font-extrabold text-white shadow-xl shadow-rose-500/25"
                aria-hidden="true"
              >
                {initials(pUser.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className={eyebrowClass}>
                  <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                  Your Profile
                </p>
                <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05] mt-2">
                  {pUser.name}
                </h1>
                <p className="text-slate-600 dark:text-slate-300 mt-1.5 truncate">
                  {pUser.email}
                </p>
                <span
                  className={`mt-3 inline-flex items-center gap-1.5 rounded-full border backdrop-blur-md px-3 py-1 text-xs font-bold ${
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

        {/* Impact stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-10">
          <ImpactCard
            label="Reports Filed"
            value={stats.reports_count ?? 0}
            icon={<PinIcon className="w-5 h-5" />}
            iconClass="bg-sky-500/15 text-sky-600 dark:text-sky-400"
            delay={0}
          />
          <ImpactCard
            label="Resolved"
            value={stats.resolved_count ?? 0}
            icon={<CheckIcon className="w-5 h-5" />}
            iconClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            delay={60}
          />
          <ImpactCard
            label="Supports Given"
            value={stats.supports_given ?? 0}
            icon={<HeartIcon className="w-5 h-5" filled />}
            iconClass="bg-rose-500/15 text-rose-500 dark:text-rose-400"
            delay={120}
          />
          <ImpactCard
            label="Supports Received"
            value={stats.supports_received ?? 0}
            icon={<HeartIcon className="w-5 h-5" />}
            iconClass="bg-orange-500/15 text-orange-600 dark:text-orange-400"
            delay={180}
          />
          <ImpactCard
            label="Comments"
            value={stats.comments_count ?? 0}
            icon={<ChatIcon className="w-5 h-5" />}
            iconClass="bg-violet-500/15 text-violet-600 dark:text-violet-400"
            delay={240}
          />
        </div>

        {/* My reports */}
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
          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            {myReports.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </Stagger>
        )}

        {/* Reports I support */}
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
          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
            {supported.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </Stagger>
        )}

        {/* Recent activity */}
        <SectionHeading
          title="Recent activity"
          sub="The latest updates on your reports."
        />
        <Reveal>
          <div className="glass-card p-3 md:p-4">
            {activity.length === 0 ? (
              <p className="px-4 py-8 text-center text-slate-500 dark:text-slate-400 font-medium">
                No activity yet. Updates on your reports will land here.
              </p>
            ) : (
              <ul className="flex flex-col">
                {activity.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.report_id ? `/reports/${n.report_id}` : "/dashboard"}
                      className="flex items-center gap-3.5 rounded-2xl px-3 py-3 min-h-11 transition hover:bg-white/60 dark:hover:bg-white/10"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400">
                        <ActivityIcon item={n} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                          {activityLabel(n)}
                        </span>
                        {n.report_title && (
                          <span className="block text-[13px] text-slate-500 dark:text-slate-400 truncate">
                            {n.report_title}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500" suppressHydrationWarning>
                        {timeAgo(n.created_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>
      </div>
    </main>
  );
}

function ImpactCard({ label, value, icon, iconClass, delay }) {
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

function SectionHeading({ title, sub }) {
  return (
    <Reveal>
      <div className="mb-5">
        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1">{sub}</p>
      </div>
    </Reveal>
  );
}

function EmptyCard({ message, action }) {
  return (
    <Reveal>
      <div className="glass-card p-10 text-center mb-12">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full glass text-orange-500">
          <PinIcon className="w-7 h-7" />
        </div>
        <p className="text-slate-600 dark:text-slate-300 font-medium max-w-md mx-auto mb-5 leading-relaxed">
          {message}
        </p>
        {action}
      </div>
    </Reveal>
  );
}
