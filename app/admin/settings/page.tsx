 
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Settings,
  ShieldCheck,
  User,
  Mail,
  LogOut,
  Loader2,
  AlertCircle,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "@/app/lib/supabase";

type AdminRole = "super_admin" | "admin" | "moderator";

type AdminProfile = {
  role: AdminRole;
  is_active: boolean;
};

const VALID_ROLES: AdminRole[] = [
  "super_admin",
  "admin",
  "moderator",
];

export default function AdminSettingsPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadAdminDetails() {
      try {
        setLoading(true);
        setError("");

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/auth");
          return;
        }

        const { data, error: adminError } = await supabase
          .from("admin_users")
          .select("role, is_active")
          .eq("id", user.id)
          .maybeSingle();

        if (adminError || !data) {
          if (isMounted) {
            setError("Unable to verify administrator account.");
          }
          return;
        }

        if (
          !data.is_active ||
          !VALID_ROLES.includes(data.role as AdminRole)
        ) {
          if (isMounted) {
            setAdmin(null);
            setError("Your administrator access is inactive or unauthorized.");
          }
          return;
        }

        if (isMounted) {
          setEmail(user.email || "");
          setAdmin({
            role: data.role as AdminRole,
            is_active: data.is_active,
          });
        }
      } catch {
        if (isMounted) {
          setError("Something went wrong while loading settings.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadAdminDetails();

    return () => {
      isMounted = false;
    };
  }, [router]);

  async function handleSignOut() {
    try {
      setSigningOut(true);
      setError("");

      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        setError("Unable to sign out. Please try again.");
        return;
      }

      router.replace("/auth");
    } catch {
      setError("Something went wrong while signing out.");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        <Loader2 className="animate-spin mr-3" size={24} />
        Loading settings...
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
          <AlertCircle className="text-red-400 mx-auto mb-4" size={40} />

          <h1 className="text-xl font-bold mb-3">
            Access Denied
          </h1>

          <p className="text-gray-400 mb-6">
            {error || "You are not authorized to access admin settings."}
          </p>

          <button
            onClick={() => router.replace("/admin")}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 transition"
          >
            Back to Dashboard
          </button>

          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="block mx-auto mt-4 text-sm text-gray-400 hover:text-white disabled:opacity-50"
          >
            {signingOut ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-4 md:p-8">
      <div className="max-w-5xl mx-auto">

        <button
          onClick={() => router.push("/admin")}
          className="flex items-center gap-2 text-gray-400 hover:text-white mb-8"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>

        <div className="flex items-center gap-4 mb-8">
          <div className="p-3 bg-blue-600/20 rounded-xl">
            <Settings className="text-blue-400" size={30} />
          </div>

          <div>
            <h1 className="text-3xl font-bold">Admin Settings</h1>
            <p className="text-gray-400 mt-1">
              Manage your administrator account and security information.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-3">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        {/* Admin Account */}

        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <User className="text-blue-400" size={22} />
            <h2 className="text-xl font-semibold">Admin Account</h2>
          </div>

          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gray-800 rounded-xl">
                <Mail className="text-gray-300" size={22} />
              </div>

              <div>
                <p className="text-sm text-gray-400">Email Address</p>
                <p className="font-medium break-all">
                  {email || "Not available"}
                </p>
              </div>
            </div>

            <div className="border-t border-gray-800" />

            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-sm text-gray-400">Administrator Role</p>
                <p className="font-medium capitalize">
                  {admin.role.replace("_", " ")}
                </p>
              </div>

              <span className="px-3 py-1 rounded-full text-sm bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {admin.role}
              </span>
            </div>

            <div className="border-t border-gray-800" />

            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-sm text-gray-400">Account Status</p>
                <p className="font-medium">Administrator Access</p>
              </div>

              <span className="flex items-center gap-2 text-green-400 text-sm">
                <CheckCircle size={17} />
                Active
              </span>
            </div>
          </div>
        </section>

        {/* Security */}

        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-5">
            <ShieldCheck className="text-green-400" size={22} />
            <h2 className="text-xl font-semibold">Security</h2>
          </div>

          <div className="p-4 rounded-xl bg-gray-800/70">
            <p className="font-medium mb-1">Administrator Protection</p>
            <p className="text-sm text-gray-400 leading-relaxed">
              Administrative operations should be verified on the server.
              Only authorized and active administrators should have access
              to protected admin APIs and data.
            </p>
          </div>
        </section>

        {/* Session */}

        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5">
            <LogOut className="text-red-400" size={22} />
            <h2 className="text-xl font-semibold">Session</h2>
          </div>

          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="font-medium">Sign Out</p>
              <p className="text-sm text-gray-400 mt-1">
                Sign out from your administrator account.
              </p>
            </div>

            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 transition"
            >
              {signingOut ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <LogOut size={18} />
              )}

              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </section>

        <p className="text-center text-gray-600 text-sm mt-8">
          KATHAVERSE Admin Panel
        </p>
      </div>
    </div>
  );
}
