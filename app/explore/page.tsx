 
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import GenreEmblem from "../components/GenreEmblem";

type Genre =
  | "Action"
  | "Adventure"
  | "Fantasy"
  | "Romance"
  | "Mystery"
  | "Thriller"
  | "Horror"
  | "Comedy"
  | "Drama"
  | "Sci-Fi"
  | "Supernatural"
  | "Psychological"
  | "Slice of Life"
  | "Sports"
  | "Historical"
  | "Martial Arts"
  | "Isekai"
  | "Survival";

type StoryType = "Manga" | "Manhwa" | "Single";
type ReadingType = "All Stories" | StoryType;

type Story = {
  id: string;
  slug: string;
  title: string;
  genre: string;
  type: StoryType;
  description: string;
  coverUrl: string | null;
};

const readingTypes: ReadingType[] = [
  "All Stories",
  "Manga",
  "Manhwa",
  "Single",
];

const genres: Genre[] = [
  "Action",
  "Adventure",
  "Fantasy",
  "Romance",
  "Mystery",
  "Thriller",
  "Horror",
  "Comedy",
  "Drama",
  "Sci-Fi",
  "Supernatural",
  "Psychological",
  "Slice of Life",
  "Sports",
  "Historical",
  "Martial Arts",
  "Isekai",
  "Survival",
];

