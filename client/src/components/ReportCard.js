import Link from "next/link";
import { StatusBadge, PinIcon, HeartIcon, ChatIcon } from "@/components/ui";
import ReportCardImage from "@/components/ReportCardImage";
import { getPriorityLabel } from "@/lib/priority-label";

const CATEGORY_GRADIENTS = {
  Road: "from-sky-400/70 to-blue-600/70",
  Garbage: "from-emerald-400/70 to-teal-600/70",
  Water: "from-cyan-400/70 to-sky-600/70",
  Streetlight: "from-amber-400/70 to-orange-600/70",
  Other: "from-violet-400/70 to-purple-600/70",
};

function SeverityDots({ severity }) {
  return (
    <span className="flex items-center gap-1" aria-label={`Severity ${severity} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`h-1.5 rounded-full ${
            n <= severity
              ? "w-3 bg-orange-500"
              : "w-1.5 bg-slate-300/70 dark:bg-white/20"
          }`}
        />
      ))}
    </span>
  );
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// Compact report card: small media block, tight meta, no blur —
// safe to render by the dozen without scroll cost.
export default function ReportCard({ report }) {
  const gradient = CATEGORY_GRADIENTS[report.category_name] || CATEGORY_GRADIENTS.Other;
  const priorityLabel = report.priority_label || getPriorityLabel(report.severity);

  return (
    <Link
      href={`/reports/${report.id}`}
      className="glass-card glass-card-hover cv-auto group block overflow-hidden"
    >
      <div className="relative h-32 overflow-hidden">
        <div className={`absolute inset-0 bg-gradient-to-br ${gradient} flex items-center justify-center`}>
          <PinIcon className="w-9 h-9 text-white/70 transition-transform duration-500 group-hover:scale-110" />
        </div>
        {report.image_url && (
          <ReportCardImage
            src={report.image_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        )}
        <div className="absolute top-2 left-2">
          <StatusBadge status={report.status} overlay />
        </div>
        <span className="absolute top-2 right-2 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white">
          {report.category_name}
        </span>
      </div>

      <div className="p-3.5">
        <h3 className="text-[15px] font-medium tracking-tight text-slate-900 dark:text-white leading-snug line-clamp-1">
          {report.title}
        </h3>
        <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
          {report.description}
        </p>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[9px] font-medium text-white">
              {(report.reporter_name || "A").slice(0, 1).toUpperCase()}
            </span>
            <span className="truncate">{report.reporter_name || "Anonymous"}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0" suppressHydrationWarning>
              {timeAgo(report.created_at)}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2.5 font-medium text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1">
              <HeartIcon className="w-3.5 h-3.5 text-rose-500" filled={report.support_count > 0} />
              {report.support_count ?? 0}
            </span>
            {report.comment_count !== undefined && (
              <span className="flex items-center gap-1">
                <ChatIcon className="w-3.5 h-3.5 text-sky-500" />
                {report.comment_count ?? 0}
              </span>
            )}
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-900/5 dark:border-white/[0.07] pt-2.5">
          <span className="flex items-center gap-2">
            <SeverityDots severity={report.severity} />
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                priorityLabel === "High"
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                  : priorityLabel === "Medium"
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
              title={`Priority: ${priorityLabel}. Based on reported severity.`}
            >
              {priorityLabel} priority
            </span>
          </span>
          {report.address && (
            <span className="flex min-w-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <PinIcon className="w-3 h-3 shrink-0 text-orange-500" />
              <span className="truncate">{report.address}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
