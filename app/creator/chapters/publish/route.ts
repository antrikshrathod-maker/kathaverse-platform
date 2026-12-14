 
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function POST(request: Request) {
  try {
    // 1. Verify logged-in creator
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const accessToken = authorization.slice(7);

    const supabaseAuth = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // 2. Validate chapter ID
    const body = await request.json();
    const chapterId = body.chapterId;

    if (!chapterId || typeof chapterId !== "string") {
      return NextResponse.json(
        { error: "Valid chapter ID is required." },
        { status: 400 }
      );
    }

    // 3. Fetch chapter
    const { data: chapter, error: chapterError } =
      await supabaseAdmin
        .from("creator_chapters")
        .select("id, series_id, chapter_number, title, status")
        .eq("id", chapterId)
        .maybeSingle();

    if (chapterError) throw chapterError;

    if (!chapter) {
      return NextResponse.json(
        { error: "Chapter not found." },
        { status: 404 }
      );
    }

    if (chapter.status !== "Published") {
      return NextResponse.json(
        { error: "Chapter is not published." },
        { status: 400 }
      );
    }

    // 4. Check chapter pages
    const { data: pages, error: pagesError } =
      await supabaseAdmin
        .from("creator_pages")
        .select("id")
        .eq("chapter_id", chapterId)
        .limit(1);

    if (pagesError) throw pagesError;

    if (!pages || pages.length === 0) {
      return NextResponse.json(
        { error: "This chapter has no pages." },
        { status: 400 }
      );
    }

    // 5. Fetch series and verify ownership
    const { data: series, error: seriesError } =
      await supabaseAdmin
        .from("creator_series")
        .select("id, user_id, title, slug, story_type")
        .eq("id", chapter.series_id)
        .maybeSingle();

    if (seriesError) throw seriesError;

    if (!series) {
      return NextResponse.json(
        { error: "Series not found." },
        { status: 404 }
      );
    }

    if (series.user_id !== user.id) {
      return NextResponse.json(
        { error: "You are not authorized to send notifications." },
        { status: 403 }
      );
    }

    // 6. Find readers who saved this series
    const { data: readers, error: readersError } =
      await supabaseAdmin
        .from("user_library")
        .select("user_id")
        .eq("series_id", series.slug)
        .neq("user_id", user.id);

    if (readersError) throw readersError;

    const recipientIds = [
      ...new Set(
        (readers ?? [])
          .map((reader) => reader.user_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    if (recipientIds.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No saved-library readers to notify.",
        notificationsSent: 0,
        duplicateNotifications: 0,
        emailsSent: 0,
        emailsFailed: 0,
      });
    }

    // 7. Prepare content
    const contentLabel =
      series.story_type === "Manhwa"
        ? `Episode ${chapter.chapter_number}`
        : series.story_type === "Single"
          ? "New content"
          : `Chapter ${chapter.chapter_number}`;

    const readerLink =
      series.story_type === "Manhwa"
        ? `/reader/${series.slug}?episode=${chapter.chapter_number}`
        : `/reader/${series.slug}?chapter=${chapter.chapter_number}`;

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

    if (!siteUrl) {
      throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");
    }

    const fullReaderLink =
      `${siteUrl.replace(/\/$/, "")}${readerLink}`;

    const notificationTitle = "New Chapter Published";

    const notificationMessage =
      `${series.title}: ${contentLabel} - ${chapter.title} is now available.`;

    // 8. Insert notifications one by one.
    // Unique constraint prevents duplicate reader + chapter records.
    let notificationsSent = 0;
    let duplicateNotifications = 0;
    const newRecipientIds: string[] = [];

    for (const recipientId of recipientIds) {
      const { error: insertError } = await supabaseAdmin
        .from("notifications")
        .insert({
          user_id: recipientId,
          chapter_id: chapterId,
          title: notificationTitle,
          message: notificationMessage,
          type: "chapter",
          link: readerLink,
          is_read: false,
        });

      if (!insertError) {
        notificationsSent++;
        newRecipientIds.push(recipientId);
        continue;
      }

      // PostgreSQL 23505 = unique constraint violation
      if (insertError.code === "23505") {
        duplicateNotifications++;
        continue;
      }

      throw insertError;
    }

    // 9. Send email only to readers with a newly created notification
    let emailsSent = 0;
    let emailsFailed = 0;

    if (newRecipientIds.length > 0) {
      if (
        !process.env.RESEND_API_KEY ||
        !process.env.RESEND_FROM_EMAIL
      ) {
        console.error("Resend environment variables are missing.");
        emailsFailed = newRecipientIds.length;
      } else {
        const resend = new Resend(process.env.RESEND_API_KEY);

        const safeSeriesTitle = escapeHtml(series.title);
        const safeContentLabel = escapeHtml(contentLabel);
        const safeChapterTitle = escapeHtml(chapter.title);
        const safeReaderLink = escapeHtml(fullReaderLink);

        const emailResults = await Promise.allSettled(
          newRecipientIds.map(async (recipientId) => {
            const {
              data: { user: reader },
              error: readerError,
            } = await supabaseAdmin.auth.admin.getUserById(
              recipientId
            );

            if (readerError || !reader?.email) {
              throw new Error("Reader email address unavailable.");
            }

            const { error: emailError } =
              await resend.emails.send({
                from: process.env.RESEND_FROM_EMAIL!,
                to: reader.email,
                subject: `New Chapter: ${series.title}`,
                html: `
                  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; color: #222;">
                    <h2 style="color: #6d28d9;">New Chapter Published!</h2>

                    <p>A new update is available in a series from your KATHAVERSE library.</p>

                    <h3>${safeSeriesTitle}</h3>

                    <p>
                      <strong>${safeContentLabel}</strong>
                      - ${safeChapterTitle}
                    </p>

                    <p>Open KATHAVERSE to start reading.</p>

                    <a
                      href="${safeReaderLink}"
                      style="display: inline-block; background: #6d28d9; color: white; padding: 12px 22px; text-decoration: none; border-radius: 6px;"
                    >
                      Read Now
                    </a>

                    <p style="margin-top: 30px; color: #777; font-size: 12px;">
                      You received this email because this series is saved in your KATHAVERSE library.
                    </p>
                  </div>
                `,
              });

            if (emailError) {
              throw emailError;
            }
          })
        );

        for (const result of emailResults) {
          if (result.status === "fulfilled") {
            emailsSent++;
          } else {
            emailsFailed++;
            console.error("Email delivery error:", result.reason);
          }
        }
      }
    }

    // 10. Final response
    return NextResponse.json({
      success: true,
      message: "Chapter notification processing completed.",
      notificationsSent,
      duplicateNotifications,
      emailsSent,
      emailsFailed,
    });
  } catch (error) {
    console.error("Chapter notification API error:", error);

    return NextResponse.json(
      { error: "Unable to send chapter notifications." },
      { status: 500 }
    );
  }
}
