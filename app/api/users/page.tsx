
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import {
  Users,
  Search,
  RefreshCw,
  Shield,
  ShieldCheck,
  Ban,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type AdminUser = {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  is_blocked: boolean;
  banned_until: string | null;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const perPage = 50;

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
      }

      const response = await fetch(
        `/api/admin/users?page=${page}&perPage=${perPage}`,
        {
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

      setUsers(result.users || []);
      setTotal(result.total || 0);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function toggleBlock(user: AdminUser) {
    const action = user.is_blocked ? "unblock" : "block";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.email}?`
    );

    if (!confirmed) return;

    setUpdatingId(user.id);
    setMessage("");

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please sign in again.");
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

      setMessage(`User ${action}ed successfully.`);
      await loadUsers();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Update failed."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredUsers = users.filter((user) =>
    user.email.toLowerCase().includes(search.trim().toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <main className="min-h-screen bg-gray-950 p-4 text-white md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-3">
              <Users size={30} className="text-purple-400" />
              <h1 className="text-3xl font-bold">User Management</h1>
            </div>
            <p className="mt-2 text-sm text-gray-400">
              Manage and monitor KATHAVERSE users.
            </p>
          </div>

          <button
            onClick={loadUsers}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg bg-gray-800 px-4 py-2 hover:bg-gray-700 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {message && (
          <div className="rounded-lg border border-gray-700 bg-gray-900 p-4 text-sm text-gray-200">
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
            <p className="text-sm text-gray-400">Total Registered Users</p>
            <p className="mt-2 text-3xl font-bold">{total}</p>
          </div>

          <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
            <p className="text-sm text-gray-400">Users on This Page</p>
            <p className="mt-2 text-3xl font-bold">{users.length}</p>
          </div>
        </div>

        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search users by email..."
            className="w-full rounded-lg border border-gray-700 bg-gray-900 py-3 pl-10 pr-4 text-sm outline-none focus:border-purple-500"
          />
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-900">
          <div className="border-b border-gray-800 p-4">
            <h2 className="font-semibold">
              Registered Users ({filteredUsers.length})
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-gray-400">
              <Loader2 className="animate-spin" />
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              No users found.
            </div>
          ) : (
            <div className="divide-y divide-gray-800">
              {filteredUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-col justify-between gap-4 p-4 md:flex-row md:items-center"
                >
                  <div className="min-w-0">
                    <p className="break-all font-semibold">{user.email}</p>
                    <p className="mt-1 break-all text-xs text-gray-500">
                      ID: {user.id}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Joined: {new Date(user.created_at).toLocaleDateString()}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Last login:{" "}
                      {user.last_sign_in_at
                        ? new Date(user.last_sign_in_at).toLocaleString()
                        : "Never"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                        user.is_blocked
                          ? "bg-red-900/50 text-red-300"
                          : "bg-green-900/50 text-green-300"
                      }`}
                    >
                      {user.is_blocked ? (
                        <Ban size={14} />
                      ) : (
                        <ShieldCheck size={14} />
                      )}
                      {user.is_blocked ? "Blocked" : "Active"}
                    </span>

                    <button
                      onClick={() => toggleBlock(user)}
                      disabled={updatingId === user.id}
                      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                        user.is_blocked
                          ? "bg-green-700 hover:bg-green-600"
                          : "bg-red-800 hover:bg-red-700"
                      }`}
                    >
                      {updatingId === user.id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Shield size={15} />
                      )}
                      {user.is_blocked ? "Unblock" : "Block"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-gray-800 p-4">
            <p className="text-sm text-gray-400">
              Page {page} of {totalPages}
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1 || loading}
                className="rounded-lg bg-gray-800 p-2 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page >= totalPages || loading}
                className="rounded-lg bg-gray-800 p-2 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
