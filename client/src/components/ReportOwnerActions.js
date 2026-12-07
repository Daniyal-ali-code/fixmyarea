"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { prepareReportImage } from "@/lib/prepare-report-image";
import { btnSecondary } from "@/components/ui";

export default function ReportOwnerActions({
  reportId,
  reportUserId,
  reportStatus,
  imageCount = 0,
  photoUploadFailed = false,
  photoUploadError = "",
}) {
  const { user } = useAuth();
  const router = useRouter();
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(
    photoUploadFailed ? `Your report was saved, but its photos did not upload${photoUploadError ? `: ${photoUploadError}` : ""}. You can retry below.` : ""
  );
  const [error, setError] = useState("");

  const canManage = Boolean(
    user && (user.role === "admin" || String(user.id) === String(reportUserId))
  );

  if (!canManage) return null;

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/reports/${reportId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not delete this report.");
      }
      router.replace("/reports");
      router.refresh();
    } catch (err) {
      setError(err.message || "Could not delete this report.");
      setDeleting(false);
    }
  }

  async function handlePhotos(event) {
    const input = event.target;
    const selected = Array.from(input.files || []);
    input.value = "";
    if (!selected.length) return;

    const remaining = 3 - imageCount;
    if (remaining <= 0) {
      setError("This report already has the maximum of 3 photos.");
      return;
    }
    if (selected.length > remaining) {
      setError(`You can add only ${remaining} more photo${remaining === 1 ? "" : "s"}.`);
      return;
    }

    setUploading(true);
    setError("");
    setMessage("Preparing photos on this device…");
    try {
      const prepared = [];
      for (const file of selected) {
        prepared.push(await prepareReportImage(file));
      }

      const formData = new FormData();
      prepared.forEach((file) => formData.append("images", file));
      const response = await fetch(`/api/reports/${reportId}/images`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error([data.error, data.detail].filter(Boolean).join(": ") || "Photo upload failed.");
      }
      setMessage("Photos uploaded successfully.");
      router.refresh();
    } catch (err) {
      setMessage("");
      setError(err.message || "Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="glass-card space-y-3 rounded-2xl p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Manage your report</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Correct details, add missing photos, or remove the report.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {reportStatus !== "resolved" && (
          <Link href={`/reports/${reportId}/edit`} className={btnSecondary}>
            Edit report
          </Link>
        )}
        {imageCount < 3 && (
          <>
            <button type="button" className={btnSecondary} disabled={uploading} onClick={() => cameraInput.current?.click()}>
              Take a photo
            </button>
            <button type="button" className={btnSecondary} disabled={uploading} onClick={() => galleryInput.current?.click()}>
              Choose from gallery
            </button>
            <input
              ref={cameraInput}
              type="file"
              accept="image/*,.heic,.heif"
              capture="environment"
              className="hidden"
              onChange={handlePhotos}
            />
            <input
              ref={galleryInput}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              className="hidden"
              onChange={handlePhotos}
            />
          </>
        )}
      </div>

      {uploading && <p className="text-xs text-orange-600 dark:text-orange-300" role="status">Uploading photos…</p>}
      {message && <p className="text-xs text-emerald-700 dark:text-emerald-300" role="status">{message}</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400" role="alert">{error}</p>}

      {confirmDelete ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
            Delete this report permanently? Its comments, supports, and attached report images will also be removed.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} disabled={deleting} onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
            <button type="button" className="inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={deleting} onClick={handleDelete}>
              {deleting ? "Deleting…" : "Confirm delete"}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400" onClick={() => setConfirmDelete(true)}>
          Delete report
        </button>
      )}
    </section>
  );
}
