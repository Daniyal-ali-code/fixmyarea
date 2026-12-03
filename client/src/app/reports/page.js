import { Suspense } from "react";
import Link from "next/link";
import ReportCard from "@/components/ReportCard";
import { Stagger } from "@/components/Motion";
import {
  PageHero,
  ReportsSkeleton,
  ErrorState,
  EmptyState,
  SearchIcon,
  XIcon,
  chipActive,
  chipInactive,
  btnPrimary,
  btnSecondary,
  textLinkClass,
} from "@/components/ui";
import { query } from "@/lib/db";

export const metadata = {
  title: "All reports — FixMyArea",
  description:
    "Every issue reported by your community. Search, filter and support the ones that matter to you.",
};

const STATUS_VALUES = ["reported", "under_review", "in_progress", "resolved"];

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "reported", label: "Reported" },
  { value: "under_review", label: "Under Review" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

const SORT_OPTIONS = [
  { value: "urgent", label: "Most urgent" },
  { value: "newest", label: "Newest" },
  { value: "supported", label: "Most supported" },
];

const PAGE_SIZE = 12;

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
  urgent: "r.priority_score DESC, r.created_at DESC",
  newest: "r.created_at DESC",
  supported: "support_count DESC, r.created_at DESC",
};

async function getReports({ status, category_id, q, sort, page }) {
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

    const limit = PAGE_SIZE * page;

    const [listResult, totalResult] = await Promise.all([
      query(
        `SELECT
           r.id, r.title, r.description, r.address, r.latitude, r.longitude,
           r.severity, r.status, r.priority_score, r.created_at,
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

function buildUrl({ status, category_id, q, sort, page }) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (category_id) p.set("category_id", category_id);
  if (q) p.set("q", q);
  if (sort && sort !== "urgent") p.set("sort", sort);
  if (page && page > 1) p.set("page", String(page));
  const qs = p.toString();
  return qs ? `/reports?${qs}` : "/reports";
}

async function ReportsList({ filters }) {
  const { reports, total, error } = await getReports(filters);

  if (error) {
    return <ErrorState>Could not load reports — try again.</ErrorState>;
  }

  const hasFilters = Boolean(filters.status || filters.category_id || filters.q);

  if (reports.length === 0) {
    return (
      <EmptyState
        action={
          <span className="inline-flex flex-wrap justify-center gap-3">
            {hasFilters && (
              <Link href="/reports" className={btnSecondary}>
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

  const hasMore = total > reports.length;

  return (
    <>
      <p className="mb-5 text-sm font-medium text-slate-500 dark:text-slate-400" aria-live="polite">
        Showing{" "}
        <span className="font-bold text-slate-800 dark:text-slate-100">
          {reports.length}
        </span>{" "}
        of{" "}
        <span className="font-bold text-slate-800 dark:text-slate-100">
          {total}
        </span>{" "}
        {total === 1 ? "report" : "reports"}
        {filters.q && (
          <>
            {" "}
            for “<span className="font-semibold text-slate-700 dark:text-slate-200">{filters.q}</span>”
          </>
        )}
      </p>

      <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reports.map((report) => (
          <ReportCard key={report.id} report={report} />
        ))}
      </Stagger>

      {hasMore && (
        <div className="mt-10 flex flex-col items-center gap-2">
          <Link
            href={buildUrl({ ...filters, page: filters.page + 1 })}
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

function FilterRow({ label, children }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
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
  const rawPage = Number(params.page);
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 50 ? rawPage : 1;

  const filters = { status, category_id, q, sort, page };
  const hasFilters = Boolean(status || category_id || q);

  const categoryOptions = [
    { value: "", label: "All" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <main className="min-h-screen">
      <PageHero
        eyebrow="Community Reports"
        title="All reports"
        sub="Every issue reported by your community. Search, filter, and support the ones that matter to you."
      />

      <section className="max-w-6xl mx-auto px-4 pb-14">
        {/* Search + filters */}
        <div className="glass-card p-5 md:p-6 mb-8 space-y-5">
          <form method="get" action="/reports" role="search">
            {status && <input type="hidden" name="status" value={status} />}
            {category_id && (
              <input type="hidden" name="category_id" value={category_id} />
            )}
            {sort !== "urgent" && (
              <input type="hidden" name="sort" value={sort} />
            )}
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-5 top-1/2 w-5 h-5 -translate-y-1/2 text-slate-400" />
              <label htmlFor="report-search" className="sr-only">
                Search reports
              </label>
              <input
                id="report-search"
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search by title, description or area…"
                className="glass-input w-full rounded-full py-3.5 pl-12 pr-24 min-h-12 text-base text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="btn-glow absolute right-1.5 top-1/2 min-h-10 -translate-y-1/2 rounded-full px-5 py-2 text-sm font-semibold"
              >
                Search
              </button>
            </div>
          </form>

          <FilterRow label="Status">
            {STATUS_OPTIONS.map((opt) => (
              <Link
                key={opt.value}
                href={buildUrl({ ...filters, status: opt.value, page: 1 })}
                aria-current={status === opt.value ? "true" : undefined}
                className={status === opt.value ? chipActive : chipInactive}
              >
                {opt.label}
              </Link>
            ))}
          </FilterRow>

          <FilterRow label="Category">
            {categoryOptions.map((opt) => (
              <Link
                key={opt.value}
                href={buildUrl({ ...filters, category_id: opt.value, page: 1 })}
                aria-current={category_id === opt.value ? "true" : undefined}
                className={category_id === opt.value ? chipActive : chipInactive}
              >
                {opt.label}
              </Link>
            ))}
          </FilterRow>

          <FilterRow label="Sort by">
            {SORT_OPTIONS.map((opt) => (
              <Link
                key={opt.value}
                href={buildUrl({ ...filters, sort: opt.value, page: 1 })}
                aria-current={sort === opt.value ? "true" : undefined}
                className={sort === opt.value ? chipActive : chipInactive}
              >
                {opt.label}
              </Link>
            ))}
          </FilterRow>

          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/40 dark:border-white/10 pt-4">
              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">
                Active filters:
              </span>
              {q && (
                <Link
                  href={buildUrl({ ...filters, q: "", page: 1 })}
                  className="glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition active:scale-95"
                  aria-label={`Clear search ${q}`}
                >
                  “{q}” <XIcon className="w-3.5 h-3.5" />
                </Link>
              )}
              {status && (
                <Link
                  href={buildUrl({ ...filters, status: "", page: 1 })}
                  className="glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition active:scale-95"
                  aria-label="Clear status filter"
                >
                  {STATUS_OPTIONS.find((o) => o.value === status)?.label}{" "}
                  <XIcon className="w-3.5 h-3.5" />
                </Link>
              )}
              {category_id && (
                <Link
                  href={buildUrl({ ...filters, category_id: "", page: 1 })}
                  className="glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition active:scale-95"
                  aria-label="Clear category filter"
                >
                  {categoryOptions.find((o) => o.value === category_id)?.label}{" "}
                  <XIcon className="w-3.5 h-3.5" />
                </Link>
              )}
              <Link href="/reports" className={textLinkClass}>
                Clear all
              </Link>
            </div>
          )}
        </div>

        {/* Reports grid */}
        <Suspense
          key={`${status}-${category_id}-${q}-${sort}-${page}`}
          fallback={<ReportsSkeleton />}
        >
          <ReportsList filters={filters} />
        </Suspense>
      </section>
    </main>
  );
}
