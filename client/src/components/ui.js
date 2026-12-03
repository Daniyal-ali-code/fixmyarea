// Shared UI tokens + components for FixMyArea — Aurora Glass system.
// Frosted glass surfaces, pill controls, big soft radii, springy
// presses. Token names are stable so pages keep importing the same
// helpers; the look underneath is the new glass system.
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/status";

// --- class tokens ---
export const btnBase =
  "inline-flex items-center justify-center gap-2 px-6 py-3 min-h-11 text-sm font-semibold rounded-full transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100";
export const btnPrimary = `${btnBase} btn-glow`;
export const btnSecondary = `${btnBase} glass text-slate-800 dark:text-slate-100 hover:bg-white/70 dark:hover:bg-white/15`;
export const btnDanger = `${btnBase} bg-red-500/10 text-red-600 dark:text-red-300 border border-red-500/30 backdrop-blur-md hover:bg-red-500/20`;
export const btnDangerSm =
  "inline-flex items-center justify-center px-4 py-2 min-h-11 text-xs font-semibold rounded-full bg-red-500/10 text-red-600 dark:text-red-300 border border-red-500/30 backdrop-blur-md hover:bg-red-500/20 transition active:scale-95 disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 px-4 py-2 min-h-11 text-sm font-medium rounded-full text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10 transition active:scale-95";
export const chipBase =
  "inline-flex items-center gap-1.5 min-h-11 px-4 py-2 text-[13px] font-medium rounded-full border transition active:scale-95";
export const chipActive = `${chipBase} btn-glow border-transparent`;
export const chipInactive = `${chipBase} glass text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/15`;
export const inputClass =
  "glass-input w-full px-5 py-3 min-h-12 text-base rounded-2xl text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500";
export const textareaClass = `${inputClass} resize-y`;
export const labelClass =
  "block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-2";
export const helperClass = "text-xs text-slate-500 dark:text-slate-400 mt-1.5";
export const cardClass = "glass-card";
export const eyebrowClass =
  "inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-orange-600 dark:text-orange-400";
export const textLinkClass =
  "inline-flex items-center min-h-11 py-1 px-1 -mx-1 text-sm font-medium text-orange-600 dark:text-orange-400 hover:text-orange-500 underline-offset-4 hover:underline transition";

export function Button({ variant = "primary", className = "", ...props }) {
  const styles =
    variant === "secondary"
      ? btnSecondary
      : variant === "danger"
        ? btnDanger
        : variant === "ghost"
          ? btnGhost
          : btnPrimary;
  return <button className={`${styles} ${className}`} {...props} />;
}

export function Input({ className = "", ...props }) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${textareaClass} ${className}`} {...props} />;
}

export function Card({ className = "", ...props }) {
  return <div className={`${cardClass} ${className}`} {...props} />;
}

export function Alert({ tone = "error", className = "", children, ...props }) {
  const styles =
    tone === "success"
      ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
      : "bg-red-500/12 border-red-500/35 text-red-700 dark:text-red-300";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`animate-fade-in border backdrop-blur-md text-sm font-medium px-4 py-3 rounded-2xl ${styles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status, large = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${large ? "px-3.5 py-1.5 text-[13px]" : "px-2.5 py-1 text-[11px]"} font-semibold rounded-full border backdrop-blur-md ${
        STATUS_STYLES[status] || STATUS_STYLES.reported
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function LoadingNote({ children }) {
  return (
    <div className="flex flex-col items-center gap-4 py-20">
      <span className="h-10 w-10 rounded-full border-[3px] border-orange-500/25 border-t-orange-500 animate-spin" aria-hidden="true" />
      <p className="text-slate-500 dark:text-slate-400 font-medium">{children}</p>
    </div>
  );
}

export function EmptyState({ children, action }) {
  return (
    <div className={`${cardClass} p-12 text-center`}>
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full glass text-orange-500">
        <PinIcon className="w-7 h-7" />
      </div>
      <p className="text-slate-600 dark:text-slate-300 font-medium mb-5">{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({ children }) {
  return (
    <div className="bg-red-500/10 border border-red-500/30 backdrop-blur-md rounded-[1.75rem] p-12 text-center">
      <p className="text-lg font-semibold text-red-700 dark:text-red-300">{children}</p>
    </div>
  );
}

export function ReportsSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, n) => (
        <div key={n} className={`${cardClass} overflow-hidden`}>
          <div className="h-44 shimmer" />
          <div className="p-5">
            <div className="h-3 w-20 shimmer rounded-full mb-4" />
            <div className="h-5 w-full shimmer rounded-full mb-2" />
            <div className="h-4 w-3/4 shimmer rounded-full mb-4" />
            <div className="h-3 w-1/3 shimmer rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageHero({ eyebrow, title, sub, center = false, leftAlign = false, children }) {
  const patternClass = leftAlign ? "hero-pattern-left" : "hero-pattern";
  return (
    <section className="relative">
      <div
        className={`mx-auto px-4 pt-12 pb-10 md:pt-16 md:pb-12 ${
          center ? "max-w-4xl text-center" : "max-w-6xl"
        }`}
      >
        {eyebrow && (
          <p className={`${eyebrowClass} mb-3 ${center ? "justify-center" : ""}`}>
            <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
            {eyebrow}
            {center && <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />}
          </p>
        )}
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05] mb-4">
          {title}
        </h1>
        {sub && (
          <p
            className={`text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed ${
              center ? "mx-auto" : ""
            }`}
          >
            {sub}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

// The one footer, rendered by the root layout on every page. A glass
// card floating above the tab bar; bottom padding clears the nav.
export function Footer() {
  return (
    <footer className="px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4">
      <div className="glass-card max-w-6xl mx-auto px-6 py-6 text-center">
        <p className="font-bold tracking-tight text-slate-900 dark:text-white">
          FixMyArea
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Report it. Track it. Fix it — together.
        </p>
      </div>
    </footer>
  );
}

// --- inline SVG icons (stroke style; no emoji) ---
function Svg({ className = "w-4 h-4", children }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {children}
    </svg>
  );
}

export function PinIcon({ className }) {
  return <Svg className={className}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></Svg>;
}

export function CameraIcon({ className }) {
  return <Svg className={className}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></Svg>;
}

export function CheckIcon({ className }) {
  return <Svg className={className}><path d="M20 6 9 17l-5-5" /></Svg>;
}

export function ThumbsUpIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M7 10v12" />
      <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
    </Svg>
  );
}

export function HeartIcon({ className, filled = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

export function BellIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Svg>
  );
}

export function ShareIcon({ className }) {
  return (
    <Svg className={className}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
    </Svg>
  );
}

export function ChatIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </Svg>
  );
}

export function SearchIcon({ className }) {
  return (
    <Svg className={className}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </Svg>
  );
}

export function XIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  );
}
