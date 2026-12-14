
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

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

  return { user, admin };
}

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyAdmin(request);

    if ("error" in verified) {
      return NextResponse.json(
        { error: verified.error },
        { status: verified.status }
      );
    }

    const results = await Promise.all([
      supabaseAdmin
        .from("user_library")
        .select("*", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_profiles")
        .select("*", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_series")
        .select("*", { count: "exact", head: true }),

      supabaseAdmin
        .from("creator_chapters")
        .select("*", { count: "exact", head: true }),
    ]);

    const failed = results.some((result) => result.error);

    if (failed) {
      console.error(
        "Admin stats error:",
        results.map((result) => result.error)
      );

      return NextResponse.json(
        { error: "Failed to fetch platform statistics." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      stats: {
        library: results[0].count ?? 0,
        creators: results[1].count ?? 0,
        stories: results[2].count ?? 0,
        chapters: results[3].count ?? 0,
      },
    });
  } catch (error) {
    console.error("Admin stats GET error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
