 
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  FileEdit,
  UserRound,
  Eye,
  TrendingUp,
  ImagePlus,
  ChevronRight,
  Menu,
  X,
  Bell,
  Search,
  ListVideo,
  Upload,
  Trash2,
  Image as ImageIcon,
  Pencil,
  Layers,
  Images,
  CheckCircle,
  SlidersHorizontal,
  ArrowUpDown,
} from "lucide-react";

type DashboardTab = "overview" | "series" | "create" | "drafts" | "profile";
type StoryStatus = "Published" | "Draft";
type StoryType = "Manga" | "Manhwa" | "Single";
type SortOrder = "newest" | "oldest" | "az";

type Story = {
  id: string;
  title: string;
  type: StoryType;
  genre: string;
  description: string;
  cover_url: string | null;
  created_at: string;
  status: StoryStatus;
  chapters: number;
};

type Analytics = {
  totalSeries: number;
  publishedSeries: number;
  draftSeries: number;
  totalChapters: number;
  publishedChapters: number;
  totalPages: number;
};

const navigation = [
  { id: "overview" as DashboardTab, label: "Overview", icon: LayoutDashboard },
  { id: "series" as DashboardTab, label: "My Series", icon: BookOpen },
  { id: "create" as DashboardTab, label: "Create New Series", icon: PlusCircle },
  { id: "drafts" as DashboardTab, label: "My Drafts", icon: FileEdit },
  { id: "profile" as DashboardTab, label: "Creator Profile", icon: UserRound },
];

const genres = [
  "Action", "Adventure", "Fantasy", "Romance", "Mystery", "Thriller",
  "Horror", "Comedy", "Drama", "Sci-Fi", "Supernatural", "Psychological",
  "Slice of Life", "Sports", "Historical", "Martial Arts", "Isekai", "Survival",
];

const MAX_COVER_SIZE = 5 * 1024 * 1024;
const ALLOWED_COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

