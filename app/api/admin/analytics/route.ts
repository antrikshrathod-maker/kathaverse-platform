 
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

const ALLOWED_ROLES = ["super_admin", "admin"];

async function verifyAdmin(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return null;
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
    !ALLOWED_ROLES.includes(admin.role)
  ) {
    return null;
  }

  return user;
}

async function getTotalUsers() {
  let page = 1;
  let totalUsers = 0;
  const perPage = 1000;

  while (true) {
    const { data, error } =
      await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

    if (error) {
      throw new Error(error.message);
    }

    totalUsers += data.users.length;

    if (data.users.length < perPage) {
      break;
    }

    page += 1;
  }

  return totalUsers;
}

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAdmin(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const [
      totalUsers,
      creatorsResult,
      storiesResult,
      chaptersResult,
      publishedResult,
      draftsResult,
      activeCreatorsResult,
      suspendedCreatorsResult,
      recentStoriesResult,
    ] = await Promise.all([
      getTotalUsers(),

      supabaseAdmin
        .from("creator_profiles")
        .select("id", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_series")
        .select("id", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_chapters")
        .select("id", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_series")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),

      supabaseAdmin
        .from("creator_series")
        .select("id", { count: "exact", head: true })
        .eq("status", "draft"),

      supabaseAdmin
        .from("creator_profiles")
        .select("id", { count: "exact", head: true })
        .eq("account_status", "active"),

      supabaseAdmin
        .from("creator_profiles")
        .select("id", { count: "exact", head: true })
        .eq("account_status", "suspended"),

      supabaseAdmin
        .from("creator_series")
        .select("id, title, status, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const results = [
      creatorsResult,
      storiesResult,
      chaptersResult,
      publishedResult,
      draftsResult,
      activeCreatorsResult,
      suspendedCreatorsResult,
      recentStoriesResult,
    ];

    const failedResult = results.find((result) => result.error);

    if (failedResult?.error) {
      throw new Error(failedResult.error.message);
    }

    return NextResponse.json({
      success: true,
      analytics: {
        totalUsers,
        totalCreators: creatorsResult.count ?? 0,
        totalStories: storiesResult.count ?? 0,
        totalChapters: chaptersResult.count ?? 0,
        publishedStories: publishedResult.count ?? 0,
        draftStories: draftsResult.count ?? 0,
        activeCreators: activeCreatorsResult.count ?? 0,
        suspendedCreators: suspendedCreatorsResult.count ?? 0,
        recentStories: recentStoriesResult.data ?? [],
      },
    });
  } catch (error) {
    console.error("Admin analytics API error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to load analytics.",
      },
      { status: 500 }
    );
  }
}
