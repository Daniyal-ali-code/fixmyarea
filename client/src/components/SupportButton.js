"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { btnPrimary, btnSecondary, HeartIcon } from "./ui";

export default function SupportButton({ reportId, initialCount, initialSupported = false }) {
  const router = useRouter();
  const { user } = useAuth();
  const [count, setCount] = useState(initialCount);
  const [supported, setSupported] = useState(initialSupported);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [burst, setBurst] = useState(false);

  // The server-rendered page cannot know whether the viewer already
  // supported this report, so ask the API (GET /api/reports/[id]/support)
  // instead of assuming "not supported" and unsupporting on first click.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/reports/${reportId}/support`, {
          credentials: "include",
        });
        if (!res.ok) return; // 401 (logged out) or error: treat as not supported
        const data = await res.json();
        if (!cancelled) setSupported(Boolean(data.supported));
      } catch (err) {
        if (!cancelled) console.error("Support status failed:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, reportId]);

  async function handleClick() {
    if (!user) {
      router.push("/login");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/${reportId}/support`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Could not update support. Please try again.");
        return;
      }

      setSupported(data.supported);
      setCount(data.support_count);
      if (data.supported) {
        setBurst(true);
        setTimeout(() => setBurst(false), 500);
      }
      // The header count is server-rendered — refresh so both counts agree.
      router.refresh();
    } catch (err) {
      console.error("Support error:", err);
      setError("Could not update support. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        aria-pressed={supported}
        // Supported = the glowing primary; not yet supported = glass.
        className={`${supported ? btnPrimary : btnSecondary} gap-2 disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {loading ? (
          "Updating..."
        ) : (
          <>
            <HeartIcon
              className={`w-5 h-5 ${supported ? "text-white" : "text-rose-500"} ${burst ? "animate-heart" : ""}`}
              filled={supported}
            />
            {supported ? `Supported (${count})` : `Support this report (${count})`}
          </>
        )}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
