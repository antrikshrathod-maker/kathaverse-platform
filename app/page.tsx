 "use client";

import Link from "next/link";
import { BookOpen, Compass, Library, Search, Sparkles } from "lucide-react";

const featuredStories = [
  {
    title: "The Silent Kingdom",
    genre: "Fantasy · Manga",
    description: "A mysterious kingdom hides secrets that could change the world.",
    slug: "the-silent-kingdom",
    label: "Featured",
  },
  {
    title: "Moonlight Promise",
    genre: "Romance · Manhwa",
    description: "Two hearts meet under a moonlit sky.",
    slug: "moonlight-promise",
    label: "Romance",
  },
  {
    title: "Beyond the Stars",
    genre: "Adventure · Manga",
    description: "An unforgettable journey beyond the limits of imagination.",
    slug: "beyond-the-stars",
    label: "Adventure",
  },
  {
    title: "Crimson Destiny",
    genre: "Action · Manhwa",
    description: "A warrior must face the destiny written in blood.",
    slug: "crimson-destiny",
    label: "Action",
  },
];

const genres = [
  "Action",
  "Adventure",
  "Fantasy",
  "Romance",
  "Comedy",
  "Drama",
  "Horror",
  "Mystery",
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#09090b]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="text-2xl font-black tracking-tight">
            KATHA<span className="text-orange-500">VERSE</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-6 text-sm font-semibold text-gray-300">
            <Link href="/" className="text-orange-400">Home</Link>
            <Link href="/explore" className="hover:text-orange-400">Explore</Link>
            <Link href="/library" className="hover:text-orange-400">Library</Link>
          </nav>

          <Link
            href="/auth"
            className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-orange-400"
          >
            Sign In
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-gradient-to-r from-orange-950/40 via-[#09090b] to-[#09090b]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 md:grid-cols-2 md:py-32">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-sm text-orange-400">
              <Sparkles size={16} />
              Your Universe of Stories
            </div>

            <h1 className="text-5xl font-black leading-tight sm:text-6xl lg:text-7xl">
              STORIES
              <br />
              BEYOND
              <br />
              <span className="text-orange-500">IMAGINATION.</span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-gray-400">
              Discover amazing Manga and Manhwa stories.
              Explore new worlds, unforgettable characters
              and adventures beyond imagination.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                href="/explore"
                className="flex items-center gap-2 rounded-lg bg-orange-500 px-7 py-4 font-bold text-black transition hover:bg-orange-400"
              >
                <Compass size={19} />
                Explore Stories
              </Link>

              <Link
                href="/library"
                className="flex items-center gap-2 rounded-lg border border-white/20 px-7 py-4 font-bold hover:border-orange-500"
              >
                <Library size={19} />
                My Library
              </Link>
            </div>
          </div>

          <div className="flex min-h-[350px] items-center justify-center rounded-3xl border border-orange-500/20 bg-gradient-to-br from-orange-950/50 via-[#171719] to-black p-10 text-center">
            <div>
              <BookOpen className="mx-auto text-orange-500" size={65} />
              <p className="mt-6 text-sm font-bold uppercase tracking-[0.4em] text-orange-400">
                Welcome to
              </p>
              <h2 className="mt-3 text-4xl font-black">
                KATHAVERSE
              </h2>
              <p className="mt-3 text-gray-400">
                One platform. Endless stories.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-orange-400">
              Discover
            </p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">
              Featured Stories
            </h2>
            <p className="mt-3 text-gray-400">
              Explore stories selected for you.
            </p>
          </div>

          <Link
            href="/explore"
            className="font-semibold text-orange-400 hover:text-orange-300"
          >
            View All →
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredStories.map((story) => (
            <article
              key={story.slug}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#151517] transition hover:-translate-y-1 hover:border-orange-500/50"
            >
              <div className="flex h-52 items-center justify-center bg-gradient-to-br from-orange-950/60 via-[#29201c] to-[#101012]">
                <BookOpen
                  size={55}
                  className="text-orange-500 transition group-hover:scale-110"
                />
              </div>

              <div className="p-5">
                <span className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-bold text-orange-400">
                  {story.label}
                </span>

                <h3 className="mt-4 text-xl font-black">
                  {story.title}
                </h3>

                <p className="mt-2 text-xs font-semibold text-orange-400">
                  {story.genre}
                </p>

                <p className="mt-3 min-h-12 text-sm leading-6 text-gray-400">
                  {story.description}
                </p>

                <Link
                  href={`/series/${story.slug}`}
                  className="mt-5 block rounded-lg border border-white/15 py-3 text-center text-sm font-bold transition hover:border-orange-500 hover:bg-orange-500 hover:text-black"
                >
                  View Story →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#111113]">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-orange-400">
            Find Your Next Adventure
          </p>

          <h2 className="mt-3 text-3xl font-black sm:text-4xl">
            Browse by Genre
          </h2>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {genres.map((genre) => (
              <Link
                key={genre}
                href="/explore"
                className="rounded-xl border border-white/10 bg-[#1a1a1d] p-6 text-center font-bold transition hover:border-orange-500 hover:bg-orange-500/10 hover:text-orange-400"
              >
                {genre}
                <span className="mt-2 block text-xs font-normal text-gray-500">
                  Explore Stories →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="rounded-3xl border border-orange-500/20 bg-gradient-to-r from-orange-950/40 to-[#171719] px-8 py-14 text-center">
          <Search className="mx-auto text-orange-500" size={40} />
          <h2 className="mt-5 text-3xl font-black">
            Your Next Favourite Story Awaits.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-gray-400">
            Start exploring the world of Manga and Manhwa today.
          </p>
          <Link
            href="/explore"
            className="mt-8 inline-block rounded-lg bg-orange-500 px-8 py-4 font-bold text-black hover:bg-orange-400"
          >
            Start Exploring →
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-gray-500">
        <p className="font-black text-white">
          KATHA<span className="text-orange-500">VERSE</span>
        </p>
        <p className="mt-3">Stories beyond imagination.</p>
        <p className="mt-2">© 2026 KATHAVERSE. All rights reserved.</p>
      </footer>
    </main>
  );
}