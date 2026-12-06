"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "./ui";

// Slide-over panel: right-side drawer on sm+, bottom sheet on
// phones. Backdrop click and Escape close it; body scroll locks
// while open. Used for filters and other secondary panels so the
// page itself stays slim. Portalled to <body> so it paints above
// the sticky header and bottom nav (ancestor reveal animations
// create stacking contexts that would otherwise trap it).
export default function Drawer({ open, onClose, title, children, footer }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/40 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass-strong absolute inset-x-0 bottom-0 max-h-[86vh] rounded-t-3xl animate-sheet-in outline-none flex flex-col
                   sm:inset-x-auto sm:right-0 sm:top-0 sm:bottom-0 sm:h-full sm:max-h-none sm:w-[380px] sm:rounded-none sm:rounded-l-3xl sm:animate-drawer-in"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/40 dark:border-white/10">
          <h2 className="text-[15px] font-medium tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full glass text-slate-700 dark:text-slate-200 transition active:scale-95 hover:bg-white/80 dark:hover:bg-white/15"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <div className="border-t border-white/40 dark:border-white/10 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
