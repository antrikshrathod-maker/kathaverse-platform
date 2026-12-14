 
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from "react";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import MangaFlipBook from "../../components/MangaFlipBook";
import { supabase } from "../../lib/supabase";

type ReaderClientProps = {
  seriesId: string;
};

type ReadingMode = "manga" | "manhwa" | "single" | "handsfree";
type SingleReaderStyle = "flipbook" | "vertical";
type MangaReaderStyle = "flipbook" | "horizontal";

type ReaderSeries = {
  id: string;
  title: string;
  story_type: "Manga" | "Manhwa" | "Single";
  cover_url: string | null;
};

type Chapter = {
  id: string;
  chapter_number: number;
  title: string;
  description: string | null;
};

type Page = {
  id: string;
  page_number: number;
  image_url: string;
};

type Bookmark = {
  id: string;
  chapter_number: number;
  page_number: number;
  created_at: string;
};

type ZoomableContentProps = {
  zoom: number;
  zoomPosition: { x: number; y: number };
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onDoubleClick: () => void;
};

function ZoomableContent({
  children,
  zoom,
  zoomPosition,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onDoubleClick,
}: ZoomableContentProps & { children: ReactNode }) {
  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      style={{
        touchAction: "pan-y",
        overflow: "hidden",
        cursor: zoom > 1 ? "grab" : "default",
      }}
    >
      <div
        style={{
          transform: `translate(${zoomPosition.x}px, ${zoomPosition.y}px) scale(${zoom})`,
          transformOrigin: "top center",
          transition: "transform 0.1s ease",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function PageArtwork({
  page,
  zoomProps,
}: {
  page: Page;
  zoomProps: ZoomableContentProps;
}) {
  return (
    <ZoomableContent {...zoomProps}>
      <img
        src={page.image_url}
        alt={`Page ${page.page_number}`}
        draggable={false}
        className="mx-auto block h-auto max-h-none w-auto max-w-full select-none object-contain"
      />
    </ZoomableContent>
  );
}

export default function ReaderClient({ seriesId }: ReaderClientProps) {
  const searchParams = useSearchParams();

  const initialPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const initialChapter = Math.max(1, Number(searchParams.get("chapter")) || 1);
  const initialEpisode = Math.max(1, Number(searchParams.get("episode")) || 1);
  const requestedMode = searchParams.get("mode");

  const [mode, setMode] = useState<ReadingMode>(
    requestedMode === "manhwa" ||
      requestedMode === "single" ||
      requestedMode === "handsfree"
      ? requestedMode
      : "manga"
  );

  const [mangaStyle, setMangaStyle] =
    useState<MangaReaderStyle>("flipbook");

  const [singleStyle, setSingleStyle] =
    useState<SingleReaderStyle>("flipbook");

  const [chapter, setChapter] = useState(initialChapter);
  const [episode, setEpisode] = useState(initialEpisode);
  const [page, setPage] = useState(initialPage);

  const [seriesData, setSeriesData] = useState<ReaderSeries | null>(null);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [seriesError, setSeriesError] = useState("");

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState("");

  const [progressLoaded, setProgressLoaded] = useState(false);
  const [progressMessage, setProgressMessage] = useState("");

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [direction, setDirection] = useState<"ltr" | "rtl">("rtl");

  const [zoom, setZoom] = useState(1);
  const [zoomPosition, setZoomPosition] = useState({ x: 0, y: 0 });

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [bookmarkTarget, setBookmarkTarget] = useState<number | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);

  const initialPageHandled = useRef(false);
  const pendingBookmarkPage = useRef<number | null>(null);
  const progressRequestId = useRef(0);
  const pageObserverRef = useRef<IntersectionObserver | null>(null);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null);

  const title = seriesData?.title || "Loading Story...";

  const activeChapterNumber =
    seriesData?.story_type === "Manhwa"
      ? episode
      : seriesData?.story_type === "Single"
        ? chapters[0]?.chapter_number ?? 1
        : chapter;

  const activeChapter = chapters.find(
    (item) => item.chapter_number === activeChapterNumber
  );

  const totalPages = pages.length;

  const currentPage = pages.find((item) => item.page_number === page);

  const currentBookmark = bookmarks.find(
    (item) =>
      item.chapter_number === activeChapterNumber &&
      item.page_number === page
  );

  const buttonClass =
    "rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold transition hover:border-orange-400 hover:text-orange-300 disabled:cursor-not-allowed disabled:opacity-30";

  const activeButtonClass =
    "rounded-xl border border-orange-400 bg-orange-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-30";

  // ZOOM

  function handleZoomPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);

    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (pointers.current.size === 2) {
      const points = Array.from(pointers.current.values());

      pinchStart.current = {
        distance: Math.hypot(
          points[1].x - points[0].x,
          points[1].y - points[0].y
        ),
        zoom,
      };
    }
  }

  function handleZoomPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;

    const previous = pointers.current.get(event.pointerId)!;

    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    const points = Array.from(pointers.current.values());

    if (points.length === 2 && pinchStart.current) {
      const distance = Math.hypot(
        points[1].x - points[0].x,
        points[1].y - points[0].y
      );

      const nextZoom =
        pinchStart.current.zoom * (distance / pinchStart.current.distance);

      setZoom(Math.max(1, Math.min(3, nextZoom)));
    } else if (points.length === 1 && zoom > 1) {
      setZoomPosition((current) => ({
        x: current.x + event.clientX - previous.x,
        y: current.y + event.clientY - previous.y,
      }));
    }
  }

  function handleZoomPointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    pinchStart.current = null;
  }

  function handleZoomDoubleClick() {
    setZoom((current) => {
      const next = current === 1 ? 2 : 1;

      if (next === 1) {
        setZoomPosition({ x: 0, y: 0 });
      }

      return next;
    });
  }

  const resetZoom = useCallback(() => {
    setZoom(1);
    setZoomPosition({ x: 0, y: 0 });
    pointers.current.clear();
    pinchStart.current = null;
  }, []);

  const zoomProps: ZoomableContentProps = {
    zoom,
    zoomPosition,
    onPointerDown: handleZoomPointerDown,
    onPointerMove: handleZoomPointerMove,
    onPointerUp: handleZoomPointerUp,
    onDoubleClick: handleZoomDoubleClick,
  };

  // LOAD STORY

  useEffect(() => {
    let cancelled = false;

    async function loadSeries() {
      setSeriesLoading(true);
      setSeriesError("");

      const { data, error } = await supabase
        .from("creator_series")
        .select("id, title, story_type, cover_url")
        .eq("slug", seriesId)
        .eq("status", "Published")
        .maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        setSeriesError(
          error ? "Unable to load story." : "Story not found or not published."
        );
        setSeriesData(null);
      } else {
        const series = data as ReaderSeries;
        setSeriesData(series);

        const correctMode: ReadingMode =
          series.story_type === "Manhwa"
            ? "manhwa"
            : series.story_type === "Single"
              ? "single"
              : "manga";

        setMode(requestedMode === "handsfree" ? "handsfree" : correctMode);
      }

      setSeriesLoading(false);
    }

    void loadSeries();

    return () => {
      cancelled = true;
    };
  }, [seriesId, requestedMode]);

  // LOAD PUBLISHED CHAPTERS

  useEffect(() => {
    if (!seriesData) return;

    let cancelled = false;
    const currentSeries = seriesData;

    async function loadChapters() {
      setContentLoading(true);
      setContentError("");
      setPages([]);
      setChapters([]);
      setProgressLoaded(false);

      const { data, error } = await supabase
        .from("creator_chapters")
        .select("id, chapter_number, title, description")
        .eq("series_id", currentSeries.id)
        .eq("status", "Published")
        .order("chapter_number", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("Chapter loading error:", error.message);
        setContentError("Unable to load chapters.");
        setChapters([]);
      } else {
        const loaded = (data ?? []) as Chapter[];
        setChapters(loaded);

        if (loaded.length === 0) {
          setContentError("No published chapters are available yet.");
        } else {
          const requestedNumber =
            currentSeries.story_type === "Manhwa"
              ? initialEpisode
              : currentSeries.story_type === "Single"
                ? loaded[0].chapter_number
                : initialChapter;

          const selected =
            loaded.find((item) => item.chapter_number === requestedNumber) ||
            loaded[0];

          if (currentSeries.story_type === "Manhwa") {
            setEpisode(selected.chapter_number);
          } else {
            setChapter(selected.chapter_number);
          }
        }
      }

      setContentLoading(false);
    }

    void loadChapters();

    return () => {
      cancelled = true;
    };
  }, [seriesData, initialChapter, initialEpisode]);

  // LOAD PAGES

  useEffect(() => {
    if (!seriesData || chapters.length === 0) return;

    const selectedChapter = chapters.find(
      (item) => item.chapter_number === activeChapterNumber
    );

    if (!selectedChapter) {
      setPages([]);
      setContentError("This chapter is not available.");
      setProgressLoaded(true);
      return;
    }

    const selectedChapterId = selectedChapter.id;
    let cancelled = false;

    setContentLoading(true);
    setContentError("");
    setPages([]);
    setProgressLoaded(false);

    async function loadPages() {
      const { data, error } = await supabase
        .from("creator_pages")
        .select("id, page_number, image_url")
        .eq("chapter_id", selectedChapterId)
        .order("page_number", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("Page loading error:", error.message);
        setContentError("Unable to load chapter pages.");
        setPages([]);
      } else {
        const loadedPages = (data ?? []) as Page[];
        setPages(loadedPages);

        if (loadedPages.length === 0) {
          setContentError("No pages have been uploaded for this chapter.");
        }
      }

      setContentLoading(false);
    }

    void loadPages();

    return () => {
      cancelled = true;
    };
  }, [seriesData, chapters, activeChapterNumber]);

  // LOAD READING PROGRESS

  useEffect(() => {
    if (!seriesData || chapters.length === 0 || contentLoading) return;
    if (pages.length === 0) return;

    let cancelled = false;
    const requestId = ++progressRequestId.current;

    async function loadProgress() {
      setProgressLoaded(false);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled || requestId !== progressRequestId.current) return;

      let pageToOpen = 1;

      if (user) {
        const { data, error } = await supabase
          .from("reading_progress")
          .select("last_page")
          .eq("user_id", user.id)
          .eq("series_id", seriesId)
          .eq("chapter_number", activeChapterNumber)
          .maybeSingle();

        if (cancelled || requestId !== progressRequestId.current) return;

        if (error) {
          console.error("Progress loading error:", error.message);
        }

        if (data?.last_page) {
          pageToOpen = data.last_page;
        }
      }

      if (pendingBookmarkPage.current !== null) {
        pageToOpen = pendingBookmarkPage.current;
        pendingBookmarkPage.current = null;
      } else if (!initialPageHandled.current) {
        pageToOpen = initialPage;
        initialPageHandled.current = true;
      }

      pageToOpen = Math.min(Math.max(1, pageToOpen), pages.length);

      setPage(pageToOpen);

      setBookmarkTarget(
        mode === "manga" ||
          (mode === "single" && singleStyle === "flipbook")
          ? pageToOpen
          : null
      );

      setProgressMessage(
        user
          ? `Reading page ${pageToOpen} of ${pages.length}`
          : `Page ${pageToOpen} of ${pages.length}`
      );

      setProgressLoaded(true);
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, [
    seriesData,
    chapters,
    activeChapterNumber,
    pages,
    contentLoading,
    seriesId,
    initialPage,
    mode,
    singleStyle,
  ]);

  // APPLY PAGE TO VERTICAL READER

  useEffect(() => {
    if (!progressLoaded || pages.length === 0) return;

    if (
      mode === "manhwa" ||
      mode === "handsfree" ||
      (mode === "single" && singleStyle === "vertical")
    ) {
      const target = document.getElementById(`reader-page-${page}`);

      target?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    }
  }, [progressLoaded, pages, page, mode, singleStyle]);

  // TRACK VISIBLE PAGE IN VERTICAL READING

  useEffect(() => {
    if (!progressLoaded || pages.length === 0) return;

    const shouldTrack =
      mode === "manhwa" ||
      mode === "handsfree" ||
      (mode === "single" && singleStyle === "vertical");

    if (!shouldTrack) return;

    pageObserverRef.current?.disconnect();

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible) return;

        const pageNumber = Number(
          visible.target.getAttribute("data-page-number")
        );

        if (Number.isFinite(pageNumber) && pageNumber >= 1) {
          setPage(pageNumber);
        }
      },
      {
        root: null,
        threshold: [0.15, 0.35, 0.55, 0.75],
      }
    );

    pageObserverRef.current = observer;

    document
      .querySelectorAll("[data-reader-page]")
      .forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      pageObserverRef.current = null;
    };
  }, [progressLoaded, pages, mode, singleStyle]);

  // SAVE READING PROGRESS

  useEffect(() => {
    if (!progressLoaded || !seriesData || pages.length === 0) return;
    if (page < 1 || page > pages.length) return;

    const currentSeries = seriesData;

    const timer = window.setTimeout(async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase.from("reading_progress").upsert(
        {
          user_id: user.id,
          series_id: seriesId,
          chapter_number: activeChapterNumber,
          last_page: page,
          last_episode:
            currentSeries.story_type === "Manhwa" ? activeChapterNumber : 1,
          last_chapter:
            currentSeries.story_type === "Manga" ? activeChapterNumber : 1,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id,series_id,chapter_number",
        }
      );

      if (error) {
        console.error("Progress saving error:", error.message);
        setProgressMessage("Progress could not be saved.");
      } else {
        setProgressMessage(`Progress saved · Page ${page} of ${pages.length}`);
      }
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    page,
    activeChapterNumber,
    progressLoaded,
    seriesId,
    seriesData,
    pages.length,
  ]);

  // LOAD BOOKMARKS

  useEffect(() => {
    let cancelled = false;

    async function loadBookmarks() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (!user) {
        setBookmarks([]);
        return;
      }

      const { data, error } = await supabase
        .from("user_bookmarks")
        .select("id, chapter_number, page_number, created_at")
        .eq("user_id", user.id)
        .eq("series_id", seriesId)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        setBookmarkMessage("Bookmarks could not be loaded.");
        return;
      }

      setBookmarks((data ?? []) as Bookmark[]);
    }

    void loadBookmarks();

    return () => {
      cancelled = true;
    };
  }, [seriesId]);

  // BOOKMARK ACTION

  async function toggleBookmark() {
    if (!currentPage) return;

    setBookmarkLoading(true);
    setBookmarkMessage("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setBookmarkMessage("Please sign in to save bookmarks.");
        return;
      }

      if (currentBookmark) {
        const { error } = await supabase
          .from("user_bookmarks")
          .delete()
          .eq("id", currentBookmark.id)
          .eq("user_id", user.id);

        if (error) throw error;

        setBookmarks((current) =>
          current.filter((item) => item.id !== currentBookmark.id)
        );

        setBookmarkMessage("Bookmark removed.");
      } else {
        const { data, error } = await supabase
          .from("user_bookmarks")
          .insert({
            user_id: user.id,
            series_id: seriesId,
            chapter_number: activeChapterNumber,
            page_number: page,
          })
          .select("id, chapter_number, page_number, created_at")
          .single();

        if (error) throw error;

        if (data) {
          setBookmarks((current) => [data as Bookmark, ...current]);
          setBookmarkMessage("Bookmark saved successfully.");
        }
      }
    } catch (error) {
      console.error("Bookmark error:", error);
      setBookmarkMessage("Bookmark action failed. Please try again.");
    } finally {
      setBookmarkLoading(false);
    }
  }

  // OPEN BOOKMARK

  function openBookmark(bookmark: Bookmark) {
    const target = chapters.find(
      (item) => item.chapter_number === bookmark.chapter_number
    );

    if (!target) {
      setBookmarkMessage("This bookmarked chapter is no longer available.");
      return;
    }

    setBookmarkMessage("");
    pendingBookmarkPage.current = bookmark.page_number;

    if (seriesData?.story_type === "Manhwa") {
      setEpisode(bookmark.chapter_number);
    } else {
      setChapter(bookmark.chapter_number);
    }

    setPage(bookmark.page_number);
    initialPageHandled.current = true;
    setBookmarkTarget(bookmark.page_number);
    resetZoom();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // PAGE NAVIGATION

  function changePage(nextPage: number) {
    const safePage = Math.min(
      Math.max(1, nextPage),
      Math.max(1, totalPages)
    );

    setPage(safePage);
    resetZoom();

    if (
      mode === "manga" ||
      (mode === "single" && singleStyle === "flipbook")
    ) {
      setBookmarkTarget(safePage);
    }
  }

  function changeChapter(nextChapter: number) {
    const selected = chapters.find(
      (item) => item.chapter_number === nextChapter
    );

    if (!selected) return;

    setChapter(selected.chapter_number);
    setPage(1);
    setBookmarkTarget(null);
    pendingBookmarkPage.current = null;
    resetZoom();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function changeEpisode(nextEpisode: number) {
    const selected = chapters.find(
      (item) => item.chapter_number === nextEpisode
    );

    if (!selected) return;

    setEpisode(selected.chapter_number);
    setPage(1);
    setBookmarkTarget(null);
    pendingBookmarkPage.current = null;
    resetZoom();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function changeMode(nextMode: ReadingMode) {
    setIsPlaying(false);
    setMode(nextMode);

    setBookmarkTarget(
      nextMode === "manga" ||
        (nextMode === "single" && singleStyle === "flipbook")
        ? page
        : null
    );

    resetZoom();
  }

  // FULLSCREEN

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  }

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  // HANDS-FREE AUTO SCROLL

  useEffect(() => {
    if (!isPlaying || mode !== "handsfree") return;

    const interval = window.setInterval(() => {
      window.scrollBy({
        top: speed,
        behavior: "auto",
      });
    }, 30);

    return () => window.clearInterval(interval);
  }, [isPlaying, mode, speed]);

  // KEYBOARD NAVIGATION

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        changePage(direction === "rtl" ? page - 1 : page + 1);
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        changePage(direction === "rtl" ? page + 1 : page - 1);
      }

      if (event.key === "Escape") {
        resetZoom();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [page, direction, totalPages, resetZoom]);

  // LOADING AND ERROR STATES

  if (seriesLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <p className="text-lg">Loading story...</p>
      </main>
    );
  }

  if (seriesError || !seriesData) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
        <h1 className="text-2xl font-bold">Story unavailable</h1>
        <p className="text-white/60">
          {seriesError || "This story could not be found."}
        </p>
        <Link href="/" className={activeButtonClass}>
          Back to Home
        </Link>
      </main>
    );
  }

  const isVerticalReader =
    mode === "manhwa" ||
    mode === "handsfree" ||
    (mode === "single" && singleStyle === "vertical") ||
    (mode === "manga" && mangaStyle === "horizontal");

  const availablePreviousChapter = chapters.some(
    (item) => item.chapter_number < activeChapterNumber
  );

  const availableNextChapter = chapters.some(
    (item) => item.chapter_number > activeChapterNumber
  );

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101010]/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link
              href="/"
              className="text-xs text-white/50 transition hover:text-orange-300"
            >
              ← Back to Home
            </Link>
            <h1 className="mt-1 truncate text-lg font-bold">{title}</h1>
            <p className="text-xs text-white/50">
              {activeChapter?.title || `Chapter ${activeChapterNumber}`}
            </p>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={buttonClass}
          >
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-5">
        {/* READER MODE SELECTOR */}

        <div className="mb-5 flex flex-wrap gap-2">
          {(
            [
              ["manga", "Manga"],
              ["manhwa", "Manhwa"],
              ["single", "Single Page"],
              ["handsfree", "Hands-Free"],
            ] as [ReadingMode, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => changeMode(value)}
              className={mode === value ? activeButtonClass : buttonClass}
            >
              {label}
            </button>
          ))}
        </div>

        {/* READER SETTINGS */}

        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          {mode === "manga" && (
            <>
              <span className="text-xs text-white/50">Manga style</span>
              <button
                type="button"
                onClick={() => setMangaStyle("flipbook")}
                className={
                  mangaStyle === "flipbook" ? activeButtonClass : buttonClass
                }
              >
                Flipbook
              </button>
              <button
                type="button"
                onClick={() => setMangaStyle("horizontal")}
                className={
                  mangaStyle === "horizontal" ? activeButtonClass : buttonClass
                }
              >
                Horizontal
              </button>
            </>
          )}

          {mode === "single" && (
            <>
              <span className="text-xs text-white/50">Single style</span>
              <button
                type="button"
                onClick={() => setSingleStyle("flipbook")}
                className={
                  singleStyle === "flipbook" ? activeButtonClass : buttonClass
                }
              >
                Flipbook
              </button>
              <button
                type="button"
                onClick={() => setSingleStyle("vertical")}
                className={
                  singleStyle === "vertical" ? activeButtonClass : buttonClass
                }
              >
                Vertical
              </button>
            </>
          )}

          {(mode === "manga" ||
            (mode === "single" && singleStyle === "flipbook")) && (
            <>
              <span className="ml-2 text-xs text-white/50">Direction</span>
              <button
                type="button"
                onClick={() => setDirection("rtl")}
                className={direction === "rtl" ? activeButtonClass : buttonClass}
              >
                RTL
              </button>
              <button
                type="button"
                onClick={() => setDirection("ltr")}
                className={direction === "ltr" ? activeButtonClass : buttonClass}
              >
                LTR
              </button>
            </>
          )}

          {mode === "handsfree" && (
            <>
              <button
                type="button"
                onClick={() => setIsPlaying((value) => !value)}
                className={isPlaying ? activeButtonClass : buttonClass}
              >
                {isPlaying ? "Pause" : "Play"}
              </button>

              <label className="ml-2 text-xs text-white/60">
                Scroll speed: {speed}
              </label>

              <input
                type="range"
                min="1"
                max="10"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
                className="w-28 accent-orange-500"
              />
            </>
          )}

          <button type="button" onClick={resetZoom} className={buttonClass}>
            Reset Zoom
          </button>
        </div>

        {/* CHAPTER / EPISODE SELECTOR */}

        {seriesData.story_type !== "Single" && (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <label className="text-sm text-white/60">
              {seriesData.story_type === "Manhwa" ? "Episode" : "Chapter"}
            </label>

            <select
              value={activeChapterNumber}
              onChange={(event) =>
                seriesData.story_type === "Manhwa"
                  ? changeEpisode(Number(event.target.value))
                  : changeChapter(Number(event.target.value))
              }
              className="rounded-xl border border-white/10 bg-[#171717] px-4 py-2.5 text-sm text-white outline-none focus:border-orange-400"
            >
              {chapters.map((item) => (
                <option key={item.id} value={item.chapter_number}>
                  {item.title || `Chapter ${item.chapter_number}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!availablePreviousChapter}
              onClick={() => {
                const previous = [...chapters]
                  .filter((item) => item.chapter_number < activeChapterNumber)
                  .sort((a, b) => b.chapter_number - a.chapter_number)[0];

                if (previous) {
                  seriesData.story_type === "Manhwa"
                    ? changeEpisode(previous.chapter_number)
                    : changeChapter(previous.chapter_number);
                }
              }}
              className={buttonClass}
            >
              Previous
            </button>

            <button
              type="button"
              disabled={!availableNextChapter}
              onClick={() => {
                const next = chapters.find(
                  (item) => item.chapter_number > activeChapterNumber
                );

                if (next) {
                  seriesData.story_type === "Manhwa"
                    ? changeEpisode(next.chapter_number)
                    : changeChapter(next.chapter_number);
                }
              }}
              className={buttonClass}
            >
              Next
            </button>
          </div>
        )}

        {/* CONTENT LOADING / ERROR */}

        {contentLoading && (
          <div className="flex min-h-[45vh] items-center justify-center text-white/60">
            Loading pages...
          </div>
        )}

        {!contentLoading && contentError && (
          <div className="flex min-h-[35vh] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
            <p className="text-lg font-semibold">{contentError}</p>
            <p className="text-sm text-white/50">
              Please check back when pages are available.
            </p>
          </div>
        )}

        {/* READER CONTENT */}

        {!contentLoading && !contentError && pages.length > 0 && (
          <>
            {!progressLoaded ? (
              <div className="flex min-h-[40vh] items-center justify-center text-white/60">
                Restoring reading progress...
              </div>
            ) : (
              <>
                {/* MANGA FLIPBOOK */}

                {mode === "manga" && mangaStyle === "flipbook" && (
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151515] p-2 sm:p-5">
                    <MangaFlipBook
                      title={title}
                      coverSrc={seriesData.cover_url || undefined}
                      pages={pages.map((item) => item.image_url)}
                      direction={direction}
                      goToPage={page}
                      onPageChange={(nextPage: number) => {
                        changePage(nextPage);
                      }}
                    />
                  </div>
                )}

                {/* SINGLE PAGE FLIPBOOK */}

                {mode === "single" && singleStyle === "flipbook" && (
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151515] p-2 sm:p-5">
                    <MangaFlipBook
                      title={title}
                      coverSrc={seriesData.cover_url || undefined}
                      pages={pages.map((item) => item.image_url)}
                      direction={direction}
                      goToPage={page}
                      onPageChange={(nextPage: number) => {
                        changePage(nextPage);
                      }}
                    />
                  </div>
                )}

                {/* VERTICAL / MANHWA / HANDS-FREE */}

                {isVerticalReader && (
                  <div className="mx-auto max-w-4xl space-y-1">
                    {pages.map((item) => (
                      <div
                        key={item.id}
                        id={`reader-page-${item.page_number}`}
                        data-reader-page
                        data-page-number={item.page_number}
                        className="scroll-mt-24 overflow-hidden bg-black"
                      >
                        <PageArtwork page={item} zoomProps={zoomProps} />
                      </div>
                    ))}
                  </div>
                )}

                {/* PAGE NAVIGATION */}

                {!isVerticalReader && (
                  <div className="mt-5 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                      className={buttonClass}
                    >
                      ← Previous Page
                    </button>

                    <span className="text-sm font-semibold text-white/70">
                      {page} / {totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => changePage(page + 1)}
                      className={buttonClass}
                    >
                      Next Page →
                    </button>
                  </div>
                )}

                {/* BOOKMARK AND PROGRESS */}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div>
                    <p className="text-sm font-semibold">
                      Page {page} of {totalPages}
                    </p>
                    <p className="mt-1 text-xs text-white/50">
                      {progressMessage}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={bookmarkLoading || !currentPage}
                    onClick={() => void toggleBookmark()}
                    className={currentBookmark ? activeButtonClass : buttonClass}
                  >
                    {bookmarkLoading
                      ? "Please wait..."
                      : currentBookmark
                        ? "★ Remove Bookmark"
                        : "☆ Add Bookmark"}
                  </button>
                </div>

                {bookmarkMessage && (
                  <p className="mt-3 text-center text-sm text-orange-300">
                    {bookmarkMessage}
                  </p>
                )}
              </>
            )}
          </>
        )}

        {/* BOOKMARK LIST */}

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Your Bookmarks</h2>
            <span className="text-xs text-white/50">
              {bookmarks.length} saved
            </span>
          </div>

          {bookmarks.length === 0 ? (
            <p className="text-sm text-white/50">
              You have not saved any bookmarks for this story.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((bookmark) => (
                <button
                  key={bookmark.id}
                  type="button"
                  onClick={() => openBookmark(bookmark)}
                  className={`rounded-xl border p-3 text-left transition hover:border-orange-400 ${
                    bookmarkTarget === bookmark.page_number &&
                    bookmark.chapter_number === activeChapterNumber
                      ? "border-orange-400 bg-orange-500/10"
                      : "border-white/10 bg-black/20"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    Chapter {bookmark.chapter_number}
                  </span>
                  <span className="mt-1 block text-xs text-white/50">
                    Page {bookmark.page_number}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </section>

      <footer className="border-t border-white/10 px-4 py-6 text-center text-xs text-white/40">
        {title} · Reader
      </footer>
    </main>
  );
}
