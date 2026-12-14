 
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function verifyRecoverySession() {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");

        if (code) {
          const { error } =
            await supabase.auth.exchangeCodeForSession(code);

          if (error) {
            throw error;
          }

          url.searchParams.delete("code");

          window.history.replaceState(
            {},
            document.title,
            url.toString()
          );
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        if (!session) {
          throw new Error("Valid reset session not found.");
        }

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          throw new Error("Unable to verify your account.");
        }

        if (!cancelled) {
          setSessionReady(true);
          setMessage("");
        }
      } catch (error) {
        console.error("Password recovery verification error:", error);

        if (!cancelled) {
          setSessionReady(false);
          setMessage(
            "Reset link expired or invalid. Please request a new reset link."
          );
        }
      } finally {
        if (!cancelled) {
          setVerifying(false);
        }
      }
    }

    void verifyRecoverySession();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!sessionReady) {
      setMessage("Please open a valid password reset link first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        throw error;
      }

      setPasswordUpdated(true);
      setPassword("");
      setSessionReady(false);

      setMessage(
        "Password updated successfully! You can now sign in with your new password."
      );
    } catch (error) {
      console.error("Password update error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-5 py-12 text-white">
      <div className="w-full max-w-md">
        <form
          onSubmit={handleReset}
          className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-8"
        >
          <h1 className="text-3xl font-bold">
            Reset Password
          </h1>

          {verifying ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-400">
                Verifying your password reset link...
              </p>
            </div>
          ) : passwordUpdated ? (
            <div className="space-y-5">
              <p
                role="status"
                className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300"
              >
                {message}
              </p>

              <Link
                href="/auth"
                className="block w-full rounded-xl bg-orange-500 px-4 py-3 text-center font-bold text-black transition hover:bg-orange-400"
              >
                Go to Sign In
              </Link>
            </div>
          ) : sessionReady ? (
            <>
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-2 block text-sm"
                >
                  New Password
                </label>

                <input
                  id="new-password"
                  type="password"
                  minLength={6}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 outline-none transition focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !sessionReady}
                className="w-full rounded-xl bg-orange-500 px-4 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Please wait..." : "Update Password"}
              </button>

              {message && (
                <p
                  role="status"
                  aria-live="polite"
                  className="break-words text-sm text-orange-300"
                >
                  {message}
                </p>
              )}
            </>
          ) : (
            <div className="space-y-5">
              <p
                role="status"
                className="break-words text-sm text-orange-300"
              >
                {message}
              </p>

              <Link
                href="/auth"
                className="block w-full rounded-xl bg-orange-500 px-4 py-3 text-center font-bold text-black transition hover:bg-orange-400"
              >
                Back to Sign In
              </Link>
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
