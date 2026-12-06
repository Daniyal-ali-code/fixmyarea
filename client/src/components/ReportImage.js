"use client";

import { useState } from "react";
import { CameraIcon } from "./ui";

// Plain <img> with a glass fallback: a broken image URL shows a
// "photo unavailable" panel instead of a broken-image icon. Photos
// fade in once loaded.
export default function ReportImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-sky-400/25 via-white/30 to-orange-300/25 dark:from-sky-500/15 dark:via-white/5 dark:to-orange-500/15 text-slate-500 dark:text-slate-400 ${className || ""}`}
        role="img"
        aria-label={alt || "Photo unavailable"}
      >
        <CameraIcon className="w-8 h-8 opacity-60" />
        <span className="text-sm font-medium">Photo unavailable</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={`${className || ""} transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
}
