"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Drawer from "./Drawer";
import { chipActive, chipInactive, btnPrimary, btnGhost } from "./ui";
import { STATUS_OPTIONS, SORT_OPTIONS, buildReportsUrl } from "@/lib/report-url";

function FilterGroup({ label, children }) {
  return (
    <div className="mb-5">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

// Staged filters: picks stay local until "Show results" navigates,
// so tapping three chips doesn't reload the page three times.
export default function FilterDrawer({ open, onClose, filters, categories }) {
  const router = useRouter();
  const [status, setStatus] = useState(filters.status);
  const [categoryId, setCategoryId] = useState(filters.category_id);
  const [sort, setSort] = useState(filters.sort);
  const [wasOpen, setWasOpen] = useState(false);

  // Reset staged picks each time the drawer opens (adjust state
  // during render when the open prop flips — no effect needed).
  if (open && !wasOpen) {
    setWasOpen(true);
    setStatus(filters.status);
    setCategoryId(filters.category_id);
    setSort(filters.sort);
  }
  if (!open && wasOpen) {
    setWasOpen(false);
  }

  const categoryOptions = [
    { value: "", label: "All" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  function apply() {
    router.push(
      buildReportsUrl({
        status,
        category_id: categoryId,
        q: filters.q,
        sort,
        view: filters.view,
        page: 1,
      })
    );
    onClose();
  }

  function clearAll() {
    setStatus("");
    setCategoryId("");
    setSort("urgent");
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={clearAll} className={btnGhost}>
            Clear all
          </button>
          <button type="button" onClick={apply} className={btnPrimary}>
            Show results
          </button>
        </div>
      }
    >
      <FilterGroup label="Status">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={status === opt.value}
            onClick={() => setStatus(opt.value)}
            className={status === opt.value ? chipActive : chipInactive}
          >
            {opt.label}
          </button>
        ))}
      </FilterGroup>

      <FilterGroup label="Category">
        {categoryOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={categoryId === opt.value}
            onClick={() => setCategoryId(opt.value)}
            className={categoryId === opt.value ? chipActive : chipInactive}
          >
            {opt.label}
          </button>
        ))}
      </FilterGroup>

      <FilterGroup label="Sort by">
        {SORT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={sort === opt.value}
            onClick={() => setSort(opt.value)}
            className={sort === opt.value ? chipActive : chipInactive}
          >
            {opt.label}
          </button>
        ))}
      </FilterGroup>
    </Drawer>
  );
}
