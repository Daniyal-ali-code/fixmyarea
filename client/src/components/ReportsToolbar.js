"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FilterDrawer from "./FilterDrawer";
import {
  SearchIcon,
  SlidersIcon,
  ListIcon,
  MapIcon,
  XIcon,
  ChevronDownIcon,
  textLinkClass,
} from "./ui";
import { STATUS_OPTIONS, SORT_OPTIONS, buildReportsUrl } from "@/lib/report-url";

// Slim sticky toolbar: search + Filters (drawer) + sort + List/Map
// toggle. Active filters render as small removable chips below.
export default function ReportsToolbar({ filters, categories }) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { status, category_id, q, sort, view } = filters;

  const activeCount = (status ? 1 : 0) + (category_id ? 1 : 0);
  const hasFilters = Boolean(status || category_id || q);
  const categoryOptions = categories.map((c) => ({
    value: String(c.id),
    label: c.name,
  }));

  function onSortChange(e) {
    router.push(buildReportsUrl({ ...filters, sort: e.target.value, page: 1 }));
  }

  const viewBtn = (v, label, Icon) => (
    <Link
      href={buildReportsUrl({ ...filters, view: v, page: 1 })}
      aria-pressed={view === v}
      aria-label={`${label} view`}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition active:scale-95 ${
        view === v
          ? "btn-glow"
          : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="hidden sm:inline">{label}</span>
    </Link>
  );

  const activeChip = (href, label, ariaLabel) => (
    <Link
      href={href}
      aria-label={ariaLabel}
      className="glass inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 transition active:scale-95 hover:bg-white/80 dark:hover:bg-white/15"
    >
      {label} <XIcon className="w-3 h-3" />
    </Link>
  );

  return (
    <div className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-30">
      <div className="glass-nav rounded-2xl p-2">
        <div className="flex items-center gap-2">
          <form method="get" action="/reports" role="search" className="relative min-w-0 flex-1">
            {status && <input type="hidden" name="status" value={status} />}
            {category_id && <input type="hidden" name="category_id" value={category_id} />}
            {sort !== "urgent" && <input type="hidden" name="sort" value={sort} />}
            {view === "map" && <input type="hidden" name="view" value="map" />}
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400" />
            <label htmlFor="report-search" className="sr-only">
              Search reports
            </label>
            <input
              id="report-search"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search reports…"
              className="glass-input w-full rounded-full py-2 pl-9 pr-3 min-h-10 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </form>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            className="glass relative inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/80 dark:hover:bg-white/15"
          >
            <SlidersIcon className="w-4 h-4" />
            Filters
            {activeCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1 text-[11px] font-medium text-white">
                {activeCount}
              </span>
            )}
          </button>

          <div className="relative hidden shrink-0 md:block">
            <label htmlFor="report-sort" className="sr-only">
              Sort reports
            </label>
            <select
              id="report-sort"
              value={sort}
              onChange={onSortChange}
              className="glass-input min-h-10 appearance-none rounded-full py-2 pl-3.5 pr-8 text-[13px] font-medium text-slate-800 dark:text-slate-100"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="glass flex shrink-0 gap-0.5 rounded-full p-0.5" role="group" aria-label="View mode">
            {viewBtn("list", "List", ListIcon)}
            {viewBtn("map", "Map", MapIcon)}
          </div>
        </div>

        {hasFilters && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1 pb-0.5">
            {q &&
              activeChip(
                buildReportsUrl({ ...filters, q: "", page: 1 }),
                `“${q}”`,
                `Clear search ${q}`
              )}
            {status &&
              activeChip(
                buildReportsUrl({ ...filters, status: "", page: 1 }),
                STATUS_OPTIONS.find((o) => o.value === status)?.label,
                "Clear status filter"
              )}
            {category_id &&
              activeChip(
                buildReportsUrl({ ...filters, category_id: "", page: 1 }),
                categoryOptions.find((o) => o.value === category_id)?.label,
                "Clear category filter"
              )}
            <Link href={buildReportsUrl({ view })} className={textLinkClass}>
              Clear all
            </Link>
          </div>
        )}
      </div>

      <FilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        filters={filters}
        categories={categories}
      />
    </div>
  );
}
