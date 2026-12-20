 "use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

type Role = "reader" | "creator";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [step, setStep] = useState<"details" | "otp">("details");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [role, setRole] = useState<Role>("reader");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;

        window.location.href = "/";
        return;
      }

      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          role,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not send OTP.");
      }

      setStep("otp");
      setMessage("Verification code sent. Please check your email.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOTP(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setMessage("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      const response = await fetch("/api/auth/verify-otp-new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          otp,
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "OTP verification failed.");
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw new Error(
          "Account created, but automatic login failed. Please sign in manually."
        );
      }

      window.location.href = "/";
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setMessage("Please enter your email address first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (error) throw error;

      setMessage("Password reset link sent. Please check your email.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not send password reset link. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setIsLogin(!isLogin);
    setStep("details");
    setMessage("");
    setPassword("");
    setOtp("");
    setRole("reader");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-5 py-12 text-white">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-10 block text-center text-3xl font-black"
        >
          KATHA<span className="text-orange-500">VERSE</span>
        </Link>

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl">
          <h1 className="text-3xl font-bold">
            {isLogin
              ? "Welcome Back!"
              : step === "otp"
                ? "Verify Your Email"
                : "Create Account"}
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-400">
            {isLogin
              ? "Sign in and continue your manga journey."
              : step === "otp"
                ? "Enter the 6-digit verification code sent to your email."
                : "Join KATHAVERSE and discover new worlds."}
          </p>

          {step === "details" ? (
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {!isLogin && (
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Choose Account Type
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole("reader")}
                      className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                        role === "reader"
                          ? "border-orange-500 bg-orange-500/15 text-orange-400"
                          : "border-white/15 bg-black/30 text-gray-300"
                      }`}
                    >
                      Reader
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole("creator")}
                      className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                        role === "creator"
                          ? "border-orange-500 bg-orange-500/15 text-orange-400"
                          : "border-white/15 bg-black/30 text-gray-300"
                      }`}
                    >
                      Creator
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium"
                >
                  Email Address
                </label>

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none transition focus:border-orange-500"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium"
                >
                  Password
                </label>

                <input
                  id="password"
                  type="password"
                  autoComplete={
                    isLogin ? "current-password" : "new-password"
                  }
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none transition focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-orange-500 px-4 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                    ? "Sign In"
                    : "Send Verification Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="otp"
                  className="mb-2 block text-sm font-medium"
                >
                  6-Digit Verification Code
                </label>

                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Enter OTP"
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none transition focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full rounded-xl bg-orange-500 px-4 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Verify & Create Account"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("details");
                  setOtp("");
                  setMessage("");
                }}
                disabled={loading}
                className="w-full text-sm text-gray-400 hover:text-white"
              >
                Back to Signup
              </button>
            </form>
          )}

          {isLogin && step === "details" && (
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
              className="mt-4 w-full text-center text-sm text-orange-400 hover:text-orange-300 disabled:opacity-60"
            >
              Forgot Password?
            </button>
          )}

          {message && (
            <p
              role="status"
              aria-live="polite"
              className="mt-5 break-words rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-gray-200"
            >
              {message}
            </p>
          )}

          <p className="mt-6 text-center text-sm text-gray-400">
            {isLogin
              ? "New to KATHAVERSE?"
              : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={switchMode}
              className="font-semibold text-orange-400 hover:text-orange-300"
            >
              {isLogin ? "Sign Up" : "Sign In"}
            </button>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-gray-500">
          © {new Date().getFullYear()} KATHAVERSE. Stories beyond imagination.
        </p>
      </div>
    </main>
  );
}