"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import {
  Alert,
  ChatIcon,
  btnPrimary,
  btnSecondary,
  textareaClass,
  helperClass,
} from "./ui";

const MAX_LEN = 1000;

const AVATAR_GRADIENTS = [
  "from-sky-400 to-blue-500",
  "from-orange-400 to-rose-500",
  "from-emerald-400 to-teal-500",
  "from-violet-400 to-purple-500",
  "from-amber-400 to-orange-500",
  "from-cyan-400 to-sky-500",
];

function initials(name) {
  const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function gradientFor(name) {
  let hash = 0;
  for (const ch of name || "") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Avatar({ name, size = "h-10 w-10 text-sm" }) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${gradientFor(name)} font-bold text-white shadow-md`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function CommentsSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading comments">
      {[0, 1, 2].map((n) => (
        <div key={n} className="flex gap-3">
          <div className="h-10 w-10 shrink-0 rounded-full shimmer" />
          <div className="flex-1">
            <div className="h-3 w-28 shimmer rounded-full mb-2" />
            <div className="h-3 w-full shimmer rounded-full mb-1.5" />
            <div className="h-3 w-2/3 shimmer rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Discussion under a report: read for everyone, post when signed
// in, delete your own (admins can delete any). Backed by
// /api/reports/[id]/comments.
export default function CommentsSection({ reportId }) {
  const { user, loading: authLoading } = useAuth();
  const [comments, setComments] = useState(null); // null = loading
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  async function load() {
    try {
      const res = await fetch(`/api/reports/${reportId}/comments`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(data.error || "Could not load comments.");
        setComments([]);
        return;
      }
      setLoadError("");
      setComments(Array.isArray(data.comments) ? data.comments : []);
    } catch (err) {
      console.error("Load comments failed:", err);
      setLoadError("Could not load comments. Check your connection and try again.");
      setComments([]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/reports/${reportId}/comments`, {
          credentials: "include",
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setLoadError(data.error || "Could not load comments.");
          setComments([]);
          return;
        }
        setLoadError("");
        setComments(Array.isArray(data.comments) ? data.comments : []);
      } catch (err) {
        if (cancelled) return;
        console.error("Load comments failed:", err);
        setLoadError("Could not load comments. Check your connection and try again.");
        setComments([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reportId]);

  async function handlePost(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || text.length > MAX_LEN || posting) return;
    setPosting(true);
    setPostError("");
    try {
      const res = await fetch(`/api/reports/${reportId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPostError(data.error || "Could not post your comment. Please try again.");
        return;
      }
      setComments((prev) => [...(prev || []), data.comment]);
      setDraft("");
    } catch (err) {
      console.error("Post comment failed:", err);
      setPostError("Could not post your comment. Please try again.");
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(comment) {
    setDeletingId(comment.id);
    const previous = comments;
    setComments((prev) => (prev || []).filter((c) => c.id !== comment.id));
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/comments/${comment.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setComments(previous);
        setPostError(data.error || "Could not delete that comment.");
      }
    } catch (err) {
      console.error("Delete comment failed:", err);
      setComments(previous);
      setPostError("Could not delete that comment. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  const canDelete = (c) =>
    user && (user.id === c.user_id || user.role === "admin");
  const overLimit = draft.length > MAX_LEN;
  const count = comments?.length ?? 0;

  return (
    <section aria-label="Comments">
      <h2 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-5">
        <span className="glass flex h-9 w-9 items-center justify-center rounded-full text-sky-500">
          <ChatIcon className="w-[18px] h-[18px]" />
        </span>
        Discussion
        {comments !== null && (
          <span className="rounded-full bg-sky-500/12 border border-sky-500/30 px-2.5 py-0.5 text-xs font-bold text-sky-700 dark:text-sky-300">
            {count}
          </span>
        )}
      </h2>

      {loadError && (
        <div className="mb-4">
          <Alert>{loadError}</Alert>
          <button type="button" onClick={load} className={`${btnSecondary} mt-3`}>
            Try again
          </button>
        </div>
      )}

      {comments === null ? (
        <CommentsSkeleton />
      ) : comments.length === 0 && !loadError ? (
        <div className="rounded-[1.5rem] border border-dashed border-slate-300/70 dark:border-white/15 px-5 py-8 text-center">
          <p className="font-semibold text-slate-700 dark:text-slate-200">
            No comments yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Be the first to add an update or ask a question about this report.
          </p>
        </div>
      ) : (
        <ul className="space-y-5">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3 animate-fade-in">
              <Avatar name={c.author_name} />
              <div className="min-w-0 flex-1 rounded-[1.25rem] rounded-tl-md bg-white/45 dark:bg-white/[0.06] border border-white/50 dark:border-white/10 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link
                    href={`/users/${c.user_id}`}
                    className="inline-block px-1 py-3 -mx-1 text-sm font-bold text-slate-900 hover:text-orange-600 hover:underline dark:text-white dark:hover:text-orange-400"
                  >
                    {c.author_name}
                  </Link>
                  {c.author_role === "admin" && (
                    <span className="rounded-full bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-300">
                      Admin
                    </span>
                  )}
                  {user && user.id === c.user_id && (
                    <span className="rounded-full bg-sky-500/12 border border-sky-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                      You
                    </span>
                  )}
                  <span className="text-xs text-slate-400 dark:text-slate-500" suppressHydrationWarning>
                    {timeAgo(c.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {c.body}
                </p>
                {canDelete(c) && (
                  <div className="mt-2">
                    {confirmDeleteId === c.id ? (
                      <span className="inline-flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          Delete this comment?
                        </span>
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => handleDelete(c)}
                          className="inline-flex min-h-11 items-center rounded-full bg-red-500/10 border border-red-500/30 px-3.5 py-1.5 font-semibold text-red-600 dark:text-red-300 transition active:scale-95 disabled:opacity-50"
                        >
                          {deletingId === c.id ? "Deleting..." : "Yes, delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-11 items-center rounded-full px-3.5 py-1.5 font-semibold text-slate-600 dark:text-slate-300 transition active:scale-95 hover:bg-white/50 dark:hover:bg-white/10"
                        >
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex min-h-11 items-center rounded-full px-2 py-1 text-[13px] font-semibold text-red-500/90 transition active:scale-95 hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 pt-5 border-t border-white/40 dark:border-white/10">
        {authLoading ? (
          <div className="h-12 shimmer rounded-2xl" aria-label="Checking sign-in" />
        ) : user ? (
          <form onSubmit={handlePost}>
            {postError && (
              <Alert className="mb-3">{postError}</Alert>
            )}
            <div className="flex gap-3">
              <Avatar name={user.name} />
              <div className="min-w-0 flex-1">
                <label htmlFor={`comment-${reportId}`} className="sr-only">
                  Add a comment
                </label>
                <textarea
                  id={`comment-${reportId}`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  placeholder="Add an update, a photo detail, or a question..."
                  className={textareaClass}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className={`${helperClass} mt-0 ${overLimit ? "text-red-500 font-semibold" : ""}`}>
                    {draft.length}/{MAX_LEN}
                    {overLimit ? " — too long" : ""}
                  </p>
                  <button
                    type="submit"
                    disabled={posting || !draft.trim() || overLimit}
                    className={btnPrimary}
                  >
                    {posting ? "Posting..." : "Post comment"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-[1.5rem] bg-white/40 dark:bg-white/[0.05] border border-white/50 dark:border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Join the conversation — sign in to comment on this report.
            </p>
            <Link href="/login" className={btnPrimary}>
              Log in
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
