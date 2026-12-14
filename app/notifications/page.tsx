
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

type Filter = "All" | "Unread" | "Read";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setIsSignedIn(false);
        setNotifications([]);
        return;
      }

      setIsSignedIn(true);

      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, type, link, is_read, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setNotifications((data ?? []) as Notification[]);
    } catch (error) {
      console.error("Notifications loading error:", error);
      setLoadError("Could not load notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filter === "Unread") {
      return notifications.filter((item) => !item.is_read);
    }

    if (filter === "Read") {
      return notifications.filter((item) => item.is_read);
    }

    return notifications;
  }, [notifications, filter]);

  async function markAsRead(id: string) {
    const notification = notifications.find((item) => item.id === id);

    if (!notification || notification.is_read || busyId) return;

    setBusyId(id);
    setActionError("");

    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id);

      if (error) throw error;

      setNotifications((current) =>
        current.map((item) =>
          item.id === id ? { ...item, is_read: true } : item
        )
      );
    } catch (error) {
      console.error("Mark notification error:", error);
      setActionError("Could not update notification. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0 || markingAll) return;

    setMarkingAll(true);
    setActionError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in first.");

      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (error) throw error;

      setNotifications((current) =>
        current.map((item) => ({ ...item, is_read: true }))
      );
    } catch (error) {
      console.error("Mark all error:", error);
      setActionError("Could not mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function deleteNotification(id: string) {
    if (busyId) return;

    setBusyId(id);
    setActionError("");

    try {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setNotifications((current) =>
        current.filter((item) => item.id !== id)
      );
    } catch (error) {
      console.error("Delete notification error:", error);
      setActionError("Could not delete notification. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteAllNotifications() {
    if (notifications.length === 0 || deletingAll) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete all your notifications?"
    );

    if (!confirmed) return;

    setDeletingAll(true);
    setActionError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in first.");

      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("user_id", user.id);

      if (error) throw error;

      setNotifications([]);
    } catch (error) {
      console.error("Delete all notifications error:", error);
      setActionError("Could not delete notifications. Please try again.");
    } finally {
      setDeletingAll(false);
    }
  }

  function getNotificationIcon(type: string) {
    switch (type.toLowerCase()) {
      case "chapter":
        return "📖";
      case "favorite":
        return "❤️";
      case "comment":
        return "💬";
      case "reply":
        return "↩️";
      case "creator":
        return "✍️";
      case "system":
        return "⚙️";
      default:
        return "🔔";
    }
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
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
            <Link href="/library" className="transition hover:text-orange-400">
              My Library
            </Link>
            <Link
              href="/profile"
              className="transition hover:text-orange-400"
            >
              Profile
            </Link>
            <Link
              href="/notifications"
              className="font-bold text-orange-400"
            >
              Notifications
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 py-12 md:py-16">
        <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.35em] text-orange-400">
              Stay updated
            </p>

            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              Notifications<span className="text-orange-500">.</span>
            </h1>

            <p className="mt-4 text-gray-400">
              All your KATHAVERSE updates in one place.
            </p>
          </div>

          <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 px-5 py-4">
            <p className="text-sm text-gray-400">Unread notifications</p>
            <p className="mt-1 text-3xl font-black text-orange-400">
              {unreadCount}
            </p>
          </div>
        </div>

        {!loading && isSignedIn && notifications.length > 0 && (
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0 || markingAll}
              className="rounded-xl border border-orange-500/40 px-4 py-3 text-sm font-bold text-orange-400 transition hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {markingAll ? "Updating..." : "Mark All as Read"}
            </button>

            <button
              type="button"
              onClick={deleteAllNotifications}
              disabled={deletingAll}
              className="rounded-xl border border-red-500/40 px-4 py-3 text-sm font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
            >
              {deletingAll ? "Deleting..." : "Delete All"}
            </button>
          </div>
        )}

        <div className="mb-6 flex flex-wrap gap-2">
          {(["All", "Unread", "Read"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                filter === item
                  ? "bg-orange-500 text-black"
                  : "border border-white/10 bg-white/[0.03] text-gray-300 hover:border-orange-500/50"
              }`}
            >
              {item}
              {item === "Unread" && unreadCount > 0
                ? ` (${unreadCount})`
                : ""}
            </button>
          ))}
        </div>

        {actionError && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {actionError}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-white/10 px-6 py-16 text-center">
            <p className="text-lg font-bold">Loading notifications...</p>
            <p className="mt-2 text-sm text-gray-400">
              Fetching your latest updates.
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-500/30 px-6 py-16 text-center">
            <p className="text-xl font-bold">Unable to load notifications</p>
            <p className="mt-2 text-sm text-gray-400">{loadError}</p>

            <button
              type="button"
              onClick={loadNotifications}
              className="mt-5 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              Try Again
            </button>
          </div>
        ) : !isSignedIn ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <div className="text-5xl">🔔</div>
            <p className="mt-5 text-xl font-bold">
              Sign in to view notifications
            </p>
            <p className="mt-2 text-sm text-gray-400">
              Your account notifications will appear here.
            </p>

            <Link
              href="/login"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              Sign In
            </Link>
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <div className="text-5xl">🔔</div>
            <p className="mt-5 text-xl font-bold">No notifications yet</p>
            <p className="mt-2 text-sm text-gray-400">
              When there are updates about your stories, they will appear here.
            </p>

            <Link
              href="/explore"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              Explore Stories
            </Link>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
            <p className="text-xl font-bold">
              No {filter.toLowerCase()} notifications
            </p>
            <p className="mt-2 text-sm text-gray-400">
              There is nothing to show in this category.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredNotifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-2xl border p-5 transition ${
                  notification.is_read
                    ? "border-white/10 bg-[#111114]"
                    : "border-orange-500/30 bg-orange-500/[0.04]"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-2xl">
                    {getNotificationIcon(notification.type)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold">{notification.title}</h2>

                      {!notification.is_read && (
                        <span className="rounded-full bg-orange-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-orange-400">
                          New
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-sm leading-6 text-gray-400">
                      {notification.message}
                    </p>

                    <p className="mt-3 text-xs text-gray-500">
                      {formatDate(notification.created_at)}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3">
                      {notification.link &&
                        notification.link.startsWith("/") && (
                          <Link
                            href={notification.link}
                            onClick={() => {
                              if (!notification.is_read) {
                                void markAsRead(notification.id);
                              }
                            }}
                            className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-black transition hover:bg-orange-400"
                          >
                            View Details →
                          </Link>
                        )}

                      {!notification.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(notification.id)}
                          disabled={busyId === notification.id}
                          className="rounded-lg border border-white/10 px-4 py-2 text-xs font-bold text-gray-300 transition hover:border-orange-500/50 hover:text-orange-400 disabled:opacity-50"
                        >
                          Mark as Read
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => deleteNotification(notification.id)}
                        disabled={busyId === notification.id}
                        className="rounded-lg border border-red-500/30 px-4 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {busyId === notification.id ? "Please wait..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-white/10 px-5 py-7 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} KATHAVERSE. Stories beyond boundaries.
      </footer>
    </main>
  );
}
