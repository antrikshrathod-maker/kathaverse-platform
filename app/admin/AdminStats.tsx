 
"use client";

import { useEffect, useState } from "react";
import {
  UserCheck,
  BookOpen,
  Layers,
  Loader2,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

type Stats = {
  library: number;
  creators: number;
  stories: number;
  chapters: number;
};

export default function AdminStats() {
  const [stats, setStats] = useState<Stats>({
    library: 0,
    creators: 0,
    stories: 0,
    chapters: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadStats() {
      try {
        setLoading(true);
        setError("");

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          throw new Error("Please login again to continue.");
        }

        const response = await fetch("/api/admin/stats", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        });

        const responseText = await response.text();

        let result: {
          success?: boolean;
          stats?: Stats;
          error?: string;
        };

        try {
          result = JSON.parse(responseText);
        } catch {
          throw new Error(
            `API returned HTML instead of JSON. HTTP ${response.status}. Check the API route and terminal error.`
          );
        }

        if (!response.ok) {
          throw new Error(
            result.error || `Request failed. HTTP ${response.status}`
          );
        }

        if (!result.stats) {
          throw new Error("Statistics data is missing from API response.");
        }

        if (isMounted) {
          setStats(result.stats);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load statistics."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadStats();

    return () => {
      isMounted = false;
    };
  }, []);

  const cards = [
    {
      title: "Library Entries",
      value: stats.library,
      icon: BookOpen,
    },
    {
      title: "Creators",
      value: stats.creators,
      icon: UserCheck,
    },
    {
      title: "Stories",
      value: stats.stories,
      icon: BookOpen,
    },
    {
      title: "Chapters",
      value: stats.chapters,
      icon: Layers,
    },
  ];

  return (
    <section>
      <div className="mb-5">
        <h2 className="text-xl font-bold">Platform Statistics</h2>
        <p className="text-sm text-gray-400 mt-1">
          Live counts from your KATHAVERSE database
        </p>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-400">{error}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-2xl border border-white/10 bg-[#151521] p-6"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-400">{card.title}</p>
                <Icon size={21} className="text-purple-300" />
              </div>

              <div className="mt-5 text-3xl font-bold">
                {loading ? (
                  <Loader2 className="animate-spin" size={25} />
                ) : (
                  card.value.toLocaleString()
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