const emptyAnalytics: Analytics = {
  totalSeries: 0,
  publishedSeries: 0,
  draftSeries: 0,
  totalChapters: 0,
  publishedChapters: 0,
  totalPages: 0,
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 text-white outline-none focus:border-orange-500";
   function generateSlug(title: string) {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || "series";
}

export default function CreatorDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [analytics, setAnalytics] = useState<Analytics>(emptyAnalytics);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  const [seriesTitle, setSeriesTitle] = useState("");
  const [seriesType, setSeriesType] = useState<StoryType>("Manga");
  const [seriesGenre, setSeriesGenre] = useState("Action");
  const [seriesDescription, setSeriesDescription] = useState("");

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null);
  const [originalCoverUrl, setOriginalCoverUrl] = useState<string | null>(null);

  const [creatorName, setCreatorName] = useState("New Creator");
  const [creatorBio, setCreatorBio] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  // Creator Avatar states
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarSaving, setAvatarSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "info">("info");

  function showMessage(
    text: string,
    type: "success" | "error" | "info" = "info"
  ) {
    setMessage(text);
    setMessageType(type);
  }

  function changeTab(tab: DashboardTab) {
    setActiveTab(tab);
    setMobileMenu(false);
    setMessage("");

    if (tab === "profile") {
      void loadCreatorProfile();
    }
  }

  // Cover image functions
  function clearCoverPreview() {
    if (coverPreview.startsWith("blob:")) {
      URL.revokeObjectURL(coverPreview);
    }
    setCoverPreview("");
  }

  function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!ALLOWED_COVER_TYPES.includes(file.type)) {
      showMessage("Please select a JPG, PNG or WebP image.", "error");
      return;
    }

    if (file.size > MAX_COVER_SIZE) {
      showMessage("Cover image must be 5 MB or smaller.", "error");
      return;
    }

    clearCoverPreview();
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setMessage("");
  }

  function removeCover() {
    clearCoverPreview();
    setCoverFile(null);
    setMessage("");
  }

  function resetSeriesForm() {
    clearCoverPreview();
    setCoverFile(null);
    setOriginalCoverUrl(null);
    setEditingSeriesId(null);
    setSeriesTitle("");
    setSeriesType("Manga");
    setSeriesGenre("Action");
    setSeriesDescription("");
  }

  // Avatar image functions
  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!ALLOWED_COVER_TYPES.includes(file.type)) {
      showMessage("Please select a JPG, PNG or WebP avatar.", "error");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showMessage("Avatar image must be 5 MB or smaller.", "error");
      return;
    }

    if (avatarPreview.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setMessage("");
  }

  function removeAvatar() {
    if (avatarPreview.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }

    setAvatarFile(null);
    setAvatarPreview("");
    setMessage("");
  }

  async function uploadAvatar(userId: string, file: File) {
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${userId}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from("creator-avatars")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("creator-avatars")
      .getPublicUrl(filePath);

    return { url: data.publicUrl, path: filePath };
  }

  function getAvatarStoragePath(url: string | null) {
    if (!url) return null;

    const marker = "/storage/v1/object/public/creator-avatars/";
    const index = url.indexOf(marker);

    if (index === -1) return null;

    try {
      return decodeURIComponent(url.slice(index + marker.length));
    } catch {
      return url.slice(index + marker.length);
    }
  }

  useEffect(() => {
    void loadSeries();
    void loadCreatorProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (coverPreview.startsWith("blob:")) {
        URL.revokeObjectURL(coverPreview);
      }
    };
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      if (avatarPreview.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  async function loadSeries() {
    setLoading(true);
    setAnalyticsLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setStories([]);
        setAnalytics(emptyAnalytics);
        showMessage("Please log in to access your Creator Dashboard.", "info");
        return;
      }

      const { data, error } = await supabase
        .from("creator_series")
        .select(
          "id, title, story_type, genre, description, cover_url, status, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const loadedSeries = data || [];
      const seriesIds = loadedSeries.map((item) => item.id);

      let loadedChapters: {
        id: string;
        series_id: string;
        status: string;
      }[] = [];

      let loadedPages: {
        id: string;
        chapter_id: string;
      }[] = [];

      if (seriesIds.length > 0) {
        const { data: chapterData, error: chapterError } = await supabase
          .from("creator_chapters")
          .select("id, series_id, status")
          .in("series_id", seriesIds);

        if (chapterError) throw chapterError;

        loadedChapters = chapterData || [];

        const chapterIds = loadedChapters.map((chapter) => chapter.id);

        if (chapterIds.length > 0) {
          const { data: pageData, error: pageError } = await supabase
            .from("creator_pages")
            .select("id, chapter_id")
            .in("chapter_id", chapterIds);

          if (pageError) throw pageError;

          loadedPages = pageData || [];
        }
      }

      const chapterCounts = new Map<string, number>();

      loadedChapters.forEach((chapter) => {
        chapterCounts.set(
          chapter.series_id,
          (chapterCounts.get(chapter.series_id) || 0) + 1
        );
      });

      const formattedStories: Story[] = loadedSeries.map((item) => ({
        id: item.id,
        title: item.title,
        type: item.story_type as StoryType,
        genre: item.genre,
        description: item.description || "",
        cover_url: item.cover_url,
        created_at: item.created_at,
        status: item.status as StoryStatus,
        chapters: chapterCounts.get(item.id) || 0,
      }));

      setStories(formattedStories);

      setAnalytics({
        totalSeries: loadedSeries.length,
        publishedSeries: loadedSeries.filter(
          (item) => item.status === "Published"
        ).length,
        draftSeries: loadedSeries.filter(
          (item) => item.status === "Draft"
        ).length,
        totalChapters: loadedChapters.length,
        publishedChapters: loadedChapters.filter(
          (item) => item.status === "Published"
        ).length,
        totalPages: loadedPages.length,
      });

      setMessage("");
    } catch (error) {
      console.error("Load Creator Analytics error:", error);
      setStories([]);
      setAnalytics(emptyAnalytics);
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to load your Creator Dashboard.",
        "error"
      );
    } finally {
      setLoading(false);
      setAnalyticsLoading(false);
    }
  }

  async function loadCreatorProfile() {
    setProfileLoading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showMessage("Please log in to load your Creator Profile.", "error");
        return;
      }

      const { data, error } = await supabase
        .from("creator_profiles")
        .select("display_name, bio, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setCreatorName(data.display_name || "");
        setCreatorBio(data.bio || "");
        setAvatarUrl(data.avatar_url || null);
        setAvatarPreview(data.avatar_url || "");
      } else {
        setCreatorName("");
        setCreatorBio("");
        setAvatarUrl(null);
        setAvatarPreview("");
      }
    } catch (error) {
      console.error("Load creator profile error:", error);
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to load Creator Profile.",
        "error"
      );
    } finally {
      setProfileLoading(false);
    }
  }

  async function saveCreatorProfile() {
    if (!creatorName.trim()) {
      showMessage("Please enter your Creator Name.", "error");
      return;
    }

    setProfileSaving(true);
    setAvatarSaving(true);
    setMessage("");

    let newAvatarPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showMessage("Please log in before saving your profile.", "error");
        return;
      }

      let nextAvatarUrl = avatarUrl;

      if (avatarFile) {
        const uploaded = await uploadAvatar(user.id, avatarFile);
        nextAvatarUrl = uploaded.url;
        newAvatarPath = uploaded.path;
      } else if (!avatarPreview) {
        nextAvatarUrl = null;
      }

      const { error } = await supabase.from("creator_profiles").upsert(
        {
          user_id: user.id,
          display_name: creatorName.trim(),
          bio: creatorBio.trim(),
          avatar_url: nextAvatarUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

      if (error) throw error;

      const oldAvatarPath = getAvatarStoragePath(avatarUrl);

      if (
        oldAvatarPath &&
        (avatarFile || (!avatarPreview && !nextAvatarUrl))
      ) {
        const { error: cleanupError } = await supabase.storage
          .from("creator-avatars")
          .remove([oldAvatarPath]);

        if (cleanupError) {
          console.error("Old avatar cleanup error:", cleanupError);
        }
      }

      setCreatorName(creatorName.trim());
      setAvatarUrl(nextAvatarUrl);
      setAvatarFile(null);
      setAvatarPreview(nextAvatarUrl || "");

      showMessage("Creator Profile saved successfully!", "success");
    } catch (error) {
      console.error("Save creator profile error:", error);

      if (newAvatarPath) {
        await supabase.storage
          .from("creator-avatars")
          .remove([newAvatarPath]);
      }

      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to save Creator Profile.",
        "error"
      );
    } finally {
      setProfileSaving(false);
      setAvatarSaving(false);
    }
  }

  async function uploadCover(userId: string, file: File) {
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${userId}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from("creator-covers")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("creator-covers")
      .getPublicUrl(filePath);

    return { url: data.publicUrl, path: filePath };
  }

  function getCoverStoragePath(url: string | null) {
    if (!url) return null;

    const marker = "/storage/v1/object/public/creator-covers/";
    const index = url.indexOf(marker);

    if (index === -1) return null;

    try {
      return decodeURIComponent(url.slice(index + marker.length));
    } catch {
      return url.slice(index + marker.length);
    }
  }

  async function createSeries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!seriesTitle.trim()) {
      showMessage("Please enter your series title.", "error");
      return;
    }

    if (
      coverFile &&
      (!ALLOWED_COVER_TYPES.includes(coverFile.type) ||
        coverFile.size > MAX_COVER_SIZE)
    ) {
      showMessage(
        "Please select a valid cover image (JPG, PNG or WebP, max 5 MB).",
        "error"
      );
      return;
    }

    setSaving(true);
    setMessage("");

    let uploadedCoverPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showMessage("You must log in before creating a series.", "error");
        return;
      }

      let coverUrl: string | null = null;

      if (coverFile) {
        const uploaded = await uploadCover(user.id, coverFile);
        coverUrl = uploaded.url;
        uploadedCoverPath = uploaded.path;
      }

      const baseSlug = generateSlug(seriesTitle);

      const finalSlug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
      const { error } = await supabase.from("creator_series").insert({
      user_id: user.id,
      title: seriesTitle.trim(),
      slug: finalSlug,
      story_type: seriesType,
      genre: seriesGenre,
      description: seriesDescription.trim(),
      cover_url: coverUrl,
      status: "Draft",
     });

      if (error) throw error;

      resetSeriesForm();
      await loadSeries();
      setActiveTab("drafts");

      showMessage(
        "Your series and cover image have been saved successfully as a Draft!",
        "success"
      );
    } catch (error) {
      console.error("Create series error:", error);

      if (uploadedCoverPath) {
        await supabase.storage
          .from("creator-covers")
          .remove([uploadedCoverPath]);
      }

      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to save your series.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  function editStory(story: Story) {
    resetSeriesForm();

    setEditingSeriesId(story.id);
    setSeriesTitle(story.title);
    setSeriesType(story.type);
    setSeriesGenre(story.genre);
    setSeriesDescription(story.description);
    setOriginalCoverUrl(story.cover_url);
    setCoverPreview(story.cover_url || "");

    setActiveTab("create");
    setMessage("");
    setMobileMenu(false);
  }

  async function updateSeries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingSeriesId) return;

    if (!seriesTitle.trim()) {
      showMessage("Please enter your series title.", "error");
      return;
    }

    if (
      coverFile &&
      (!ALLOWED_COVER_TYPES.includes(coverFile.type) ||
        coverFile.size > MAX_COVER_SIZE)
    ) {
      showMessage(
        "Please select a valid cover image (JPG, PNG or WebP, max 5 MB).",
        "error"
      );
      return;
    }

    setSaving(true);
    setMessage("");

    let newCoverPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showMessage("Please log in before updating your series.", "error");
        return;
      }

      let coverUrl = coverPreview ? originalCoverUrl : null;

      if (coverFile) {
        const uploaded = await uploadCover(user.id, coverFile);
        coverUrl = uploaded.url;
        newCoverPath = uploaded.path;
      }

      const { error } = await supabase
        .from("creator_series")
        .update({
          title: seriesTitle.trim(),
          story_type: seriesType,
          genre: seriesGenre,
          description: seriesDescription.trim(),
          cover_url: coverUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingSeriesId)
        .eq("user_id", user.id);

      if (error) throw error;

      const oldCoverPath = getCoverStoragePath(originalCoverUrl);

      if (oldCoverPath && (coverFile || !coverUrl)) {
        const { error: cleanupError } = await supabase.storage
          .from("creator-covers")
          .remove([oldCoverPath]);

        if (cleanupError) {
          console.error("Old cover cleanup error:", cleanupError);
        }
      }

      resetSeriesForm();
      await loadSeries();
      setActiveTab("series");
      showMessage("Series updated successfully!", "success");
    } catch (error) {
      console.error("Update series error:", error);

      if (newCoverPath) {
        await supabase.storage
          .from("creator-covers")
          .remove([newCoverPath]);
      }

      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to update your series.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  // Publish Validation
  async function publishStory(id: string) {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        showMessage("Please log in first.", "error");
        return;
      }

      const { data: series, error: seriesError } = await supabase
        .from("creator_series")
        .select("id, title, story_type, genre, description, cover_url")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (seriesError) throw seriesError;

      if (!series) {
        showMessage("Series not found or access denied.", "error");
        return;
      }

      const missingRequirements: string[] = [];

      if (!series.title?.trim()) {
        missingRequirements.push("Add a Series Title.");
      }

      if (!series.genre?.trim()) {
        missingRequirements.push("Select a Genre.");
      }

      if (!series.description?.trim()) {
        missingRequirements.push("Add a Story Description.");
      }

      if (!series.cover_url) {
        missingRequirements.push("Upload a Cover Image.");
      }

      const { data: chapters, error: chapterError } = await supabase
        .from("creator_chapters")
        .select("id, status")
        .eq("series_id", id);

      if (chapterError) throw chapterError;

      if (!chapters || chapters.length === 0) {
        missingRequirements.push(
          series.story_type === "Single"
            ? "Create your standalone content item."
            : "Create at least one chapter or episode."
        );
      } else {
        const publishedChapters = chapters.filter(
          (chapter) => chapter.status === "Published"
        );

        if (publishedChapters.length === 0) {
          missingRequirements.push(
            "Publish at least one chapter, episode or content item."
          );
        } else {
          const publishedChapterIds = publishedChapters.map(
            (chapter) => chapter.id
          );

          const { data: pages, error: pageError } = await supabase
            .from("creator_pages")
            .select("id, chapter_id")
            .in("chapter_id", publishedChapterIds);

          if (pageError) throw pageError;

          if (!pages || pages.length === 0) {
            missingRequirements.push(
              "Upload at least one page to a published chapter or content item."
            );
          }
        }
      }

      if (missingRequirements.length > 0) {
        showMessage(
          "Your series is not ready to publish:\n• " +
            missingRequirements.join("\n• "),
          "error"
        );
        return;
      }

      const { error: publishError } = await supabase
        .from("creator_series")
        .update({
          status: "Published",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id);

      if (publishError) throw publishError;

      await loadSeries();

      showMessage(
        "Congratulations! Your series has been published successfully.",
        "success"
      );
    } catch (error) {
      console.error("Publish validation error:", error);

      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to publish this series.",
        "error"
      );
    }
  }

  async function deleteStory(id: string) {
    if (!window.confirm("Are you sure you want to delete this series?")) return;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        showMessage("Please log in first.", "error");
        return;
      }

      const { error } = await supabase
        .from("creator_series")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;

      await loadSeries();
      showMessage("Series deleted successfully.", "success");
    } catch (error) {
      console.error("Delete error:", error);
      showMessage(
        error instanceof Error ? error.message : "Unable to delete this series.",
        "error"
      );
    }
  }

  const draftStories = stories.filter(
    (story) => story.status === "Draft"
  );

  const sourceStories =
    activeTab === "drafts" ? draftStories : stories;

  const filteredStories = sourceStories
    .filter((story) =>
      story.title.toLowerCase().includes(searchTerm.trim().toLowerCase())
    )
    .filter((story) =>
      typeFilter === "All" || story.type === typeFilter
    )
    .filter((story) =>
      activeTab === "drafts" ||
      statusFilter === "All" ||
      story.status === statusFilter
    )
    .sort((a, b) => {
      if (sortOrder === "az") {
        return a.title.localeCompare(b.title);
      }

      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();

      return sortOrder === "oldest"
        ? dateA - dateB
        : dateB - dateA;
    });

  function resetFilters() {
    setSearchTerm("");
    setTypeFilter("All");
    setStatusFilter("All");
    setSortOrder("newest");
  }

  const creatorInitial = creatorName.trim()
    ? creatorName.trim().charAt(0).toUpperCase()
    : "C";

  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/10 bg-[#09090b]/95 px-5 py-4 backdrop-blur-xl lg:hidden">
        <Link href="/" className="text-xl font-black tracking-widest">
          KATHA<span className="text-orange-500">VERSE</span>
        </Link>

        <button
          onClick={() => setMobileMenu(!mobileMenu)}
          className="rounded-xl border border-white/10 p-2"
          aria-label="Toggle menu"
        >
          {mobileMenu ? <X /> : <Menu />}
        </button>
      </header>

      <div className="flex min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-white/10 bg-[#111113] p-5 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenu ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="mb-10 hidden lg:block">
            <Link href="/" className="text-2xl font-black tracking-widest">
              KATHA<span className="text-orange-500">VERSE</span>
            </Link>
            <p className="mt-2 text-xs tracking-widest text-gray-500">
              CREATOR STUDIO
            </p>
          </div>

          <div className="mb-6 rounded-2xl border border-orange-500/20 bg-orange-500/10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500 text-xl font-black text-black">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Creator avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  creatorInitial
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold">
                  {creatorName || "New Creator"}
                </p>
                <p className="text-xs text-orange-400">Creator Account</p>
              </div>
            </div>
          </div>

          <p className="mb-3 px-3 text-xs font-bold uppercase tracking-widest text-gray-600">
            Workspace
          </p>

          <nav className="flex flex-col gap-2">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id !== "create") resetSeriesForm();
                    changeTab(item.id);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                    activeTab === item.id
                      ? "bg-orange-500 text-black"
                      : "text-gray-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon size={19} />
                  {item.label}
                  {activeTab === item.id && (
                    <ChevronRight size={17} className="ml-auto" />
                  )}
                </button>
              );
            })}

            <Link
              href="/creator/chapters"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              <ListVideo size={19} />
              Manage Chapters & Episodes
              <ChevronRight size={17} className="ml-auto" />
            </Link>

            <Link
              href="/creator/pages"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              <ImagePlus size={19} />
              Manage Pages
              <ChevronRight size={17} className="ml-auto" />
            </Link>
          </nav>

          <div className="mt-auto border-t border-white/10 pt-5">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              <Eye size={18} />
              View Website
            </Link>
            <p className="mt-5 text-center text-xs text-gray-600">
              KATHAVERSE Creator Studio
            </p>
          </div>
        </aside>

        {mobileMenu && (
          <button
            aria-label="Close menu"
            onClick={() => setMobileMenu(false)}
            className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          />
        )}

        <div className="min-w-0 flex-1">
          <header className="hidden items-center justify-between border-b border-white/10 px-8 py-5 lg:flex">
            <div>
              <p className="text-sm text-gray-500">Creator Workspace</p>
              <h1 className="mt-1 text-xl font-bold">
                Welcome to Creator Studio
              </h1>
            </div>

            <div className="flex items-center gap-4">
              <div className="rounded-xl border border-white/10 p-3 text-gray-400">
                <Search size={19} />
              </div>
              <div className="rounded-xl border border-white/10 p-3 text-gray-400">
                <Bell size={19} />
              </div>
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-orange-500 font-black text-black">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Creator avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  creatorInitial
                )}
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-7xl p-5 sm:p-8">
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
                KATHAVERSE CREATOR STUDIO
              </p>
              <h1 className="mt-3 text-3xl font-black sm:text-4xl">
                {editingSeriesId
                  ? "Edit Existing Series"
                  : navigation.find((item) => item.id === activeTab)?.label}
              </h1>
              <p className="mt-3 text-sm leading-6 text-gray-400">
                Create, manage and publish your stories on KATHAVERSE.
              </p>
            </div>

            {message && (
              <div
                className={`mb-6 whitespace-pre-line rounded-xl border p-4 text-sm ${
                  messageType === "error"
                    ? "border-red-500/20 bg-red-500/10 text-red-300"
                    : messageType === "success"
                      ? "border-green-500/20 bg-green-500/10 text-green-300"
                      : "border-orange-500/20 bg-orange-500/10 text-orange-300"
                }`}
              >
                {message}
              </div>
            )}

            {loading && (
              <div className="mb-6 text-sm text-gray-400">
                Loading your Creator Dashboard...
              </div>
            )}

            {activeTab === "overview" && (
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">Creator Analytics</h2>
                    <p className="mt-1 text-xs text-gray-500">
                      Live statistics from your Creator Studio.
                    </p>
                  </div>

                  <button
                    onClick={() => void loadSeries()}
                    disabled={analyticsLoading || loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-gray-300 transition hover:bg-white/5 disabled:opacity-50"
                  >
                    <TrendingUp size={16} />
                    {analyticsLoading ? "Refreshing..." : "Refresh Analytics"}
                  </button>
                </div>

                <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <StatCard
                    icon={<BookOpen size={21} />}
                    title="Total Series"
                    value={String(analytics.totalSeries)}
                    description="Your created stories"
                  />
                  <StatCard
                    icon={<Eye size={21} />}
                    title="Published Series"
                    value={String(analytics.publishedSeries)}
                    description="Currently published"
                  />
                  <StatCard
                    icon={<FileEdit size={21} />}
                    title="Draft Series"
                    value={String(analytics.draftSeries)}
                    description="Work in progress"
                  />
                  <StatCard
                    icon={<Layers size={21} />}
                    title="Total Chapters"
                    value={String(analytics.totalChapters)}
                    description="All Manga chapters and Manhwa episodes"
                  />
                  <StatCard
                    icon={<CheckCircle size={21} />}
                    title="Published Chapters"
                    value={String(analytics.publishedChapters)}
                    description="Published chapters and episodes"
                  />
                  <StatCard
                    icon={<Images size={21} />}
                    title="Total Pages"
                    value={String(analytics.totalPages)}
                    description="Uploaded pages across your chapters"
                  />
                </div>

                <div className="mb-8 rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
                  <h2 className="text-xl font-bold">Quick Actions</h2>
                  <p className="mt-2 text-sm text-gray-400">
                    Start creating your next story.
                  </p>

                  <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <QuickAction
                      icon={<PlusCircle size={25} />}
                      title="Create New Series"
                      description="Start a new Manga, Manhwa or Single story."
                      onClick={() => {
                        resetSeriesForm();
                        changeTab("create");
                      }}
                    />
                    <QuickAction
                      icon={<BookOpen size={25} />}
                      title="Manage My Series"
                      description="View and manage your existing stories."
                      onClick={() => changeTab("series")}
                    />
                    <QuickAction
                      icon={<FileEdit size={25} />}
                      title="Continue Drafts"
                      description="Continue working on unpublished stories."
                      onClick={() => changeTab("drafts")}
                    />
                    <QuickAction
                      icon={<ListVideo size={25} />}
                      title="Manage Chapters & Episodes"
                      description="Create and manage story chapters and episodes."
                      onClick={() => {
                        window.location.href = "/creator/chapters";
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="text-xl font-bold">Recent Series</h2>
                    <button
                      onClick={() => changeTab("series")}
                      className="text-sm font-semibold text-orange-400 hover:text-orange-300"
                    >
                      View All →
                    </button>
                  </div>

                  <StoryList
                    stories={stories.slice(0, 3)}
                    onEdit={editStory}
                    onPublish={publishStory}
                    onDelete={deleteStory}
                  />
                </div>
              </div>
            )}

            {activeTab === "series" && (
              <section className="rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold">My Series</h2>
                    <p className="mt-2 text-sm text-gray-400">
                      Manage all your created stories.
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      resetSeriesForm();
                      changeTab("create");
                    }}
                    className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black hover:bg-orange-400"
                  >
                    <PlusCircle size={18} />
                    Create Series
                  </button>
                </div>

                <SeriesFilters
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  typeFilter={typeFilter}
                  setTypeFilter={setTypeFilter}
                  statusFilter={statusFilter}
                  setStatusFilter={setStatusFilter}
                  sortOrder={sortOrder}
                  setSortOrder={setSortOrder}
                  onReset={resetFilters}
                />

                <div className="mb-4 text-xs text-gray-500">
                  Showing {filteredStories.length} of {stories.length} series
                </div>

                <StoryList
                  stories={filteredStories}
                  onEdit={editStory}
                  onPublish={publishStory}
                  onDelete={deleteStory}
                />
              </section>
            )}

            {activeTab === "create" && (
              <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-8">
                <div className="mb-7">
                  <h2 className="text-xl font-bold">
                    {editingSeriesId ? "Edit Series Details" : "Create New Series"}
                  </h2>
                  <p className="mt-2 text-sm text-gray-400">
                    {editingSeriesId
                      ? "Update the information and cover of your existing story."
                      : "Enter the basic information about your new story."}
                  </p>
                </div>

                <form
                  onSubmit={editingSeriesId ? updateSeries : createSeries}
                  className="space-y-6"
                >
                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Series Title *
                    </label>
                    <input
                      value={seriesTitle}
                      onChange={(event) => setSeriesTitle(event.target.value)}
                      placeholder="Enter your story title"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Story Type *
                      </label>
                      <select
                        value={seriesType}
                        onChange={(event) =>
                          setSeriesType(event.target.value as StoryType)
                        }
                        className={inputClass}
                      >
                        <option value="Manga">Manga</option>
                        <option value="Manhwa">Manhwa</option>
                        <option value="Single">Single Mode</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Genre *
                      </label>
                      <select
                        value={seriesGenre}
                        onChange={(event) => setSeriesGenre(event.target.value)}
                        className={inputClass}
                      >
                        {genres.map((genre) => (
                          <option key={genre} value={genre}>
                            {genre}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Story Description
                    </label>
                    <textarea
                      value={seriesDescription}
                      onChange={(event) =>
                        setSeriesDescription(event.target.value)
                      }
                      rows={5}
                      placeholder="Write a short description about your story..."
                      className={`${inputClass} resize-y`}
                    />
                  </div>

                  <div className="rounded-xl border border-dashed border-white/20 bg-black/20 p-5">
                    <div className="mb-4 flex items-center gap-3">
                      <ImagePlus size={28} className="text-orange-400" />
                      <div>
                        <p className="font-semibold">Upload Cover Image</p>
                        <p className="mt-1 text-xs text-gray-500">
                          JPG, PNG or WebP · Maximum 5 MB
                        </p>
                      </div>
                    </div>

                    {coverPreview ? (
                      <div className="space-y-4">
                        <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                          <img
                            src={coverPreview}
                            alt="Series cover preview"
                            className="mx-auto max-h-80 w-auto object-contain"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="max-w-full truncate text-xs text-gray-400">
                            {coverFile?.name || "Current cover image"}
                          </p>
                          <button
                            type="button"
                            onClick={removeCover}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 size={15} />
                            Remove Image
                          </button>
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 transition hover:bg-white/5">
                          <ImageIcon size={16} />
                          Change Cover
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleCoverChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-white/10 bg-[#09090b] px-4 py-8 text-center transition hover:border-orange-500/50">
                        <Upload size={30} className="mb-3 text-orange-400" />
                        <span className="font-semibold">Choose Cover Image</span>
                        <span className="mt-2 text-xs text-gray-500">
                          Select an image from your device
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleCoverChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 border-t border-white/10 pt-6">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-orange-500 px-6 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {saving
                        ? editingSeriesId
                          ? "Updating Series..."
                          : "Saving Series..."
                        : editingSeriesId
                          ? "Save Changes"
                          : "Save as Draft"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        resetSeriesForm();
                        changeTab("series");
                      }}
                      className="rounded-xl border border-white/10 px-6 py-3 font-semibold text-gray-300 hover:bg-white/5"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {activeTab === "drafts" && (
              <section className="rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-7">
                <h2 className="text-xl font-bold">My Drafts</h2>
                <p className="mt-2 text-sm text-gray-400">
                  Unpublished stories that you are working on.
                </p>

                <div className="mt-6">
                  <SeriesFilters
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    typeFilter={typeFilter}
                    setTypeFilter={setTypeFilter}
                    statusFilter={statusFilter}
                    setStatusFilter={setStatusFilter}
                    sortOrder={sortOrder}
                    setSortOrder={setSortOrder}
                    onReset={resetFilters}
                    hideStatusFilter
                  />

                  <div className="mb-4 mt-3 text-xs text-gray-500">
                    Showing {filteredStories.length} of {draftStories.length} drafts
                  </div>

                  <StoryList
                    stories={filteredStories}
                    onEdit={editStory}
                    onPublish={publishStory}
                    onDelete={deleteStory}
                  />
                </div>
              </section>
            )}

            {activeTab === "profile" && (
              <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#111113] p-5 sm:p-8">
                <div className="mb-7 flex items-center gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-orange-500 text-3xl font-black text-black">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Creator avatar preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      creatorInitial
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Creator Profile</h2>
                    <p className="mt-1 text-sm text-gray-400">
                      Manage your creator information and profile picture.
                    </p>
                  </div>
                </div>

                {profileLoading ? (
                  <p className="py-6 text-sm text-gray-400">
                    Loading your profile...
                  </p>
                ) : (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-dashed border-white/20 bg-black/20 p-5">
                      <p className="mb-3 font-semibold">Creator Avatar</p>
                      <p className="mb-4 text-xs text-gray-500">
                        JPG, PNG or WebP · Maximum 5 MB
                      </p>

                      <div className="flex flex-wrap gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-black hover:bg-orange-400">
                          <Upload size={16} />
                          {avatarPreview ? "Change Avatar" : "Upload Avatar"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarChange}
                            className="hidden"
                          />
                        </label>

                        {avatarPreview && (
                          <button
                            type="button"
                            onClick={removeAvatar}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 size={15} />
                            Remove Avatar
                          </button>
                        )}
                      </div>

                      {avatarFile && (
                        <p className="mt-3 text-xs text-gray-400">
                          Selected: {avatarFile.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Creator Name
                      </label>
                      <input
                        value={creatorName}
                        onChange={(event) => setCreatorName(event.target.value)}
                        placeholder="Enter your creator name"
                        maxLength={60}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">
                        Creator Bio
                      </label>
                      <textarea
                        value={creatorBio}
                        onChange={(event) => setCreatorBio(event.target.value)}
                        rows={5}
                        maxLength={500}
                        placeholder="Tell readers about yourself..."
                        className={`${inputClass} resize-y`}
                      />
                      <p className="mt-2 text-right text-xs text-gray-500">
                        {creatorBio.length}/500 characters
                      </p>
                    </div>

                    <button
                      onClick={() => void saveCreatorProfile()}
                      disabled={profileSaving || profileLoading || avatarSaving}
                      className="rounded-xl bg-orange-500 px-6 py-3 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {profileSaving || avatarSaving
                        ? "Saving Profile..."
                        : "Save Profile"}
                    </button>

                    <p className="text-xs text-gray-500">
                      Your Creator Name, Bio and Avatar will be saved to your account.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function SeriesFilters({
  searchTerm,
  setSearchTerm,
  typeFilter,
  setTypeFilter,
  statusFilter,
  setStatusFilter,
  sortOrder,
  setSortOrder,
  onReset,
  hideStatusFilter = false,
}: {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  typeFilter: string;
  setTypeFilter: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  sortOrder: SortOrder;
  setSortOrder: (value: SortOrder) => void;
  onReset: () => void;
  hideStatusFilter?: boolean;
}) {
  return (
    <div className="mb-5 rounded-xl border border-white/10 bg-black/20 p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-300">
        <SlidersHorizontal size={16} className="text-orange-400" />
        Search, Filter & Sort
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search series title..."
            className="w-full rounded-lg border border-white/10 bg-[#09090b] py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-orange-500"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          className={inputClass}
        >
          <option value="All">All Story Types</option>
          <option value="Manga">Manga</option>
          <option value="Manhwa">Manhwa</option>
          <option value="Single">Single Mode</option>
        </select>

        {!hideStatusFilter && (
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={inputClass}
          >
            <option value="All">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
          </select>
        )}

        <select
          value={sortOrder}
          onChange={(event) =>
            setSortOrder(event.target.value as SortOrder)
          }
          className={inputClass}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="az">Title: A–Z</option>
        </select>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-gray-400 hover:bg-white/5 hover:text-white"
        >
          <ArrowUpDown size={14} />
          Reset Filters
        </button>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  title,
  value,
  description,
}: {
  icon: ReactNode;
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111113] p-5">
      <div className="flex items-center justify-between">
        <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
          {icon}
        </div>
        <TrendingUp size={17} className="text-gray-600" />
      </div>
      <p className="mt-5 text-sm text-gray-400">{title}</p>
      <h3 className="mt-2 text-3xl font-black">{value}</h3>
      <p className="mt-2 text-xs text-gray-500">{description}</p>
    </div>
  );
}

function QuickAction({
  icon,
  title,
  description,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group rounded-xl border border-white/10 bg-black/20 p-5 text-left transition hover:border-orange-500/50 hover:bg-orange-500/5"
    >
      <div className="mb-4 text-orange-400">{icon}</div>
      <h3 className="font-bold group-hover:text-orange-400">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-gray-500">{description}</p>
      <p className="mt-4 text-xs font-bold text-orange-400">
        Open Section →
      </p>
    </button>
  );
}

function StoryList({
  stories,
  onEdit,
  onPublish,
  onDelete,
}: {
  stories: Story[];
  onEdit: (story: Story) => void;
  onPublish: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (stories.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 p-10 text-center">
        <BookOpen size={35} className="mx-auto text-gray-600" />
        <h3 className="mt-4 font-bold">No stories found</h3>
        <p className="mt-2 text-sm text-gray-500">
          Try changing your search or filters, or create a new series.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {stories.map((story) => (
        <div
          key={story.id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/20 p-4"
        >
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-500/10 text-orange-400">
              {story.cover_url ? (
                <img
                  src={story.cover_url}
                  alt={`${story.title} cover`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BookOpen size={23} />
              )}
            </div>

            <div className="min-w-0">
              <h3 className="truncate font-bold">{story.title}</h3>
              <p className="mt-1 text-xs text-gray-500">
                {story.type} · {story.genre} · {story.chapters}{" "}
                {story.type === "Manhwa"
                  ? "Episodes"
                  : story.type === "Single"
                    ? "Content Items"
                    : "Chapters"}
              </p>

              <span
                className={`mt-2 inline-block rounded-full px-3 py-1 text-[10px] font-bold ${
                  story.status === "Published"
                    ? "bg-green-500/10 text-green-400"
                    : "bg-yellow-500/10 text-yellow-400"
                }`}
              >
                {story.status}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onEdit(story)}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 px-3 py-2 text-xs font-bold text-blue-400 hover:bg-blue-500/10"
            >
              <Pencil size={14} />
              Edit
            </button>

            {story.status === "Draft" && (
              <button
                onClick={() => onPublish(story.id)}
                className="rounded-lg border border-orange-500/30 px-3 py-2 text-xs font-bold text-orange-400 hover:bg-orange-500/10"
              >
                Publish
              </button>
            )}

            <button
              onClick={() => onDelete(story.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 px-3 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
