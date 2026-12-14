
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Search,
  Users,
  ShieldCheck,
  Ban,
  CheckCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

type AdminUser = {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
  is_blocked: boolean;
};

export default function AdminUsersPage() {
  const router = useRouter();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number | null>(null);

  const perPage = 50;

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/auth");
        return;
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
        throw new Error(result.error || "Unable to load users");
      }

      setUsers(result.users || []);
      setTotal(result.total ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }, [page, router]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function updateUser(user: AdminUser) {
    const action = user.is_blocked ? "unblock" : "block";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.email}?`
    );

    if (!confirmed) return;

    setActionLoading(user.id);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/auth");
        return;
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
        throw new Error(result.error || "Action failed");
      }

      setMessage(result.message);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user"
      );
    } finally {
      setActionLoading("");
    }
  }

  const filteredUsers = users.filter((user) =>
    user.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#09090f] text-white p-5 md:p-10">
      <div className="max-w-7xl mx-auto">
        <button
          onClick={() => router.push("/admin")}
          className="flex items-center gap-2 text-gray-400 hover:text-white mb-8"
        >
          <ArrowLeft size={18} />
          Back to Admin Dashboard
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-purple-600 p-3">
                <Users size={25} />
              </div>
              <div>
                <h1 className="text-3xl font-bold">
                  User Management
                </h1>
                <p className="text-sm text-gray-400 mt-1">
                  Manage KATHAVERSE registered accounts
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#151521] px-5 py-3">
            <p className="text-xs text-gray-400">Total registered users</p>
            <p className="text-2xl font-bold mt-1">
              {total === null ? "—" : total.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="relative mb-6 max-w-md">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search users by email..."
            className="w-full rounded-xl border border-white/10 bg-[#151521] py-3 pl-12 pr-4 text-sm outline-none focus:border-purple-500"
          />
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
            {message}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151521]">
          <div className="flex items-center justify-between border-b border-white/10 p-5">
            <h2 className="font-semibold">Registered Accounts</h2>
            <button
              onClick={loadUsers}
              disabled={loading}
              className="text-sm text-purple-300 hover:text-white disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-16 text-gray-400">
              <Loader2 className="animate-spin" />
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-16 text-center text-gray-400">
              No users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-white/5 text-gray-400">
                  <tr>
                    <th className="p-4">User Email</th>
                    <th className="p-4">Registered</th>
                    <th className="p-4">Last Login</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-t border-white/10"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <Users size={17} className="text-purple-300" />
                          <span>{user.email || "No email"}</span>
                        </div>
                      </td>

                      <td className="p-4 text-gray-400">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>

                      <td className="p-4 text-gray-400">
                        {user.last_sign_in_at
                          ? new Date(user.last_sign_in_at).toLocaleDateString()
                          : "Never"}
                      </td>

                      <td className="p-4">
                        {user.is_blocked ? (
                          <span className="inline-flex items-center gap-2 text-red-400">
                            <Ban size={15} />
                            Blocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-green-400">
                            <CheckCircle size={15} />
                            Active
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <button
                          onClick={() => updateUser(user)}
                          disabled={actionLoading === user.id}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                            user.is_blocked
                              ? "bg-green-600/20 text-green-300 hover:bg-green-600/30"
                              : "bg-red-600/20 text-red-300 hover:bg-red-600/30"
                          }`}
                        >
                          {actionLoading === user.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : user.is_blocked ? (
                            "Unblock"
                          ) : (
                            "Block"
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Page {page} · {perPage} users per page
          </p>

          <div className="flex gap-2">
            <button
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || loading}
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronLeft size={19} />
            </button>

            <button
              onClick={() => setPage((current) => current + 1)}
              disabled={
                loading ||
                (total !== null && page * perPage >= total) ||
                (total === null && users.length < perPage)
              }
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
