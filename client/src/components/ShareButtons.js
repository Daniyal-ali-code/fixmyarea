"use client";

import { useState, useSyncExternalStore } from "react";
import Modal from "./Modal";
import { CheckIcon, ShareIcon, btnGhost, btnSecondary, h3Class } from "./ui";

function LinkIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function WhatsAppIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

const rowClass =
  "glass flex w-full min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium text-slate-800 dark:text-slate-100 transition active:scale-[0.99] hover:bg-white/80 dark:hover:bg-white/15";

// Share a report: one button opens a share sheet with copy link,
// WhatsApp, and the device share sheet when the browser offers one.
export default function ShareButtons({ title }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false
  );

  function pageUrl() {
    return typeof window !== "undefined" ? window.location.href : "";
  }

  async function copyLink() {
    const url = pageUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* clipboard unavailable — the URL stays in the address bar */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, text: title, url: pageUrl() });
    } catch {
      /* user dismissed the share sheet */
    }
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${title} — reported on FixMyArea: ${typeof window !== "undefined" ? window.location.href : ""}`
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${btnSecondary} w-full`}
        aria-haspopup="dialog"
      >
        <ShareIcon className="w-4 h-4" /> Share
      </button>

      {open && (
        <Modal onClose={() => setOpen(false)} label="Share this report">
          <h2 className={h3Class}>Share this report</h2>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
            Send it to people who can help get it fixed.
          </p>
          <div className="mt-3 space-y-2">
            <button type="button" onClick={copyLink} className={rowClass} aria-live="polite">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400">
                {copied ? <CheckIcon className="w-4 h-4 text-emerald-500" /> : <LinkIcon />}
              </span>
              <span className="min-w-0">
                <span className="block">{copied ? "Copied" : "Copy link"}</span>
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                  {copied ? "Link copied to clipboard" : "Copy the report link"}
                </span>
              </span>
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className={rowClass}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <WhatsAppIcon className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block">WhatsApp</span>
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                  Send it on WhatsApp
                </span>
              </span>
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  nativeShare();
                }}
                className={rowClass}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <ShareIcon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block">Share…</span>
                  <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                    Use your device share options
                  </span>
                </span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={`${btnGhost} mt-3 w-full`}
          >
            Close
          </button>
        </Modal>
      )}
    </>
  );
}
