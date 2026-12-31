"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  FolderGit2,
  Globe,
  Loader2,
  Lock,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";
import { ProjectVisibilityBadge } from "@/components/projects/ProjectVisibilityControl";
import { StarRatingSummaryPill } from "@/components/projects/ProjectRatingsPanel";

export interface ProjectDirectoryItem {
  id: string;
  ownerId: string;
  title: string;
  shortDescription: string;
  coverUrl: string | null;
  category: string;
  difficulty: string;
  visibility: "public" | "private";
  status: string;
  recruitmentStatus: string;
  teamSizeLimit: number;
  openPositions: number;
  technologies: string[];
  ownerName: string;
  ownerUsername: string | null;
  ownerAvatarUrl: string | null;
  memberCount: number;
  bookmarkCount: number;
  isBookmarked: boolean;
  isMember: boolean;
  ratingAvg: number;
  ratingCount: number;
  updatedAt: string;
}

interface ProjectsDirectoryClientProps {
  currentUserId: string;
  initialProjects: ProjectDirectoryItem[];
  initialScope: "all" | "mine";
  schemaReady: boolean;
}

export function ProjectsDirectoryClient({
  currentUserId,
  initialProjects,
  initialScope,
  schemaReady,
}: ProjectsDirectoryClientProps) {
  const [projects, setProjects] = useState(initialProjects);
  const [scope, setScope] = useState<"all" | "mine">(initialScope);
  const [query, setQuery] = useState("");
  const [techFilter, setTechFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"recent" | "popular" | "rating">("recent");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const availableTechs = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => p.technologies.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (scope === "all" && p.visibility !== "public") {
          return false;
        }
        if (scope === "mine" && p.ownerId !== currentUserId && !p.isMember) {
          return false;
        }
        if (q) {
          const match =
            p.title.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            p.technologies.some((t) => t.toLowerCase().includes(q));
          if (!match) return false;
        }
        if (
          techFilter !== "all" &&
          !p.technologies.some(
            (t) => t.toLowerCase() === techFilter.toLowerCase()
          )
        ) {
          return false;
        }
        if (categoryFilter !== "all" && p.category !== categoryFilter) {
          return false;
        }
        if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) {
          return false;
        }
        if (onlyOpen && (p.openPositions <= 0 || p.recruitmentStatus !== "open")) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "popular") {
          return b.bookmarkCount + b.memberCount - (a.bookmarkCount + a.memberCount);
        }
        if (sortBy === "rating") {
          if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
          return b.ratingCount - a.ratingCount;
        }
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
  }, [
    categoryFilter,
    currentUserId,
    difficultyFilter,
    onlyOpen,
    projects,
    query,
    scope,
    sortBy,
    techFilter,
  ]);

  const toggleBookmark = async (proj: ProjectDirectoryItem) => {
    const next = !proj.isBookmarked;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === proj.id
          ? {
              ...p,
              isBookmarked: next,
              bookmarkCount: Math.max(0, p.bookmarkCount + (next ? 1 : -1)),
            }
          : p
      )
    );

    try {
      const supabase = createClient();
      if (next) {
        const { error } = await supabase
          .from("saved_projects")
          .insert({ user_id: currentUserId, project_id: proj.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("saved_projects")
          .delete()
          .eq("user_id", currentUserId)
          .eq("project_id", proj.id);
        if (error) throw error;
      }
    } catch {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, isBookmarked: !next } : p
        )
      );
    }
  };

  const toggleVisibility = async (proj: ProjectDirectoryItem) => {
    if (proj.ownerId !== currentUserId || togglingId === proj.id) return;
    const next = proj.visibility === "private" ? "public" : "private";
    setTogglingId(proj.id);
    setProjects((prev) =>
      prev.map((p) => (p.id === proj.id ? { ...p, visibility: next } : p))
    );
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .update({ visibility: next })
        .eq("id", proj.id)
        .eq("owner_id", currentUserId);
      if (error) throw error;
    } catch {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, visibility: proj.visibility } : p
        )
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            {scope === "mine" ? "My Projects" : "Explore Projects"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {scope === "mine"
              ? "Manage both your Public and Private projects, or switch visibility anytime."
              : "Discover Public projects open to the community. Your Private projects stay under My Projects."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B10] p-1">
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                scope === "all"
                  ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              All Projects
            </button>
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                scope === "mine"
                  ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              My Projects
            </button>
          </div>

          <Link
            href="/projects/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Project</span>
          </Link>
        </div>
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects or technologies..."
              className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#F5A623]/60 focus:outline-none"
            />
          </div>

          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            aria-label="Filter by technology"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200"
          >
            <option value="all">All Tech</option>
            {availableTechs.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200"
          >
            <option value="all">All Categories</option>
            <option value="web">Web App</option>
            <option value="mobile">Mobile</option>
            <option value="ai">AI / ML</option>
            <option value="devtools">Developer Tools</option>
            <option value="opensource">Open Source</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="Filter by difficulty"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200"
          >
            <option value="all">All Difficulty</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => setOnlyOpen(e.target.checked)}
                className="accent-[#F5A623]"
              />
              <span>Open roles</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "recent" | "popular" | "rating")
              }
              aria-label="Sort projects"
              className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-200"
            >
              <option value="recent">Recent</option>
              <option value="popular">Popular</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <FolderGit2 className="mx-auto h-8 w-8 text-zinc-500" />
          <h2 className="mt-3 font-display text-lg font-medium text-[#FFF3DC]">
            No projects found
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Create the first project or adjust your search filters.
          </p>
          <Link
            href="/projects/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Project</span>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proj) => (
            <Card
              key={proj.id}
              className="flex flex-col justify-between overflow-hidden transition-colors hover:border-[#D49B4B]/40"
            >
              <div>
                <div className="relative h-32 w-full border-b border-white/8 bg-gradient-to-br from-[#23190F] via-[#13131A] to-[#0B0B0F]">
                  {proj.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={proj.coverUrl}
                      alt={proj.title}
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {scope === "mine" && (
                      <ProjectVisibilityBadge visibility={proj.visibility} />
                    )}
                    <Badge variant="amber" className="capitalize">
                      {proj.status}
                    </Badge>
                    <Badge variant="default" className="capitalize">
                      {proj.difficulty}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(proj)}
                    aria-label={
                      proj.isBookmarked ? "Remove bookmark" : "Bookmark project"
                    }
                    className="absolute right-3 top-3 rounded-lg border border-white/15 bg-black/60 p-1.5 text-zinc-200 backdrop-blur-md hover:border-[#F5A623]/50"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        proj.isBookmarked
                          ? "fill-[#F5A623] text-[#F5A623]"
                          : "text-zinc-300"
                      }`}
                    />
                  </button>
                </div>

                <div className="space-y-3 p-5">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                      {proj.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                      {proj.shortDescription}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <Avatar
                      name={proj.ownerName}
                      src={proj.ownerAvatarUrl}
                      size="sm"
                      className="h-6 w-6 text-[10px]"
                    />
                    <span className="truncate">
                      {proj.ownerName}
                      {proj.ownerUsername ? ` (@${proj.ownerUsername})` : ""}
                    </span>
                  </div>

                  {proj.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {proj.technologies.slice(0, 4).map((t) => (
                        <Badge key={t} variant="muted">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/8 px-5 py-3 text-xs text-zinc-400">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StarRatingSummaryPill
                    average={proj.ratingAvg}
                    count={proj.ratingCount}
                    compact
                  />
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#D49B4B]" />
                    {proj.memberCount}/{proj.teamSizeLimit}
                  </span>
                  <span>{proj.openPositions} open</span>
                </div>

                <div className="flex items-center gap-2.5">
                  {scope === "mine" && proj.ownerId === currentUserId && (
                    <button
                      type="button"
                      disabled={togglingId === proj.id}
                      onClick={() => void toggleVisibility(proj)}
                      title={
                        proj.visibility === "private"
                          ? "Make Public (show in Explore)"
                          : "Make Private (members only)"
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-300 hover:border-[#D49B4B]/40 hover:text-[#FFF3DC] disabled:opacity-50"
                    >
                      {togglingId === proj.id ? (
                        <Loader2 className="h-3 w-3 animate-spin text-[#F5A623]" />
                      ) : proj.visibility === "private" ? (
                        <Globe className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Lock className="h-3 w-3 text-amber-300" />
                      )}
                      <span>
                        {proj.visibility === "private"
                          ? "Make Public"
                          : "Make Private"}
                      </span>
                    </button>
                  )}

                  <Link
                    href={`/projects/${proj.id}`}
                    className="inline-flex items-center gap-1 font-medium text-[#F5A623] hover:underline"
                  >
                    <span>View</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

