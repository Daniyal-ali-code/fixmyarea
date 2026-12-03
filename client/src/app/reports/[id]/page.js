import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import SupportButton from "@/components/SupportButton";
import ReportImage from "@/components/ReportImage";
import ReportDetailMapWrapper from "@/components/ReportDetailMapWrapper";
import { ReportGallery } from "@/components/Lightbox";
import StatusTimeline from "@/components/StatusTimeline";
import ShareButtons from "@/components/ShareButtons";
import CommentsSection from "@/components/CommentsSection";
import { Reveal } from "@/components/Motion";
import {
  StatusBadge,
  PinIcon,
  CheckIcon,
  HeartIcon,
  btnSecondary,
  eyebrowClass,
} from "@/components/ui";
import { query } from "@/lib/db";
import { getSupporters } from "@/lib/supporters.service";

const getReport = cache(async (id) => {
  try {
    const { rows } = await query(
      `SELECT
         r.*,
         c.name AS category_name, c.icon AS category_icon,
         u.name AS reporter_name,
         resolver.name AS resolver_name,
         (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count
       FROM reports r
       JOIN categories c ON c.id = r.category_id
       JOIN users u      ON u.id = r.user_id
       LEFT JOIN users resolver ON resolver.id = r.resolved_by
       WHERE r.id = $1`,
      [id]
    );
    return rows[0] || null;
  } catch (err) {
    console.error("Failed to load report:", err);
    return null;
  }
});

async function getStatusHistory(reportId) {
  try {
    const { rows } = await query(
      `SELECT old_status, new_status, created_at
       FROM status_history
       WHERE report_id = $1
       ORDER BY created_at ASC`,
      [reportId]
    );
    return rows;
  } catch (err) {
    return [];
  }
}

