"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useAuth } from "@/components/AuthProvider";
import {
  Alert,
  LoadingNote,
  PinIcon,
  CheckIcon,
  labelClass,
  helperClass,
  inputClass,
  textareaClass,
  btnPrimary,
  btnSecondary,
  cardClass,
  eyebrowClass,
  h1Class,
} from "@/components/ui";

const LocationPicker = dynamic(() => import("@/components/LocationPicker"), {
  ssr: false,
  loading: () => <div className="glass-card shimmer" style={{ height: 260 }} aria-label="Loading map" />,
});

export default function EditReportPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const reportId = params.id;

  const [report, setReport] = useState(null);
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [severity, setSeverity] = useState(2);
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }

    let cancelled = false;
    async function load() {
      try {
        const [reportResponse, categoryResponse] = await Promise.all([
          fetch(`/api/reports/${reportId}`, { credentials: "include" }),
          fetch("/api/categories", { credentials: "include" }),
        ]);
        const reportData = await reportResponse.json();
        const categoryData = await categoryResponse.json();
        if (!reportResponse.ok) throw new Error(reportData.error || "Could not load this report.");
        if (!categoryResponse.ok) throw new Error(categoryData.error || "Could not load categories.");

        const current = reportData.report;
        if (user.role !== "admin" && String(current.user_id) !== String(user.id)) {
          router.replace(`/reports/${reportId}`);
          return;
        }
        if (current.status === "resolved") {
          throw new Error("Resolved reports can no longer be edited.");
        }
        if (cancelled) return;

        setReport(current);
        setCategories(categoryData.categories || []);
        setTitle(current.title || "");
        setDescription(current.description || "");
        setCategoryId(String(current.category_id));
        setSeverity(current.severity || 2);
        setAddress(current.address || "");
        setLatitude(String(current.latitude));
        setLongitude(String(current.longitude));
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load this report.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [authLoading, user, reportId, router]);

  function handleMapPick(lat, lng) {
    setLatitude(lat.toFixed(6));
    setLongitude(lng.toFixed(6));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category_id: Number(categoryId),
          severity,
          address: address.trim() || null,
          latitude: Number(latitude),
          longitude: Number(longitude),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save report changes.");
      router.replace(`/reports/${reportId}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "Could not save report changes.");
      setSaving(false);
    }
  }

  if (authLoading || loading) {
    return <main className="min-h-screen"><LoadingNote>Loading report…</LoadingNote></main>;
  }

  if (!user) return null;
  if (!report) {
    return (
      <main className="min-h-screen px-4 py-10">
        <div className="mx-auto max-w-2xl">
          <Alert>{error || "Report could not be loaded."}</Alert>
          <Link href="/reports" className={btnSecondary + " mt-4"}>Back to reports</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-3xl px-4 py-6">
        <Link href={`/reports/${reportId}`} className={btnSecondary + " mb-4"}>← Back to report</Link>
        <p className={eyebrowClass}>Report management</p>
        <h1 className={h1Class + " mt-1"}>Edit your report</h1>
        <p className="mt-2 mb-5 text-sm text-slate-600 dark:text-slate-300">
          Update the details that were entered incorrectly, then save your changes.
        </p>

        {error && <div className="mb-4"><Alert>{error}</Alert></div>}

        <form onSubmit={handleSubmit} className={cardClass + " space-y-4 p-4"}>
          <div>
            <label htmlFor="edit-title" className={labelClass}>Title *</label>
            <input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required className={inputClass} />
            <p className={helperClass}>{title.length}/150 characters</p>
          </div>

          <div>
            <span className={labelClass}>Category *</span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {categories.map((category) => {
                const selected = String(category.id) === categoryId;
                return (
                  <button key={category.id} type="button" onClick={() => setCategoryId(String(category.id))} aria-pressed={selected}
                    className={selected
                      ? "min-h-10 rounded-xl border-2 border-orange-500 bg-orange-500/10 px-3 py-2 text-left text-sm font-medium text-orange-700 dark:text-orange-200"
                      : "glass min-h-10 rounded-xl px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200"}>
                    {category.name}{selected ? " ✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="edit-description" className={labelClass}>Description *</label>
            <textarea id="edit-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={5} maxLength={2000} required className={textareaClass} />
            <p className={helperClass}>{description.length}/2000 characters</p>
          </div>

          <div>
            <span className={labelClass}>Severity</span>
            <div className="glass mt-2 flex rounded-full p-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" onClick={() => setSeverity(value)} aria-pressed={severity === value}
                  className={severity === value
                    ? "min-h-9 flex-1 rounded-full bg-orange-500 text-sm font-semibold text-white"
                    : "min-h-9 flex-1 rounded-full text-sm text-slate-600 dark:text-slate-300"}>
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={labelClass}>Correct the location *</span>
            <div className="mt-2 overflow-hidden rounded-xl">
              <LocationPicker latitude={latitude} longitude={longitude} onPick={handleMapPick} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-latitude" className={labelClass}>Latitude</label>
                <input id="edit-latitude" type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} required className={inputClass} />
              </div>
              <div>
                <label htmlFor="edit-longitude" className={labelClass}>Longitude</label>
                <input id="edit-longitude" type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} required className={inputClass} />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="edit-address" className={labelClass}>Address (optional)</label>
            <input id="edit-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} className={inputClass} placeholder="Street, area, city" />
            <p className={helperClass}>You can correct the address without changing the map pin, or update both.</p>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-200/60 pt-4 dark:border-white/10">
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? "Saving changes…" : "Save changes"}
            </button>
            <Link href={`/reports/${reportId}`} className={btnSecondary}>Cancel</Link>
          </div>
        </form>
      </div>
    </main>
  );
}
