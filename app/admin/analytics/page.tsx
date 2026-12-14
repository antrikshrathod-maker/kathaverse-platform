 
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  UserRound,
  BookOpen,
  Layers,
  Loader2,
  AlertCircle,
  RefreshCw,
  BarChart3,
  FileText,
  CheckCircle,
  Clock,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

type AnalyticsData = {
  totalUsers: number;
  totalCreators: number;
  totalStories: number;
  totalChapters: number;
  publishedStories: number;
  draftStories: number;
  activeCreators: number;
  suspendedCreators: number;
  recentStories: {
    id: string;
    title: string;
    status: string;
    created_at: string;
  }[];
};

const initialData: AnalyticsData = {
  totalUsers: 0,
  totalCreators: 0,
  totalStories: 0,
  totalChapters: 0,
  publishedStories: 0,
  draftStories: 0,
  activeCreators: 0,
  suspendedCreators: 0,
  recentStories: [],
};

export default function AdminAnalyticsPage() {
  const router = useRouter();

  const [data, setData] = useState<AnalyticsData>(initialData);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const {
        data: { session },
        error: authError,
      } = await supabase.auth.getSession();

      if (authError || !session) {
        router.replace("/auth");
        return;
      }

      const response = await fetch("/api/admin/analytics", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        setError("You are not authorized to access analytics.");
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load analytics data."
        );
      }

      setData(result.analytics);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const stats = [
    {
      title: "Total Users",
      value: data.totalUsers,
      icon: Users,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
    },
    {
      title: "Total Creators",
      value: data.totalCreators,
      icon: UserRound,
      color: "text-purple-400",
      bg: "bg-purple-500/10",
    },
    {
      title: "Total Stories",
      value: data.totalStories,
      icon: BookOpen,
      color: "text-green-400",
      bg: "bg-green-500/10",
    },
    {
      title: "Total Chapters",
      value: data.totalChapters,
      icon: Layers,
      color: "text-orange-400",
      bg: "bg-orange-500/10",
    },
  ];

  const storyTotal = data.publishedStories + data.draftStories;

  const publishedPercent =
    storyTotal > 0
      ? (data.publishedStories / storyTotal) * 100
      : 0;

  const draftPercent =
    storyTotal > 0
      ? (data.draftStories / storyTotal) * 100
      : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        <Loader2 className="animate-spin mr-3" size={24} />
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}

        <div className="flex items-center justify-between flex-wrap gap-4 mb-8">
          <div>
            <button
              onClick={() => router.push("/admin")}
              className="flex items-center gap-2 text-gray-400 hover:text-white mb-5"
            >
              <ArrowLeft size={18} />
              Back to Dashboard
            </button>

            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-500/10">
                <BarChart3 className="text-blue-400" size={28} />
              </div>

              <div>
                <h1 className="text-3xl font-bold">
                  Admin Analytics
                </h1>
                <p className="text-gray-400 mt-1">
                  Overview of KATHAVERSE platform activity.
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={() => loadAnalytics(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 disabled:opacity-50 transition"
          >
            <RefreshCw
              size={17}
              className={refreshing ? "animate-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {/* Error */}

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-3">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* Main Statistics */}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="bg-gray-900 border border-gray-800 rounded-2xl p-6"
              >
                <div className="flex items-center justify-between mb-5">
                  <p className="text-gray-400 text-sm">
                    {stat.title}
                  </p>

                  <div className={`p-3 rounded-xl ${stat.bg}`}>
                    <Icon className={stat.color} size={22} />
                  </div>
                </div>

                <h2 className="text-3xl font-bold">
                  {stat.value.toLocaleString()}
                </h2>
              </div>
            );
          })}
        </div>

        {/* Story Analytics */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">

          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <FileText className="text-blue-400" size={22} />
              <h2 className="text-xl font-semibold">
                Story Distribution
              </h2>
            </div>

            <div className="flex items-center justify-between mb-3">
              <span className="text-gray-400 text-sm">
                Published Stories
              </span>
              <span className="font-semibold text-green-400">
                {data.publishedStories}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-gray-800 overflow-hidden mb-6">
              <div
                className="h-full bg-green-500 rounded-full"
                style={{ width: `${publishedPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between mb-3">
              <span className="text-gray-400 text-sm">
                Draft Stories
              </span>
              <span className="font-semibold text-yellow-400">
                {data.draftStories}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-gray-800 overflow-hidden">
              <div
                className="h-full bg-yellow-500 rounded-full"
                style={{ width: `${draftPercent}%` }}
              />
            </div>

            <p className="text-xs text-gray-500 mt-5">
              Based on the published and draft status counts.
            </p>
          </section>

          {/* Creator Analytics */}

          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <UserRound className="text-purple-400" size={22} />
              <h2 className="text-xl font-semibold">
                Creator Accounts
              </h2>
            </div>

            <div className="flex items-center justify-between p-4 bg-gray-800/70 rounded-xl mb-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="text-green-400" size={22} />
                <span className="text-gray-300">
                  Active Creators
                </span>
              </div>

              <span className="text-xl font-bold text-green-400">
                {data.activeCreators}
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-gray-800/70 rounded-xl">
              <div className="flex items-center gap-3">
                <Clock className="text-red-400" size={22} />
                <span className="text-gray-300">
                  Suspended Creators
                </span>
              </div>

              <span className="text-xl font-bold text-red-400">
                {data.suspendedCreators}
              </span>
            </div>
          </section>
        </div>

        {/* Recent Stories */}

        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <BookOpen className="text-green-400" size={22} />
            <h2 className="text-xl font-semibold">
              Recent Stories
            </h2>
          </div>

          {data.recentStories.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              No stories found.
            </div>
          ) : (
            <div className="space-y-3">
              {data.recentStories.map((story) => (
                <div
                  key={story.id}
                  className="flex items-center justify-between gap-4 p-4 bg-gray-800/60 rounded-xl"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      {story.title}
                    </p>

                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(story.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <span
                    className={`text-xs px-3 py-1 rounded-full capitalize shrink-0 ${
                      story.status === "published"
                        ? "bg-green-500/10 text-green-400"
                        : "bg-yellow-500/10 text-yellow-400"
                    }`}
                  >
                    {story.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="text-center text-gray-600 text-sm mt-8">
          KATHAVERSE Admin Analytics
        </p>
      </div>
    </div>
  );
}
