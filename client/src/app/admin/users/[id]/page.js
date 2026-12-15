"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Alert, LoadingNote, cardClass, eyebrowClass, h1Class } from "@/components/ui";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function statusLabel(status) {
  return ({
    reported: "Reported",
    under_review: "Under review",
    in_progress: "In progress",
    resolved: "Resolved",
  })[status] || status;
}

export default function AdminUserDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.id;
  const { user: currentUser, loading: authLoading } = useAuth();
  const [account, setAccount] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load user");
      setAccount(data.user);
      setReports(data.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    if (!currentUser) router.replace("/login");
    else if (currentUser.role !== "admin") router.replace("/");
    else loadUser();
  }, [authLoading, currentUser, router, loadUser]);

  async function updateAccount(changes, confirmation) {
    if (saving || !account) return;
    if (!window.confirm(confirmation)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update account");
      setAccount(data.user);
      setNotice("Account settings updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || loading) {
    return <main><div className="max-w-5xl mx-auto px-4"><LoadingNote>Loading user…</LoadingNote></div></main>;
  }

  if (!currentUser || currentUser.role !== "admin") return null;

  if (!account) {
    return (
      <main><div className="max-w-5xl mx-auto px-4 pt-8">
        <Alert>{error || "User not found."}</Alert>
        <Link href="/admin/users" className="mt-4 inline-block text-sm text-orange-600 hover:underline">Back to users</Link>
      </div></main>
    );
  }

  const isSelf = Number(account.id) === Number(currentUser.id);

  return (
    <main>
      <div className="max-w-5xl mx-auto px-4 pt-6 pb-24 md:pt-8">
        <Link href="/admin/users" className="text-sm font-medium text-orange-600 hover:underline">← Back to users</Link>
        <div className="mt-4 mb-5">
          <p className={eyebrowClass}>Admin Console / User Details</p>
          <h1 className={`${h1Class} mt-1`}>{account.name}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{account.email}</p>
        </div>

        {error && <Alert className="mb-3">{error}</Alert>}
        {notice && <div role="status" className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}

        <section className={`${cardClass} p-5 mb-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Account information</h2>
            <div className="flex gap-2">
              <span className="rounded-full border border-violet-400/40 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 dark:text-violet-300">{account.role === "admin" ? "Admin" : "User"}</span>
              <span className={`rounded-full border px-3 py-1 text-xs font-medium ${account.is_active ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-red-400/40 bg-red-500/10 text-red-700 dark:text-red-300"}`}>{account.is_active ? "Active" : "Deactivated"}</span>
            </div>
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500 dark:text-slate-400">User ID</dt><dd className="mt-1 text-sm text-slate-900 dark:text-white">{account.id}</dd></div>
            <div><dt className="text-xs text-slate-500 dark:text-slate-400">Registered</dt><dd className="mt-1 text-sm text-slate-900 dark:text-white">{formatDate(account.created_at)}</dd></div>
            <div><dt className="text-xs text-slate-500 dark:text-slate-400">Submitted reports</dt><dd className="mt-1 text-sm text-slate-900 dark:text-white">{reports.length}{reports.length === 100 ? "+" : ""}</dd></div>
          </dl>

          <div className="mt-5 border-t border-slate-200/70 dark:border-white/10 pt-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Account controls</h3>
            {isSelf ? (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">You cannot change your own administrator account.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={saving} onClick={() => updateAccount(
                  { role: account.role === "admin" ? "user" : "admin" },
                  `Change this account's role to ${account.role === "admin" ? "User" : "Admin"}?`
                )} className="rounded-full border border-slate-300/70 dark:border-white/15 px-4 py-2 text-xs font-semibold disabled:opacity-50">
                  {account.role === "admin" ? "Make User" : "Promote to Admin"}
                </button>
                <button type="button" disabled={saving} onClick={() => updateAccount(
                  { is_active: !account.is_active },
                  `${account.is_active ? "Deactivate" : "Reactivate"} this account?`
                )} className={`rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${account.is_active ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}`}>
                  {account.is_active ? "Deactivate account" : "Reactivate account"}
                </button>
                {saving && <span className="self-center text-xs text-slate-500">Saving…</span>}
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Deactivation blocks new logins and invalidates existing sessions. User reports and related records are retained.</p>
          </div>
        </section>

        <section className={`${cardClass} overflow-hidden`}>
          <div className="border-b border-slate-200/70 dark:border-white/10 p-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Report history</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Most recent 100 reports submitted by this account.</p>
          </div>
          {reports.length === 0 ? (
            <p className="p-5 text-sm text-slate-500 dark:text-slate-400">This user has not submitted any reports.</p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {reports.map((report) => (
                <article key={report.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{report.title}</h3>
                    <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">{statusLabel(report.status)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{report.category_name} · {formatDate(report.created_at)} · {report.support_count} supports</p>
                  {report.address && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{report.address}</p>}
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{report.description}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
