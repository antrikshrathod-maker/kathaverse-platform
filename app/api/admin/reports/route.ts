 
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

const allowedRoles = ["super_admin", "admin", "moderator"];

const allowedStatuses = [
  "pending",
  "reviewing",
  "resolved",
  "rejected",
];

const isValidUUID = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

async function verifyAdmin(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return { error: "Unauthorized access", status: 401 as const };
  }

  const token = authHeader.slice(7);

  if (!token) {
    return { error: "Unauthorized access", status: 401 as const };
  }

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
    .eq("is_active", true)
    .maybeSingle();

  if (
    adminError ||
    !admin ||
    !admin.is_active ||
    !allowedRoles.includes(admin.role)
  ) {
    return { error: "Admin access denied", status: 403 as const };
  }

  return { user, admin };
}

// GET: Fetch content reports
export async function GET(request: NextRequest) {
  try {
    const verified = await verifyAdmin(request);

    if ("error" in verified) {
      return NextResponse.json(
        { error: verified.error },
        { status: verified.status }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("content_reports")
      .select(`
        *,
        creator_series (
          id,
          title,
          story_type,
          cover_url
        ),
        creator_chapters (
          id,
          title,
          chapter_number
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch reports error:", error);

      return NextResponse.json(
        { error: "Failed to fetch reports." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      reports: data ?? [],
      total: data?.length ?? 0,
    });
  } catch (error) {
    console.error("Reports GET error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}

// PATCH: Update report status
export async function PATCH(request: NextRequest) {
  try {
    const verified = await verifyAdmin(request);

    if ("error" in verified) {
      return NextResponse.json(
        { error: verified.error },
        { status: verified.status }
      );
    }

    let body: {
      id?: unknown;
      status?: unknown;
      admin_notes?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { id, status, admin_notes } = body;

    if (
      typeof id !== "string" ||
      !isValidUUID(id) ||
      typeof status !== "string" ||
      !allowedStatuses.includes(status)
    ) {
      return NextResponse.json(
        { error: "Invalid report ID or status." },
        { status: 400 }
      );
    }

    if (
      admin_notes !== undefined &&
      admin_notes !== null &&
      (typeof admin_notes !== "string" || admin_notes.length > 2000)
    ) {
      return NextResponse.json(
        { error: "Invalid admin notes. Maximum length is 2000 characters." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("content_reports")
      .update({
        status,
        admin_notes:
          typeof admin_notes === "string"
            ? admin_notes.trim() || null
            : null,
        reviewed_by: verified.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Update report error:", error);

      return NextResponse.json(
        { error: "Failed to update report." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Report not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      report: data,
      message: "Report updated successfully.",
    });
  } catch (error) {
    console.error("Reports PATCH error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
