"use client";

import { useCallback, useEffect, useState } from "react";
import { cardClass, h2Class, LoadingNote, Alert, btnGhost } from "@/components/ui";

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function describeActivity(item) {
  const d = item.details || {};
  if (item.action === "report_status_changed") return `Changed report status from ${d.old_status || "unknown"} to ${d.new_status || "unknown"}`;
  if (item.action === "user_updated") {
    const changes = [];
    if (d.old_role !== d.new_role) changes.push(`role: ${d.old_role} → ${d.new_role}`);
    if (d.old_is_active !== d.new_is_active) changes.push(d.new_is_active ? "account activated" : "account deactivated");
    return `Updated user account (${changes.join(", ") || "no field changes"})`;
  }
  if (item.action === "report_deleted") return "Deleted a report";
  return item.action.replaceAll("_", " ");
}

export default function AdminActivityLog() {
  const [activities, setActivities] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (nextPage) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/activity?page=${nextPage}`, { credentials: "include", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load activity");
      setActivities(data.activities || []);
      setTotal(data.total || 0);
      setPage(data.page || nextPage);
    } catch (err) {
      setError(err.message || "Unable to load activity");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(1); }, [load]);

  return (
    <section aria-label="Admin activity log">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className={h2Class}>Admin activity log</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">A record of administrative changes and who performed them.</p>
        </div>
        <button type="button" onClick={() => load(page)} className={btnGhost}>Refresh</button>
      </div>
      {error && <Alert className="mb-3">{error}</Alert>}
      {loading ? <LoadingNote>Loading activity…</LoadingNote> : activities.length === 0 ? (
        <div className={`${cardClass} p-6 text-center text-sm text-slate-500 dark:text-slate-400`}>No administrative activity has been recorded yet.</div>
      ) : (
        <div className={`${cardClass} divide-y divide-slate-200/60 dark:divide-white/[0.07]`}>
          {activities.map((item) => (
            <article key={item.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white">{describeActivity(item)}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.entity_label || `${item.entity_type} #${item.entity_id ?? "unknown"}`}
                  {item.entity_id ? ` · ID ${item.entity_id}` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  By {item.actor_name || "Former or deleted administrator"}{item.actor_email ? ` (${item.actor_email})` : ""}
                </p>
              </div>
              <time className="shrink-0 text-xs text-slate-400 dark:text-slate-500" dateTime={item.created_at}>{formatDate(item.created_at)}</time>
            </article>
          ))}
        </div>
      )}
      {!loading && total > 30 && (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-slate-500">Page {page} · {total} recorded actions</p>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => load(page - 1)} className={btnGhost}>Previous</button>
            <button type="button" disabled={page * 30 >= total} onClick={() => load(page + 1)} className={btnGhost}>Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
