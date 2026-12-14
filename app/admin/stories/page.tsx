
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import {
  BookOpen,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  Send,
  FileEdit,
  X,
  Loader2,
  ShieldAlert,
} from "lucide-react";

type Story = {
  id: string;
  user_id: string;
  title: string;
  story_type: string;
  genre: string | null;
  description: string | null;
  cover_url: string | null;
  status: "Draft" | "Published";
  created_at: string;
  updated_at: string;
  creator_name: string;
};

type FilterType = "All" | "Published" | "Draft";

export default function AdminStoriesPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("All");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);

  const getToken = async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error || !session?.access_token) {
      throw new Error("Session expired. Please sign in again.");
    }

    return session.access_token;
  };

  const loadStories = useCallback(async () => {
    setLoading(true);
    setError("");
    setAccessDenied(false);

    try {
      const token = await getToken();

      const response = await fetch("/api/admin/stories", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to load stories.");
      }

      setStories(result.stories || []);

      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: adminData } = await supabase
          .from("admin_users")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        setIsSuperAdmin(adminData?.role === "super_admin");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  async function updateStoryStatus(story: Story) {
    if (!isSuperAdmin) {
      setError("Only Super Admin can change story status.");
      return;
    }

    const newStatus =
      story.status === "Published" ? "Draft" : "Published";

    const confirmed = window.confirm(
      `Are you sure you want to move "${story.title}" to ${newStatus}?`
    );

    if (!confirmed) return;

    setUpdatingId(story.id);
    setError("");

    try {
      const token = await getToken();

      const response = await fetch("/api/admin/stories", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storyId: story.id,
          status: newStatus,
        }),
      });

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to update story.");
      }

      setStories((previous) =>
        previous.map((item) =>
          item.id === story.id
            ? { ...item, status: newStatus, updated_at: new Date().toISOString() }
            : item
        )
      );

      setSelectedStory((previous) =>
        previous?.id === story.id
          ? { ...previous, status: newStatus }
          : previous
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update story."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function deleteStory(story: Story) {
    if (!isSuperAdmin) {
      setError("Only Super Admin can delete stories.");
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete "${story.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(story.id);
    setError("");

    try {
      const token = await getToken();

      const response = await fetch(
        `/api/admin/stories?id=${encodeURIComponent(story.id)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        setAccessDenied(true);
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete story.");
      }

      setStories((previous) =>
        previous.filter((item) => item.id !== story.id)
      );

      if (selectedStory?.id === story.id) {
        setSelectedStory(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete story."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const filteredStories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return stories.filter((story) => {
      const matchesFilter =
        filter === "All" || story.status === filter;

      const matchesSearch =
        !query ||
        story.title.toLowerCase().includes(query) ||
        story.creator_name.toLowerCase().includes(query) ||
        story.story_type.toLowerCase().includes(query) ||
        (story.genre || "").toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [stories, search, filter]);

  const publishedCount = stories.filter(
    (story) => story.status === "Published"
  ).length;

  const draftCount = stories.filter(
    (story) => story.status === "Draft"
  ).length;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-950 text-white">
        <Loader2 className="mr-3 animate-spin" />
        Loading stories...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-950 p-6 text-white">
        <ShieldAlert size={48} className="mb-4 text-red-400" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="mt-2 text-center text-gray-400">
          You do not have permission to manage stories.
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-950 p-4 text-white md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-3">
              <BookOpen className="text-purple-400" size={30} />
              <h1 className="text-3xl font-bold">Story Management</h1>
            </div>
            <p className="mt-2 text-sm text-gray-400">
              Review and manage all KATHAVERSE stories.
            </p>
          </div>

          <button
            onClick={loadStories}
            className="flex items-center justify-center gap-2 rounded-lg bg-gray-800 px-4 py-2 text-sm hover:bg-gray-700"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-lg border border-red-800 bg-red-950/40 p-4 text-sm text-red-300">
            {error}
            <button onClick={() => setError("")}>
              <X size={18} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard title="Total Stories" value={stories.length} />
          <StatCard title="Published Stories" value={publishedCount} />
          <StatCard title="Draft Stories" value={draftCount} />
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-gray-800 bg-gray-900 p-4 md:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search stories, creators or genre..."
              className="w-full rounded-lg border border-gray-700 bg-gray-950 py-3 pl-10 pr-4 text-sm outline-none focus:border-purple-500"
            />
          </div>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as FilterType)}
            className="rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-sm outline-none focus:border-purple-500"
          >
            <option value="All">All Stories</option>
            <option value="Published">Published</option>
            <option value="Draft">Drafts</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-900">
          <div className="border-b border-gray-800 p-4">
            <h2 className="font-semibold">
              Stories ({filteredStories.length})
            </h2>
          </div>

          {filteredStories.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <BookOpen size={36} className="mx-auto mb-3 opacity-40" />
              No stories found.
            </div>
          ) : (
            <div className="divide-y divide-gray-800">
              {filteredStories.map((story) => (
                <div
                  key={story.id}
                  className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {story.cover_url ? (
                      <img
                        src={story.cover_url}
                        alt={story.title}
                        className="h-20 w-14 rounded-lg bg-gray-800 object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-14 items-center justify-center rounded-lg bg-gray-800">
                        <BookOpen className="text-gray-500" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">
                        {story.title}
                      </h3>
                      <p className="mt-1 text-sm text-gray-400">
                        Creator: {story.creator_name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {story.story_type} · {story.genre || "No genre"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Created: {new Date(story.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        story.status === "Published"
                          ? "bg-green-900/50 text-green-300"
                          : "bg-yellow-900/50 text-yellow-300"
                      }`}
                    >
                      {story.status}
                    </span>

                    <button
                      onClick={() => setSelectedStory(story)}
                      className="flex items-center gap-2 rounded-lg bg-gray-800 px-3 py-2 text-sm hover:bg-gray-700"
                    >
                      <Eye size={15} />
                      Details
                    </button>

                    {isSuperAdmin && (
                      <>
                        <button
                          onClick={() => updateStoryStatus(story)}
                          disabled={updatingId === story.id}
                          className="flex items-center gap-2 rounded-lg bg-purple-700 px-3 py-2 text-sm hover:bg-purple-600 disabled:opacity-50"
                        >
                          {updatingId === story.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : story.status === "Published" ? (
                            <FileEdit size={15} />
                          ) : (
                            <Send size={15} />
                          )}
                          {story.status === "Published" ? "Draft" : "Publish"}
                        </button>

                        <button
                          onClick={() => deleteStory(story)}
                          disabled={deletingId === story.id}
                          className="flex items-center gap-2 rounded-lg bg-red-800 px-3 py-2 text-sm hover:bg-red-700 disabled:opacity-50"
                        >
                          {deletingId === story.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedStory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl border border-gray-700 bg-gray-900 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Story Details</h2>
                <button
                  onClick={() => setSelectedStory(null)}
                  className="text-gray-400 hover:text-white"
                  aria-label="Close details"
                >
                  <X size={22} />
                </button>
              </div>

              {selectedStory.cover_url && (
                <img
                  src={selectedStory.cover_url}
                  alt={selectedStory.title}
                  className="max-h-64 w-full rounded-xl bg-gray-800 object-contain"
                />
              )}

              <div className="space-y-3 text-sm">
                <Detail label="Title" value={selectedStory.title} />
                <Detail label="Creator" value={selectedStory.creator_name} />
                <Detail label="Story Type" value={selectedStory.story_type} />
                <Detail label="Genre" value={selectedStory.genre || "Not specified"} />
                <Detail label="Status" value={selectedStory.status} />
                <Detail label="Story ID" value={selectedStory.id} />
                <Detail label="Creator User ID" value={selectedStory.user_id} />
                <Detail
                  label="Description"
                  value={selectedStory.description || "No description added."}
                />
                <Detail
                  label="Created"
                  value={new Date(selectedStory.created_at).toLocaleString()}
                />
                <Detail
                  label="Last Updated"
                  value={new Date(selectedStory.updated_at).toLocaleString()}
                />
              </div>

              <button
                onClick={() => setSelectedStory(null)}
                className="w-full rounded-lg bg-gray-800 py-3 hover:bg-gray-700"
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
      <p className="mt-2 text-3xl font-bold">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-gray-800 pb-2">
      <p className="mb-1 text-gray-500">{label}</p>
      <p className="break-all text-gray-200">{value}</p>
    </div>
  );
}
