"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useAuth } from "@/components/AuthProvider";
import {
  Alert,
  LoadingNote,
  PinIcon,
  CameraIcon,
  CheckIcon,
  XIcon,
  labelClass,
  helperClass,
  inputClass,
  textareaClass,
  btnPrimary,
  btnSecondary,
  eyebrowClass,
} from "@/components/ui";

const LocationPicker = dynamic(
  () => import("@/components/LocationPicker"),
  {
    ssr: false,
    loading: () => (
      <div
        className="glass-card shimmer"
        style={{ height: 336 }}
        aria-label="Loading map"
      />
    ),
  }
);

const FALLBACK_CATEGORIES = [
  { id: 1, name: "Road" },
  { id: 2, name: "Garbage" },
  { id: 3, name: "Water" },
  { id: 4, name: "Streetlight" },
  { id: 5, name: "Other" },
];

const SEVERITY_LABELS = ["", "Minor", "Low", "Moderate", "High", "Critical"];
const SEVERITY_HINTS = [
  "",
  "A small annoyance",
  "Noticeable, not urgent",
  "Affects daily life",
  "Serious problem",
  "Urgent — safety risk",
];

function CategoryIcon({ name, className = "w-6 h-6" }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };
  switch ((name || "").toLowerCase()) {
    case "road":
      return (
        <svg {...common}>
          <path d="M5 21 9 3M19 21 15 3" />
          <path d="M12 21v-3M12 15v-3M12 9V6M12 3v0" />
          <circle cx="12" cy="17" r="0.5" fill="currentColor" />
        </svg>
      );
    case "garbage":
      return (
        <svg {...common}>
          <path d="M3 6h18" />
          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
          <path d="M10 11v6M14 11v6" />
        </svg>
      );
    case "water":
      return (
        <svg {...common}>
          <path d="M12 2.7 6.7 8.5a7.5 7.5 0 1 0 10.6 0Z" />
          <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
        </svg>
      );
    case "streetlight":
      return (
        <svg {...common}>
          <path d="M9 18h6M10 22h4" />
          <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
      );
  }
}

