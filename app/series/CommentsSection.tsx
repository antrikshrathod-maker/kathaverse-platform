
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
type Comment = {
  id: string;
  series_id: string;
  user_id: string;
  parent_id: string | null;
  author_name: string;
  content: string;
  created_at: string;
};

type CommentsSectionProps = {
  seriesId: string;
};

export default function CommentsSection({
  seriesId,
}: CommentsSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [likedCommentIds, setLikedCommentIds] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState("Reader");

  const [newComment, setNewComment] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadComments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      setUserId(user?.id ?? null);

      if (user) {
        const metadata = user.user_metadata ?? {};

        setAuthorName(
          metadata.display_name ||
            metadata.full_name ||
            metadata.name ||
            user.email?.split("@")[0] ||
            "Reader"
        );
      }

      const { data: commentData, error: commentError } = await supabase
        .from("series_comments")
        .select(
          "id, series_id, user_id, parent_id, author_name, content, created_at"
        )
        .eq("series_id", seriesId)
        .order("created_at", { ascending: true });

      if (commentError) throw commentError;

      const loadedComments = (commentData ?? []) as Comment[];
      setComments(loadedComments);

      const commentIds = loadedComments.map((comment) => comment.id);

      if (commentIds.length === 0) {
        setLikedCommentIds([]);
        return;
      }

      const { data: likesData, error: likesError } = await supabase
        .from("series_comment_likes")
        .select("comment_id")
        .in("comment_id", commentIds)
        .eq("user_id", user?.id ?? "00000000-0000-0000-0000-000000000000");

      if (likesError) throw likesError;

      setLikedCommentIds(
        (likesData ?? []).map((like) => like.comment_id)
      );
    } catch (err) {
      console.error("Comments loading error:", err);
      setError("Could not load comments. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [seriesId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  async function handleSubmitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = newComment.trim();

    if (!content || submitting) return;

    if (!userId) {
      setError("Please sign in to comment.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const { error: insertError } = await supabase
        .from("series_comments")
        .insert({
          series_id: seriesId,
          user_id: userId,
          parent_id: null,
          author_name: authorName,
          content,
        });

      if (insertError) throw insertError;

      setNewComment("");
      setMessage("Comment posted successfully.");

      await loadComments();
    } catch (err) {
      console.error("Comment submission error:", err);
      setError("Could not post your comment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReply(
    event: FormEvent<HTMLFormElement>,
    parentId: string
  ) {
    event.preventDefault();

    const content = replyText.trim();

    if (!content || submitting) return;

    if (!userId) {
      setError("Please sign in to reply.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const { error: insertError } = await supabase
        .from("series_comments")
        .insert({
          series_id: seriesId,
          user_id: userId,
          parent_id: parentId,
          author_name: authorName,
          content,
        });

      if (insertError) throw insertError;

      setReplyText("");
      setReplyingTo(null);
      setMessage("Reply posted successfully.");

      await loadComments();
    } catch (err) {
      console.error("Reply submission error:", err);
      setError("Could not post your reply. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLike(commentId: string) {
    if (!userId) {
      setError("Please sign in to like comments.");
      return;
    }

    if (likingId) return;

    const alreadyLiked = likedCommentIds.includes(commentId);

    setLikingId(commentId);
    setError("");

    try {
      if (alreadyLiked) {
        const { error: deleteError } = await supabase
          .from("series_comment_likes")
          .delete()
          .eq("comment_id", commentId)
          .eq("user_id", userId);

        if (deleteError) throw deleteError;

        setLikedCommentIds((current) =>
          current.filter((id) => id !== commentId)
        );
      } else {
        const { error: insertError } = await supabase
          .from("series_comment_likes")
          .insert({
            comment_id: commentId,
            user_id: userId,
          });

        if (insertError) throw insertError;

        setLikedCommentIds((current) => [...current, commentId]);
      }
    } catch (err) {
      console.error("Comment like error:", err);
      setError("Could not update like. Please try again.");
    } finally {
      setLikingId(null);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!userId || deletingId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    setDeletingId(commentId);
    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("series_comments")
        .delete()
        .eq("id", commentId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setComments((current) =>
        current.filter(
          (comment) =>
            comment.id !== commentId && comment.parent_id !== commentId
        )
      );

      setMessage("Comment deleted successfully.");
    } catch (err) {
      console.error("Comment deletion error:", err);
      setError("Could not delete comment. Please try again.");
    } finally {
      setDeletingId(null);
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

  function getLikeCount(commentId: string) {
    // The exact total is loaded separately below when needed.
    return likeCounts[commentId] ?? 0;
  }

  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;

    async function loadLikeCounts() {
      if (comments.length === 0) {
        setLikeCounts({});
        return;
      }

      const ids = comments.map((comment) => comment.id);

      const { data, error: likesError } = await supabase
        .from("series_comment_likes")
        .select("comment_id")
        .in("comment_id", ids);

      if (likesError) {
        console.error("Like counts loading error:", likesError);
        return;
      }

      if (cancelled) return;

      const counts: Record<string, number> = {};

      (data ?? []).forEach((like) => {
        counts[like.comment_id] = (counts[like.comment_id] ?? 0) + 1;
      });

      setLikeCounts(counts);
    }

    loadLikeCounts();

    return () => {
      cancelled = true;
    };
  }, [comments]);

  const rootComments = comments.filter(
    (comment) => comment.parent_id === null
  );

  function renderComment(comment: Comment, isReply = false) {
    const replies = comments.filter(
      (item) => item.parent_id === comment.id
    );

    const isLiked = likedCommentIds.includes(comment.id);
    const isOwner = userId === comment.user_id;

    return (
      <div
        key={comment.id}
        className={isReply ? "mt-4 border-l-2 border-white/10 pl-4 sm:pl-6" : ""}
      >
        <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500/15 font-black text-orange-400">
                {comment.author_name.charAt(0).toUpperCase()}
              </div>

              <div>
                <p className="font-bold">{comment.author_name}</p>
                <p className="text-xs text-gray-500">
                  {formatDate(comment.created_at)}
                </p>
              </div>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => handleDeleteComment(comment.id)}
                disabled={deletingId === comment.id}
                className="text-xs font-bold text-red-400 hover:text-red-300 disabled:opacity-50"
              >
                {deletingId === comment.id ? "Deleting..." : "Delete"}
              </button>
            )}
          </div>

          <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-gray-300">
            {comment.content}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleLike(comment.id)}
              disabled={likingId === comment.id}
              className={`text-sm font-bold transition disabled:opacity-50 ${
                isLiked ? "text-pink-400" : "text-gray-400 hover:text-pink-400"
              }`}
            >
              {isLiked ? "♥ Liked" : "♡ Like"} ({getLikeCount(comment.id)})
            </button>

            {!isReply && userId && (
              <button
                type="button"
                onClick={() => {
                  setReplyingTo(
                    replyingTo === comment.id ? null : comment.id
                  );
                  setReplyText("");
                  setError("");
                }}
                className="text-sm font-bold text-orange-400 transition hover:text-orange-300"
              >
                Reply
              </button>
            )}
          </div>

          {replyingTo === comment.id && (
            <form
              onSubmit={(event) => handleSubmitReply(event, comment.id)}
              className="mt-5 space-y-3"
            >
              <textarea
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                maxLength={2000}
                rows={3}
                required
                placeholder="Write your reply..."
                className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-orange-500"
              />

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={submitting || !replyText.trim()}
                  className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-black hover:bg-orange-400 disabled:opacity-50"
                >
                  {submitting ? "Posting..." : "Post Reply"}
                </button>

                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-bold text-gray-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </article>

        {replies.length > 0 && (
          <div className="space-y-3">
            {replies.map((reply) => renderComment(reply, true))}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-6 pb-16">
      <div className="border-t border-white/10 pt-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
              Community discussion
            </p>

            <h2 className="mt-2 text-3xl font-black">
              Comments<span className="text-orange-500">.</span>
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              Share your thoughts and discuss this story with other readers.
            </p>
          </div>

          <p className="text-sm text-gray-500">
            {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
            {message}
          </div>
        )}

        {userId ? (
          <form
            onSubmit={handleSubmitComment}
            className="mb-10 rounded-2xl border border-white/10 bg-[#111114] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500/15 font-black text-orange-400">
                {authorName.charAt(0).toUpperCase()}
              </div>

              <div>
                <p className="font-bold">{authorName}</p>
                <p className="text-xs text-gray-500">Join the discussion</p>
              </div>
            </div>

            <textarea
              value={newComment}
              onChange={(event) => setNewComment(event.target.value)}
              maxLength={2000}
              rows={4}
              required
              placeholder="Write your thoughts about this story..."
              className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none focus:border-orange-500"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-gray-500">
                {newComment.length}/2000 characters
              </p>

              <button
                type="submit"
                disabled={submitting || !newComment.trim()}
                className="rounded-xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Posting..." : "Post Comment"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mb-10 rounded-2xl border border-white/10 bg-[#111114] p-6 text-center">
            <p className="font-bold">Join the conversation</p>
            <p className="mt-2 text-sm text-gray-400">
              Sign in to post comments, reply and like discussions.
            </p>

            <a
              href="/login"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              Sign In
            </a>
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-gray-400">
            Loading comments...
          </div>
        ) : rootComments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
            <p className="text-xl font-bold">No comments yet</p>
            <p className="mt-2 text-sm text-gray-400">
              Be the first reader to share your thoughts!
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {rootComments.map((comment) => renderComment(comment))}
          </div>
        )}
      </div>
    </section>
  );
}
