 
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import CommentsSection from "../CommentsSection";

type Story = {
  id: string;
  title: string;
  genre: string | null;
  story_type: string;
  description: string | null;
  status: string;
  slug: string;
  cover_url: string | null;
};

function MessagePage({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-white">
      <h1 className="text-3xl font-black">{title}</h1>

      <p className="mt-3 text-center text-gray-400">{message}</p>

      <Link
        href="/explore"
        className="mt-6 rounded-full bg-orange-500 px-6 py-3 font-bold text-black"
      >
        Explore Stories
      </Link>
    </main>
  );
}

export default async function SeriesDetailsPage({
  params,
}: {
  params: Promise<{ seriesId: string }>;
}) {
  const { seriesId } = await params;

  const { data: story, error } = await supabase
    .from("creator_series")
    .select(
      "id, title, genre, story_type, description, status, slug, cover_url"
    )
    .eq("slug", seriesId)
    .eq("status", "Published")
    .maybeSingle<Story>();

  if (error) {
    console.error("Story details error:", error);

    return (
      <MessagePage
        title="Unable to Load Story"
        message="Something went wrong while loading this story. Please try again later."
      />
    );
  }

  if (!story) {
    return (
      <MessagePage
        title="Story Not Found"
        message="The story you are looking for is unavailable."
      />
    );
  }

  const { count, error: chapterError } = await supabase
    .from("creator_chapters")
    .select("id", { count: "exact", head: true })
    .eq("series_id", story.id)
    .eq("status", "Published");

  if (chapterError) {
    console.error("Chapter count error:", chapterError);
  }

  const genre = story.genre || "General";
  const type = story.story_type || "Manga";
  const chapters = count ?? 0;

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-black">
            KATHA<span className="text-orange-500">VERSE</span>
          </Link>

          <Link
            href="/explore"
            className="text-sm font-semibold text-gray-300 transition hover:text-orange-400"
          >
            ← Explore Stories
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[340px_1fr] lg:items-center">
          <div
            className="relative flex min-h-[440px] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-orange-500 via-red-950 to-neutral-950 bg-cover bg-center p-7 shadow-2xl shadow-orange-950/20"
            style={
              story.cover_url
                ? { backgroundImage: `url("${story.cover_url}")` }
                : undefined
            }
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/30" />

            <div className="relative">
              <span className="rounded-full border border-white/30 bg-black/30 px-4 py-2 text-xs font-bold uppercase tracking-widest">
                {type}
              </span>
            </div>

            <div className="relative">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.3em] text-orange-200">
                KATHAVERSE ORIGINAL
              </p>

              <h2 className="text-4xl font-black leading-tight">
                {story.title}
              </h2>

              <p className="mt-3 text-sm text-gray-200">{genre}</p>
            </div>
          </div>

          <div className="py-4">
            <div className="flex flex-wrap gap-3">
              <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-sm font-semibold text-orange-300">
                {genre}
              </span>

              <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-300">
                {type}
              </span>

              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
                Published
              </span>
            </div>

            <h1 className="mt-6 text-4xl font-black leading-tight sm:text-6xl">
              {story.title}
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-8 text-gray-400 sm:text-lg">
              {story.description || "No description available yet."}
            </p>

            <div className="mt-8 grid max-w-lg grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="text-sm text-gray-500">Published Chapters</p>
                <p className="mt-2 text-2xl font-black">{chapters}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="text-sm text-gray-500">Format</p>
                <p className="mt-2 text-2xl font-black">{type}</p>
              </div>
            </div>

            <div className="mt-9 flex flex-wrap gap-4">
              {chapters > 0 ? (
                <Link
                  href={`/reader/${story.slug}`}
                  className="rounded-full bg-orange-500 px-8 py-4 font-bold text-black transition hover:bg-orange-400"
                >
                  Start Reading →
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-full bg-neutral-700 px-8 py-4 font-bold text-gray-400">
                  Chapters Coming Soon
                </span>
              )}

              <Link
                href="/explore"
                className="rounded-full border border-white/15 px-8 py-4 font-semibold transition hover:border-orange-400"
              >
                Browse More
              </Link>
            </div>

            <div className="mt-10 border-t border-white/10 pt-6">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-gray-500">
                Created By
              </p>
              <p className="mt-2 font-semibold">KATHAVERSE Creator</p>
            </div>
          </div>
        </div>
      </section>

      {/* Comments, Replies and Likes */}
      <CommentsSection seriesId={story.id} />

      <footer className="border-t border-white/10 px-6 py-6 text-center text-sm text-gray-500">
        © 2026 KATHAVERSE. Stories beyond imagination.
      </footer>
    </main>
  );
}
