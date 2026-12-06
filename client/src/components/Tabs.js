"use client";

// Compact segmented tab bar. Splits crowded pages into views so
// only one section is on screen at a time. `tabs`: [{id,label,count?}]
export default function Tabs({ tabs, active, onChange, label = "Sections" }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="glass inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1"
    >
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition active:scale-95 ${
              isActive
                ? "btn-glow"
                : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && (
              <span
                className={`rounded-full px-1.5 py-px text-[11px] leading-tight ${
                  isActive
                    ? "bg-white/25 text-white"
                    : "bg-slate-900/5 dark:bg-white/10 text-slate-500 dark:text-slate-400"
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
