
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Verifying Google login...");

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      try {
        const { error } = await supabase.auth.exchangeCodeForSession(
          window.location.href
        );

        if (error) throw error;

        if (active) {
          window.location.replace("/");
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Google login failed. Please try again."
          );
        }
      }
    }

    handleCallback();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-5 text-white">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-orange-500">
          KATHAVERSE
        </h1>
        <p className="mt-4 text-sm text-gray-400">{message}</p>
      </div>
    </main>
  );
}
