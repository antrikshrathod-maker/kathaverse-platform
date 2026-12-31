 
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

async function verifyAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return { error: "Unauthorized", status: 401 as const };
  }

  const token = authorization.slice(7);

  const { data: userData, error: userError } =
    await supabaseAdmin.auth.getUser(token);

  if (userError || !userData.user) {
    return { error: "Invalid session", status: 401 as const };
  }

  const { data: admin, error: adminError } = await supabaseAdmin
    .from("admin_users")
    .select("role, is_active")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (adminError || !admin || !admin.is_active) {
    return { error: "Admin access denied", status: 403 as const };
  }

  if (!["admin", "super_admin"].includes(admin.role)) {
    return { error: "Insufficient permissions", status: 403 as const };
  }

  return {
    user: userData.user,
    admin,
  };
}

const isValidUUID = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

// GET: Admin and Super Admin can view users
export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const page = Math.max(
      1,
      Number(request.nextUrl.searchParams.get("page")) || 1
    );

    const perPage = Math.min(
      100,
      Math.max(
        1,
        Number(request.nextUrl.searchParams.get("perPage")) || 50
      )
    );

    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      return NextResponse.json(
        { error: "Unable to fetch users." },
        { status: 500 }
      );
    }

    const users = data.users.map((user) => {
      const bannedUntil = user.banned_until || null;

      const isBlocked =
        !!bannedUntil &&
        new Date(bannedUntil).getTime() > Date.now();

      return {
        id: user.id,
        email: user.email || "No email",
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at || null,
        is_blocked: isBlocked,
        banned_until: bannedUntil,
      };
    });

    // Read pagination metadata returned by Supabase Auth.
    const pagination = data as typeof data & {
      total?: number;
      nextPage?: number | null;
      lastPage?: number | null;
    };

    const total =
      typeof pagination.total === "number"
        ? pagination.total
        : users.length;

    const hasMore =
      typeof pagination.nextPage === "number"
        ? pagination.nextPage > page
        : typeof pagination.lastPage === "number"
          ? pagination.lastPage > page
          : users.length === perPage;

    return NextResponse.json({
      users,
      total,
      page,
      perPage,
      hasMore,
    });
  } catch (error) {
    console.error("Admin users GET error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}

// PATCH: Only Super Admin can block or unblock users
export async function PATCH(request: NextRequest) {
  try {
    const auth = await verifyAdmin(request);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    if (auth.admin.role !== "super_admin") {
      return NextResponse.json(
        {
          error: "Only Super Admin can block or unblock users.",
        },
        { status: 403 }
      );
    }

    let body: { userId?: unknown; action?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { userId, action } = body;

    if (
      typeof userId !== "string" ||
      !isValidUUID(userId)
    ) {
      return NextResponse.json(
        { error: "Invalid user ID." },
        { status: 400 }
      );
    }

    if (action !== "block" && action !== "unblock") {
      return NextResponse.json(
        { error: "Invalid action." },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: "You cannot block your own account." },
        { status: 400 }
      );
    }

    // Prevent blocking administrator accounts
    const { data: targetAdmin, error: targetError } =
      await supabaseAdmin
        .from("admin_users")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

    if (targetError) {
      return NextResponse.json(
        { error: "Unable to verify target account." },
        { status: 500 }
      );
    }

    if (targetAdmin) {
      return NextResponse.json(
        { error: "Admin accounts cannot be blocked here." },
        { status: 403 }
      );
    }

    const { data, error } =
      await supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: action === "block" ? "876000h" : "none",
      });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `User ${action}ed successfully.`,
      user: {
        id: data.user.id,
        banned_until: data.user.banned_until || null,
      },
    });
  } catch (error) {
    console.error("Admin users PATCH error:", error);

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
