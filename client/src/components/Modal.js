"use client";

import { useLayoutEffect, useRef } from "react";
import { withGsap } from "@/lib/motion";

// Glass sheet: springs up from the bottom on phones, centred glass
// dialog on desktop. Blurred backdrop fades in; the panel pops with
// a soft overshoot. Backdrop click closes; Escape is handled by the
// caller.
export default function Modal({ onClose, label, children }) {
  const backdropRef = useRef(null);
  const panelRef = useRef(null);

  useLayoutEffect(() => {
    withGsap((gsap) => {
      if (backdropRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25, ease: "power1.out" }
        );
      }
      if (panelRef.current) {
        gsap.fromTo(
          panelRef.current,
          { opacity: 0, y: 32, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "back.out(1.4)" }
        );
      }
    });
  }, []);

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:px-4 sm:py-8 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="glass-strong rounded-t-[2rem] sm:rounded-[2rem] max-w-lg w-full p-6 sm:p-7 mt-auto sm:my-auto max-h-[90vh] overflow-y-auto"
      >
        {children}
      </div>
    </div>
  );
}
