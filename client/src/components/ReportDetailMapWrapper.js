"use client";

import dynamic from "next/dynamic";

const ReportDetailMap = dynamic(
  () => import("@/components/ReportDetailMap"),
  {
    ssr: false,
    loading: () => (
      <div className="glass-card shimmer" style={{ height: 320 }} aria-hidden="true" />
    ),
  }
);

export default function ReportDetailMapWrapper({ report }) {
  return <ReportDetailMap report={report} />;
}