async function getImages(reportId) {
  try {
    const { rows } = await query(
      "SELECT id, url FROM report_images WHERE report_id = $1 ORDER BY id",
      [reportId]
    );
    return rows;
  } catch (err) {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const report = await getReport(id);
  if (!report) return { title: "Report not found — FixMyArea" };
  const images = await getImages(id);
  const description = (report.description || "").slice(0, 160);
  return {
    title: `${report.title} — FixMyArea`,
    description,
    openGraph: {
      title: report.title,
      description,
      type: "article",
      images: images.length > 0 ? [{ url: images[0].url }] : undefined,
    },
  };
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const SEVERITY_LABELS = ["", "Minor", "Low", "Moderate", "High", "Critical"];

function SeverityMeter({ severity }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-2 rounded-full transition-all ${
              n <= severity
                ? "w-4 bg-gradient-to-r from-amber-400 to-orange-500"
                : "w-2 bg-slate-300/70 dark:bg-white/15"
            }`}
          />
        ))}
      </span>
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {SEVERITY_LABELS[severity] || severity}
        <span className="font-normal text-slate-400 dark:text-slate-500"> · {severity}/5</span>
      </span>
    </span>
  );
}

function CalendarIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function MetaRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span className="glass mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-orange-500">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
          {label}
        </p>
        <div className="mt-0.5 text-[15px] font-medium text-slate-800 dark:text-slate-100" suppressHydrationWarning>
          {children}
        </div>
      </div>
    </div>
  );
}

export default async function ReportDetailPage({ params }) {
  const { id } = await params;
  const report = await getReport(id);

  if (!report) {
    notFound();
  }

  const [history, images, supportersData] = await Promise.all([
    getStatusHistory(id),
    getImages(id),
    getSupporters(id).catch(() => ({ supporters: [], total: 0 })),
  ]);
  const supporters = supportersData.supporters || [];

  const isResolved = report.status === "resolved";
  const hasResolutionProof =
    isResolved && (report.resolution_note || report.resolution_image_url);
  const mapsUrl = `https://www.google.com/maps?q=${report.latitude},${report.longitude}`;

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <Link
          href="/reports"
          className="glass mb-6 inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/70 dark:hover:bg-white/15"
        >
          <span aria-hidden="true">←</span> Back to reports
        </Link>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          {/* ------- main column ------- */}
          <div className="min-w-0 space-y-6">
            {images.length > 0 && (
              <Reveal>
                <div className="glass-card p-2.5">
                  <ReportGallery images={images} title={report.title} />
                </div>
              </Reveal>
            )}

            <Reveal>
              <article className="glass-card p-6 md:p-8">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <p className={eyebrowClass}>
                    <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                    {report.category_name}
                  </p>
                  <StatusBadge status={report.status} large />
                </div>

                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] mb-4">
                  {report.title}
                </h1>

                <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <SeverityMeter severity={report.severity} />
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
                    <HeartIcon
                      className="w-4 h-4 text-rose-500"
                      filled={report.support_count > 0}
                    />
                    {report.support_count}{" "}
                    {report.support_count === 1 ? "support" : "supports"}
                  </span>
                </div>

                <p className="text-base md:text-lg text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {report.description}
                </p>
              </article>
            </Reveal>

            {hasResolutionProof && (
              <Reveal>
                <section className="glass-card overflow-hidden border-emerald-500/40">
                  <div className="bg-emerald-500/10 px-6 py-4 md:px-8 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                      <CheckIcon className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                        Resolution proof
                      </h2>
                      <p className="text-[13px] text-slate-500 dark:text-slate-400">
                        This issue was fixed — here is the evidence.
                      </p>
                    </div>
                  </div>
                  <div className="p-6 md:p-8 pt-5">
                    {report.resolution_image_url && (
                      <a
                        href={report.resolution_image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-4 block overflow-hidden rounded-[1.25rem] transition active:scale-[0.995]"
                        aria-label="View full-size proof photo"
                      >
                        <ReportImage
                          src={report.resolution_image_url}
                          alt="Proof of fix"
                          className="w-full max-h-96 object-cover"
                        />
                      </a>
                    )}
                    {report.resolution_note && (
                      <blockquote className="rounded-[1.25rem] bg-emerald-500/[0.07] border border-emerald-500/20 px-5 py-4 text-base leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                        {report.resolution_note}
                      </blockquote>
                    )}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
                      {report.resolver_name && (
                        <span>
                          Fixed by{" "}
                          <strong className="font-semibold text-slate-800 dark:text-slate-100">
                            {report.resolver_name}
                          </strong>
                        </span>
                      )}
                      {report.resolved_at && (
                        <span suppressHydrationWarning>Resolved on {formatDate(report.resolved_at)}</span>
                      )}
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            <Reveal>
              <section className="glass-card p-6 md:p-8">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                  Location
                </h2>
                {report.address && (
                  <p className="mb-4 flex items-start gap-2 text-[15px] font-medium text-slate-700 dark:text-slate-200">
                    <PinIcon className="mt-0.5 w-[18px] h-[18px] shrink-0 text-orange-500" />
                    {report.address}
                  </p>
                )}
                <ReportDetailMapWrapper report={report} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-xs text-slate-400 dark:text-slate-500">
                    {report.latitude}, {report.longitude}
                  </p>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btnSecondary}
                  >
                    Open in Google Maps
                  </a>
                </div>
              </section>
            </Reveal>

            <Reveal>
              <section className="glass-card p-6 md:p-8">
                <CommentsSection reportId={report.id} />
              </section>
            </Reveal>
          </div>

          {/* ------- side column ------- */}
          <div className="space-y-6 lg:sticky lg:top-24">
            <Reveal>
              <section className="glass-strong rounded-[1.75rem] p-6 text-center">
                {isResolved ? (
                  <>
                    <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 animate-pop-in">
                      <CheckIcon className="w-7 h-7" />
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white">
                      This issue is resolved
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Thank you to everyone who supported it.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-slate-900 dark:text-white">
                      Does this issue affect you too?
                    </p>
                    <p className="mt-1 mb-4 text-sm text-slate-500 dark:text-slate-400">
                      Your support pushes it up the priority list.
                    </p>
                    <div className="flex justify-center">
                      <SupportButton
                        reportId={report.id}
                        initialCount={report.support_count}
                      />
                    </div>
                  </>
                )}
                {supporters.length > 0 && (
                  <div className="mt-5 border-t border-white/40 pt-4 dark:border-white/[0.07]">
                    <div className="flex items-center justify-center -space-x-2">
                      {supporters.slice(0, 6).map((s) => (
                        <Link
                          key={s.id}
                          href={`/users/${s.id}`}
                          title={s.name}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-400 text-[11px] font-bold text-white ring-2 ring-white/80 transition hover:-translate-y-0.5 dark:ring-slate-900/60"
                        >
                          {(s.name || "?").slice(0, 1).toUpperCase()}
                        </Link>
                      ))}
                      {report.support_count > 6 && (
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-500/20 text-[11px] font-bold text-slate-700 ring-2 ring-white/80 dark:text-slate-200 dark:ring-slate-900/60">
                          +{report.support_count - 6}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
                      Supported by{" "}
                      {supporters.slice(0, 3).map((s, i) => (
                        <span key={s.id}>
                          {i > 0 && ", "}
                          <Link href={`/users/${s.id}`} className="inline-block px-1 py-3 -mx-1 font-semibold text-slate-700 hover:text-orange-600 hover:underline dark:text-slate-200 dark:hover:text-orange-400">
                            {s.name}
                          </Link>
                        </span>
                      ))}
                      {report.support_count > 3 && ` and ${report.support_count - 3} more`}
                    </p>
                  </div>
                )}
              </section>
            </Reveal>

            <Reveal delay={60}>
              <section className="glass-card p-6">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white mb-2">
                  Details
                </h2>
                <div className="divide-y divide-white/40 dark:divide-white/[0.07]">
                  <MetaRow
                    icon={<PinIcon className="w-4 h-4" />}
                    label="Category"
                  >
                    {report.category_name}
                  </MetaRow>
                  <MetaRow
                    icon={
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[10px] font-bold text-white">
                        {(report.reporter_name || "A").slice(0, 1).toUpperCase()}
                      </span>
                    }
                    label="Reported by"
                  >
                    <Link
                      href={`/users/${report.user_id}`}
                      className="inline-block px-1 py-3 -mx-1 hover:text-orange-600 hover:underline dark:hover:text-orange-400"
                    >
                      {report.reporter_name}
                    </Link>
                  </MetaRow>
                  <MetaRow icon={<CalendarIcon />} label="Reported on">
                    {formatDate(report.created_at)}
                  </MetaRow>
                  {report.address && (
                    <MetaRow icon={<PinIcon className="w-4 h-4" />} label="Address">
                      {report.address}
                    </MetaRow>
                  )}
                  <MetaRow icon={<HeartIcon className="w-4 h-4 text-rose-500" />} label="Community support">
                    {report.support_count}{" "}
                    {report.support_count === 1 ? "person" : "people"}
                  </MetaRow>
                </div>
              </section>
            </Reveal>

            <Reveal delay={120}>
              <section className="glass-card p-6">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                  Status timeline
                </h2>
                <StatusTimeline report={report} history={history} />
              </section>
            </Reveal>

            <Reveal delay={180}>
              <section className="glass-card p-6">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white mb-1.5">
                  Spread the word
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  More eyes on a report means a faster fix.
                </p>
                <ShareButtons title={report.title} />
              </section>
            </Reveal>
          </div>
        </div>
      </div>
    </main>
  );
}
