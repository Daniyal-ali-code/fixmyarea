import { Suspense } from "react";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import AdminRedirectGuard from "@/components/AdminRedirectGuard";
import { Stagger, Reveal, Counter } from "@/components/Motion";
import {
  ReportsSkeleton,
  ErrorState,
  EmptyState,
  StatusBadge,
  btnPrimary,
  btnSecondary,
  textLinkClass,
  PinIcon,
  CameraIcon,
  CheckIcon,
  MapIcon,
} from "@/components/ui";
import { query, logDbError } from "@/lib/db";
import { PRIORITY_LABEL_SQL, PRIORITY_RANK_SQL } from "@/lib/priority-label";

// The home page reads live reports and stats from the database on
// every request. Without this it is prerendered at build time —
// baking in whatever the database returned during the build
// (including a "Could not load reports" error state if the DB was
// unreachable then) and serving it forever.
export const dynamic = "force-dynamic";

const REPORT_SELECT = `
  SELECT
    r.id, r.title, r.description, r.latitude, r.longitude, r.address,
    r.severity, r.status, r.priority_score, r.created_at,
    ${PRIORITY_LABEL_SQL} AS priority_label,
    r.category_id, c.name AS category_name,
    u.name AS reporter_name,
    (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count,
    (SELECT COUNT(*)::int FROM comments cm WHERE cm.report_id = r.id) AS comment_count,
    (SELECT url FROM report_images i WHERE i.report_id = r.id ORDER BY i.id ASC LIMIT 1) AS image_url
  FROM reports r
  JOIN categories c ON c.id = r.category_id
  JOIN users u      ON u.id = r.user_id
`;

async function RecentReports() {
  let reports = [];
  let loadError = false;
  try {
    const { rows } = await query(
      `${REPORT_SELECT} ORDER BY ${PRIORITY_RANK_SQL} DESC, support_count DESC, r.created_at ASC LIMIT 6`
    );
    reports = rows;
  } catch (err) {
    logDbError("home.recentReports", err);
    loadError = true;
  }

  if (loadError) {
    return <ErrorState>Could not load reports — try again.</ErrorState>;
  }
  if (reports.length === 0) {
    return <EmptyState>No reports yet. Be the first to report an issue!</EmptyState>;
  }

  return (
    <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {reports.map((report) => (
        <ReportCard key={report.id} report={report} />
      ))}
    </Stagger>
  );
}

