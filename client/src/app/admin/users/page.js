"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { Alert, LoadingNote, cardClass, eyebrowClass, h1Class } from "@/components/ui";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    let cancelled = false;

    async function loadUsers() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ search, page: String(page) });
        const response = await fetch(`/api/admin/users?${params.toString()}`, {
          credentials: "include",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load users");
        if (!cancelled) {
          setUsers(data.users || []);
          setTotal(data.total || 0);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [user, search, page]);

  if (authLoading) {
    return <main><div className="max-w-6xl mx-auto px-4"><LoadingNote>Loading…</LoadingNote></div></main>;
  }

  if (!user || user.role !== "admin") {
    return (
      <main>
        <div className="max-w-xl mx-auto px-4 pt-8">
          <div className={`${cardClass} p-7 text-center`}>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Admins only</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">User management is restricted to administrators.</p>
          </div>
        </div>
      </main>
    );
  }

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main>
      <div className="max-w-6xl mx-auto px-4 pt-6 pb-24 md:pt-8">
        <div className="mb-5">
          <p className={eyebrowClass}>Admin Console</p>
          <h1 className={`${h1Class} mt-1`}>Users</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Browse registered accounts and review their report activity.
          </p>
        </div>

        {error && <Alert className="mb-3">{error}</Alert>}

        <section className={`${cardClass} p-3.5 mb-4`}>
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <input
            id="user-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name or email…"
            className="w-full rounded-xl border border-slate-300/70 dark:border-white/15 bg-white/70 dark:bg-slate-900/40 px-3.5 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-orange-500"
          />
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {total.toLocaleString()} registered {total === 1 ? "account" : "accounts"}
          </p>
        </section>

        <section className={`${cardClass} overflow-hidden`}>
          {loading ? (
            <div className="p-5"><LoadingNote>Loading users…</LoadingNote></div>
          ) : users.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching accounts found.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {users.map((account) => (
                <article key={account.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-sm font-semibold text-orange-700 dark:text-orange-300">
                    {(account.name || "?").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/users/${account.id}`} className="truncate text-sm font-semibold text-slate-900 hover:text-orange-600 dark:text-white dark:hover:text-orange-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded">{account.name}</Link>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{account.email}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Joined {formatDate(account.created_at)} · {account.report_count} {account.report_count === 1 ? "report" : "reports"}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${account.role === "admin" ? "border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300" : "border-slate-300/70 bg-slate-500/10 text-slate-600 dark:border-white/15 dark:text-slate-300"}`}>
                    {account.role === "admin" ? "Admin" : "User"}
                  </span>
                  <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${account.is_active ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-red-400/40 bg-red-500/10 text-red-700 dark:text-red-300"}`}>
                    {account.is_active ? "Active" : "Deactivated"}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">Page {page} of {pageCount}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="rounded-full border border-slate-300/70 dark:border-white/15 px-4 py-2 text-xs font-medium disabled:opacity-40">
              Previous
            </button>
            <button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount || loading} className="rounded-full border border-slate-300/70 dark:border-white/15 px-4 py-2 text-xs font-medium disabled:opacity-40">
              Next
            </button>
          </div>
        </div>

      </div>
    </main>
  );
}
