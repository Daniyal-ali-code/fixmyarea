// Shared reports-list URL building + filter option constants.
// Used by the server page and the client toolbar/drawer so every
// filter link preserves the full state (search, sort, view).

export const STATUS_VALUES = ["reported", "under_review", "in_progress", "resolved"];

export const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "reported", label: "Reported" },
  { value: "under_review", label: "Under Review" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

export const SORT_OPTIONS = [
  { value: "urgent", label: "Most urgent" },
  { value: "newest", label: "Newest" },
  { value: "supported", label: "Most supported" },
];

export function buildReportsUrl({ status, category_id, q, sort, page, view }) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (category_id) p.set("category_id", category_id);
  if (q) p.set("q", q);
  if (sort && sort !== "urgent") p.set("sort", sort);
  if (view === "map") p.set("view", "map");
  if (page && page > 1) p.set("page", String(page));
  const qs = p.toString();
  return qs ? `/reports?${qs}` : "/reports";
}
