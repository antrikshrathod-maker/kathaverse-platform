import { NextRequest, NextResponse } from "next/server";
import { randomInt, createHmac } from "crypto";
import { Resend } from "resend";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

export const runtime = "nodejs";

function hashOTP(email: string, otp: string) {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET is not configured.");
  }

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

    const role = body.role;

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !["reader", "creator"].includes(role)
    ) {
      return NextResponse.json(
        { error: "Valid email and role are required." },
        { status: 400 }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;

    if (!apiKey || !fromEmail || !process.env.OTP_SECRET) {
      console.error("OTP environment configuration is missing.");

      return NextResponse.json(
        { error: "Email service is not configured." },
        { status: 500 }
      );
    }

    const { data: existing, error: lookupError } =
      await supabaseAdmin
        .from("signup_otp")
        .select("last_sent_at")
        .eq("email", email)
        .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (existing) {
      const lastSent = new Date(existing.last_sent_at).getTime();

      if (Date.now() - lastSent < 60_000) {
        return NextResponse.json(
          { error: "Please wait 60 seconds before requesting another OTP." },
          { status: 429 }
        );
      }
    }

    const otp = randomInt(100000, 1000000).toString();
    const otpHash = hashOTP(email, otp);

    const { error: saveError } = await supabaseAdmin
      .from("signup_otp")
      .upsert({
        email,
        otp_hash: otpHash,
        role,
        expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        attempts: 0,
        last_sent_at: new Date().toISOString(),
      });

    if (saveError) {
      throw saveError;
    }

    const resend = new Resend(apiKey);

    const { error: emailError } = await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: "Your KATHAVERSE verification code",
      html: `
        <div style="background:#09090b;padding:35px 20px;font-family:Arial,sans-serif;color:#ffffff;">
          <div style="max-width:480px;margin:auto;background:#18181b;border:1px solid #333;border-radius:18px;padding:32px;text-align:center;">
            <h1 style="font-size:28px;font-weight:900;">
              KATHA<span style="color:#f97316;">VERSE</span>
            </h1>
            <h2 style="font-size:21px;">Verify your email</h2>
            <p style="color:#d4d4d8;">Use this code to complete your signup.</p>
            <div style="margin:28px 0;padding:18px;background:#27272a;border-radius:12px;font-size:34px;letter-spacing:9px;font-weight:bold;color:#fb923c;">
              ${otp}
            </div>
            <p style="color:#a1a1aa;font-size:14px;">
              This code expires in 5 minutes.
            </p>
            <p style="color:#71717a;font-size:12px;">
              If you did not request this code, please ignore this email.
            </p>
          </div>
        </div>
      `,
    });

    if (emailError) {
      await supabaseAdmin
        .from("signup_otp")
        .delete()
        .eq("email", email);

      console.error("OTP email delivery failed:", emailError);

      return NextResponse.json(
        { error: "Could not send verification email. Please try again later." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Verification code sent successfully.",
    });
  } catch (error) {
    console.error("Send OTP error:", error);

    return NextResponse.json(
      { error: "Unable to send verification code." },
      { status: 500 }
    );
  }
}