// One status system for the whole app: labels, badge classes and map
// pin colours all come from here. Badges are translucent glass pills
// tinted per status (Aurora Glass system).
export const STATUS_LABELS = {
  reported: "Reported",
  under_review: "Under Review",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export const STATUS_STYLES = {
  reported:
    "bg-blue-500/12 text-blue-700 border-blue-500/30 dark:bg-blue-400/15 dark:text-blue-300 dark:border-blue-400/30",
  under_review:
    "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30",
  in_progress:
    "bg-orange-500/12 text-orange-700 border-orange-500/30 dark:bg-orange-400/15 dark:text-orange-300 dark:border-orange-400/30",
  resolved:
    "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/30",
};

// Map pin colors — kept semantic so users can read the map
export const STATUS_COLORS = {
  reported: "#3b82f6",
  under_review: "#f59e0b",
  in_progress: "#f97316",
  resolved: "#10b981",
};

export const STATUS_ORDER = ["reported", "under_review", "in_progress", "resolved"];
