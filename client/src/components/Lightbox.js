"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReportImage from "./ReportImage";
import { CameraIcon, XIcon } from "./ui";

function ChevronIcon({ dir = "left", className = "w-5 h-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} ${dir === "right" ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

// Fullscreen photo viewer: glass controls, keyboard + swipe
// navigation, body scroll locked while open.
function Lightbox({ images, index, title, onClose, onNavigate }) {
  const closeRef = useRef(null);
  const touchX = useRef(null);
  const total = images.length;

  const go = useCallback(
    (delta) => onNavigate((index + delta + total) % total),
    [index, total, onNavigate]
  );

  // Keep the latest handlers without restarting the modal lifecycle
  // whenever the selected image changes.
  const onCloseRef = useRef(onClose);
  const goRef = useRef(go);
  onCloseRef.current = onClose;
  goRef.current = go;

  // Lock both the document and body for desktop/mobile browsers, and
  // preserve the exact scroll position when the viewer is dismissed.
  useEffect(() => {
    closeRef.current?.focus();

    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const previousHtml = {
      overflow: html.style.overflow,
      overscrollBehavior: html.style.overscrollBehavior,
    };
    const previousBody = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overscrollBehavior: body.style.overscrollBehavior,
    };

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overscrollBehavior = "none";

    return () => {
      Object.assign(html.style, previousHtml);
      Object.assign(body.style, previousBody);

      // Override the page's smooth-scroll setting for this restoration.
      const previousScrollBehavior = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, scrollY);
      html.style.scrollBehavior = previousScrollBehavior;
    };
  }, []);

  // Keyboard handling is independent from scroll locking and remains
  // registered for the entire lifetime of the lightbox.
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "ArrowRight") goRef.current(1);
      if (e.key === "ArrowLeft") goRef.current(-1);
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = images[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${total}`}
      className="fixed inset-0 z-[1200] flex flex-col bg-slate-950/85 backdrop-blur-sm animate-fade-in"
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <span className="glass rounded-full px-3 py-1 text-xs font-medium text-slate-800 dark:text-slate-100">
          {index + 1} / {total}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="glass flex h-10 w-10 items-center justify-center rounded-full text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/70 dark:hover:bg-white/15"
        >
          <XIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center px-2 pb-2 min-h-0">
        {total > 1 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous photo"
            className="glass absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/70 dark:hover:bg-white/15"
          >
            <ChevronIcon dir="left" />
          </button>
        )}
        <div key={current.id} className="animate-pop-in max-h-full max-w-full">
          <ReportImage
            src={current.url}
            alt={title ? `Photo of ${title}` : "Report photo"}
            className="max-h-[calc(100dvh-10rem)] w-auto max-w-full rounded-2xl object-contain"
          />
        </div>
        {total > 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next photo"
            className="glass absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/70 dark:hover:bg-white/15"
          >
            <ChevronIcon dir="right" />
          </button>
        )}
      </div>

      {total > 1 && (
        <div className="flex justify-center gap-2 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => onNavigate(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={`h-10 min-w-10 rounded-full px-2 flex items-center justify-center transition active:scale-95 ${
                i === index ? "btn-glow" : "glass text-slate-800 dark:text-slate-100"
              }`}
            >
              <span
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-5 bg-white" : "w-2 bg-slate-500/60 dark:bg-white/50"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Hero photo + thumbnail strip; tapping the hero opens the
// fullscreen viewer at that photo.
export function ReportGallery({ images, title }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  if (!images || images.length === 0) return null;

  const current = images[active];

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="View photo fullscreen"
        className="group relative block w-full overflow-hidden rounded-2xl text-left active:scale-[0.995] transition"
      >
        <ReportImage
          key={current.id}
          src={current.url}
          alt={title ? `Photo of ${title}` : "Report photo"}
          className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02] animate-fade-in"
        />
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" aria-hidden="true" />
        <span className="glass absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100">
          <CameraIcon className="w-3.5 h-3.5" />
          {active + 1} / {images.length}
        </span>
        <span className="glass absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100 opacity-0 transition group-hover:opacity-100">
          Tap to view fullscreen
        </span>
      </button>

      {images.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto px-1 py-1" role="tablist" aria-label="Report photos">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show photo ${i + 1}`}
              onClick={() => setActive(i)}
              className={`relative box-border h-16 w-[72px] shrink-0 rounded-xl border-2 p-0.5 transition active:scale-95 ${
                i === active
                  ? "border-orange-500 shadow-sm"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <span className="block h-full w-full overflow-hidden rounded-[0.55rem]">
                <ReportImage
                  src={img.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </span>
            </button>
          ))}
        </div>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <Lightbox
            images={images}
            index={active}
            title={title}
            onClose={() => setOpen(false)}
            onNavigate={setActive}
          />,
          document.body
        )}
    </div>
  );
}
