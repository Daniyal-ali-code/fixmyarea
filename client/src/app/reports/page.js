import { Suspense } from "react";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import ReportsToolbar from "@/components/ReportsToolbar";
import ReportsMapView from "@/components/ReportsMapView";
import { Stagger } from "@/components/Motion";
import {
  PageHero,
  ReportsSkeleton,
  ErrorState,
  EmptyState,
  btnPrimary,
  btnSecondary,
} from "@/components/ui";
import { query } from "@/lib/db";
import { PRIORITY_LABEL_SQL, PRIORITY_RANK_SQL } from "@/lib/priority-label";
import {
  STATUS_VALUES,
  SORT_OPTIONS,
  buildReportsUrl,
} from "@/lib/report-url";

export const metadata = {
  title: "All reports — FixMyArea",
  description:
    "Every issue reported by your community. Search, filter and support the ones that matter to you.",
};

const PAGE_SIZE = 12;
const MAP_LIMIT = 100;

// Hardcoded only as a fallback if the categories table cannot be read.
const FALLBACK_CATEGORIES = [
  { id: 1, name: "Road" },
  { id: 2, name: "Garbage" },
  { id: 3, name: "Water" },
  { id: 4, name: "Streetlight" },
  { id: 5, name: "Other" },
];

async function getCategories() {
  try {
    const { rows } = await query(
      "SELECT id, name FROM categories ORDER BY id"
    );
    if (rows.length > 0) return rows;
  } catch (err) {
    console.error("Failed to load categories:", err);
  }
  return FALLBACK_CATEGORIES;
}

const ORDER_BY = {
  urgent: `${PRIORITY_RANK_SQL} DESC, support_count DESC, r.created_at ASC`,
  newest: "r.created_at DESC",
  supported: "support_count DESC, r.created_at DESC",
};

async function getReports({ status, category_id, q, sort, page, view }) {
  try {
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (category_id) {
      params.push(category_id);
      conditions.push(`r.category_id = $${params.length}`);
    }
    if (q) {
      // Escape LIKE wildcards so a literal % or _ in the search
      // text matches literally instead of acting as a pattern.
      const escaped = q.replace(/[%_\\]/g, "\\$&");
      params.push(`%${escaped}%`);
      const n = params.length;
      conditions.push(
        `(r.title ILIKE $${n} OR r.description ILIKE $${n} OR COALESCE(r.address, '') ILIKE $${n})`
      );
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const limit = view === "map" ? MAP_LIMIT : PAGE_SIZE * page;

    const [listResult, totalResult] = await Promise.all([
      query(
        `SELECT
           r.id, r.title, r.description, r.address, r.latitude, r.longitude,
           r.severity, r.status, r.priority_score, r.created_at,
           ${PRIORITY_LABEL_SQL} AS priority_label,
           ${PRIORITY_RANK_SQL} AS priority_rank,
           r.category_id, c.name AS category_name,
           u.name AS reporter_name,
           (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count,
           (SELECT COUNT(*)::int FROM comments cm WHERE cm.report_id = r.id) AS comment_count,
           (SELECT ri.url FROM report_images ri WHERE ri.report_id = r.id ORDER BY ri.id LIMIT 1) AS image_url
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         JOIN users u      ON u.id = r.user_id
         ${whereClause}
         ORDER BY ${ORDER_BY[sort] || ORDER_BY.urgent}
         LIMIT $${params.length + 1}`,
        [...params, limit]
      ),
      query(
        `SELECT COUNT(*)::int AS total FROM reports r ${whereClause}`,
        params
      ),
    ]);

    return {
      reports: listResult.rows,
      total: totalResult.rows[0]?.total ?? 0,
      error: false,
    };
  } catch (err) {
    console.error("Failed to load reports:", err);
    return { reports: [], total: 0, error: true };
  }
}

async function ReportsResults({ filters }) {
  const { reports, total, error } = await getReports(filters);

  if (error) {
    return <ErrorState>Could not load reports — try again.</ErrorState>;
  }

  const hasFilters = Boolean(filters.status || filters.category_id || filters.q);

  if (reports.length === 0) {
    return (
      <EmptyState
        action={
          <span className="inline-flex flex-wrap justify-center gap-2">
            {hasFilters && (
              <Link href={buildReportsUrl({ view: filters.view })} className={btnSecondary}>
                Clear filters
              </Link>
            )}
            <Link href="/reports/new" className={btnPrimary}>
              Report an issue
            </Link>
          </span>
        }
      >
        {filters.q
          ? `No reports match “${filters.q}”. Try a different search.`
          : "No reports match these filters yet."}
      </EmptyState>
    );
  }

  if (filters.view === "map") {
    return <ReportsMapView reports={reports} total={total} />;
  }

  const hasMore = total > reports.length;

  return (
    <>
      <p className="mb-3 text-[13px] text-slate-500 dark:text-slate-400" aria-live="polite">
        Showing{" "}
        <span className="font-medium text-slate-800 dark:text-slate-100">
          {reports.length}
        </span>{" "}
        of{" "}
        <span className="font-medium text-slate-800 dark:text-slate-100">
          {total}
        </span>{" "}
        {total === 1 ? "report" : "reports"}
        {filters.q && (
          <>
            {" "}
            for “<span className="font-medium text-slate-700 dark:text-slate-200">{filters.q}</span>”
          </>
        )}
      </p>

      <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {reports.map((report) => (
          <ReportCard key={report.id} report={report} />
        ))}
      </Stagger>

      {hasMore && (
        <div className="mt-8 flex flex-col items-center gap-1.5">
          <Link
            href={buildReportsUrl({ ...filters, page: filters.page + 1 })}
            className={btnSecondary}
            scroll={false}
          >
            Load more reports
          </Link>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {total - reports.length} more to see
          </p>
        </div>
      )}
    </>
  );
}

export default async function ReportsPage({ searchParams }) {
  const params = await searchParams;
  const categories = await getCategories();

  // Invalid filter values are ignored (treated as no filter) so the
  // full list shows instead of a misleading empty state.
  const rawStatus = params.status || "";
  const rawCategory = params.category_id || "";
  const status = STATUS_VALUES.includes(rawStatus) ? rawStatus : "";
  const category_id =
    /^\d+$/.test(rawCategory) &&
    categories.some((c) => String(c.id) === rawCategory)
      ? rawCategory
      : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const sort = SORT_OPTIONS.some((o) => o.value === params.sort)
    ? params.sort
    : "urgent";
  const view = params.view === "map" ? "map" : "list";
  const rawPage = Number(params.page);
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 50 ? rawPage : 1;

  const filters = { status, category_id, q, sort, page, view };

  return (
    <main className="min-h-screen">
      <PageHero
        eyebrow="Community Reports"
        title="All reports"
        sub="Every issue reported by your community. Search, filter, and support the ones that matter to you."
      />

      <section className="max-w-6xl mx-auto px-4 pb-12">
        <ReportsToolbar filters={filters} categories={categories} />

        <div className="mt-4">
          <Suspense
            key={`${status}-${category_id}-${q}-${sort}-${page}-${view}`}
            fallback={
              view === "map" ? (
                <div className="map-reports glass-card shimmer" aria-hidden="true" />
              ) : (
                <ReportsSkeleton />
              )
            }
          >
            <ReportsResults filters={filters} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
