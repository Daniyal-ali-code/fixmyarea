import { notFound } from "next/navigation";
import Link from "next/link";
import { query } from "@/lib/db";
import { parseIdParam } from "@/lib/http";
import ReportCard from "@/components/ReportCard";
import { Stagger } from "@/components/Motion";
import {
  ArrowLeftIcon,
  EmptyState,
  btnGhost,
  cardClass,
  eyebrowClass,
  h1Class,
  h2Class,
} from "@/components/ui";

async function getPublicProfile(userId) {
  try {
    const [userRes, statsRes, reportsRes] = await Promise.all([
      query("SELECT id, name, role, created_at FROM users WHERE id = $1", [userId]),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM reports WHERE user_id = $1) AS total_reports,
           (SELECT COUNT(*)::int FROM reports WHERE user_id = $1 AND status = 'resolved') AS resolved_reports,
           (SELECT COUNT(*)::int FROM supports WHERE user_id = $1) AS total_supports_given,
           (SELECT COUNT(*)::int FROM supports s JOIN reports r ON r.id = s.report_id WHERE r.user_id = $1) AS total_supports_received
         `,
        [userId]
      ),
      query(
        `SELECT
           r.id, r.title, r.description, r.address, r.status, r.severity, r.created_at,
           c.name AS category_name,
           u.name AS reporter_name,
           (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count,
           (SELECT COUNT(*)::int FROM comments cm WHERE cm.report_id = r.id) AS comment_count,
           (SELECT url FROM report_images i WHERE i.report_id = r.id ORDER BY i.id ASC LIMIT 1) AS image_url
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN users u ON u.id = r.user_id
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC
         LIMIT 20`,
        [userId]
      ),
    ]);

    if (userRes.rows.length === 0) return null;

    return {
      user: userRes.rows[0],
      stats: statsRes.rows[0],
      reports: reportsRes.rows,
    };
  } catch (err) {
    console.error("getPublicProfile error:", err);
    return null;
  }
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function initials(name) {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const userId = parseIdParam(id);
  if (userId === null) return { title: "Citizen — FixMyArea" };
  const profile = await getPublicProfile(userId);
  return {
    title: profile ? `${profile.user.name} — FixMyArea` : "Citizen — FixMyArea",
  };
}

export default async function PublicProfilePage({ params }) {
  const { id } = await params;
  const userId = parseIdParam(id);
  if (userId === null) notFound();

  const profile = await getPublicProfile(userId);
  if (!profile) notFound();

  const { user, stats, reports } = profile;

  const statItems = [
    { label: "Reports filed", value: stats.total_reports },
    { label: "Resolved", value: stats.resolved_reports },
    { label: "Supports given", value: stats.total_supports_given },
    { label: "Supports received", value: stats.total_supports_received },
  ];

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-5 pb-6">
        <Link href="/reports" className={`${btnGhost} -ml-2`}>
          <ArrowLeftIcon className="w-4 h-4" />
          Back to reports
        </Link>

        <div className={`${cardClass} mt-3 p-4`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-base font-medium text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className={`${eyebrowClass} mb-1`}>
                <span className="h-px w-5 bg-orange-500/60" aria-hidden="true" />
                {user.role === "admin" ? "FixMyArea Admin" : "Citizen"}
              </p>
              <h1 className={h1Class}>{user.name}</h1>
              <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400" suppressHydrationWarning>
                Member since {formatDate(user.created_at)}
              </p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-2 gap-3 md:grid-cols-4">
            {statItems.map((s) => (
              <div key={s.label} className="min-w-0">
                <p className="text-xl font-medium leading-none text-slate-900 dark:text-white">
                  {s.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 mb-3 flex flex-wrap items-baseline gap-2">
          <h2 className={h2Class}>Reported issues</h2>
          <span className="text-[13px] text-slate-500 dark:text-slate-400">
            {stats.total_reports}
          </span>
        </div>
        {reports.length === 0 ? (
          <EmptyState
            action={
              <Link href="/reports" className={btnGhost}>
                Browse reports
              </Link>
            }
          >
            {user.name} has not filed any reports yet.
          </EmptyState>
        ) : (
          <>
            <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {reports.map((r) => (
                <ReportCard key={r.id} report={r} />
              ))}
            </Stagger>
            {stats.total_reports > reports.length && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Showing {reports.length} of {stats.total_reports} reports
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
