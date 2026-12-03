"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const ReportsMap = dynamic(() => import("./ReportsMap"), {
  ssr: false,
  loading: () => (
    <div className="map-home glass-card shimmer" aria-hidden="true" />
  ),
});

export default function HomeMapSection() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/reports", { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load reports");
        const data = await res.json();
        if (!cancelled) setReports(data.reports || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-[1.75rem] border border-red-500/30 bg-red-500/10 backdrop-blur-md p-4 text-red-700 dark:text-red-300 text-sm font-medium">
        Could not load map: {error}
      </div>
    );
  }

  if (reports === null) {
    return (
      <div className="map-home glass-card shimmer flex items-center justify-center">
        <span className="font-medium text-slate-500 dark:text-slate-400">
          Loading map…
        </span>
      </div>
    );
  }

    if (reports.length === 0) {
    return (
      <div className="map-home glass-card flex items-center justify-center p-8 text-center">
        <div>
          <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
            No issues reported yet in your area.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Be the first to report something nearby.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden p-1.5">
      <div className="isolate overflow-hidden rounded-[1.4rem]">
        <ReportsMap reports={reports} />
      </div>
    </div>
  );
}
