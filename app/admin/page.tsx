 
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  BookOpen,
  UserCheck,
  Flag,
  BarChart3,
  Settings,
  LogOut,
  Loader2,
  LayoutDashboard,
} from "lucide-react";

import { supabase } from "@/app/lib/supabase";
import AdminStats from "./AdminStats";

type AdminRole = "super_admin" | "admin" | "moderator";

export default function AdminDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | "">("");

  useEffect(() => {
    let isMounted = true;

    async function checkAdminAccess() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/auth");
          return;
        }

        const { data: adminData, error: adminError } =
          await supabase
            .from("admin_users")
            .select("role, is_active")
            .eq("id", user.id)
            .maybeSingle();

        const validRoles: AdminRole[] = [
          "super_admin",
          "admin",
          "moderator",
        ];

        if (
          adminError ||
          !adminData ||
          !adminData.is_active ||
          !validRoles.includes(adminData.role as AdminRole)
        ) {
          if (isMounted) {
            setAuthorized(false);
          }
          return;
        }

        if (isMounted) {
          setAdminRole(adminData.role as AdminRole);
          setAuthorized(true);
        }
      } catch (error) {
        console.error("Admin access error:", error);

        if (isMounted) {
          setAuthorized(false);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    checkAdminAccess();

    return () => {
      isMounted = false;
    };
  }, [router]);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Admin logout error:", error);
      return;
    }

    router.replace("/auth");
  }

  const isSuperAdmin = adminRole === "super_admin";
  const isAdmin = adminRole === "admin";
  const isModerator = adminRole === "moderator";

  const canManageUsers = isSuperAdmin || isAdmin;
  const canManageCreators = isSuperAdmin || isAdmin;
  const canManageStories = isSuperAdmin || isAdmin;
  const canViewAnalytics = isSuperAdmin || isAdmin;
  const canModerate = isSuperAdmin || isAdmin || isModerator;

  const allMenuItems = [
    {
      name: "Overview",
      icon: LayoutDashboard,
      visible: true,
      action: () => router.push("/admin"),
    },
    {
      name: "User Management",
      icon: Users,
      visible: canManageUsers,
      action: () => router.push("/admin/users"),
    },
    {
      name: "Creator Management",
      icon: UserCheck,
      visible: canManageCreators,
      action: () => router.push("/admin/creators"),
    },
    {
      name: "Story Management",
      icon: BookOpen,
      visible: canManageStories,
      action: () => router.push("/admin/stories"),
    },
    {
      name: "Content Moderation",
      icon: Flag,
      visible: canModerate,
      action: () => router.push("/admin/reports"),
    },
    {
      name: "Analytics",
      icon: BarChart3,
      visible: canViewAnalytics,
      action: () => router.push("/admin/analytics"),
    },
    {
      name: "Settings",
      icon: Settings,
      visible: true,
      action: () => router.push("/admin/settings"),
    },
  ];

  const menuItems = allMenuItems.filter((item) => item.visible);

  const allModuleItems = [
    {
      title: "User Management",
      description: "Manage registered accounts",
      icon: Users,
      visible: canManageUsers,
      action: () => router.push("/admin/users"),
    },
    {
      title: "Creator Management",
      description: "Manage creator accounts",
      icon: UserCheck,
      visible: canManageCreators,
      action: () => router.push("/admin/creators"),
    },
    {
      title: "Story Management",
      description: "Review and manage platform stories",
      icon: BookOpen,
      visible: canManageStories,
      action: () => router.push("/admin/stories"),
    },
    {
      title: "Content Moderation",
      description: "Review reported stories and chapters",
      icon: Flag,
      visible: canModerate,
      action: () => router.push("/admin/reports"),
    },
    {
      title: "Analytics",
      description: "Monitor platform activity and statistics",
      icon: BarChart3,
      visible: canViewAnalytics,
      action: () => router.push("/admin/analytics"),
    },
    {
      title: "Admin Settings",
      description: "Manage administrator account and security",
      icon: Settings,
      visible: true,
      action: () => router.push("/admin/settings"),
    },
  ];

  const moduleItems = allModuleItems.filter(
    (item) => item.visible
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090f] text-white">
        <Loader2 className="mr-3 animate-spin" />
        Checking admin access...
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090f] p-6 text-white">
        <ShieldCheck size={55} className="mb-4 text-red-400" />

        <h1 className="text-2xl font-bold">
          Access Denied
        </h1>

        <p className="mt-2 text-center text-gray-400">
          You do not have permission to access the Admin Dashboard.
        </p>

        <button
          onClick={() => router.replace("/")}
          className="mt-6 rounded-xl bg-purple-600 px-6 py-3 font-semibold"
        >
          Go to Homepage
        </button>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen bg-[#09090f] text-white">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#101019] p-5 md:flex">
        <div className="mb-10 flex items-center gap-3">
          <div className="rounded-xl bg-purple-600 p-2">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold">KATHAVERSE</h1>
            <p className="text-xs text-purple-300">
              Admin Panel
            </p>
          </div>
        </div>

        <nav className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                onClick={item.action}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                <Icon size={19} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/10 pt-5">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 text-sm text-gray-400 hover:text-red-400"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Dashboard */}
      <section className="min-w-0 flex-1">
        <header className="flex h-20 items-center justify-between border-b border-white/10 px-6 md:px-10">
          <div>
            <h2 className="text-xl font-bold">
              Admin Overview
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Manage your KATHAVERSE platform
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-full bg-purple-500/15 p-2">
              <ShieldCheck
                className="text-purple-300"
                size={22}
              />
            </div>

            <div>
              <p className="text-sm font-semibold">
                Administrator
              </p>

              <p className="text-xs capitalize text-purple-300">
                {adminRole.replace("_", " ")}
              </p>
            </div>
          </div>
        </header>

        <div className="p-6 md:p-10">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">
              Welcome to KATHAVERSE
            </h1>

            <p className="mt-2 text-gray-400">
              Your platform administration center.
            </p>
          </div>

          {canViewAnalytics && <AdminStats />}

          {!canViewAnalytics && isModerator && (
            <div className="mb-8 rounded-2xl border border-purple-500/20 bg-purple-500/10 p-5">
              <h3 className="font-semibold text-purple-200">
                Moderator Workspace
              </h3>

              <p className="mt-2 text-sm text-gray-300">
                Review reported content and help maintain the KATHAVERSE community.
              </p>
            </div>
          )}

          {/* Administration Modules */}
          <div className="mt-10">
            <h2 className="mb-5 text-xl font-bold">
              Administration Modules
            </h2>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {moduleItems.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.title}
                    onClick={item.action}
                    className="rounded-2xl border border-white/10 bg-[#151521] p-6 text-left transition hover:border-purple-500/50"
                  >
                    <div className="mb-5 inline-flex rounded-xl bg-purple-500/15 p-3">
                      <Icon
                        size={24}
                        className="text-purple-300"
                      />
                    </div>

                    <h3 className="text-lg font-semibold">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-sm text-gray-400">
                      {item.description}
                    </p>

                    <p className="mt-5 text-xs text-purple-300">
                      Open Module →
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
