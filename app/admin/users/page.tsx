 
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/app/lib/supabase";

type AdminUser = {
  id: string;
  email: string;
  created_at: string | null;
  last_sign_in_at: string | null;
  is_blocked: boolean;
  banned_until: string | null;
};

const PER_PAGE = 50;

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setError("Please sign in again to access User Management.");
        return;
      }

      const response = await fetch(
        `/api/admin/users?page=${page}&perPage=${PER_PAGE}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load users.");
      }

      setUsers(Array.isArray(result.users) ? result.users : []);
      setTotal(typeof result.total === "number" ? result.total : 0);
      setHasMore(result.hasMore === true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return users;

    return users.filter((user) =>
      (user.email || "").toLowerCase().includes(query)
    );
  }, [users, search]);

  async function toggleBlock(user: AdminUser) {
    const action = user.is_blocked ? "unblock" : "block";

    const confirmed = window.confirm(
      action === "block"
        ? `Are you sure you want to block ${user.email}?`
        : `Are you sure you want to unblock ${user.email}?`
    );

    if (!confirmed) return;

    setPendingId(user.id);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          userId: user.id,
          action,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update user.");
      }

      setMessage(result.message || "User updated successfully.");
      await fetchUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setPendingId(null);
    }
  }

  function formatDate(value: string | null) {
    if (!value) return "Never";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <main className="min-h-screen bg-[#0b0b16] p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-purple-400">
              KATHAVERSE ADMIN
            </p>
            <h1 className="mt-1 text-3xl font-bold">
              User Management
            </h1>
            <p className="mt-2 text-sm text-gray-400">
              Manage registered platform accounts.
            </p>
          </div>

          <button
            onClick={fetchUsers}
            disabled={loading}
            className="rounded-lg border border-purple-500/40 bg-purple-600/20 px-5 py-2.5 text-sm font-semibold text-purple-200 hover:bg-purple-600/30 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Users"}
          </button>
        </header>

        <section className="rounded-xl border border-white/10 bg-[#171729] p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                Registered Users
              </h2>
              <p className="mt-1 text-sm text-gray-400">
                Total registered users: {total}
              </p>
              <p className="mt-1 text-sm text-gray-400">
                Showing {filteredUsers.length} users on this page
              </p>
            </div>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by email..."
              className="w-full rounded-lg border border-white/10 bg-[#0e0e1c] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500 focus:border-purple-500 sm:max-w-xs"
            />
          </div>

          {error && (
            <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {message && (
            <div className="mt-5 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
              {message}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-gray-400">
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              {users.length === 0
                ? "No users found."
                : "No users match your search."}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400">
                    <th className="px-4 py-4 font-medium">User</th>
                    <th className="px-4 py-4 font-medium">Registered</th>
                    <th className="px-4 py-4 font-medium">Last Login</th>
                    <th className="px-4 py-4 font-medium">Status</th>
                    <th className="px-4 py-4 text-right font-medium">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-white/5 hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-4">
                        <p className="font-medium text-white">
                          {user.email || "No email"}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          ID: {user.id}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-gray-300">
                        {formatDate(user.created_at)}
                      </td>

                      <td className="px-4 py-4 text-gray-300">
                        {formatDate(user.last_sign_in_at)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.is_blocked
                              ? "bg-red-500/15 text-red-300"
                              : "bg-green-500/15 text-green-300"
                          }`}
                        >
                          {user.is_blocked ? "Blocked" : "Active"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <button
                          onClick={() => toggleBlock(user)}
                          disabled={pendingId === user.id}
                          className={`rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
                            user.is_blocked
                              ? "bg-green-600/20 text-green-300 hover:bg-green-600/30"
                              : "bg-red-600/20 text-red-300 hover:bg-red-600/30"
                          }`}
                        >
                          {pendingId === user.id
                            ? "Updating..."
                            : user.is_blocked
                              ? "Unblock"
                              : "Block"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
            <button
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || loading}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 disabled:opacity-30"
            >
              Previous
            </button>

            <span className="text-sm text-gray-400">
              Page {page}
            </span>

            <button
              onClick={() => setPage((current) => current + 1)}
              disabled={loading || !hasMore}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
