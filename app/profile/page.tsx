
"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

type Profile = {
  display_name: string;
  bio: string;
  avatar_url: string | null;
};

export default function ProfilePage() {
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile>({
    display_name: "",
    bio: "",
    avatar_url: null,
  });

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        setLoading(true);
        setError("");

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          window.location.href = "/login";
          return;
        }

        const { data, error: profileError } = await supabase
          .from("creator_profiles")
          .select("display_name, bio, avatar_url")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (!cancelled) {
          setUserId(user.id);
          setEmail(user.email || "");
          setProfile({
            display_name: data?.display_name || "",
            bio: data?.bio || "",
            avatar_url: data?.avatar_url || null,
          });
        }
      } catch (err) {
        console.error("Profile loading error:", err);

        if (!cancelled) {
          setError("Could not load your profile. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    setMessage("");
    setError("");

    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a JPG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    setAvatarFile(file);
  }

  async function handleAvatarUpload(): Promise<string | null> {
    if (!avatarFile || !userId) return profile.avatar_url;

    setUploading(true);

    try {
      const fileExtension = avatarFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${userId}/${Date.now()}.${fileExtension}`;

      const { error: uploadError } = await supabase.storage
        .from("creator-avatars")
        .upload(filePath, avatarFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: avatarFile.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("creator-avatars")
        .getPublicUrl(filePath);

      return data.publicUrl;
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in first.");

      const avatarUrl = await handleAvatarUpload();

      const { error: saveError } = await supabase
        .from("creator_profiles")
        .upsert(
          {
            user_id: user.id,
            display_name: profile.display_name.trim(),
            bio: profile.bio.trim(),
            avatar_url: avatarUrl,
          },
          { onConflict: "user_id" }
        );

      if (saveError) throw saveError;

      setProfile((current) => ({
        ...current,
        avatar_url: avatarUrl,
      }));

      setAvatarFile(null);
      setMessage("Profile updated successfully!");
    } catch (err) {
      console.error("Profile save error:", err);
      setError("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveAvatar() {
    setError("");
    setMessage("");

    if (!userId) return;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in first.");

      const { error: updateError } = await supabase
        .from("creator_profiles")
        .upsert(
          {
            user_id: user.id,
            display_name: profile.display_name,
            bio: profile.bio,
            avatar_url: null,
          },
          { onConflict: "user_id" }
        );

      if (updateError) throw updateError;

      setProfile((current) => ({
        ...current,
        avatar_url: null,
      }));

      setAvatarFile(null);
      setMessage("Profile photo removed.");
    } catch (err) {
      console.error("Avatar removal error:", err);
      setError("Could not remove profile photo.");
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setChangingPassword(true);

    try {
      const { error: passwordError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (passwordError) throw passwordError;

      setNewPassword("");
      setConfirmPassword("");
      setMessage("Password updated successfully!");
    } catch (err) {
      console.error("Password update error:", err);
      setError("Could not update password. Please try again.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleLogout() {
    const confirmed = window.confirm("Are you sure you want to log out?");

    if (!confirmed) return;

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError("Could not log out. Please try again.");
      return;
    }

    window.location.href = "/login";
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
        <p className="text-lg font-bold">Loading your profile...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <header className="border-b border-white/10 bg-black/30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <Link href="/" className="text-xl font-black tracking-[0.18em]">
            KATHA<span className="text-orange-500">VERSE</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-4 text-sm text-gray-300">
            <Link href="/" className="transition hover:text-orange-400">
              Home
            </Link>
            <Link href="/explore" className="transition hover:text-orange-400">
              Explore
            </Link>
            <Link href="/library" className="transition hover:text-orange-400">
              My Library
            </Link>
            <Link href="/profile" className="font-bold text-orange-400">
              Profile
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-12 md:py-16">
        <div className="mb-10">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.35em] text-orange-400">
            Account management
          </p>

          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
            My Profile<span className="text-orange-500">.</span>
          </h1>

          <p className="mt-4 text-gray-400">
            Manage your KATHAVERSE profile and account settings.
          </p>
        </div>

        {message && (
          <div className="mb-6 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        <section className="mb-8 rounded-2xl border border-white/10 bg-[#111114] p-6 sm:p-8">
          <h2 className="mb-7 text-2xl font-black">Profile Information</h2>

          <form onSubmit={handleSaveProfile}>
            <div className="mb-8 flex flex-col items-center gap-5 sm:flex-row">
              <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-orange-500/40 bg-white/[0.05]">
                {avatarFile ? (
                  <img
                    src={URL.createObjectURL(avatarFile)}
                    alt="Profile preview"
                    className="h-full w-full object-cover"
                  />
                ) : profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-black text-orange-400">
                    {profile.display_name.charAt(0).toUpperCase() || "U"}
                  </span>
                )}
              </div>

              <div className="text-center sm:text-left">
                <p className="font-bold">Profile Photo</p>
                <p className="mt-1 text-sm text-gray-400">
                  JPG, PNG or WebP. Maximum 5 MB.
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
                  <label className="cursor-pointer rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-orange-400">
                    Change Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>

                  {(profile.avatar_url || avatarFile) && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-bold text-red-400 hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mb-6">
              <label className="mb-2 block text-sm font-bold">
                Display Name
              </label>
              <input
                type="text"
                value={profile.display_name}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    display_name: event.target.value,
                  }))
                }
                maxLength={60}
                required
                placeholder="Enter your display name"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none focus:border-orange-500"
              />
              <p className="mt-2 text-right text-xs text-gray-500">
                {profile.display_name.length}/60
              </p>
            </div>

            <div className="mb-7">
              <label className="mb-2 block text-sm font-bold">Bio</label>
              <textarea
                value={profile.bio}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    bio: event.target.value,
                  }))
                }
                maxLength={500}
                rows={5}
                placeholder="Tell readers something about yourself..."
                className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none focus:border-orange-500"
              />
              <p className="mt-2 text-right text-xs text-gray-500">
                {profile.bio.length}/500
              </p>
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full rounded-xl bg-orange-500 px-6 py-3 font-extrabold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving || uploading ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </section>

        <section className="mb-8 rounded-2xl border border-white/10 bg-[#111114] p-6 sm:p-8">
          <h2 className="mb-6 text-2xl font-black">Account Information</h2>

          <label className="mb-2 block text-sm font-bold">
            Email Address
          </label>

          <input
            type="email"
            value={email}
            readOnly
            className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-gray-400 outline-none"
          />

          <p className="mt-2 text-xs text-gray-500">
            This is the email address associated with your account.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-white/10 bg-[#111114] p-6 sm:p-8">
          <h2 className="mb-6 text-2xl font-black">Change Password</h2>

          <form onSubmit={handlePasswordChange}>
            <div className="mb-5">
              <label className="mb-2 block text-sm font-bold">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="Enter new password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none focus:border-orange-500"
              />
            </div>

            <div className="mb-6">
              <label className="mb-2 block text-sm font-bold">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="Confirm new password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none focus:border-orange-500"
              />
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="w-full rounded-xl border border-orange-500/50 px-6 py-3 font-bold text-orange-400 transition hover:bg-orange-500/10 disabled:opacity-60 sm:w-auto"
            >
              {changingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-red-500/20 bg-[#111114] p-6 sm:p-8">
          <h2 className="text-2xl font-black">Account Actions</h2>

          <p className="mt-3 text-sm leading-6 text-gray-400">
            Sign out of your KATHAVERSE account on this device.
          </p>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-6 rounded-xl border border-red-500/50 px-6 py-3 font-bold text-red-400 transition hover:bg-red-500/10"
          >
            Log Out
          </button>
        </section>
      </section>

      <footer className="border-t border-white/10 px-5 py-7 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} KATHAVERSE. Stories beyond boundaries.
      </footer>
    </main>
  );
}