async function HeroStats() {
  let stats = { total: 0, resolved: 0, citizens: 0, rate: 0 };
  try {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM reports) AS total,
         (SELECT COUNT(*)::int FROM reports WHERE status = 'resolved') AS resolved,
         (SELECT COUNT(*)::int FROM users) AS citizens`
    );
    const { total, resolved, citizens } = rows[0];
    stats = {
      total,
      resolved,
      citizens,
      rate: total === 0 ? 0 : Math.round((resolved / total) * 100),
    };
  } catch (err) {
    logDbError("home.heroStats", err);
  }

  const items = [
    { value: stats.total, label: "Issues reported", suffix: "" },
    { value: stats.resolved, label: "Issues fixed", suffix: "" },
    { value: stats.rate, label: "Resolution rate", suffix: "%" },
    { value: stats.citizens, label: "Citizens joined", suffix: "" },
  ];

  return (
    <div className="glass-card mt-6 grid grid-cols-4 divide-x divide-slate-900/5 dark:divide-white/[0.07] overflow-hidden">
      {items.map((item) => (
        <div key={item.label} className="px-2 py-3 text-center">
          <p className="text-lg md:text-xl font-medium tracking-tight text-slate-900 dark:text-white leading-none">
            <Counter value={item.value} suffix={item.suffix} />
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
            {item.label}
          </p>
        </div>
      ))}
    </div>
  );
}

const STEPS = [
  {
    icon: PinIcon,
    title: "Spot it & pin it",
    text: "Drop a pin exactly where the problem is — pothole, garbage, broken light.",
    tint: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  },
  {
    icon: CameraIcon,
    title: "Show the proof",
    text: "Add a photo so the fix team sees what you see. Neighbours can support it.",
    tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  },
  {
    icon: CheckIcon,
    title: "Track the fix",
    text: "Follow every status change live, get notified, and see the fixed photo.",
    tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
];

function SectionHead({ title, sub, href = "/reports", linkLabel = "View all →" }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
      <div>
        <h2 className="text-lg md:text-xl font-medium tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      <Link href={href} className={textLinkClass}>
        {linkLabel}
      </Link>
    </div>
  );
}

export default function HomePage() {
  return (
    <AdminRedirectGuard>
      <main>
        {/* Compact hero */}
        <section className="max-w-6xl mx-auto px-4 pt-6 md:pt-10 pb-2 text-center">
          <Reveal>
            <p className="inline-flex items-center gap-2 glass rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Live community reporting
            </p>
          </Reveal>
          <Reveal delay={60}>
            <h1 className="mt-4 text-[28px] md:text-4xl font-medium tracking-tight leading-tight text-slate-900 dark:text-white">
              Your street.{" "}
              <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 bg-clip-text text-transparent">
                Your fix.
              </span>
            </h1>
          </Reveal>
          <Reveal delay={120}>
            <p className="mt-2 text-sm md:text-[15px] text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
              Report potholes, broken streetlights, garbage and water issues in
              seconds — then watch your neighbourhood get fixed, step by step.
            </p>
          </Reveal>
          <Reveal delay={180}>
            <div className="mt-5 flex items-center justify-center gap-2 flex-wrap">
              <Link href="/reports/new" className={btnPrimary}>
                <PinIcon className="w-4 h-4" />
                Report an issue
              </Link>
              <Link href="/reports" className={btnSecondary}>
                Explore reports
              </Link>
            </div>
          </Reveal>
          <Reveal delay={240}>
            <Suspense fallback={<div className="glass-card mt-6 h-[68px] shimmer" aria-hidden="true" />}>
              <HeroStats />
            </Suspense>
          </Reveal>
        </section>

        {/* Latest reports */}
        <section className="max-w-6xl mx-auto px-4 py-6">
          <Reveal>
            <SectionHead title="Fresh from the streets" sub="The most urgent reports right now." />
          </Reveal>
          <Suspense fallback={<ReportsSkeleton count={3} />}>
            <RecentReports />
          </Suspense>
        </section>

        {/* Map entry — the map itself lives on /reports as a view */}
        <section className="max-w-6xl mx-auto px-4 py-2">
          <Reveal>
            <div className="glass-card flex flex-wrap items-center gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <MapIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-medium tracking-tight text-slate-900 dark:text-white">
                  Issues near you
                </h2>
                <p className="text-[13px] text-slate-500 dark:text-slate-400">
                  Every pin is a real report from your community.
                </p>
              </div>
              <div className="hidden md:flex flex-wrap items-center gap-1.5">
                <StatusBadge status="reported" />
                <StatusBadge status="under_review" />
                <StatusBadge status="in_progress" />
                <StatusBadge status="resolved" />
              </div>
              <Link href="/reports?view=map" className={btnSecondary}>
                Open map
              </Link>
            </div>
          </Reveal>
        </section>

        {/* How it works */}
        <section className="max-w-6xl mx-auto px-4 py-6 pb-10">
          <Reveal>
            <SectionHead title="How it works" sub="Three steps from problem to fixed." href="/reports/new" linkLabel="Start a report →" />
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {STEPS.map((step, i) => (
              <Reveal key={step.title} delay={i * 80}>
                <div className="glass-card h-full p-4">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${step.tint}`}>
                    <step.icon className="w-4.5 h-4.5" />
                  </span>
                  <h3 className="mt-2.5 text-[15px] font-medium tracking-tight text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {step.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      </main>
    </AdminRedirectGuard>
  );
}
