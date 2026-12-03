import { notFound } from "next/navigation";
import Link from "next/link";
import { query } from "@/lib/db";
import { parseIdParam } from "@/lib/http";
import ReportCard from "@/components/ReportCard";
import { Stagger } from "@/components/Motion";
import { EmptyState, btnGhost, eyebrowClass } from "@/components/ui";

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

  const statCards = [
    { label: "Reports filed", value: stats.total_reports },
    { label: "Resolved", value: stats.resolved_reports },
    { label: "Supports given", value: stats.total_supports_given },
    { label: "Supports received", value: stats.total_supports_received },
  ];

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-8 md:pt-14">
        <Link
          href="/reports"
          className="glass inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition active:scale-95 dark:text-slate-200"
        >
          ← Back to reports
        </Link>

        <div className="glass-card mt-6 p-8 md:p-10">
          <div className="flex flex-wrap items-center gap-5">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-2xl font-extrabold text-white shadow-lg shadow-orange-500/30">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className={eyebrowClass}>
                <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
                {user.role === "admin" ? "FixMyArea Admin" : "Citizen"}
              </p>
              <h1 className="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {user.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400" suppressHydrationWarning>
                Member since {formatDate(user.created_at)}
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            {statCards.map((s) => (
              <div key={s.label} className="glass rounded-3xl px-4 py-4 text-center">
                <p className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {s.value}
                </p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <h2 className="mt-10 mb-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Reported issues
        </h2>
        {reports.length === 0 ? (
          <EmptyState
            title="No reports yet"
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
            <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {reports.map((r) => (
                <ReportCard key={r.id} report={r} />
              ))}
            </Stagger>
            {stats.total_reports > reports.length && (
              <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                Showing {reports.length} of {stats.total_reports} reports
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
