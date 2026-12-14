
"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/app/lib/supabase";
import {
  AlertTriangle,
  RefreshCw,
  Search,
  ShieldCheck,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
} from "lucide-react";

type Report = {
  id: string;
  reporter_id: string;
  series_id: string | null;
  chapter_id: string | null;
  reason: string;
  description: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  creator_series: {
    id: string;
    title: string;
    story_type: string;
    cover_url: string | null;
  } | null;
  creator_chapters: {
    id: string;
    title: string | null;
    chapter_number: number | null;
  } | null;
};

const statuses = ["pending", "reviewing", "resolved", "rejected"];

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<Report | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      const token = sessionData.session?.access_token;

      if (sessionError || !token) {
        setMessage("Please log in again to access reports.");
        setReports([]);
        return;
      }

      const response = await fetch("/api/admin/reports", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to fetch reports.");
      }

      setReports(result.reports || []);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const updateStatus = async (
    report: Report,
    newStatus: string
  ) => {
    setSaving(true);
    setMessage("");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: report.id,
          status: newStatus,
          admin_notes: notes,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Status update failed.");
      }

      setMessage("Report updated successfully.");
      setSelected(null);
      setNotes("");
      await fetchReports();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Update failed."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredReports = reports.filter((report) => {
    const matchesStatus =
      filter === "all" || report.status === filter;

    const storyTitle = report.creator_series?.title || "";
    const chapterTitle = report.creator_chapters?.title || "";
    const query = search.toLowerCase();

    const matchesSearch =
      storyTitle.toLowerCase().includes(query) ||
      chapterTitle.toLowerCase().includes(query) ||
      report.reason.toLowerCase().includes(query) ||
      report.reporter_id.toLowerCase().includes(query);

    return matchesStatus && matchesSearch;
  });

  const count = (status: string) =>
    reports.filter((report) => report.status === status).length;

  const statusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "reviewing":
        return "bg-blue-100 text-blue-800";
      case "resolved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-8 w-8 text-indigo-600" />
              <h1 className="text-2xl font-bold md:text-3xl">
                Content Moderation
              </h1>
            </div>
            <p className="mt-2 text-sm text-gray-500">
              Review and manage reported stories and chapters.
            </p>
          </div>

          <button
            onClick={fetchReports}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium hover:bg-gray-100 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
            {message}
          </div>
        )}

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Reports"
            value={reports.length}
            icon={<AlertTriangle className="h-6 w-6" />}
          />
          <StatCard
            title="Pending"
            value={count("pending")}
            icon={<Clock className="h-6 w-6" />}
          />
          <StatCard
            title="Resolved"
            value={count("resolved")}
            icon={<CheckCircle className="h-6 w-6" />}
          />
          <StatCard
            title="Rejected"
            value={count("rejected")}
            icon={<XCircle className="h-6 w-6" />}
          />
        </div>

        <div className="mb-5 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stories, chapters or reports..."
              className="w-full rounded-lg border bg-white py-2.5 pl-10 pr-4 outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border bg-white px-4 py-2.5 outline-none focus:border-indigo-500"
          >
            <option value="all">All Reports</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="border-b p-5">
            <h2 className="font-semibold">Reported Content</h2>
            <p className="mt-1 text-sm text-gray-500">
              {filteredReports.length} report(s) found
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center text-gray-500">
              Loading reports...
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="p-12 text-center">
              <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-gray-300" />
              <p className="font-medium">No reports found</p>
              <p className="mt-1 text-sm text-gray-500">
                Reports will appear here when users submit them.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {filteredReports.map((report) => (
                <div
                  key={report.id}
                  className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
                >
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(report.status)}`}>
                        {report.status}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(report.created_at).toLocaleString()}
                      </span>
                    </div>

                    <h3 className="font-semibold">
                      {report.creator_series?.title ||
                        report.creator_chapters?.title ||
                        "Unknown content"}
                    </h3>

                    <p className="mt-1 text-sm text-gray-600">
                      Reason: {report.reason}
                    </p>

                    <p className="mt-1 break-all text-xs text-gray-400">
                      Reporter ID: {report.reporter_id}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      setSelected(report);
                      setNotes(report.admin_notes || "");
                    }}
                    className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    <Eye className="h-4 w-4" />
                    Review Report
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <div className="my-8 w-full max-w-xl rounded-xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-bold">Review Report</h2>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-lg px-3 py-1 text-xl text-gray-500 hover:bg-gray-100"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    Reported Story
                  </p>
                  <p className="mt-1 font-medium">
                    {selected.creator_series?.title || "Not available"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    Chapter
                  </p>
                  <p className="mt-1">
                    {selected.creator_chapters?.title ||
                      (selected.creator_chapters?.chapter_number != null
                        ? `Chapter ${selected.creator_chapters.chapter_number}`
                        : "Not specified")}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    Report Reason
                  </p>
                  <p className="mt-1">{selected.reason}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-gray-400">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                    {selected.description || "No additional description."}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Admin Notes
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Write review notes..."
                    className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">
                    Update Report Status
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {statuses.map((status) => (
                      <button
                        key={status}
                        disabled={saving}
                        onClick={() => updateStatus(selected, status)}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize hover:bg-gray-100 disabled:opacity-50 ${
                          selected.status === status
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                            : "border-gray-200"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {saving && (
                  <p className="text-sm text-gray-500">
                    Saving changes...
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <span className="text-indigo-600">{icon}</span>
      </div>
      <p className="text-3xl font-bold">{value}</p>
    </div>
  );
}