function StepCard({ step, title, hint, done, children }) {
  return (
    <section className="glass-card p-5 md:p-7">
      <div className="mb-5 flex items-start gap-3.5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold transition ${
            done
              ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
              : "btn-glow"
          }`}
          aria-hidden="true"
        >
          {done ? <CheckIcon className="w-5 h-5" /> : step}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>
          {hint && (
            <p className="text-sm text-slate-500 dark:text-slate-400">{hint}</p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function Spinner() {
  return (
    <span
      className="h-5 w-5 rounded-full border-[2.5px] border-white/40 border-t-white animate-spin"
      aria-hidden="true"
    />
  );
}

export default function NewReportPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(null);
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState(3);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [address, setAddress] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [duplicates, setDuplicates] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photoPreviews, setPhotoPreviews] = useState([]);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);

  // Categories come from the API; the hardcoded list is only a fallback
  // so the form still works if the fetch fails.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/categories", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    } else if (!loading && user && user.role === "admin") {
      router.push("/admin");
    }
  }, [loading, user, router]);

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setLocating(false);
      },
      (err) => {
        console.error("Geolocation error:", err);
        setError("Could not get your location. Click on the map or enter coordinates manually.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleMapPick(lat, lng) {
    setLatitude(lat.toFixed(6));
    setLongitude(lng.toFixed(6));
  }

  async function submitReport(force = false) {
    setError("");
    setDuplicates(null);
    setSubmitting(true);

    if (!categoryId) {
      setError("Please select a category.");
      setSubmitting(false);
      return;
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lng)) {
      setError("Please select a location on the map or use your current location.");
      setSubmitting(false);
      return;
    }

    if (lat < -90 || lat > 90) {
      setError("Latitude must be between -90 and 90.");
      setSubmitting(false);
      return;
    }

    if (lng < -180 || lng > 180) {
      setError("Longitude must be between -180 and 180.");
      setSubmitting(false);
      return;
    }

    try {
      const url = force ? "/api/reports?force=true" : "/api/reports";

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          title,
          description,
          category_id: categoryId,
          latitude: lat,
          longitude: lng,
          severity,
          address: address.trim() || null,
        }),
      });

      const data = await res.json();

      if (res.status === 409 && data.duplicates) {
        setDuplicates(data.duplicates);
        setSubmitting(false);
        return;
      }

      if (!res.ok) {
        setError(data.error || "Failed to submit report");
        setSubmitting(false);
        return;
      }

      const newReportId = data.report.id;

      if (photos.length > 0) {
        // Roll back the just-created report if its photos cannot be
        // saved, so a failed submit leaves no photo-less orphan and
        // the citizen can simply retry.
        const rollback = async () => {
          try {
            const delRes = await fetch(`/api/reports/${newReportId}`, {
              method: "DELETE",
              credentials: "include",
            });
            return delRes.ok;
          } catch {
            return false;
          }
        };

        try {
          const imgForm = new FormData();
          photos.forEach((p) => imgForm.append("images", p));

          const imgRes = await fetch(`/api/reports/${newReportId}/images`, {
            method: "POST",
            credentials: "include",
            body: imgForm,
          });

          if (!imgRes.ok) {
            const imgData = await imgRes.json().catch(() => ({}));
            const rolledBack = await rollback();
            setError(
              rolledBack
                ? imgData.error ||
                    "The photo upload failed, so the report was not saved. Please try again."
                : "Report saved, but the photo upload failed. Please add photos from the report page."
            );
            setSubmitting(false);
            return;
          }
        } catch (imgErr) {
          console.error("Image upload error:", imgErr);
          const rolledBack = await rollback();
          setError(
            rolledBack
              ? "The photo upload failed, so the report was not saved. Please try again."
              : "Report saved, but the photo upload failed. Please add photos from the report page."
          );
          setSubmitting(false);
          return;
        }
      }

      router.push(`/reports/${newReportId}`);
    } catch (err) {
      console.error("Submit error:", err);
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  function handlePhotosChange(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const valid = files.filter((f) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
        setError(`"${f.name}" is not a JPEG, PNG, or WEBP image.`);
        return false;
      }
      if (f.size > 5 * 1024 * 1024) {
        setError(`"${f.name}" is larger than 5 MB.`);
        return false;
      }
      return true;
    });
    if (valid.length === 0) return;

    const combined = [...photos, ...valid].slice(0, 3);
    setPhotos(combined);

    const previews = combined.map((f) => URL.createObjectURL(f));
    photoPreviews.forEach((p) => URL.revokeObjectURL(p));
    setPhotoPreviews(previews);
  }

  function removePhoto(index) {
    const newPhotos = photos.filter((_, i) => i !== index);
    const newPreviews = photoPreviews.filter((_, i) => i !== index);
    URL.revokeObjectURL(photoPreviews[index]);
    setPhotos(newPhotos);
    setPhotoPreviews(newPreviews);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await submitReport(false);
  }

  if (loading || !user) {
    return (
      <main className="min-h-screen">
        <LoadingNote>Loading...</LoadingNote>
      </main>
    );
  }

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const hasLocation = latitude !== "" && longitude !== "";
  const step1Done = title.trim().length > 0 && Boolean(categoryId);
  const step2Done = description.trim().length > 0;
  const step3Done = hasLocation;
  const checklist = [
    { label: "Title", done: title.trim().length > 0 },
    { label: "Category", done: Boolean(categoryId) },
    { label: "Description", done: step2Done },
    { label: "Location pin", done: step3Done },
    { label: `Photos (${photos.length}/3)`, done: photos.length > 0, optional: true },
  ];
  const readyCount = checklist.filter((c) => c.done && !c.optional).length;

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <Link
          href="/reports"
          className="glass mb-6 inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-white/70 dark:hover:bg-white/15"
        >
          <span aria-hidden="true">←</span> Back to reports
        </Link>

        <div className="mb-8">
          <p className={eyebrowClass}>
            <span className="h-px w-6 bg-orange-500/60" aria-hidden="true" />
            Report an Issue
          </p>
          <h1 className="mt-3 text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05]">
            What&apos;s the problem?
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Four quick steps. Your report might be the one that gets it fixed.
          </p>
        </div>

        {duplicates && duplicates.length > 0 && (
          <div className="glass-strong mb-6 rounded-[1.75rem] border-amber-500/40 p-5 md:p-6 animate-pop-in" role="alert">
            <p className="text-lg font-bold tracking-tight text-slate-900 dark:text-white mb-1">
              Similar reports found nearby
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Someone may have already reported this issue. Consider
              supporting an existing report instead, or submit yours anyway.
            </p>
            <div className="space-y-2.5 mb-5">
              {duplicates.map((d) => (
                <Link
                  key={d.id}
                  href={`/reports/${d.id}`}
                  className="glass flex min-h-11 items-center justify-between gap-3 rounded-2xl px-4 py-3 transition active:scale-[0.99] hover:bg-white/70 dark:hover:bg-white/15"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900 dark:text-white">
                      {d.title}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {d.distance_m}m away · {Math.round(d.similarity * 100)}% similar
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-orange-600 dark:text-orange-400">
                    View →
                  </span>
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => submitReport(true)}
                disabled={submitting}
                className={btnPrimary}
              >
                {submitting ? (
                  <>
                    <Spinner /> Submitting...
                  </>
                ) : (
                  "Submit Anyway"
                )}
              </button>
              <button
                onClick={() => setDuplicates(null)}
                className={btnSecondary}
              >
                Edit My Report
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6">
            <Alert>{error}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="min-w-0 space-y-6">
              {/* Step 1 — the issue */}
              <StepCard
                step={1}
                title="The issue"
                hint="A clear title and the right category help the right team find it."
                done={step1Done}
              >
                <div className="mb-6">
                  <label htmlFor="title" className={labelClass}>
                    Title *
                  </label>
                  <input
                    id="title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    maxLength={150}
                    className={inputClass}
                    placeholder="e.g. Pothole on Main Street"
                  />
                  <p className={helperClass}>{title.length}/150 characters</p>
                </div>

                <div>
                  <span className={labelClass} id="category-label">
                    Category *
                  </span>
                  <div
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                    role="group"
                    aria-labelledby="category-label"
                  >
                    {categories.map((c) => {
                      const selected = categoryId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCategoryId(c.id)}
                          aria-pressed={selected}
                          className={`relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[1.25rem] px-3 py-4 text-sm font-semibold transition active:scale-95 ${
                            selected
                              ? "bg-orange-500/15 border-2 border-orange-500 text-orange-700 dark:text-orange-200 shadow-lg shadow-orange-500/15"
                              : "glass text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/15"
                          }`}
                        >
                          {selected && (
                            <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-white">
                              <CheckIcon className="w-3 h-3" />
                            </span>
                          )}
                          <CategoryIcon
                            name={c.name}
                            className={`w-7 h-7 ${selected ? "text-orange-500" : "text-slate-400 dark:text-slate-400"}`}
                          />
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </StepCard>

              {/* Step 2 — details */}
              <StepCard
                step={2}
                title="The details"
                hint="What happened, and how bad is it?"
                done={step2Done}
              >
                <div className="mb-6">
                  <label htmlFor="description" className={labelClass}>
                    Description *
                  </label>
                  <textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={4}
                    maxLength={2000}
                    className={textareaClass}
                    placeholder="Describe the issue in detail. When did you notice it? How bad is it?"
                  />
                  <p className={helperClass}>{description.length}/2000 characters</p>
                </div>

                <div>
                  <span className={labelClass} id="severity-label">
                    Severity
                  </span>
                  <div
                    className="glass flex rounded-full p-1.5"
                    role="group"
                    aria-labelledby="severity-label"
                  >
                    {[1, 2, 3, 4, 5].map((n) => {
                      const selected = severity === n;
                      const filled = n <= severity;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setSeverity(n)}
                          aria-pressed={selected}
                          aria-label={`Severity ${n} of 5 — ${SEVERITY_LABELS[n]}`}
                          className={`flex min-h-11 flex-1 items-center justify-center rounded-full text-sm font-bold transition active:scale-95 ${
                            selected
                              ? "btn-glow"
                              : filled
                                ? "bg-orange-500/20 text-orange-700 dark:text-orange-300"
                                : "text-slate-500 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-white/10"
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-3 px-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {SEVERITY_LABELS[severity]}
                    </p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      {SEVERITY_HINTS[severity]}
                    </p>
                  </div>
                </div>
              </StepCard>

              {/* Step 3 — location */}
              <StepCard
                step={3}
                title="The location"
                hint="Tap the map to drop a pin, drag it to adjust, or use your GPS."
                done={step3Done}
              >
                <LocationPicker
                  latitude={latitude}
                  longitude={longitude}
                  onPick={handleMapPick}
                />

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleUseLocation}
                    disabled={locating}
                    className={btnSecondary}
                  >
                    {locating ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-orange-500/30 border-t-orange-500 animate-spin" aria-hidden="true" />
                        Locating...
                      </>
                    ) : (
                      <>
                        <PinIcon className="w-4 h-4 text-orange-500" /> Use my current location
                      </>
                    )}
                  </button>

                  {hasLocation && (
                    <span className="glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />
                      {latitude}, {longitude}
                    </span>
                  )}
                </div>

                <details className="group mt-4">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 transition hover:bg-white/50 dark:hover:bg-white/10">
                    Enter coordinates manually
                    <span className="transition group-open:rotate-180" aria-hidden="true">▾</span>
                  </summary>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="latitude" className={labelClass}>
                        Latitude
                      </label>
                      <input
                        id="latitude"
                        type="number"
                        step="any"
                        value={latitude}
                        onChange={(e) => setLatitude(e.target.value)}
                        className={`${inputClass} font-mono`}
                        placeholder="24.8607"
                      />
                    </div>
                    <div>
                      <label htmlFor="longitude" className={labelClass}>
                        Longitude
                      </label>
                      <input
                        id="longitude"
                        type="number"
                        step="any"
                        value={longitude}
                        onChange={(e) => setLongitude(e.target.value)}
                        className={`${inputClass} font-mono`}
                        placeholder="67.0011"
                      />
                    </div>
                  </div>
                </details>

                <div className="mt-5">
                  <label htmlFor="address" className={labelClass}>
                    Address (optional)
                  </label>
                  <input
                    id="address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    maxLength={250}
                    className={inputClass}
                    placeholder="e.g. Street 5, Block B, Korangi"
                  />
                  <p className={helperClass}>
                    Helps others find the exact spot.
                  </p>
                </div>
              </StepCard>

              {/* Step 4 — photos */}
              <StepCard
                step={4}
                title="Photos"
                hint="Optional, but a photo makes your report much stronger."
                done={photos.length > 0}
              >
                {photoPreviews.length > 0 && (
                  <div className="mb-4 grid grid-cols-3 gap-3">
                    {photoPreviews.map((preview, idx) => (
                      <div
                        key={idx}
                        className="group relative aspect-square overflow-hidden rounded-[1.25rem] animate-pop-in"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview}
                          alt={`Photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          className="glass absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-slate-800 dark:text-slate-100 transition active:scale-95 hover:bg-red-500 hover:text-white"
                          aria-label={`Remove photo ${idx + 1}`}
                        >
                          <XIcon className="w-4 h-4" />
                        </button>
                        <span className="glass absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                          {idx + 1}/3
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {photos.length < 3 && (
                  <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[1.25rem] border-2 border-dashed border-orange-500/40 bg-orange-500/[0.06] px-4 py-6 text-center transition hover:bg-orange-500/10 active:scale-[0.99]">
                    <span className="glass flex h-12 w-12 items-center justify-center rounded-full text-orange-500">
                      <CameraIcon className="w-6 h-6" />
                    </span>
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      Add photo{photos.length > 0 ? ` (${photos.length}/3)` : ""}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Tap to open your camera or choose from gallery
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      multiple
                      onChange={handlePhotosChange}
                      className="hidden"
                    />
                  </label>
                )}

                <p className={helperClass}>
                  Up to 3 photos, JPEG/PNG/WEBP, 5 MB each.
                </p>
              </StepCard>
            </div>

            {/* Summary rail */}
            <aside className="lg:sticky lg:top-24">
              <section className="glass-strong rounded-[1.75rem] p-6">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Your report
                </h2>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                  {readyCount} of 4 essentials ready
                </p>
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-slate-300/50 dark:bg-white/10"
                  role="progressbar"
                  aria-valuenow={readyCount}
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-label="Report completeness"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                    style={{ width: `${(readyCount / 4) * 100}%` }}
                  />
                </div>

                <div className="mt-5 space-y-2.5 text-sm">
                  <p className="font-bold text-slate-900 dark:text-white leading-snug">
                    {title.trim() || (
                      <span className="font-medium text-slate-400 dark:text-slate-500">
                        Your title will appear here
                      </span>
                    )}
                  </p>
                  <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    {selectedCategory ? (
                      <>
                        <CategoryIcon name={selectedCategory.name} className="w-4 h-4 text-orange-500" />
                        {selectedCategory.name}
                      </>
                    ) : (
                      "No category yet"
                    )}
                    <span aria-hidden="true">·</span>
                    {SEVERITY_LABELS[severity]} severity
                  </p>
                  <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <PinIcon className="w-4 h-4 text-orange-500" />
                    {hasLocation
                      ? address.trim() || "Pin placed on the map"
                      : "No location yet"}
                  </p>
                  <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <CameraIcon className="w-4 h-4 text-orange-500" />
                    {photos.length === 0
                      ? "No photos"
                      : `${photos.length} photo${photos.length === 1 ? "" : "s"} attached`}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-white/40 dark:border-white/10 pt-4">
                  {checklist.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-2.5 text-sm ${
                        c.done
                          ? "font-semibold text-slate-800 dark:text-slate-100"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full ${
                          c.done
                            ? "bg-emerald-500 text-white"
                            : "border-2 border-slate-300/70 dark:border-white/20"
                        }`}
                        aria-hidden="true"
                      >
                        {c.done && <CheckIcon className="w-3 h-3" />}
                      </span>
                      {c.label}
                      {c.optional && (
                        <span className="text-xs font-normal">(optional)</span>
                      )}
                    </li>
                  ))}
                </ul>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`${btnPrimary} mt-6 w-full text-base`}
                >
                  {submitting ? (
                    <>
                      <Spinner /> Submitting...
                    </>
                  ) : (
                    "Submit Report"
                  )}
                </button>
                <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
                  Your report appears on the public map right away.
                </p>
              </section>
            </aside>
          </div>
        </form>
      </div>
    </main>
  );
}
