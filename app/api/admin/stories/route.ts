 
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

const isValidUUID = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

async function verifyAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return { error: "Unauthorized", status: 401 as const };
  }

  const token = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return { error: "Invalid session", status: 401 as const };
  }

  const { data: admin, error: adminError } = await supabaseAdmin
    .from("admin_users")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    adminError ||
    !admin ||
    !admin.is_active ||
    !["super_admin", "admin"].includes(admin.role)
  ) {
    return { error: "Admin access denied", status: 403 as const };
  }

  return {
    user,
    role: admin.role,
  };
}

// GET: Fetch all stories
export async function GET(request: NextRequest) {
  try {
    const admin = await verifyAdmin(request);

    if ("error" in admin) {
      return NextResponse.json(
        { error: admin.error },
        { status: admin.status }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("creator_series")
      .select(
        "id, user_id, title, story_type, genre, description, cover_url, status, created_at, updated_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch stories error:", error);

      return NextResponse.json(
        { error: "Failed to fetch stories." },
        { status: 500 }
      );
    }

    const userIds = [
      ...new Set((data ?? []).map((story) => story.user_id)),
    ];

    const { data: profiles, error: profileError } =
      userIds.length > 0
        ? await supabaseAdmin
            .from("creator_profiles")
            .select("user_id, display_name")
            .in("user_id", userIds)
        : { data: [], error: null };

    if (profileError) {
      console.error("Fetch creator profiles error:", profileError);

      return NextResponse.json(
        { error: "Failed to fetch creator information." },
        { status: 500 }
      );
    }

    const profileMap = new Map(
      (profiles ?? []).map((profile) => [
        profile.user_id,
        profile.display_name,
      ])
    );

    const stories = (data ?? []).map((story) => ({
      ...story,
      creator_name:
        profileMap.get(story.user_id) ?? "Unknown Creator",
    }));

    return NextResponse.json({
      success: true,
      stories,
      total: stories.length,
    });
  } catch (error) {
    console.error("Stories GET error:", error);

    return NextResponse.json(
      { error: "Unable to load stories." },
      { status: 500 }
    );
  }
}

// PATCH: Publish or move story to Draft
export async function PATCH(request: NextRequest) {
  try {
    const admin = await verifyAdmin(request);

    if ("error" in admin) {
      return NextResponse.json(
        { error: admin.error },
        { status: admin.status }
      );
    }

    if (admin.role !== "super_admin") {
      return NextResponse.json(
        { error: "Only Super Admin can change story status." },
        { status: 403 }
      );
    }

    let body: { storyId?: unknown; status?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { storyId, status } = body;

    if (
      typeof storyId !== "string" ||
      !isValidUUID(storyId) ||
      (status !== "Draft" && status !== "Published")
    ) {
      return NextResponse.json(
        { error: "Invalid story ID or status." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("creator_series")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storyId)
      .select("id, title, status")
      .maybeSingle();

    if (error) {
      console.error("Update story error:", error);

      return NextResponse.json(
        { error: "Failed to update story." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Story not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      story: data,
      message:
        status === "Published"
          ? "Story published successfully."
          : "Story moved to Draft successfully.",
    });
  } catch (error) {
    console.error("Stories PATCH error:", error);

    return NextResponse.json(
      { error: "Unable to update story." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a story
export async function DELETE(request: NextRequest) {
  try {
    const admin = await verifyAdmin(request);

    if ("error" in admin) {
      return NextResponse.json(
        { error: admin.error },
        { status: admin.status }
      );
    }

    if (admin.role !== "super_admin") {
      return NextResponse.json(
        { error: "Only Super Admin can delete stories." },
        { status: 403 }
      );
    }

    const storyId = request.nextUrl.searchParams.get("id");

    if (!storyId || !isValidUUID(storyId)) {
      return NextResponse.json(
        { error: "Invalid story ID." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("creator_series")
      .delete()
      .eq("id", storyId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Delete story error:", error);

      return NextResponse.json(
        { error: "Failed to delete story." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Story not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Story deleted successfully.",
    });
  } catch (error) {
    console.error("Stories DELETE error:", error);

    return NextResponse.json(
      { error: "Unable to delete story." },
      { status: 500 }
    );
  }
}
