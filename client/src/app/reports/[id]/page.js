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
import ReportOwnerActions from "@/components/ReportOwnerActions";
import { Reveal } from "@/components/Motion";
import {
  StatusBadge,
  PinIcon,
  CheckIcon,
  HeartIcon,
  ArrowLeftIcon,
  btnSecondary,
  btnGhost,
  cardClass,
  eyebrowClass,
  h1Class,
  h2Class,
  h3Class,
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
      `SELECT sh.old_status, sh.new_status, sh.created_at,
              u.name AS changed_by_name
       FROM status_history sh
       LEFT JOIN users u ON u.id = sh.changed_by
       WHERE sh.report_id = $1
       ORDER BY sh.created_at ASC, sh.id ASC`,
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
    <span className="inline-flex items-center gap-2">
      <span className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-1.5 rounded-full transition-all ${
              n <= severity
                ? "w-3.5 bg-gradient-to-r from-amber-400 to-orange-500"
                : "w-1.5 bg-slate-300/70 dark:bg-white/15"
            }`}
          />
        ))}
      </span>
      <span className="text-[13px] font-medium text-slate-700 dark:text-slate-200">
        {SEVERITY_LABELS[severity] || severity}
        <span className="text-slate-400 dark:text-slate-500"> · {severity}/5</span>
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
    <div className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
      <span className="glass mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-orange-500">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">
          {label}
        </p>
        <div className="mt-0.5 text-[13px] font-medium text-slate-800 dark:text-slate-100" suppressHydrationWarning>
          {children}
        </div>
      </div>
    </div>
  );
}

export default async function ReportDetailPage({ params, searchParams }) {
  const { id } = await params;
  const search = searchParams ? await searchParams : {};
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
      <div className="mx-auto max-w-6xl px-4 py-4 md:py-6">
        <Link href="/reports" className={`${btnGhost} mb-4`}>
          <ArrowLeftIcon className="w-4 h-4" /> Back to reports
        </Link>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          {/* ------- main column ------- */}
          <div className="min-w-0 space-y-4">
            {images.length > 0 && (
              <Reveal>
                <div className={`${cardClass} p-2`}>
                  <ReportGallery images={images} title={report.title} />
                </div>
              </Reveal>
            )}

            <Reveal>
              <article className={`${cardClass} p-4`}>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className={eyebrowClass}>
                    <span className="h-px w-5 bg-orange-500/60" aria-hidden="true" />
                    {report.category_name}
                  </p>
                  <StatusBadge status={report.status} large />
                </div>

                <h1 className={`${h1Class} mb-3`}>{report.title}</h1>

                <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <SeverityMeter severity={report.severity} />
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                    <HeartIcon
                      className="w-4 h-4 text-rose-500"
                      filled={report.support_count > 0}
                    />
                    {report.support_count}{" "}
                    {report.support_count === 1 ? "support" : "supports"}
                  </span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {report.description}
                </p>
              </article>
            </Reveal>

            {hasResolutionProof && (
              <Reveal>
                <section className={`${cardClass} overflow-hidden border-emerald-500/40`}>
                  <div className="bg-emerald-500/10 px-4 py-3 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <CheckIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className={h2Class}>Resolution proof</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        This issue was fixed — here is the evidence.
                      </p>
                    </div>
                  </div>
                  <div className="p-4 pt-3">
                    {report.resolution_image_url && (
                      <a
                        href={report.resolution_image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-3 block overflow-hidden rounded-xl transition active:scale-[0.995]"
                        aria-label="View full-size proof photo"
                      >
                        <ReportImage
                          src={report.resolution_image_url}
                          alt="Proof of fix"
                          className="w-full max-h-72 object-cover"
                        />
                      </a>
                    )}
                    {report.resolution_note && (
                      <blockquote className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20 px-3.5 py-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                        {report.resolution_note}
                      </blockquote>
                    )}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500 dark:text-slate-400">
                      {report.resolver_name && (
                        <span>
                          Fixed by{" "}
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {report.resolver_name}
                          </span>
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
              <section className={`${cardClass} p-4`}>
                <h2 className={`${h2Class} mb-3`}>Location</h2>
                {report.address && (
                  <p className="mb-3 flex items-start gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                    <PinIcon className="mt-0.5 w-4 h-4 shrink-0 text-orange-500" />
                    {report.address}
                  </p>
                )}
                <ReportDetailMapWrapper report={report} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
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
              <section className={`${cardClass} p-4`}>
                <CommentsSection reportId={report.id} />
              </section>
            </Reveal>
          </div>

          {/* ------- side column ------- */}
          <div className="space-y-4 lg:sticky lg:top-24">
            <ReportOwnerActions
              reportId={report.id}
              reportUserId={report.user_id}
              reportStatus={report.status}
              imageCount={images.length}
              photoUploadFailed={search.photoUpload === "failed"}
              photoUploadError={search.reason || ""}
            />
            <Reveal>
              <section className={`${cardClass} p-4 text-center`}>
                {isResolved ? (
                  <>
                    <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white animate-pop-in">
                      <CheckIcon className="w-5 h-5" />
                    </span>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      This issue is resolved
                    </p>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                      Thank you to everyone who supported it.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Does this issue affect you too?
                    </p>
                    <p className="mt-1 mb-3 text-[13px] text-slate-500 dark:text-slate-400">
                      Your support pushes it up the priority list.
                    </p>
                    <div className="flex justify-center">
                      <SupportButton
                        key={report.id}
                        reportId={report.id}
                        initialCount={report.support_count}
                      />
                    </div>
                  </>
                )}
                {supporters.length > 0 && (
                  <div className="mt-4 border-t border-white/40 pt-3 dark:border-white/[0.07]">
                    <div className="flex items-center justify-center -space-x-3">
                      {supporters.slice(0, 6).map((s) => (
                        <Link
                          key={s.id}
                          href={`/users/${s.id}`}
                          title={s.name}
                          className="flex h-11 w-11 items-center justify-center transition hover:-translate-y-0.5"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-rose-400 text-[11px] font-medium text-white ring-2 ring-white/80 dark:ring-slate-900/60">
                            {(s.name || "?").slice(0, 1).toUpperCase()}
                          </span>
                        </Link>
                      ))}
                      {report.support_count > 6 && (
                        <span className="flex h-11 w-11 items-center justify-center">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-500/20 text-[11px] font-medium text-slate-700 ring-2 ring-white/80 dark:text-slate-200 dark:ring-slate-900/60">
                            +{report.support_count - 6}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                      Supported by{" "}
                      {supporters.slice(0, 3).map((s, i) => (
                        <span key={s.id}>
                          {i > 0 && ", "}
                          <Link href={`/users/${s.id}`} className="inline-flex min-h-9 items-center px-1 -mx-1 font-medium text-slate-700 hover:text-orange-600 hover:underline dark:text-slate-200 dark:hover:text-orange-400">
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
              <section className={`${cardClass} p-4`}>
                <h2 className={`${h3Class} mb-1.5`}>Details</h2>
                <div className="divide-y divide-white/40 dark:divide-white/[0.07]">
                  <MetaRow
                    icon={<PinIcon className="w-4 h-4" />}
                    label="Category"
                  >
                    {report.category_name}
                  </MetaRow>
                  <MetaRow
                    icon={
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[9px] font-medium text-white">
                        {(report.reporter_name || "A").slice(0, 1).toUpperCase()}
                      </span>
                    }
                    label="Reported by"
                  >
                    <Link
                      href={`/users/${report.user_id}`}
                      className="inline-flex min-h-9 items-center px-1 -mx-1 hover:text-orange-600 hover:underline dark:hover:text-orange-400"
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
              <section className={`${cardClass} p-4`}>
                <h2 className={`${h3Class} mb-3`}>Status timeline</h2>
                <StatusTimeline report={report} history={history} />
              </section>
            </Reveal>

            <Reveal delay={180}>
              <section className={`${cardClass} p-4`}>
                <h2 className={`${h3Class} mb-1`}>Spread the word</h2>
                <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3">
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
