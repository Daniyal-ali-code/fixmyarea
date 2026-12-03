import { CheckIcon } from "./ui";
import { STATUS_LABELS, STATUS_ORDER, STATUS_COLORS } from "@/lib/status";

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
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
  return formatDate(dateStr);
}

// Vertical glass timeline of a report's journey through the four
// statuses. Steps already passed get a check, the current step
// pulses in its status colour, future steps stay quiet.
export default function StatusTimeline({ report, history = [] }) {
  const timeline = [
    { status: "reported", at: report.created_at },
    ...history.map((h) => ({ status: h.new_status, at: h.created_at })),
  ];

  const currentIndex = STATUS_ORDER.indexOf(report.status);
  const reachedCount = currentIndex >= 0 ? currentIndex + 1 : 1;
  const progressPct = (reachedCount / STATUS_ORDER.length) * 100;

  return (
    <div>
      <div className="relative">
        {/* Track */}
        <span
          className="absolute left-[15px] top-2 bottom-2 w-[3px] rounded-full bg-slate-300/50 dark:bg-white/10"
          aria-hidden="true"
        />
        {/* Progress fill */}
        <span
          className="absolute left-[15px] top-2 w-[3px] rounded-full bg-gradient-to-b from-sky-400 via-orange-400 to-emerald-400 transition-all duration-700"
          style={{ height: `calc(${progressPct}% - 0.5rem)` }}
          aria-hidden="true"
        />

        <ol className="relative space-y-5">
          {STATUS_ORDER.map((step, idx) => {
            const reached = idx <= currentIndex;
            const isCurrent = idx === currentIndex;
            const done = idx < currentIndex;
            const entry = timeline.find((t) => t.status === step);
            const color = STATUS_COLORS[step] || STATUS_COLORS.reported;

            return (
              <li key={step} className="flex items-start gap-4">
                <span
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    reached
                      ? "text-white shadow-lg"
                      : "glass text-slate-400 dark:text-slate-500"
                  } ${isCurrent && step !== "resolved" ? "live-dot" : ""}`}
                  style={
                    reached
                      ? { backgroundColor: color, borderColor: color }
                      : undefined
                  }
                  aria-hidden="true"
                >
                  {done || (isCurrent && step === "resolved") ? (
                    <CheckIcon className="w-4 h-4" />
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: reached ? "#fff" : "currentColor" }}
                    />
                  )}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p
                    className={`text-[15px] leading-snug ${
                      reached
                        ? "font-bold text-slate-900 dark:text-white"
                        : "font-medium text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {STATUS_LABELS[step]}
                    {isCurrent && (
                      <span className="ml-2 rounded-full bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-300 align-middle">
                        Current
                      </span>
                    )}
                  </p>
                  {entry ? (
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5" suppressHydrationWarning>
                      {formatDate(entry.at)} · {timeAgo(entry.at)}
                    </p>
                  ) : (
                    <p className="text-[13px] text-slate-400 dark:text-slate-500 mt-0.5">
                      Not yet
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
