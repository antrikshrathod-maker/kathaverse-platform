 
"use client";

import {
  Swords,
  Sparkles,
  Heart,
  Ghost,
  Drama,
  Eye,
  Orbit,
  HandFist,
  Compass,
  Brain,
  Castle,
  Shield,
  Flame,
  Smile,
  BookOpen,
  Atom,
  Dumbbell,
  Trophy,
  Hourglass,
  Skull,
  type LucideIcon,
} from "lucide-react";

export type Genre =
  | "Action"
  | "Adventure"
  | "Fantasy"
  | "Romance"
  | "Mystery"
  | "Thriller"
  | "Horror"
  | "Comedy"
  | "Drama"
  | "Sci-Fi"
  | "Supernatural"
  | "Psychological"
  | "Slice of Life"
  | "Sports"
  | "Historical"
  | "Martial Arts"
  | "Isekai"
  | "Survival";

type GenreConfig = {
  icon: LucideIcon;
  color: string;
  glow: string;
  tagline: string;
};

const genreConfig: Record<Genre, GenreConfig> = {
  Action: {
    icon: Swords,
    color: "#ff4545",
    glow: "rgba(255,69,69,0.22)",
    tagline: "BATTLE BEYOND LIMITS",
  },

  Adventure: {
    icon: Compass,
    color: "#49e0c1",
    glow: "rgba(73,224,193,0.22)",
    tagline: "JOURNEYS NEVER END",
  },

  Fantasy: {
    icon: Sparkles,
    color: "#bd82ff",
    glow: "rgba(189,130,255,0.22)",
    tagline: "WORLDS BEYOND IMAGINATION",
  },

  Romance: {
    icon: Heart,
    color: "#ff91b8",
    glow: "rgba(255,145,184,0.22)",
    tagline: "STORIES OF THE HEART",
  },

  Mystery: {
    icon: Eye,
    color: "#73caff",
    glow: "rgba(115,202,255,0.22)",
    tagline: "UNRAVEL THE UNKNOWN",
  },

  Thriller: {
    icon: Shield,
    color: "#ff9b54",
    glow: "rgba(255,155,84,0.22)",
    tagline: "EVERY SECOND COUNTS",
  },

  Horror: {
    icon: Ghost,
    color: "#ff3939",
    glow: "rgba(255,57,57,0.22)",
    tagline: "FEAR BREEDS STORIES",
  },

  Comedy: {
    icon: Smile,
    color: "#ffd36b",
    glow: "rgba(255,211,107,0.22)",
    tagline: "LET LAUGHTER LIVE",
  },

  Drama: {
    icon: Drama,
    color: "#e58cff",
    glow: "rgba(229,140,255,0.22)",
    tagline: "EMOTIONS RUN DEEP",
  },

  "Sci-Fi": {
    icon: Orbit,
    color: "#50e5ff",
    glow: "rgba(80,229,255,0.22)",
    tagline: "BEYOND TOMORROW",
  },

  Supernatural: {
    icon: Flame,
    color: "#c084fc",
    glow: "rgba(192,132,252,0.22)",
    tagline: "BEYOND THE NATURAL",
  },

  Psychological: {
    icon: Brain,
    color: "#c5a1ff",
    glow: "rgba(197,161,255,0.22)",
    tagline: "THE MIND RUNS DEEP",
  },

  "Slice of Life": {
    icon: BookOpen,
    color: "#83baff",
    glow: "rgba(131,186,255,0.22)",
    tagline: "EVERYDAY EXTRAORDINARY",
  },

  Sports: {
    icon: Trophy,
    color: "#ffd166",
    glow: "rgba(255,209,102,0.22)",
    tagline: "CHASE THE VICTORY",
  },

  Historical: {
    icon: Castle,
    color: "#ff806b",
    glow: "rgba(255,128,107,0.22)",
    tagline: "ECHOES OF THE PAST",
  },

  "Martial Arts": {
    icon: HandFist,
    color: "#f5bd58",
    glow: "rgba(245,189,88,0.22)",
    tagline: "DISCIPLINE CREATES STRENGTH",
  },

  Isekai: {
    icon: Atom,
    color: "#8b9cff",
    glow: "rgba(139,156,255,0.22)",
    tagline: "A WORLD REBORN",
  },

  Survival: {
    icon: Hourglass,
    color: "#ff7043",
    glow: "rgba(255,112,67,0.22)",
    tagline: "SURVIVE AT ALL COSTS",
  },
};

type GenreEmblemProps = {
  genre: Genre;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  showLabel?: boolean;
  className?: string;
};

const sizeConfig = {
  sm: {
    icon: 25,
    padding: "p-3",
    title: "text-sm",
    tagline: "text-[8px]",
  },

  md: {
    icon: 42,
    padding: "p-5",
    title: "text-lg",
    tagline: "text-[9px]",
  },

  lg: {
    icon: 64,
    padding: "p-7",
    title: "text-2xl",
    tagline: "text-[10px]",
  },
};

export default function GenreEmblem({
  genre,
  size = "md",
  showTagline = false,
  showLabel = true,
  className = "",
}: GenreEmblemProps) {
  const config = genreConfig[genre];
  const Icon = config.icon;
  const dimensions = sizeConfig[size];

  return (
    <div
      className={`group relative flex flex-col items-center text-center ${className}`}
      style={
        {
          "--genre-color": config.color,
          "--genre-glow": config.glow,
        } as React.CSSProperties
      }
    >
      <div
        className={`relative flex aspect-square w-full max-w-44 items-center justify-center overflow-hidden border border-white/10 bg-zinc-950 ${dimensions.padding} transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[var(--genre-color)]`}
        style={{
          boxShadow: `inset 0 0 30px var(--genre-glow)`,
        }}
      >
        <div
          className="absolute inset-2 border border-white/10"
          style={{
            clipPath:
              "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
          }}
        />

        <div
          className="absolute inset-[14%] rounded-full border"
          style={{
            borderColor: "var(--genre-color)",
            opacity: 0.35,
          }}
        />

        <div className="absolute inset-[22%] rounded-full border border-white/10" />

        <Icon
          size={dimensions.icon}
          strokeWidth={1.35}
          className="relative z-10 transition-transform duration-300 group-hover:scale-110"
          style={{
            color: "var(--genre-color)",
            filter: "drop-shadow(0 0 12px var(--genre-glow))",
          }}
        />

        <span
          className="absolute left-1/2 top-0 h-2 w-px -translate-x-1/2"
          style={{ backgroundColor: "var(--genre-color)" }}
        />

        <span
          className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2"
          style={{ backgroundColor: "var(--genre-color)" }}
        />
      </div>

      {showLabel && (
        <h3
          className={`mt-3 font-semibold uppercase tracking-[0.16em] ${dimensions.title}`}
          style={{ color: config.color }}
        >
          {genre}
        </h3>
      )}

      {showTagline && (
        <p
          className={`mt-2 max-w-40 uppercase leading-relaxed tracking-[0.18em] text-zinc-400 ${dimensions.tagline}`}
        >
          {config.tagline}
        </p>
      )}
    </div>
  );
}
