import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
 import { supabaseAdmin } from "../../../../app/lib/supabaseAdmin";

export const runtime = "nodejs";

function hashOTP(email: string, otp: string) {
  const secret = process.env.OTP_SECRET;

  if (!secret) throw new Error("OTP_SECRET is missing.");

  return createHmac("sha256", secret)
    .update(`${email}:${otp}`)
    .digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const otp =
      typeof body.otp === "string" ? body.otp.trim() : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\d{6}$/.test(otp) ||
      password.length < 6 ||
      password.length > 128
    ) {
      return NextResponse.json(
        { error: "Invalid verification details." },
        { status: 400 }
      );
    }

    const { data: record, error: lookupError } =
      await supabaseAdmin
        .from("signup_otp")
        .select("*")
        .eq("email", email)
        .maybeSingle();

    if (lookupError) throw lookupError;

    if (!record) {
      return NextResponse.json(
        { error: "OTP not found. Please request a new code." },
        { status: 400 }
      );
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      await supabaseAdmin
        .from("signup_otp")
        .delete()
        .eq("email", email);

      return NextResponse.json(
        { error: "OTP expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      await supabaseAdmin
        .from("signup_otp")
        .delete()
        .eq("email", email);

      return NextResponse.json(
        { error: "Too many attempts. Request a new OTP." },
        { status: 429 }
      );
    }

    const submittedHash = Buffer.from(hashOTP(email, otp), "hex");
    const storedHash = Buffer.from(record.otp_hash, "hex");

    const valid =
      submittedHash.length === storedHash.length &&
      timingSafeEqual(submittedHash, storedHash);

    if (!valid) {
      const nextAttempts = record.attempts + 1;

      await supabaseAdmin
        .from("signup_otp")
        .update({ attempts: nextAttempts })
        .eq("email", email);

      return NextResponse.json(
        {
          error:
            nextAttempts >= 5
              ? "Too many attempts. Request a new OTP."
              : "Incorrect OTP. Please try again.",
        },
        { status: nextAttempts >= 5 ? 429 : 400 }
      );
    }

    // Create the account only after successful OTP verification.
    const { data: created, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (createError || !created.user) {
      return NextResponse.json(
        {
          error:
            createError?.message || "Unable to create account.",
        },
        { status: 400 }
      );
    }

    // Save the selected role in trusted app metadata.
    const { error: roleError } =
      await supabaseAdmin.auth.admin.updateUserById(
        created.user.id,
        {
          app_metadata: {
            role: record.role,
          },
        }
      );

    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw roleError;
    }

    await supabaseAdmin
      .from("signup_otp")
      .delete()
      .eq("email", email);

    return NextResponse.json({
      success: true,
      message: "Email verified and account created successfully.",
    });
  } catch (error) {
    console.error("Verify OTP error:", error);

    return NextResponse.json(
      { error: "Unable to verify OTP. Please try again." },
      { status: 500 }
    );
  }
}