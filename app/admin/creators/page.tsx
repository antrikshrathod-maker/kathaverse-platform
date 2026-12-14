 
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/app/lib/supabase";

type Creator = {
  id: string;
  user_id: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  account_status: "active" | "suspended";
};

export default function AdminCreatorsPage() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCreator, setSelectedCreator] =
    useState<Creator | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);

  const getAccessToken = useCallback(async () => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Please sign in again.");
    }

    return session.access_token;
  }, []);

  const loadCreators = useCallback(async () => {
    setLoading(true);
    setError("");
    setAccessDenied(false);

    try {
      const token = await getAccessToken();

      const response = await fetch("/api/admin/creators", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Failed to load creators.");
      }

      setCreators(result.creators || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading creators."
      );
    } finally {
      setLoading(false);
    }
  }, [getAccessToken]);

  useEffect(() => {
    loadCreators();
  }, [loadCreators]);

  async function toggleCreatorStatus(creator: Creator) {
    const newStatus =
      creator.account_status === "active" ? "suspended" : "active";

    const actionText =
      newStatus === "suspended" ? "suspend" : "reactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} ${creator.display_name}?`
    );

    if (!confirmed) return;

    setUpdatingId(creator.id);
    setError("");

    try {
      const token = await getAccessToken();

      const response = await fetch("/api/admin/creators", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          creatorId: creator.id,
          account_status: newStatus,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Failed to update creator.");
      }

      const updatedCreator = result.creator as Creator;

      setCreators((previous) =>
        previous.map((item) =>
          item.id === creator.id ? updatedCreator : item
        )
      );

      setSelectedCreator((previous) =>
        previous?.id === creator.id ? updatedCreator : previous
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update creator status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredCreators = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return creators;

    return creators.filter(
      (creator) =>
        creator.display_name.toLowerCase().includes(query) ||
        creator.user_id.toLowerCase().includes(query) ||
        (creator.bio || "").toLowerCase().includes(query)
    );
  }, [creators, search]);

  const activeCount = creators.filter(
    (creator) => creator.account_status === "active"
  ).length;

  const suspendedCount = creators.filter(
    (creator) => creator.account_status === "suspended"
  ).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        <p className="text-gray-400">Loading creators...</p>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-gray-400">
            You do not have permission to manage creators.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Creator Management</h1>
            <p className="text-gray-400 mt-1">
              Manage KATHAVERSE creators and their account status.
            </p>
          </div>

          <button
            onClick={loadCreators}
            disabled={loading}
            className="rounded-lg bg-gray-800 hover:bg-gray-700 px-4 py-2 text-sm disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-700 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Total Creators" value={creators.length} />
          <StatCard title="Active Creators" value={activeCount} />
          <StatCard title="Suspended Creators" value={suspendedCount} />
        </div>

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-4">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by creator name, user ID or bio..."
            className="w-full rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none focus:border-blue-500"
          />
        </div>

        <div className="rounded-xl border border-gray-800 bg-gray-900 overflow-hidden">
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-lg font-semibold">
              Creators ({filteredCreators.length})
            </h2>
          </div>

          {filteredCreators.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No creators found.
            </div>
          ) : (
            <div className="divide-y divide-gray-800">
              {filteredCreators.map((creator) => (
                <div
                  key={creator.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {creator.avatar_url ? (
                      <img
                        src={creator.avatar_url}
                        alt={creator.display_name}
                        className="w-14 h-14 rounded-full object-cover bg-gray-800"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-gray-700 flex items-center justify-center text-xl font-bold">
                        {creator.display_name.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <h3 className="font-semibold truncate">
                        {creator.display_name}
                      </h3>
                      <p className="text-xs text-gray-500 truncate">
                        User ID: {creator.user_id}
                      </p>
                      <p className="text-sm text-gray-400 mt-1">
                        Joined:{" "}
                        {new Date(creator.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        creator.account_status === "active"
                          ? "bg-green-900/50 text-green-300"
                          : "bg-red-900/50 text-red-300"
                      }`}
                    >
                      {creator.account_status.toUpperCase()}
                    </span>

                    <button
                      onClick={() => setSelectedCreator(creator)}
                      className="rounded-lg bg-gray-800 hover:bg-gray-700 px-4 py-2 text-sm"
                    >
                      View Details
                    </button>

                    <button
                      onClick={() => toggleCreatorStatus(creator)}
                      disabled={updatingId === creator.id}
                      className={`rounded-lg px-4 py-2 text-sm disabled:opacity-50 ${
                        creator.account_status === "active"
                          ? "bg-red-700 hover:bg-red-600"
                          : "bg-green-700 hover:bg-green-600"
                      }`}
                    >
                      {updatingId === creator.id
                        ? "Updating..."
                        : creator.account_status === "active"
                          ? "Suspend"
                          : "Reactivate"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedCreator && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-xl border border-gray-700 bg-gray-900 p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Creator Details</h2>
                <button
                  onClick={() => setSelectedCreator(null)}
                  className="text-gray-400 hover:text-white text-2xl"
                  aria-label="Close details"
                >
                  ×
                </button>
              </div>

              <div className="flex items-center gap-4">
                {selectedCreator.avatar_url ? (
                  <img
                    src={selectedCreator.avatar_url}
                    alt={selectedCreator.display_name}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gray-700 flex items-center justify-center text-2xl">
                    {selectedCreator.display_name.charAt(0).toUpperCase()}
                  </div>
                )}

                <div>
                  <h3 className="font-semibold text-lg">
                    {selectedCreator.display_name}
                  </h3>
                  <p className="text-sm text-gray-400">
                    {selectedCreator.account_status.toUpperCase()}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <Detail label="Creator Profile ID" value={selectedCreator.id} />
                <Detail label="User ID" value={selectedCreator.user_id} />
                <Detail
                  label="Bio"
                  value={selectedCreator.bio || "No bio added"}
                />
                <Detail
                  label="Created"
                  value={new Date(selectedCreator.created_at).toLocaleString()}
                />
                <Detail
                  label="Last Updated"
                  value={new Date(selectedCreator.updated_at).toLocaleString()}
                />
              </div>

              <button
                onClick={() => setSelectedCreator(null)}
                className="w-full rounded-lg bg-gray-800 hover:bg-gray-700 py-2"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function StatCard({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
      <p className="text-sm text-gray-400">{title}</p>
      <p className="text-3xl font-bold mt-2">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-gray-800 pb-2">
      <p className="text-gray-500 mb-1">{label}</p>
      <p className="text-gray-200 break-all">{value}</p>
    </div>
  );
}
