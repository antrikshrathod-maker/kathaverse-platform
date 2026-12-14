
"use client";

import MangaFlipBook from "../components/MangaFlipBook";

export default function FlipBookTestPage() {
  const testPages = [
    "/manga/page-1.jpg.png",
    "/manga/page-1.jpg.png",
    "/manga/page-1.jpg.png",
    "/manga/page-1.jpg.png",
  ];

  return (
    <main className="min-h-screen bg-[#09090b] px-4 py-8 text-white">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-3 text-center text-3xl font-black">
          KATHAVERSE FlipBook Test
        </h1>

        <p className="mb-8 text-center text-sm text-gray-400">
          Drag the page corner or use keyboard arrows to turn pages.
        </p>

        <MangaFlipBook
          title="KATHAVERSE Demo"
          pages={testPages}
          direction="rtl"
        />
      </div>
    </main>
  );
}
