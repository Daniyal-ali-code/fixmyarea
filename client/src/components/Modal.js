"use client";

import { useEffect, useRef } from "react";

// Compact glass dialog: bottom sheet on phones, centred dialog on
// desktop. Backdrop click and Escape close it; body scroll locks
// while open.
export default function Modal({ onClose, label, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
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
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:px-4 sm:py-6 overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="glass-strong rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 mt-auto sm:my-auto max-h-[90vh] overflow-y-auto animate-sheet-in outline-none"
      >
        {children}
      </div>
    </div>
  );
}
