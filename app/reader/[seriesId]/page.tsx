 import { Suspense } from "react";
import ReaderClient from "./ReaderClient";

 

type ReaderPageProps = {
  params: Promise<{ seriesId: string }>;
};

export default async function StoryReaderPage({
  params,
}: ReaderPageProps) {
  const { seriesId } = await params;

  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#09090b] p-8 text-center text-white">
          Loading reader...
        </main>
      }
    >
      <ReaderClient seriesId={seriesId} />
    </Suspense>
  );
}