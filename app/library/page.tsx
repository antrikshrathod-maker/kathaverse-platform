 
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type StoryType = "Manga" | "Manhwa" | "Single";

type Story = {
  id: string;
  title: string;
  genre: string;
  type: StoryType;
  description: string;
  status: "Published";
  coverUrl: string | null;
};

type ReadingProgress = {
  page: number;
  chapter: number;
  episode: number;
  updatedAt: string;
};

const filters = ["All", "Favorites", "Manga", "Manhwa", "Single"] as const;
type Filter = (typeof filters)[number];

export default function LibraryPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [savedStoryIds, setSavedStoryIds] = useState<string[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [readingProgress, setReadingProgress] = useState<
    Record<string, ReadingProgress>
  >({});
  const [loading, setLoading] = useState(true);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [removingStory, setRemovingStory] = useState<string | null>(null);
  const [updatingFavorite, setUpdatingFavorite] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSavedStories() {
      try {
        setLoading(true);
        setLoadError("");

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          if (!cancelled) {
            setIsSignedIn(false);
            setSavedStoryIds([]);
            setFavorites([]);
            setStories([]);
            setReadingProgress({});
          }
          return;
        }

        if (!cancelled) setIsSignedIn(true);

        const [libraryResult, favoritesResult] = await Promise.all([
          supabase
            .from("user_library")
            .select("series_id")
            .eq("user_id", user.id),

          supabase
            .from("user_favorites")
            .select("series_id")
            .eq("user_id", user.id),
        ]);

        if (libraryResult.error) throw libraryResult.error;
        if (favoritesResult.error) throw favoritesResult.error;

        const savedSlugs = [
          ...new Set(
            (libraryResult.data ?? [])
              .map((item) => item.series_id)
              .filter((slug): slug is string => Boolean(slug))
          ),
        ];

        const favoriteSlugs = [
          ...new Set(
            (favoritesResult.data ?? [])
              .map((item) => item.series_id)
              .filter((slug): slug is string => Boolean(slug))
          ),
        ];

        if (cancelled) return;

        setSavedStoryIds(savedSlugs);
        setFavorites(favoriteSlugs);

        if (savedSlugs.length === 0) {
          setStories([]);
          setReadingProgress({});
          return;
        }

        const [seriesResult, progressResult] = await Promise.all([
          supabase
            .from("creator_series")
            .select(
              "id, title, slug, story_type, genre, description, cover_url, status"
            )
            .in("slug", savedSlugs)
            .eq("status", "Published"),

          supabase
            .from("reading_progress")
            .select(
              "series_id, chapter_number, last_page, last_episode, last_chapter, updated_at"
            )
            .eq("user_id", user.id)
            .in("series_id", savedSlugs)
            .order("updated_at", { ascending: false }),
        ]);

        if (seriesResult.error) throw seriesResult.error;
        if (progressResult.error) throw progressResult.error;

        const loadedStories: Story[] = (seriesResult.data ?? [])
          .filter(
            (item) =>
              item.slug &&
              ["Manga", "Manhwa", "Single"].includes(item.story_type)
          )
          .map((item) => ({
            id: item.slug as string,
            title: item.title,
            genre: item.genre || "Uncategorized",
            type: item.story_type as StoryType,
            description:
              item.description || "Discover this story on KATHAVERSE.",
            status: "Published",
            coverUrl: item.cover_url || null,
          }));

        const progressMap: Record<string, ReadingProgress> = {};

        (progressResult.data ?? []).forEach((item) => {
          if (!progressMap[item.series_id]) {
            progressMap[item.series_id] = {
              page: item.last_page || 1,
              chapter: item.chapter_number || item.last_chapter || 1,
              episode: item.last_episode || item.chapter_number || 1,
              updatedAt: item.updated_at,
            };
          }
        });

        if (!cancelled) {
          setStories(loadedStories);
          setReadingProgress(progressMap);
        }
      } catch (error) {
        console.error("Library loading error:", error);

        if (!cancelled) {
          setLoadError("Could not load your library. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSavedStories();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredStories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return stories.filter((story) => {
      const matchesSearch =
        story.title.toLowerCase().includes(query) ||
        story.genre.toLowerCase().includes(query) ||
        story.description.toLowerCase().includes(query);

      const matchesFilter =
        filter === "All" ||
        (filter === "Favorites" && favorites.includes(story.id)) ||
        (filter !== "Favorites" && story.type === filter);

      return matchesSearch && matchesFilter;
    });
  }, [stories, search, filter, favorites]);

  const continueReadingStories = useMemo(() => {
    return stories
      .filter((story) => readingProgress[story.id] !== undefined)
      .sort((a, b) => {
        const dateA = new Date(readingProgress[a.id].updatedAt).getTime();
        const dateB = new Date(readingProgress[b.id].updatedAt).getTime();
        return dateB - dateA;
      });
  }, [stories, readingProgress]);

  function getResumeLink(story: Story) {
    const progress = readingProgress[story.id];

    if (!progress) return `/reader/${story.id}`;

    const params = new URLSearchParams({
      page: String(progress.page),
      mode: story.type.toLowerCase(),
    });

    if (story.type === "Manhwa") {
      params.set("episode", String(progress.episode));
    } else if (story.type === "Manga") {
      params.set("chapter", String(progress.chapter));
    }

    return `/reader/${story.id}?${params.toString()}`;
  }

  function getProgressLabel(story: Story) {
    const progress = readingProgress[story.id];

    if (!progress) return "";

    if (story.type === "Manhwa") return `Episode ${progress.episode}`;
    if (story.type === "Manga") return `Chapter ${progress.chapter}`;

    return `Page ${progress.page}`;
  }

  async function toggleFavorite(id: string) {
    if (updatingFavorite) return;

    const wasFavorite = favorites.includes(id);

    setUpdatingFavorite(id);

    setFavorites((current) =>
      wasFavorite
        ? current.filter((favoriteId) => favoriteId !== id)
        : [...current, id]
    );

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please sign in first.");

      if (wasFavorite) {
        const { error } = await supabase
          .from("user_favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("series_id", id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("user_favorites")
          .insert({
            user_id: user.id,
            series_id: id,
          });

        if (error) throw error;
      }
    } catch (error) {
      console.error("Favorite update error:", error);

      setFavorites((current) =>
        wasFavorite
          ? [...current, id]
          : current.filter((favoriteId) => favoriteId !== id)
      );

      alert("Could not update favorite. Please try again.");
    } finally {
      setUpdatingFavorite(null);
    }
  }

  async function handleRemoveStory(storyId: string) {
    if (removingStory) return;

    setRemovingStory(storyId);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        alert("Please sign in first.");
        return;
      }

      const { error: libraryError } = await supabase
        .from("user_library")
        .delete()
        .eq("user_id", user.id)
        .eq("series_id", storyId);

      if (libraryError) throw libraryError;

      const { error: favoriteError } = await supabase
        .from("user_favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("series_id", storyId);

      if (favoriteError) {
        console.error("Favorite cleanup error:", favoriteError);
      }

      setSavedStoryIds((current) =>
        current.filter((id) => id !== storyId)
      );

      setStories((current) =>
        current.filter((story) => story.id !== storyId)
      );

      setFavorites((current) =>
        current.filter((id) => id !== storyId)
      );

      setReadingProgress((current) => {
        const updated = { ...current };
        delete updated[storyId];
        return updated;
      });
    } catch (error) {
      console.error("Remove story error:", error);
      alert("Could not remove story. Please try again.");
    } finally {
      setRemovingStory(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <header className="border-b border-white/10 bg-black/30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <Link href="/" className="text-xl font-black tracking-[0.18em]">
            KATHA<span className="text-orange-500">VERSE</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-4 text-sm text-gray-300">
            <Link href="/" className="transition hover:text-orange-400">
              Home
            </Link>
            <Link href="/explore" className="transition hover:text-orange-400">
              Explore
            </Link>
            <Link href="/library" className="font-bold text-orange-400">
              My Library
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-12 md:py-16">
        <div className="mb-10">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.35em] text-orange-400">
            Your personal collection
          </p>

          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
            My Library<span className="text-orange-500">.</span>
          </h1>

          <p className="mt-4 max-w-2xl leading-7 text-gray-400">
            Keep your favourite manga, manhwa and single stories close.
            Choose a story to view its details or start reading.
          </p>
        </div>

        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-sm text-gray-400">Available stories</p>
            <p className="mt-2 text-3xl font-black">{stories.length}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-sm text-gray-400">Manga</p>
            <p className="mt-2 text-3xl font-black">
              {stories.filter((story) => story.type === "Manga").length}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-sm text-gray-400">Your favourites</p>
            <p className="mt-2 text-3xl font-black">{favorites.length}</p>
          </div>
        </div>

        {!loading && continueReadingStories.length > 0 && (
          <section className="mb-12">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
                Pick up where you left off
              </p>
              <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                Continue Reading<span className="text-orange-500">.</span>
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {continueReadingStories.map((story) => {
                const progress = readingProgress[story.id];

                return (
                  <article
                    key={story.id}
                    className="flex flex-col justify-between gap-5 rounded-2xl border border-orange-500/20 bg-[#111114] p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                        {story.type}
                      </span>

                      <h3 className="mt-2 text-xl font-black">
                        {story.title}
                      </h3>

                      <p className="mt-2 text-sm text-gray-400">
                        {getProgressLabel(story)} {" · "} Page {progress.page}
                      </p>
                    </div>

                    <Link
                      href={getResumeLink(story)}
                      className="shrink-0 rounded-xl bg-orange-500 px-5 py-3 text-center text-sm font-extrabold text-black transition hover:bg-orange-400"
                    >
                      Continue Reading →
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                  filter === item
                    ? "bg-orange-500 text-black"
                    : "border border-white/10 bg-white/[0.03] text-gray-300 hover:border-orange-500/50"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <label className="block w-full lg:max-w-sm">
            <span className="sr-only">Search library</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by title or genre..."
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-orange-500"
            />
          </label>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 px-6 py-16 text-center">
            <p className="text-lg font-bold">Loading your library...</p>
            <p className="mt-2 text-sm text-gray-400">
              Fetching your saved stories.
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-500/30 px-6 py-16 text-center">
            <p className="text-xl font-bold">Unable to load library</p>
            <p className="mt-2 text-sm text-gray-400">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Try Again
            </button>
          </div>
        ) : !isSignedIn ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <p className="text-xl font-bold">Sign in to view your library</p>
            <p className="mt-2 text-sm text-gray-400">
              Your saved stories will appear here after you sign in.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Sign In
            </Link>
          </div>
        ) : !savedStoryIds.length ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <p className="text-xl font-bold">Your library is empty</p>
            <p className="mt-2 text-sm text-gray-400">
              Explore stories and add them to your library.
            </p>
            <Link
              href="/explore"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Explore Stories
            </Link>
          </div>
        ) : !stories.length ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <p className="text-xl font-bold">Saved stories unavailable</p>
            <p className="mt-2 text-sm text-gray-400">
              These stories may have been unpublished or removed by their creators.
            </p>
          </div>
        ) : filteredStories.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {filteredStories.map((story) => {
              const isFavorite = favorites.includes(story.id);
              const progress = readingProgress[story.id];

              return (
                <article
                  key={story.id}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#111114] transition duration-300 hover:-translate-y-1 hover:border-orange-500/40"
                >
                  <Link
                    href={`/series/${story.id}`}
                    aria-label={`View ${story.title} details`}
                    className="relative flex h-56 items-end overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-800 to-orange-950 p-5"
                  >
                    {story.coverUrl && (
                      <img
                        src={story.coverUrl}
                        alt={`${story.title} cover`}
                        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                    <div className="relative">
                      <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs font-semibold">
                        {story.type}
                      </span>

                      <h2 className="mt-3 text-2xl font-black leading-tight">
                        {story.title}
                      </h2>
                    </div>
                  </Link>

                  <div className="p-5">
                    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-orange-500/10 px-3 py-1 font-semibold text-orange-300">
                        {story.genre}
                      </span>

                      <span className="rounded-full bg-white/[0.06] px-3 py-1 text-gray-400">
                        {story.status}
                      </span>
                    </div>

                    <p className="min-h-[4.5rem] text-sm leading-6 text-gray-400">
                      {story.description}
                    </p>

                    <div className="mt-5 flex items-center gap-3">
                      <Link
                        href={getResumeLink(story)}
                        className="flex-1 rounded-xl bg-orange-500 px-3 py-3 text-center text-sm font-extrabold text-black transition hover:bg-orange-400"
                      >
                        {progress ? "Continue Reading" : "Read Now"}
                      </Link>

                      <button
                        type="button"
                        onClick={() => toggleFavorite(story.id)}
                        disabled={updatingFavorite !== null}
                        aria-label={
                          isFavorite
                            ? `Remove ${story.title} from favourites`
                            : `Add ${story.title} to favourites`
                        }
                        aria-pressed={isFavorite}
                        className={`rounded-xl border px-4 py-3 text-lg transition disabled:cursor-wait disabled:opacity-60 ${
                          isFavorite
                            ? "border-pink-500/40 bg-pink-500/10 text-pink-400"
                            : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-pink-500/40 hover:text-pink-400"
                        }`}
                      >
                        {isFavorite ? "♥" : "♡"}
                      </button>
                    </div>

                    {progress && (
                      <p className="mt-3 text-sm text-orange-400">
                        Last Read: Page {progress.page}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemoveStory(story.id)}
                      disabled={removingStory === story.id}
                      className="mt-3 w-full rounded-xl border border-red-500/40 px-4 py-3 text-sm font-bold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {removingStory === story.id
                        ? "Removing..."
                        : "Remove from Library"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <p className="text-xl font-bold">No stories found</p>
            <p className="mt-2 text-sm text-gray-400">
              Try another search or choose a different filter.
            </p>

            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("All");
              }}
              className="mt-5 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      <footer className="border-t border-white/10 px-5 py-7 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} KATHAVERSE. Stories beyond boundaries.
      </footer>
    </main>
  );
}
