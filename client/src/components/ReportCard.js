import Link from "next/link";
import { StatusBadge, PinIcon, HeartIcon, ChatIcon } from "@/components/ui";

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
          className={`h-1.5 rounded-full transition-all ${
            n <= severity
              ? "w-3.5 bg-orange-500"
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

export default function ReportCard({ report }) {
  const gradient = CATEGORY_GRADIENTS[report.category_name] || CATEGORY_GRADIENTS.Other;

  return (
    <Link
      href={`/reports/${report.id}`}
      className="glass-card glass-card-hover group block overflow-hidden"
    >
      <div className="relative h-44 overflow-hidden">
        {report.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={report.image_url}
            alt=""
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className={`h-full w-full bg-gradient-to-br ${gradient} flex items-center justify-center`}>
            <PinIcon className="w-14 h-14 text-white/70 transition-transform duration-500 group-hover:scale-110" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" aria-hidden="true" />
        <div className="absolute top-3 left-3">
          <StatusBadge status={report.status} />
        </div>
        <span className="absolute top-3 right-3 rounded-full bg-black/30 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white">
          {report.category_name}
        </span>
        <span className="absolute bottom-3 right-3 text-[11px] font-medium text-white/90" suppressHydrationWarning>
          {timeAgo(report.created_at)}
        </span>
      </div>

      <div className="p-5">
        <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-snug mb-1.5 line-clamp-1">
          {report.title}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-3 line-clamp-2 leading-relaxed">
          {report.description}
        </p>

        {report.address && (
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3.5 flex items-center gap-1.5 truncate">
            <PinIcon className="w-3.5 h-3.5 flex-shrink-0 text-orange-500" />
            <span className="truncate">{report.address}</span>
          </p>
        )}

        <div className="flex items-center justify-between">
          <SeverityDots severity={report.severity} />
          <span className="flex items-center gap-3 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1">
              <HeartIcon className="w-4 h-4 text-rose-500" filled={report.support_count > 0} />
              {report.support_count ?? 0}
            </span>
            {report.comment_count !== undefined && (
              <span className="flex items-center gap-1">
                <ChatIcon className="w-4 h-4 text-sky-500" />
                {report.comment_count ?? 0}
              </span>
            )}
          </span>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/40 dark:border-white/10 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-teal-400 text-[11px] font-bold text-white">
            {(report.reporter_name || "A").slice(0, 1).toUpperCase()}
          </span>
          <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300 truncate">
            {report.reporter_name || "Anonymous"}
          </span>
        </div>
      </div>
    </Link>
  );
}
