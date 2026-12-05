import { Suspense } from "react";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import AdminRedirectGuard from "@/components/AdminRedirectGuard";
import HomeMapSection from "@/components/HomeMapSection";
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
} from "@/components/ui";
import { query, logDbError } from "@/lib/db";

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
      `${REPORT_SELECT} ORDER BY r.priority_score DESC, r.created_at DESC LIMIT 6`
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
    <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
    <div className="glass-card mt-12 grid grid-cols-2 md:grid-cols-4 divide-x divide-white/30 dark:divide-white/10 overflow-hidden">
      {items.map((item, i) => (
        <div key={item.label} className={`px-4 py-6 text-center ${i >= 2 ? "border-t md:border-t-0 border-white/30 dark:border-white/10" : ""}`}>
          <p className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            <Counter value={item.value} suffix={item.suffix} />
          </p>
          <p className="mt-1 text-[13px] font-medium text-slate-500 dark:text-slate-400">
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

function SectionHead({ title, sub }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
      <div>
        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {sub && <p className="mt-1.5 text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      <Link href="/reports" className={textLinkClass}>
        View all →
      </Link>
    </div>
  );
}

export default function HomePage() {
  return (
    <AdminRedirectGuard>
      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 pt-12 md:pt-20 pb-6 text-center">
          <Reveal>
            <p className="inline-flex items-center gap-2 glass rounded-full px-4 py-2 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
              <span className="live-dot h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Live community reporting
            </p>
          </Reveal>
          <Reveal delay={90}>
            <h1 className="mt-6 text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.02] text-slate-900 dark:text-white">
              Your street.
              <br />
              <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 bg-clip-text text-transparent">
                Your fix.
              </span>
            </h1>
          </Reveal>
          <Reveal delay={180}>
            <p className="mt-5 text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Report potholes, broken streetlights, garbage and water issues in
              seconds — then watch your neighbourhood get fixed, step by step.
            </p>
          </Reveal>
          <Reveal delay={270}>
            <div className="mt-9 flex items-center justify-center gap-3 flex-wrap">
              <Link href="/reports/new" className={`${btnPrimary} text-base px-8 py-3.5`}>
                <PinIcon className="w-5 h-5" />
                Report an issue
              </Link>
              <Link href="/reports" className={`${btnSecondary} text-base px-8 py-3.5`}>
                Explore reports
              </Link>
            </div>
          </Reveal>
          <Reveal delay={360}>
            <Suspense fallback={<div className="glass-card mt-12 h-28 shimmer" aria-hidden="true" />}>
              <HeroStats />
            </Suspense>
          </Reveal>
        </section>

        {/* How it works */}
        <section className="max-w-6xl mx-auto px-4 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STEPS.map((step, i) => (
              <Reveal key={step.title} delay={i * 110}>
                <div className="glass-card glass-card-hover h-full p-6">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${step.tint}`}>
                    <step.icon className="w-6 h-6" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {step.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Map */}
        <section className="max-w-6xl mx-auto px-4 py-10">
          <Reveal>
            <SectionHead title="Issues near you" sub="Every pin is a real report from your community." />
          </Reveal>
          <Reveal delay={100}>
            <HomeMapSection />
          </Reveal>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 mr-1">
              Pin colors:
            </span>
            <StatusBadge status="reported" />
            <StatusBadge status="under_review" />
            <StatusBadge status="in_progress" />
            <StatusBadge status="resolved" />
          </div>
        </section>

        {/* Recent */}
        <section className="max-w-6xl mx-auto px-4 py-10 pb-16">
          <Reveal>
            <SectionHead title="Fresh from the streets" sub="The most urgent reports right now." />
          </Reveal>
          <Suspense fallback={<ReportsSkeleton count={3} />}>
            <RecentReports />
          </Suspense>
        </section>
      </main>
    </AdminRedirectGuard>
  );
}
