 
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef } from "react";

import HTMLFlipBook, {
  type BookSnapshot,
} from "@gullabs/react-flipbook";

type MangaFlipBookProps = {
  title: string;
  pages: string[];
  coverSrc?: string;
  direction?: "ltr" | "rtl";
  onPageChange?: (page: number) => void;
  goToPage?: number | null;
};

export default function MangaFlipBook({
  title,
  pages,
  coverSrc = "/manga/page-1.jpg.png",
  direction = "rtl",
  onPageChange,
  goToPage = null,
}: MangaFlipBookProps) {
  const flipBookRef = useRef<ComponentRef<typeof HTMLFlipBook>>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [isReady, setIsReady] = useState(false);

  function syncPage(snapshot: BookSnapshot) {
    if (pages.length === 0) return;

    const safePage = Math.min(
      Math.max(1, snapshot.page),
      pages.length
    );

    setCurrentPage(safePage);
    onPageChange?.(safePage);
  }

  // BOOK READY

  function handleBookLoaded(snapshot: BookSnapshot) {
    setIsReady(true);
    syncPage(snapshot);
  }

  // GO TO REQUESTED PAGE

  useEffect(() => {
    if (!isReady || goToPage === null || goToPage === undefined) {
      return;
    }

    if (pages.length === 0) return;

    const safePage = Math.min(
      Math.max(1, goToPage),
      pages.length
    );

    // Front cover index = 0
    // Actual first page index = 1
    flipBookRef.current?.flipToPage(safePage);
  }, [goToPage, pages.length, isReady]);

  // RESET WHEN CHAPTER PAGES CHANGE

  useEffect(() => {
    setCurrentPage(1);
    setIsReady(false);
  }, [pages]);

  // BOOK PAGES

  const bookPages = useMemo(
    () => [
      // FRONT COVER
      <div key="front-cover">
        <div className="flex h-full w-full items-center justify-center overflow-hidden bg-black">
          <img
            src={coverSrc}
            alt={`${title} Cover`}
            draggable={false}
            className="h-full w-full select-none object-contain"
          />
        </div>
      </div>,

      // INTERIOR PAGES
      ...pages.map((src, index) => (
        <div key={`${src}-${index}`}>
          <div className="flex h-full w-full items-center justify-center overflow-hidden bg-white">
            <img
              src={src}
              alt={`${title} - Page ${index + 1}`}
              draggable={false}
              className="h-full w-full select-none object-contain"
            />
          </div>
        </div>
      )),

      // BACK COVER
      <div key="back-cover">
        <div className="flex h-full w-full items-center justify-center overflow-hidden bg-[#171719]">
          <span className="text-sm tracking-[0.3em] text-gray-500">
            {title}
          </span>
        </div>
      </div>,
    ],
    [pages, title, coverSrc]
  );

  if (pages.length === 0) {
    return (
      <div className="rounded-xl bg-[#171719] p-8 text-center text-gray-400">
        No pages available.
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden">
      <div className="flex w-full justify-center">
        <div className="w-full max-w-[720px]">
          <HTMLFlipBook
            ref={flipBookRef}
            width={360}
            height={520}
            hardCovers={true}
            pageBackground="#ffffff"
            flippingTime={850}
            drawShadow={true}
            maxShadowOpacity={0.6}
            readingDirection={direction}
            controls="none"
            useKeyboard={true}
            onLoaded={handleBookLoaded}
            onPageChange={syncPage}
            className="mx-auto"
          >
            {bookPages}
          </HTMLFlipBook>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center text-sm text-gray-300">
        Page {currentPage} / {pages.length}
      </div>
    </div>
  );
}
