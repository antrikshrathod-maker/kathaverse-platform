 
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode, DragEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import {
  ArrowLeft,
  BookOpen,
  PlusCircle,
  FileEdit,
  Trash2,
  Eye,
  Layers,
  X,
  GripVertical,
} from "lucide-react";

type Story = {
  id: string;
  title: string;
  type: "Manga" | "Manhwa" | "Single";
};

type Chapter = {
  id: string;
  seriesId: string;
  number: number;
  title: string;
  description: string;
  status: "Draft" | "Published";
};

export default function CreatorChaptersPage() {
  const [series, setSeries] = useState<Story[]>([]);
  const [selectedSeries, setSelectedSeries] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [chapterNumber, setChapterNumber] = useState("1");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterDescription, setChapterDescription] = useState("");
  const [chapterStatus, setChapterStatus] =
    useState<"Draft" | "Published">("Draft");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "info">("info");

  const currentSeries = series.find(
    (item) => item.id === selectedSeries
  );

  const currentChapters = chapters
    .filter((chapter) => chapter.seriesId === selectedSeries)
    .sort((a, b) => a.number - b.number);

  const isSingle = currentSeries?.type === "Single";

  const publishedCount = currentChapters.filter(
    (chapter) => chapter.status === "Published"
  ).length;

  const draftCount = currentChapters.filter(
    (chapter) => chapter.status === "Draft"
  ).length;

  const contentLabel = isSingle
    ? "Single Content"
    : currentSeries?.type === "Manhwa"
      ? "Episodes"
      : "Chapters";

  const numberLabel = isSingle
    ? "Content Number"
    : currentSeries?.type === "Manhwa"
      ? "Episode Number"
      : "Chapter Number";

  function showNotice(
    text: string,
    type: "success" | "error" | "info" = "info"
  ) {
    setMessage(text);
    setMessageType(type);
  }

  function resetForm() {
    setChapterNumber("1");
    setChapterTitle("");
    setChapterDescription("");
    setChapterStatus("Draft");
    setEditingId(null);
    setShowForm(false);
  }

  async function loadChapters(seriesId: string) {
    try {
      const { data, error } = await supabase
        .from("creator_chapters")
        .select(
          "id, series_id, chapter_number, title, description, status"
        )
        .eq("series_id", seriesId)
        .order("chapter_number", { ascending: true });

      if (error) throw error;

      const formatted: Chapter[] = (data || []).map((item) => ({
        id: item.id,
        seriesId: item.series_id,
        number: item.chapter_number,
        title: item.title,
        description: item.description || "",
        status: item.status as "Draft" | "Published",
      }));

      setChapters((previous) => [
        ...previous.filter((chapter) => chapter.seriesId !== seriesId),
        ...formatted,
      ]);
    } catch (error) {
      console.error("Load chapters error:", error);
      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to load chapters.",
        "error"
      );
    }
  }

  async function loadSeries() {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setSeries([]);
        setChapters([]);
        setSelectedSeries("");
        showNotice(
          "Please log in to access Creator Chapter Management.",
          "info"
        );
        return;
      }

      const { data, error } = await supabase
        .from("creator_series")
        .select("id, title, story_type")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Story[] = (data || []).map((item) => ({
        id: item.id,
        title: item.title,
        type: item.story_type as Story["type"],
      }));

      setSeries(formatted);

      if (formatted.length > 0) {
        setSelectedSeries(formatted[0].id);
        await loadChapters(formatted[0].id);
      } else {
        setSelectedSeries("");
        setChapters([]);
      }
    } catch (error) {
      console.error("Load series error:", error);
      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to load your series. Check your Supabase connection.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSeries();
  }, []);

  async function handleSeriesChange(seriesId: string) {
    setSelectedSeries(seriesId);
    setMessage("");
    resetForm();
    setDraggedId(null);
    setDragOverId(null);

    if (seriesId) {
      await loadChapters(seriesId);
    }
  }

  async function chapterHasPages(chapterId: string) {
    const { count, error } = await supabase
      .from("creator_pages")
      .select("id", { count: "exact", head: true })
      .eq("chapter_id", chapterId);

    if (error) throw error;

    return (count || 0) > 0;
  }

  async function saveChapter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedSeries || !currentSeries) {
      showNotice("Please select a series first.", "error");
      return;
    }

    if (!chapterTitle.trim()) {
      showNotice("Please enter a content title.", "error");
      return;
    }

    const number = isSingle ? 1 : Number(chapterNumber);

    if (!Number.isInteger(number) || number < 1) {
      showNotice("Please enter a valid chapter or episode number.", "error");
      return;
    }

    const duplicate = currentChapters.some(
      (chapter) =>
        chapter.number === number && chapter.id !== editingId
    );

    if (duplicate) {
      showNotice("This chapter or episode number already exists.", "error");
      return;
    }

    if (isSingle && editingId === null && currentChapters.length > 0) {
      showNotice(
        "Single Mode allows only one standalone content item.",
        "error"
      );
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        showNotice("Please log in before saving content.", "error");
        return;
      }

      if (chapterStatus === "Published") {
        if (!editingId) {
          showNotice(
            "First save this content as Draft, add its pages, and then publish it.",
            "error"
          );
          return;
        }

        const hasPages = await chapterHasPages(editingId);

        if (!hasPages) {
          showNotice(
            "This content has no pages yet. Add pages before publishing.",
            "error"
          );
          return;
        }
      }

      const contentData = {
        chapter_number: number,
        title: chapterTitle.trim(),
        description: chapterDescription.trim(),
        status: chapterStatus,
      };

      if (editingId) {
        const { error } = await supabase
          .from("creator_chapters")
          .update(contentData)
          .eq("id", editingId)
          .eq("series_id", selectedSeries);

        if (error) throw error;

        showNotice("Content updated successfully.", "success");
      } else {
        const { error } = await supabase
          .from("creator_chapters")
          .insert({
            series_id: selectedSeries,
            ...contentData,
          });

        if (error) throw error;

        showNotice("Content saved successfully.", "success");
      }

      resetForm();
      await loadChapters(selectedSeries);
    } catch (error) {
      console.error("Save chapter error:", error);
      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to save content. Please try again.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  function editChapter(chapter: Chapter) {
    setEditingId(chapter.id);
    setChapterNumber(String(chapter.number));
    setChapterTitle(chapter.title);
    setChapterDescription(chapter.description);
    setChapterStatus(chapter.status);
    setShowForm(true);
    setMessage("");
  }

  async function deleteChapter(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this content? Any pages linked to this chapter will also be deleted if your database relationship is configured to cascade deletes."
    );

    if (!confirmed) return;

    setActionLoading(id);

    try {
      const { error } = await supabase
        .from("creator_chapters")
        .delete()
        .eq("id", id)
        .eq("series_id", selectedSeries);

      if (error) throw error;

      setChapters((previous) =>
        previous.filter((chapter) => chapter.id !== id)
      );

      if (editingId === id) resetForm();

      showNotice("Content deleted successfully.", "success");
    } catch (error) {
      console.error("Delete chapter error:", error);
      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to delete this content.",
        "error"
      );
    } finally {
      setActionLoading(null);
    }
  }

  // Publish chapter and trigger reader notifications
  async function publishChapter(id: string) {
    setActionLoading(id);

    try {
      // 1. Check whether chapter has pages
      const hasPages = await chapterHasPages(id);

      if (!hasPages) {
        showNotice(
          "This content has no pages yet. Add pages before publishing.",
          "error"
        );
        return;
      }

      // 2. Publish chapter in Supabase
      const { error } = await supabase
        .from("creator_chapters")
        .update({ status: "Published" })
        .eq("id", id)
        .eq("series_id", selectedSeries);

      if (error) throw error;

      // 3. Refresh chapter list
      await loadChapters(selectedSeries);

      // 4. Trigger notification API separately.
      // A notification error must not undo a successful publish.
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session?.access_token) {
          throw new Error("Your login session could not be verified.");
        }

        const response = await fetch(
          "/api/creator/chapters/publish",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              chapterId: id,
            }),
          }
        );

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            result?.error || "Unable to send reader notifications."
          );
        }

        const emailsSent = Number(result?.emailsSent || 0);
        const emailsFailed = Number(result?.emailsFailed || 0);
        const notificationsSent = Number(
          result?.notificationsSent || 0
        );

        if (notificationsSent === 0) {
          showNotice(
            "Content published successfully. No saved-library readers were found to notify.",
            "success"
          );
        } else if (emailsFailed > 0) {
          showNotice(
            `Content published! In-app notifications sent to ${notificationsSent} readers. ${emailsSent} emails sent; ${emailsFailed} emails could not be sent.`,
            "info"
          );
        } else {
          showNotice(
            `Content published successfully! In-app notifications sent to ${notificationsSent} readers and ${emailsSent} emails sent.`,
            "success"
          );
        }
      } catch (notificationError) {
        console.error(
          "Reader notification error:",
          notificationError
        );

        showNotice(
          "Content published successfully, but reader notifications could not be sent. Please check the notification API and email configuration.",
          "info"
        );
      }
    } catch (error) {
      console.error("Publish chapter error:", error);
      showNotice(
        error instanceof Error
          ? error.message
          : "Unable to publish this content.",
        "error"
      );
    } finally {
      setActionLoading(null);
    }
  }

  function handleDragStart(
    event: DragEvent<HTMLDivElement>,
    chapterId: string
  ) {
    if (isSingle || reordering || showForm || actionLoading || saving) {
      event.preventDefault();
      return;
    }

    setDraggedId(chapterId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", chapterId);
  }

  function handleDragOver(
    event: DragEvent<HTMLDivElement>,
    chapterId: string
  ) {
    event.preventDefault();

    if (!draggedId || draggedId === chapterId) return;

    setDragOverId(chapterId);
    event.dataTransfer.dropEffect = "move";
  }

  async function handleDrop(
    event: DragEvent<HTMLDivElement>,
    targetId: string
  ) {
    event.preventDefault();

    const sourceId =
      draggedId || event.dataTransfer.getData("text/plain");

    setDraggedId(null);
    setDragOverId(null);

    if (
      !sourceId ||
      sourceId === targetId ||
      isSingle ||
      reordering ||
      !selectedSeries
    ) {
      return;
    }

    const reordered = [...currentChapters];
    const sourceIndex = reordered.findIndex(
      (chapter) => chapter.id === sourceId
    );
    const targetIndex = reordered.findIndex(
      (chapter) => chapter.id === targetId
    );

    if (sourceIndex === -1 || targetIndex === -1) return;

    const [movedChapter] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, movedChapter);

    await saveReorderedChapters(reordered);
  }

  async function saveReorderedChapters(reordered: Chapter[]) {
    if (!selectedSeries || reordered.length < 2) return;

    setReordering(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc(
        "reorder_creator_chapters",
        {
          p_series_id: selectedSeries,
          p_chapter_ids: reordered.map((chapter) => chapter.id),
        }
      );

      if (error) throw error;

      await loadChapters(selectedSeries);

      showNotice(
        "Chapter order updated and saved successfully!",
        "success"
      );
    } catch (error) {
      console.error("Reorder chapters error:", error);

      await loadChapters(selectedSeries);

      showNotice(
        error instanceof Error
          ? `Unable to reorder content: ${error.message}`
          : "Unable to save the new chapter order. Please try again.",
        "error"
      );
    } finally {
      setReordering(false);
    }
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDragOverId(null);
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <header className="border-b border-white/10 bg-[#111113] px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div>
            <Link
              href="/creator"
              className="mb-3 inline-flex items-center gap-2 text-sm text-gray-400 hover:text-orange-400"
            >
              <ArrowLeft size={17} />
              Back to Creator Studio
            </Link>

            <h1 className="text-2xl font-black sm:text-3xl">
              Chapter Management
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Manage your Manga Chapters, Manhwa Episodes and Single content.
            </p>
          </div>

          <div className="hidden h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 sm:flex">
            <Layers size={25} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-5 sm:p-8">
        {loading && (
          <div className="mb-6 rounded-xl border border-white/10 bg-[#111113] p-5 text-sm text-gray-400">
            Loading your series and chapters...
          </div>
        )}

        {!loading && message && (
          <div
            className={`mb-6 rounded-xl border p-4 text-sm ${
              messageType === "error"
                ? "border-red-500/20 bg-red-500/10 text-red-300"
                : messageType === "success"
                  ? "border-green-500/20 bg-green-500/10 text-green-300"
                  : "border-orange-500/20 bg-orange-500/10 text-orange-300"
            }`}
          >
            {message}
          </div>
        )}

        {!loading && series.length > 0 && (
          <>
            <section className="mb-8 rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
              <label className="mb-3 block text-sm font-bold">
                Select Your Series
              </label>

              <select
                value={selectedSeries}
                onChange={(event) =>
                  handleSeriesChange(event.target.value)
                }
                disabled={reordering || saving || actionLoading !== null}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 text-white outline-none focus:border-orange-500 disabled:opacity-50 sm:max-w-xl"
              >
                {series.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.type})
                  </option>
                ))}
              </select>

              {currentSeries && (
                <p className="mt-3 text-xs text-gray-500">
                  Content Type: {currentSeries.type}
                </p>
              )}
            </section>

            <section className="mb-8 grid gap-4 sm:grid-cols-3">
              <StatCard
                title={isSingle ? "Total Content" : `Total ${contentLabel}`}
                value={String(currentChapters.length)}
                icon={<BookOpen size={21} />}
              />

              <StatCard
                title="Published"
                value={String(publishedCount)}
                icon={<Eye size={21} />}
              />

              <StatCard
                title="Drafts"
                value={String(draftCount)}
                icon={<FileEdit size={21} />}
              />
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">{contentLabel}</h2>
                  <p className="mt-2 text-sm text-gray-400">
                    Create and manage your story content.
                  </p>

                  {!isSingle && currentChapters.length > 1 && (
                    <p className="mt-2 text-xs text-orange-400">
                      <GripVertical size={13} className="mr-1 inline" />
                      Drag and drop items to change their order.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={
                    (isSingle && currentChapters.length > 0) ||
                    reordering ||
                    saving ||
                    actionLoading !== null
                  }
                  onClick={() => {
                    resetForm();
                    setShowForm(true);
                    setMessage("");
                  }}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PlusCircle size={18} />
                  Add Content
                </button>
              </div>

              {reordering && (
                <div className="mb-5 rounded-xl border border-orange-500/20 bg-orange-500/10 p-3 text-sm text-orange-300">
                  Saving new content order...
                </div>
              )}

              {showForm && (
                <div className="mb-8 rounded-2xl border border-orange-500/20 bg-black/30 p-5 sm:p-6">
                  <div className="mb-6 flex items-center justify-between">
                    <h3 className="text-lg font-bold">
                      {editingId ? "Edit Content" : "Create New Content"}
                    </h3>

                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={saving}
                      className="rounded-lg border border-white/10 p-2 text-gray-400 hover:text-white disabled:opacity-50"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <form onSubmit={saveChapter} className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          {numberLabel}
                        </label>

                        <input
                          type="number"
                          min="1"
                          value={isSingle ? "1" : chapterNumber}
                          disabled={isSingle || saving}
                          onChange={(event) =>
                            setChapterNumber(event.target.value)
                          }
                          required
                          className="w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 outline-none focus:border-orange-500 disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold">
                          Content Status
                        </label>

                        <select
                          value={chapterStatus}
                          disabled={saving}
                          onChange={(event) =>
                            setChapterStatus(
                              event.target.value as "Draft" | "Published"
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 outline-none focus:border-orange-500 disabled:opacity-50"
                        >
                          <option value="Draft">Draft</option>
                          <option value="Published">Published</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Content Title *
                      </label>

                      <input
                        value={chapterTitle}
                        onChange={(event) =>
                          setChapterTitle(event.target.value)
                        }
                        placeholder="Enter chapter or episode title"
                        required
                        disabled={saving}
                        className="w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 outline-none focus:border-orange-500 disabled:opacity-50"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Description
                      </label>

                      <textarea
                        value={chapterDescription}
                        onChange={(event) =>
                          setChapterDescription(event.target.value)
                        }
                        rows={4}
                        placeholder="Write a short description..."
                        disabled={saving}
                        className="w-full resize-y rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 outline-none focus:border-orange-500 disabled:opacity-50"
                      />
                    </div>

                    <div className="flex flex-wrap gap-3 border-t border-white/10 pt-5">
                      <button
                        type="submit"
                        disabled={saving || reordering}
                        className="rounded-xl bg-orange-500 px-6 py-3 font-bold text-black hover:bg-orange-400 disabled:opacity-50"
                      >
                        {saving
                          ? "Saving..."
                          : editingId
                            ? "Update Content"
                            : "Save Content"}
                      </button>

                      <button
                        type="button"
                        onClick={resetForm}
                        disabled={saving}
                        className="rounded-xl border border-white/10 px-6 py-3 font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <div className="space-y-3">
                {currentChapters.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 p-10 text-center">
                    <BookOpen
                      size={36}
                      className="mx-auto text-gray-600"
                    />

                    <h3 className="mt-4 font-bold">
                      No Content Available
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      Start by creating your first chapter or episode.
                    </p>
                  </div>
                ) : (
                  currentChapters.map((chapter) => (
                    <div
                      key={chapter.id}
                      draggable={
                        !isSingle &&
                        !reordering &&
                        !showForm &&
                        !actionLoading &&
                        !saving
                      }
                      onDragStart={(event) =>
                        handleDragStart(event, chapter.id)
                      }
                      onDragOver={(event) =>
                        handleDragOver(event, chapter.id)
                      }
                      onDrop={(event) =>
                        handleDrop(event, chapter.id)
                      }
                      onDragEnd={handleDragEnd}
                      className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-black/20 p-4 transition-all ${
                        draggedId === chapter.id
                          ? "border-orange-500/60 opacity-40"
                          : dragOverId === chapter.id
                            ? "border-orange-500 bg-orange-500/10"
                            : "border-white/10"
                      } ${
                        !isSingle && !showForm
                          ? "cursor-grab active:cursor-grabbing"
                          : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {!isSingle && (
                          <div
                            className="shrink-0 text-gray-500"
                            title="Drag to reorder"
                          >
                            <GripVertical size={22} />
                          </div>
                        )}

                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 font-black text-orange-400">
                          {chapter.number}
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate font-bold">
                            {chapter.title}
                          </h3>

                          <p className="mt-1 text-xs text-gray-500">
                            {isSingle
                              ? "Standalone Content"
                              : currentSeries?.type === "Manhwa"
                                ? `Episode ${chapter.number}`
                                : `Chapter ${chapter.number}`}
                          </p>

                          {chapter.description && (
                            <p className="mt-2 line-clamp-2 text-xs text-gray-400">
                              {chapter.description}
                            </p>
                          )}

                          <span
                            className={`mt-2 inline-block rounded-full px-3 py-1 text-[10px] font-bold ${
                              chapter.status === "Published"
                                ? "bg-green-500/10 text-green-400"
                                : "bg-yellow-500/10 text-yellow-400"
                            }`}
                          >
                            {chapter.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {chapter.status === "Draft" && (
                          <button
                            type="button"
                            disabled={
                              actionLoading === chapter.id ||
                              reordering ||
                              saving
                            }
                            onClick={() => publishChapter(chapter.id)}
                            className="rounded-lg border border-orange-500/30 px-3 py-2 text-xs font-bold text-orange-400 hover:bg-orange-500/10 disabled:opacity-50"
                          >
                            {actionLoading === chapter.id
                              ? "Please wait..."
                              : "Publish"}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={
                            actionLoading === chapter.id ||
                            reordering ||
                            saving
                          }
                          onClick={() => editChapter(chapter)}
                          className="rounded-lg border border-white/10 p-2 text-gray-300 hover:bg-white/5 disabled:opacity-50"
                          aria-label="Edit content"
                        >
                          <FileEdit size={17} />
                        </button>

                        <button
                          type="button"
                          disabled={
                            actionLoading === chapter.id ||
                            reordering ||
                            saving
                          }
                          onClick={() => deleteChapter(chapter.id)}
                          className="rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                          aria-label="Delete content"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        {!loading && series.length === 0 && (
          <section className="rounded-2xl border border-white/10 bg-[#111113] p-8 text-center">
            <BookOpen size={40} className="mx-auto text-gray-600" />

            <h2 className="mt-4 text-xl font-bold">No Series Found</h2>

            <p className="mt-2 text-sm text-gray-400">
              Create your first series before adding chapters or episodes.
            </p>

            <Link
              href="/creator"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black hover:bg-orange-400"
            >
              <PlusCircle size={18} />
              Go to Creator Studio
            </Link>
          </section>
        )}

        <p className="mt-6 text-center text-xs text-gray-600">
          KATHAVERSE Creator Studio · Chapter Management
        </p>
      </div>
    </main>
  );
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111113] p-5">
      <div className="mb-4 inline-flex rounded-xl bg-orange-500/10 p-3 text-orange-400">
        {icon}
      </div>

      <p className="text-sm text-gray-400">{title}</p>

      <h3 className="mt-2 text-3xl font-black">{value}</h3>
    </div>
  );
}