export default function ExplorePage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [activeStoryType, setActiveStoryType] =
    useState<ReadingType | null>(null);
  const [activeGenre, setActiveGenre] = useState<Genre | null>(null);

  const [savedStories, setSavedStories] = useState<string[]>([]);
  const [savingStory, setSavingStory] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadExploreData() {
      setLoading(true);
      setErrorMessage("");

      try {
        const { data, error } = await supabase
          .from("creator_series")
          .select(
            "id, title, slug, story_type, genre, description, cover_url, status"
          )
          .eq("status", "Published")
          .order("created_at", { ascending: false });

        if (error) throw error;

        const publishedStories: Story[] = (data ?? [])
          .filter(
            (item) =>
              typeof item.slug === "string" &&
              item.slug.trim().length > 0 &&
              ["Manga", "Manhwa", "Single"].includes(item.story_type)
          )
          .map((item) => ({
            id: item.id,
            slug: item.slug as string,
            title: item.title,
            genre: item.genre || "General",
            type: item.story_type as StoryType,
            description: item.description || "",
            coverUrl: item.cover_url,
          }));

        if (!isMounted) return;

        setStories(publishedStories);

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!isMounted) return;

        if (userError || !user) {
          setSavedStories([]);
          return;
        }

        const { data: libraryData, error: libraryError } = await supabase
          .from("user_library")
          .select("series_id")
          .eq("user_id", user.id);

        if (libraryError) {
          console.error("Library loading error:", libraryError.message);
          return;
        }

        if (isMounted) {
          setSavedStories(
            (libraryData ?? []).map((item) => item.series_id)
          );
        }
      } catch (error) {
        console.error("Explore loading error:", error);

        if (isMounted) {
          setErrorMessage(
            "Unable to load stories right now. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadExploreData();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredStories = stories.filter((story) => {
    const matchesType =
      !activeStoryType ||
      activeStoryType === "All Stories" ||
      story.type === activeStoryType;

    const matchesGenre =
      !activeGenre || story.genre === activeGenre;

    return matchesType && matchesGenre;
  });

  const handleSaveStory = async (story: Story) => {
    if (savedStories.includes(story.slug) || savingStory) return;

    setSavingStory(story.slug);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        alert("Please sign in to save stories.");
        window.location.href = "/auth";
        return;
      }

      const { error } = await supabase.from("user_library").upsert(
        {
          user_id: user.id,
          series_id: story.slug,
          series_title: story.title,
          cover_url: story.coverUrl,
        },
        {
          onConflict: "user_id,series_id",
          ignoreDuplicates: true,
        }
      );

      if (error) {
        console.error("Library save error:", error.message);
        alert("Could not save story. Please try again.");
        return;
      }

      setSavedStories((current) =>
        current.includes(story.slug)
          ? current
          : [...current, story.slug]
      );

      alert(`${story.title} added to your library!`);
    } catch (error) {
      console.error("Unexpected library error:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setSavingStory(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      {/* Header */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="text-3xl font-black tracking-tight">
            KATHA<span className="text-orange-500">VERSE</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-3">
            <Link
              href="/library"
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-semibold transition hover:border-orange-500"
            >
              My Library
            </Link>

            <Link
              href="/auth"
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-semibold transition hover:bg-white/10"
            >
              Sign In
            </Link>

            <Link
              href="/auth"
              className="rounded-full bg-orange-500 px-5 py-2 text-sm font-semibold text-black transition hover:bg-orange-400"
            >
              Sign Up
            </Link>
          </nav>
        </div>
      </header>

      {/* Explore Content */}
      <section className="mx-auto max-w-7xl px-6 py-12">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.3em] text-emerald-400">
          Discover Your Next World
        </p>

        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
          Explore Stories
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-7 text-gray-400 sm:text-lg">
          Discover manga, manhwa and extraordinary worlds waiting for you.
        </p>

        {/* Reading Type */}
        <h2 className="mt-10 text-xl font-bold">
          Choose Your Reading Type
        </h2>

        <div className="mt-5 flex flex-wrap gap-3">
          {readingTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setActiveStoryType(type);
                setActiveGenre(null);
              }}
              className={`rounded-full border px-6 py-3 text-sm font-semibold transition ${
                activeStoryType === type
                  ? "border-orange-500 bg-orange-500 text-black"
                  : "border-white/15 bg-white/[0.03] text-gray-200 hover:border-orange-500/70 hover:text-orange-400"
              }`}
            >
              {type === "Single" ? "Single Mode" : type}
            </button>
          ))}
        </div>

        {/* Genre */}
        {activeStoryType && (
          <>
            <h2 className="mt-10 text-xl font-bold">
              Choose Genre
            </h2>

            <div className="mt-5 flex flex-wrap gap-3">
              {genres.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() =>
                    setActiveGenre((current) =>
                      current === genre ? null : genre
                    )
                  }
                  className={`rounded-full border px-5 py-3 text-sm font-semibold transition ${
                    activeGenre === genre
                      ? "border-orange-500 bg-orange-500 text-black"
                      : "border-white/15 bg-white/[0.03] text-gray-200 hover:border-orange-500/70 hover:text-orange-400"
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>

            <p className="mt-4 text-sm text-gray-500">
              {activeGenre
                ? `Selected genre: ${activeGenre}. Click it again to clear the filter.`
                : "Showing stories from all genres."}
            </p>
          </>
        )}

        {/* Loading */}
        {loading && (
          <div className="mt-10 rounded-2xl border border-white/10 px-6 py-16 text-center">
            <p className="text-lg font-bold">Loading stories...</p>
            <p className="mt-2 text-sm text-gray-400">
              Discovering published stories.
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && errorMessage && (
          <div className="mt-10 rounded-2xl border border-red-500/30 bg-red-500/5 px-6 py-10 text-center">
            <p className="font-bold text-red-400">{errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Story Count */}
        {!loading &&
          !errorMessage &&
          activeStoryType && (
            <p className="mt-8 text-sm text-gray-400">
              Showing {filteredStories.length}{" "}
              {filteredStories.length === 1 ? "story" : "stories"}
            </p>
          )}

        {/* Story Cards */}
        {!loading &&
          !errorMessage &&
          activeStoryType &&
          filteredStories.length > 0 && (
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredStories.map((story) => (
                <div
                  key={story.id}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition duration-300 hover:-translate-y-1 hover:border-orange-500/60 hover:bg-white/[0.06]"
                >
                  <Link href={`/series/${story.slug}`}>
                    {/* Cover and Genre Emblem */}
                    <div className="relative flex h-48 items-end justify-center overflow-hidden bg-gradient-to-br from-orange-500 via-red-950 to-emerald-900">
                      {story.coverUrl && (
                        <img
                          src={story.coverUrl}
                          alt={`${story.title} cover`}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      )}

                      <div
                        className={`absolute inset-0 ${
                          story.coverUrl ? "bg-black/35" : "bg-black/10"
                        } transition duration-300 group-hover:bg-black/10`}
                      />

                      {!story.coverUrl && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <GenreEmblem
                            genre={story.genre as Genre}
                            size="md"
                          />
                        </div>
                      )}

                      <span className="relative z-10 mr-auto px-4 pb-4 text-xs font-bold uppercase tracking-[0.25em] text-orange-100">
                        {story.type === "Single"
                          ? "Single Mode"
                          : story.type}
                      </span>
                    </div>

                    {/* Story Information */}
                    <div className="p-5">
                      <p className="text-sm font-medium text-emerald-400">
                        {story.genre}
                      </p>

                      <h2 className="mt-2 text-xl font-bold transition group-hover:text-orange-400">
                        {story.title}
                      </h2>

                      <p className="mt-2 text-sm leading-6 text-gray-400">
                        {story.description}
                      </p>

                      <p className="mt-4 text-sm font-semibold text-orange-400">
                        View Details →
                      </p>
                    </div>
                  </Link>

                  {/* Add to Library */}
                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => handleSaveStory(story)}
                      disabled={
                        savingStory === story.slug ||
                        savedStories.includes(story.slug) ||
                        savingStory !== null
                      }
                      className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-black hover:bg-orange-400 disabled:opacity-60"
                    >
                      {savingStory === story.slug
                        ? "Saving..."
                        : savedStories.includes(story.slug)
                          ? "✓ Saved to Library"
                          : "+ Add to Library"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* Empty State */}
        {!loading &&
          !errorMessage &&
          activeStoryType &&
          filteredStories.length === 0 && (
            <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
              <h3 className="text-xl font-bold">
                No Stories Available Yet
              </h3>

              <p className="mt-3 text-gray-400">
                We will add more{" "}
                {activeGenre
                  ? `${activeGenre} `
                  : ""}
                {activeStoryType === "All Stories"
                  ? "stories"
                  : activeStoryType === "Single"
                    ? "Single Mode stories"
                    : `${activeStoryType} stories`}{" "}
                soon.
              </p>
            </div>
          )}

        {!activeStoryType && !loading && !errorMessage && (
          <p className="mt-10 text-center text-gray-500">
            Select a reading type to explore stories.
          </p>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-6 text-center text-sm text-gray-500">
        © 2026 KATHAVERSE. Stories beyond imagination.
      </footer>
    </main>
  );
}
