 
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  FileImage,
  Loader2,
  RefreshCw,
  Trash2,
  ImagePlus,
  Upload,
  GripVertical,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

type Series = {
  id: string;
  title: string;
  story_type: "Manga" | "Manhwa" | "Single";
};

type Chapter = {
  id: string;
  series_id: string;
  chapter_number: number;
  title: string;
  status: "Draft" | "Published";
};

type Page = {
  id: string;
  chapter_id: string;
  page_number: number;
  image_url: string;
  created_at: string;
};

type SelectedImage = {
  id: string;
  file: File;
  preview: string;
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function CreatorPagesPage() {
  const [series, setSeries] = useState<Series[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [pages, setPages] = useState<Page[]>([]);

  const [selectedSeries, setSelectedSeries] = useState("");
  const [selectedChapter, setSelectedChapter] = useState("");

  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const selectedImagesRef = useRef<SelectedImage[]>([]);

  const [loading, setLoading] = useState(true);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [reordering, setReordering] = useState(false);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "info">("info");

  const seriesRequestRef = useRef(0);
  const chapterRequestRef = useRef(0);
  const pageRequestRef = useRef(0);

  selectedImagesRef.current = selectedImages;

  useEffect(() => {
    return () => {
      selectedImagesRef.current.forEach((image) => {
        URL.revokeObjectURL(image.preview);
      });
    };
  }, []);

  function showMessage(
    text: string,
    type: "success" | "error" | "info" = "info"
  ) {
    setMessage(text);
    setMessageType(type);
  }

  function clearSelectedImages() {
    selectedImagesRef.current.forEach((image) => {
      URL.revokeObjectURL(image.preview);
    });

    selectedImagesRef.current = [];
    setSelectedImages([]);
  }

  async function loadSeries() {
    const requestId = ++seriesRequestRef.current;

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
        setPages([]);
        setSelectedSeries("");
        setSelectedChapter("");
        clearSelectedImages();

        showMessage("Please log in to manage your pages.", "error");
        return;
      }

      const { data, error } = await supabase
        .from("creator_series")
        .select("id, title, story_type")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (requestId !== seriesRequestRef.current) return;

      const loadedSeries = (data || []) as Series[];
      setSeries(loadedSeries);

      if (loadedSeries.length > 0) {
        await loadChapters(loadedSeries[0].id);
      } else {
        setChapters([]);
        setPages([]);
        setSelectedSeries("");
        setSelectedChapter("");
        clearSelectedImages();
      }
    } catch (error) {
      console.error("Load series error:", error);

      if (requestId === seriesRequestRef.current) {
        showMessage(
          error instanceof Error ? error.message : "Unable to load series.",
          "error"
        );
      }
    } finally {
      if (requestId === seriesRequestRef.current) {
        setLoading(false);
      }
    }
  }

  async function loadChapters(seriesId: string) {
    const requestId = ++chapterRequestRef.current;

    ++pageRequestRef.current;

    setSelectedSeries(seriesId);
    setSelectedChapter("");
    setChapters([]);
    setPages([]);
    clearSelectedImages();
    setDraggedId(null);
    setDragOverId(null);
    setMessage("");

    if (!seriesId) {
      setPagesLoading(false);
      return;
    }

    setPagesLoading(true);

    try {
      const { data, error } = await supabase
        .from("creator_chapters")
        .select("id, series_id, chapter_number, title, status")
        .eq("series_id", seriesId)
        .order("chapter_number", { ascending: true });

      if (error) throw error;

      if (requestId !== chapterRequestRef.current) return;

      const loadedChapters = (data || []) as Chapter[];
      setChapters(loadedChapters);

      if (loadedChapters.length > 0) {
        await loadPages(loadedChapters[0].id);
      }
    } catch (error) {
      console.error("Load chapters error:", error);

      if (requestId === chapterRequestRef.current) {
        showMessage(
          error instanceof Error
            ? error.message
            : "Unable to load chapters.",
          "error"
        );
      }
    } finally {
      if (requestId === chapterRequestRef.current) {
        setPagesLoading(false);
      }
    }
  }

  async function loadPages(chapterId: string) {
    const requestId = ++pageRequestRef.current;

    setSelectedChapter(chapterId);
    setPages([]);
    clearSelectedImages();
    setDraggedId(null);
    setDragOverId(null);
    setMessage("");

    if (!chapterId) {
      setPagesLoading(false);
      return;
    }

    setPagesLoading(true);

    try {
      const { data, error } = await supabase
        .from("creator_pages")
        .select("id, chapter_id, page_number, image_url, created_at")
        .eq("chapter_id", chapterId)
        .order("page_number", { ascending: true });

      if (error) throw error;

      if (requestId !== pageRequestRef.current) return;

      setPages((data || []) as Page[]);
    } catch (error) {
      console.error("Load pages error:", error);

      if (requestId === pageRequestRef.current) {
        showMessage(
          error instanceof Error ? error.message : "Unable to load pages.",
          "error"
        );
      }
    } finally {
      if (requestId === pageRequestRef.current) {
        setPagesLoading(false);
      }
    }
  }

  useEffect(() => {
    loadSeries();
  }, []);

  function handleImageSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";

    if (files.length === 0) return;

    const validFiles: File[] = [];
    const errors: string[] = [];

    files.forEach((file) => {
      if (!ALLOWED_TYPES.includes(file.type)) {
        errors.push(`${file.name}: unsupported format`);
      } else if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: exceeds 10 MB`);
      } else {
        validFiles.push(file);
      }
    });

    if (errors.length > 0) {
      showMessage(errors.join(". "), "error");
    } else {
      setMessage("");
    }

    if (validFiles.length > 0) {
      const newImages = validFiles.map((file) => ({
        id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        preview: URL.createObjectURL(file),
      }));

      const updatedImages = [
        ...selectedImagesRef.current,
        ...newImages,
      ];

      selectedImagesRef.current = updatedImages;
      setSelectedImages(updatedImages);
    }
  }

  function removeSelectedImage(id: string) {
    const image = selectedImagesRef.current.find(
      (item) => item.id === id
    );

    if (image) {
      URL.revokeObjectURL(image.preview);
    }

    const updatedImages = selectedImagesRef.current.filter(
      (item) => item.id !== id
    );

    selectedImagesRef.current = updatedImages;
    setSelectedImages(updatedImages);
  }

  async function uploadPages() {
    if (!selectedChapter || !selectedSeries) {
      showMessage("Please select a series and chapter first.", "error");
      return;
    }

    if (selectedImagesRef.current.length === 0) {
      showMessage("Please select at least one page image.", "error");
      return;
    }

    const chapterId = selectedChapter;
    const seriesId = selectedSeries;
    const imagesToUpload = [...selectedImagesRef.current];

    setUploading(true);
    setMessage("");

    const uploadedPaths: string[] = [];

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error("Please log in before uploading pages.");
      }

      const { data: existingPages, error: pagesError } = await supabase
        .from("creator_pages")
        .select("page_number")
        .eq("chapter_id", chapterId)
        .order("page_number", { ascending: false })
        .limit(1);

      if (pagesError) throw pagesError;

      let nextPageNumber =
        (existingPages?.[0]?.page_number || 0) + 1;

      const databaseRecords: {
        chapter_id: string;
        page_number: number;
        image_url: string;
      }[] = [];

      for (const selectedImage of imagesToUpload) {
        const extension =
          selectedImage.file.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath =
          `${user.id}/${seriesId}/${chapterId}/` +
          `${crypto.randomUUID()}-${nextPageNumber}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("creator-pages")
          .upload(filePath, selectedImage.file, {
            cacheControl: "3600",
            upsert: false,
            contentType: selectedImage.file.type,
          });

        if (uploadError) throw uploadError;

        uploadedPaths.push(filePath);

        const { data: publicUrlData } = supabase.storage
          .from("creator-pages")
          .getPublicUrl(filePath);

        databaseRecords.push({
          chapter_id: chapterId,
          page_number: nextPageNumber,
          image_url: publicUrlData.publicUrl,
        });

        nextPageNumber++;
      }

      const { error: insertError } = await supabase
        .from("creator_pages")
        .insert(databaseRecords);

      if (insertError) throw insertError;

      clearSelectedImages();
      await loadPages(chapterId);

      showMessage(
        `${databaseRecords.length} page(s) uploaded successfully!`,
        "success"
      );
    } catch (error) {
      console.error("Page upload error:", error);

      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage
          .from("creator-pages")
          .remove(uploadedPaths);

        if (cleanupError) {
          console.error("Storage cleanup error:", cleanupError);
        }
      }

      showMessage(
        error instanceof Error ? error.message : "Unable to upload pages.",
        "error"
      );
    } finally {
      setUploading(false);
    }
  }

  function handleDragStart(
    event: DragEvent<HTMLDivElement>,
    pageId: string
  ) {
    if (reordering || pagesLoading || uploading || deletingId) {
      event.preventDefault();
      return;
    }

    setDraggedId(pageId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", pageId);
  }

  function handleDragOver(
    event: DragEvent<HTMLDivElement>,
    pageId: string
  ) {
    event.preventDefault();

    if (!draggedId || draggedId === pageId) return;

    setDragOverId(pageId);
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
      reordering ||
      pagesLoading ||
      uploading ||
      deletingId ||
      !selectedChapter
    ) {
      return;
    }

    const reordered = [...pages];

    const sourceIndex = reordered.findIndex(
      (page) => page.id === sourceId
    );

    const targetIndex = reordered.findIndex(
      (page) => page.id === targetId
    );

    if (sourceIndex === -1 || targetIndex === -1) return;

    const [movedPage] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, movedPage);

    await saveReorderedPages(reordered);
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDragOverId(null);
  }

  async function saveReorderedPages(reordered: Page[]) {
    if (!selectedChapter || reordered.length < 2) return;

    const chapterId = selectedChapter;

    setReordering(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc("reorder_creator_pages", {
        p_chapter_id: chapterId,
        p_page_ids: reordered.map((page) => page.id),
      });

      if (error) throw error;

      await loadPages(chapterId);

      showMessage(
        "Page order updated and saved successfully!",
        "success"
      );
    } catch (error) {
      console.error("Reorder pages error:", error);

      await loadPages(chapterId);

      showMessage(
        error instanceof Error
          ? `Unable to reorder pages: ${error.message}`
          : "Unable to save the new page order. Please try again.",
        "error"
      );
    } finally {
      setReordering(false);
    }
  }

  function getStoragePath(imageUrl: string) {
    const marker = "/storage/v1/object/public/creator-pages/";
    const index = imageUrl.indexOf(marker);

    if (index === -1) return null;

    const encodedPath = imageUrl.slice(index + marker.length);

    try {
      return decodeURIComponent(encodedPath);
    } catch {
      return encodedPath;
    }
  }

  async function deletePage(page: Page) {
    const confirmed = window.confirm(
      `Are you sure you want to delete Page ${page.page_number}?`
    );

    if (!confirmed) return;

    setDeletingId(page.id);
    setMessage("");

    try {
      const { error: databaseError } = await supabase
        .from("creator_pages")
        .delete()
        .eq("id", page.id)
        .eq("chapter_id", selectedChapter);

      if (databaseError) throw databaseError;

      const storagePath = getStoragePath(page.image_url);

      if (storagePath) {
        const { error: storageError } = await supabase.storage
          .from("creator-pages")
          .remove([storagePath]);

        if (storageError) {
          console.error("Storage delete error:", storageError);

          showMessage(
            "Page record deleted, but its storage image could not be removed.",
            "info"
          );
        } else {
          showMessage(
            `Page ${page.page_number} deleted successfully.`,
            "success"
          );
        }
      } else {
        showMessage(
          "Page record deleted. Storage image path could not be identified.",
          "info"
        );
      }

      setPages((current) =>
        current.filter((item) => item.id !== page.id)
      );
    } catch (error) {
      console.error("Delete page error:", error);

      showMessage(
        error instanceof Error ? error.message : "Unable to delete this page.",
        "error"
      );
    } finally {
      setDeletingId("");
    }
  }

  const currentSeries = series.find(
    (item) => item.id === selectedSeries
  );

  const currentChapter = chapters.find(
    (item) => item.id === selectedChapter
  );

  const isBusy =
    loading ||
    pagesLoading ||
    uploading ||
    reordering ||
    deletingId !== "";

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        <Link
          href="/creator"
          className="mb-8 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-orange-400"
        >
          <ArrowLeft size={17} />
          Back to Creator Dashboard
        </Link>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-orange-500">
              Creator Studio
            </p>
            <h1 className="text-3xl font-black md:text-4xl">
              Pages Management
            </h1>
            <p className="mt-2 text-sm text-gray-400">
              Upload and manage pages inside your Manga and Manhwa chapters.
            </p>
          </div>

          <button
            type="button"
            onClick={loadSeries}
            disabled={isBusy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {message && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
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

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-gray-400">
            <Loader2 className="animate-spin" size={22} />
            Loading your series...
          </div>
        ) : series.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111] px-6 py-16 text-center">
            <BookOpen className="mx-auto mb-4 text-orange-500" size={42} />
            <h2 className="text-xl font-bold">No Series Found</h2>
            <p className="mt-2 text-sm text-gray-400">
              Create a series first. Your chapters and pages will appear here.
            </p>
            <Link
              href="/creator"
              className="mt-6 inline-flex rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Go to Creator Dashboard
            </Link>
          </div>
        ) : (
          <>
            <section className="mb-8 grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#111] p-5">
                <label className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-300">
                  <BookOpen size={17} className="text-orange-500" />
                  Select Series
                </label>

                <div className="relative">
                  <select
                    value={selectedSeries}
                    onChange={(event) => loadChapters(event.target.value)}
                    disabled={isBusy}
                    className="w-full appearance-none rounded-xl border border-white/10 bg-[#1a1a1a] px-4 py-3 pr-10 text-sm text-white outline-none focus:border-orange-500 disabled:opacity-50"
                  >
                    {series.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} ({item.story_type})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                </div>

                {currentSeries && (
                  <p className="mt-3 text-xs text-gray-500">
                    Type: {currentSeries.story_type}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#111] p-5">
                <label className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-300">
                  <FileImage size={17} className="text-orange-500" />
                  Select Chapter
                </label>

                <div className="relative">
                  <select
                    value={selectedChapter}
                    onChange={(event) => loadPages(event.target.value)}
                    disabled={
                      chapters.length === 0 ||
                      uploading ||
                      reordering ||
                      deletingId !== ""
                    }
                    className="w-full appearance-none rounded-xl border border-white/10 bg-[#1a1a1a] px-4 py-3 pr-10 text-sm text-white outline-none focus:border-orange-500 disabled:opacity-50"
                  >
                    {chapters.length === 0 ? (
                      <option value="">No chapters available</option>
                    ) : (
                      chapters.map((chapter) => (
                        <option key={chapter.id} value={chapter.id}>
                          Chapter {chapter.chapter_number}: {chapter.title}
                        </option>
                      ))
                    )}
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                </div>

                {currentChapter && (
                  <p className="mt-3 text-xs text-gray-500">
                    Status: {currentChapter.status}
                  </p>
                )}
              </div>
            </section>

            <section className="mb-8 rounded-2xl border border-white/10 bg-[#111] p-5 md:p-7">
              <div className="mb-5">
                <h2 className="text-xl font-bold">Upload Chapter Pages</h2>
                <p className="mt-2 text-sm text-gray-400">
                  Select multiple page images. They will be numbered automatically.
                </p>
              </div>

              <label
                className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/20 px-5 py-10 text-center transition ${
                  selectedChapter && !isBusy
                    ? "cursor-pointer hover:border-orange-500/60"
                    : "cursor-not-allowed opacity-50"
                }`}
              >
                <Upload size={35} className="mb-3 text-orange-400" />
                <span className="font-bold">Choose Page Images</span>
                <span className="mt-2 text-xs text-gray-500">
                  JPG, PNG or WebP · Maximum 10 MB per image
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={!selectedChapter || isBusy}
                  onChange={handleImageSelection}
                  className="hidden"
                />
              </label>

              {selectedImages.length > 0 && (
                <div className="mt-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold">
                      Selected Images ({selectedImages.length})
                    </h3>
                    <button
                      type="button"
                      onClick={clearSelectedImages}
                      disabled={uploading}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-50"
                    >
                      Clear All
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {selectedImages.map((image, index) => (
                      <div
                        key={image.id}
                        className="overflow-hidden rounded-xl border border-white/10 bg-[#181818]"
                      >
                        <div className="flex aspect-[3/4] items-center justify-center bg-black">
                          <img
                            src={image.preview}
                            alt={`Selected page ${index + 1}`}
                            className="h-full w-full object-contain"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 p-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold">
                              Upload {index + 1}
                            </p>
                            <p className="truncate text-xs text-gray-500">
                              {image.file.name}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeSelectedImage(image.id)}
                            disabled={uploading}
                            className="rounded-lg p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                            title="Remove selected image"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={uploadPages}
                    disabled={uploading || !selectedChapter || reordering}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="animate-spin" size={18} />
                        Uploading Pages...
                      </>
                    ) : (
                      <>
                        <Upload size={18} />
                        Upload {selectedImages.length} Page(s)
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#111] p-5 md:p-7">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">Uploaded Chapter Pages</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {currentChapter
                      ? `Chapter ${currentChapter.chapter_number}: ${currentChapter.title}`
                      : "Select a chapter to view its pages."}
                  </p>
                  {pages.length > 1 && (
                    <p className="mt-2 text-xs text-orange-400">
                      <GripVertical size={13} className="mr-1 inline" />
                      Drag and drop pages to change their order.
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-400">
                  {pages.length} Pages
                </div>
              </div>

              {reordering && (
                <div className="mb-5 rounded-xl border border-orange-500/20 bg-orange-500/10 p-3 text-sm text-orange-300">
                  Saving new page order...
                </div>
              )}

              {pagesLoading ? (
                <div className="flex min-h-48 items-center justify-center gap-3 text-gray-400">
                  <Loader2 className="animate-spin" size={22} />
                  Loading pages...
                </div>
              ) : chapters.length === 0 ? (
                <div className="py-14 text-center">
                  <FileImage className="mx-auto mb-4 text-gray-600" size={42} />
                  <h3 className="font-bold">No Chapters Yet</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Create a chapter before uploading its pages.
                  </p>
                  <Link
                    href="/creator/chapters"
                    className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
                  >
                    Manage Chapters
                  </Link>
                </div>
              ) : pages.length === 0 ? (
                <div className="py-14 text-center">
                  <ImagePlus className="mx-auto mb-4 text-gray-600" size={42} />
                  <h3 className="font-bold">No Pages Uploaded</h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                    Select page images above to add content to this chapter.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pages.map((page) => (
                    <div
                      key={page.id}
                      draggable={
                        !reordering &&
                        !pagesLoading &&
                        !uploading &&
                        !deletingId
                      }
                      onDragStart={(event) =>
                        handleDragStart(event, page.id)
                      }
                      onDragOver={(event) =>
                        handleDragOver(event, page.id)
                      }
                      onDrop={(event) =>
                        handleDrop(event, page.id)
                      }
                      onDragEnd={handleDragEnd}
                      className={`overflow-hidden rounded-xl border bg-[#181818] transition-all ${
                        draggedId === page.id
                          ? "border-orange-500/60 opacity-40"
                          : dragOverId === page.id
                            ? "border-orange-500 bg-orange-500/10"
                            : "border-white/10"
                      } ${
                        !reordering && !uploading && !deletingId
                          ? "cursor-grab active:cursor-grabbing"
                          : ""
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <GripVertical size={18} className="text-gray-500" />
                          <span className="text-sm font-bold">
                            Page {page.page_number}
                          </span>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider text-gray-500">
                          Drag to move
                        </span>
                      </div>

                      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-black">
                        {page.image_url ? (
                          <img
                            src={page.image_url}
                            alt={`Page ${page.page_number}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ImagePlus size={36} className="text-gray-600" />
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <p className="font-bold">Page {page.page_number}</p>
                          <p className="mt-1 text-xs text-gray-500">
                            Chapter page
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => deletePage(page)}
                          disabled={
                            deletingId === page.id ||
                            reordering ||
                            uploading ||
                            pagesLoading
                          }
                          title="Delete page"
                          className="rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                        >
                          {deletingId === page.id ? (
                            <Loader2 className="animate-spin" size={17} />
                          ) : (
                            <Trash2 size={17} />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
