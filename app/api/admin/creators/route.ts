 
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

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
    .select("id, role, is_active")
    .eq("id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (
    adminError ||
    !admin ||
    !["super_admin", "admin"].includes(admin.role)
  ) {
    return { error: "Admin access required", status: 403 as const };
  }

  return { user, admin };
}

// GET: Super Admin and Admin can view creator profiles
export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("creator_profiles")
      .select(
        "id, user_id, display_name, bio, avatar_url, created_at, updated_at, account_status"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch creators error:", error);

      return NextResponse.json(
        { error: "Failed to fetch creators." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      creators: data || [],
    });
  } catch (error) {
    console.error("Creators GET error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}

// PATCH: Super Admin and Admin can suspend/reactivate creators
export async function PATCH(request: NextRequest) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    let body: {
      creatorId?: unknown;
      account_status?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { creatorId, account_status } = body;

    if (
      typeof creatorId !== "string" ||
      !isValidUUID(creatorId)
    ) {
      return NextResponse.json(
        { error: "Valid creator ID is required." },
        { status: 400 }
      );
    }

    if (
      account_status !== "active" &&
      account_status !== "suspended"
    ) {
      return NextResponse.json(
        { error: "Invalid account status." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("creator_profiles")
      .update({
        account_status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", creatorId)
      .select(
        "id, user_id, display_name, bio, avatar_url, created_at, updated_at, account_status"
      )
      .maybeSingle();

    if (error) {
      console.error("Update creator error:", error);

      return NextResponse.json(
        { error: "Failed to update creator status." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Creator not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Creator ${account_status} successfully.`,
      creator: data,
    });
  } catch (error) {
    console.error("Creators PATCH error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
