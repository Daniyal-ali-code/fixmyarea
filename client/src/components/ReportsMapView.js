"use client";

import dynamic from "next/dynamic";
import { StatusBadge } from "./ui";

const ReportsMap = dynamic(() => import("./ReportsMap"), {
  ssr: false,
  loading: () => <div className="map-reports glass-card shimmer" aria-hidden="true" />,
});

// Map view for /reports: one map, pin legend, count line.
export default function ReportsMapView({ reports, total }) {
  const located = reports.filter(
    (r) => r.latitude != null && r.longitude != null
  ).length;

  return (
    <div>
      <p className="mb-3 text-[13px] text-slate-500 dark:text-slate-400" aria-live="polite">
        Showing{" "}
        <span className="font-medium text-slate-800 dark:text-slate-100">{located}</span>{" "}
        of{" "}
        <span className="font-medium text-slate-800 dark:text-slate-100">{total}</span>{" "}
        {total === 1 ? "report" : "reports"} on the map
      </p>
      <ReportsMap reports={reports} />
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500 dark:text-slate-400 mr-0.5">Pin colors:</span>
        <StatusBadge status="reported" />
        <StatusBadge status="under_review" />
        <StatusBadge status="in_progress" />
        <StatusBadge status="resolved" />
      </div>
    </div>
  );
}
