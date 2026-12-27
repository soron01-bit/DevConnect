"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Search,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { emitNotification } from "@/lib/utils/mediaAndNotify";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";
import type { AvailabilityStatus, ExperienceLevel } from "@/types/dashboard";

export interface DeveloperDirectoryItem {
  id: string;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  experienceLevel: ExperienceLevel;
  availability: AvailabilityStatus;
  skills: string[];
  updatedAt: string;
  isFollowing: boolean;
  relevanceScore: number;
}

interface DevelopersDirectoryClientProps {
  currentUserId: string;
  currentUserName: string;
  initialDevelopers: DeveloperDirectoryItem[];
  allSkills: string[];
  schemaReady: boolean;
}

export function DevelopersDirectoryClient({
  currentUserId,
  currentUserName,
  initialDevelopers,
  allSkills,
  schemaReady,
}: DevelopersDirectoryClientProps) {
  const router = useRouter();
  const [developers, setDevelopers] = useState(initialDevelopers);
  const [query, setQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState("all");
  const [experienceFilter, setExperienceFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("");
  const [sortBy, setSortBy] = useState<"relevance" | "recent">("relevance");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();

    return developers
      .filter((dev) => {
        if (q) {
          const matchesName = dev.fullName.toLowerCase().includes(q);
          const matchesUser = (dev.username ?? "").toLowerCase().includes(q);
          const matchesSkill = dev.skills.some((s) => s.toLowerCase().includes(q));
          if (!matchesName && !matchesUser && !matchesSkill) return false;
        }
        if (skillFilter !== "all") {
          if (
            !dev.skills.some(
              (s) => s.toLowerCase() === skillFilter.toLowerCase()
            )
          ) {
            return false;
          }
        }
        if (
          experienceFilter !== "all" &&
          dev.experienceLevel !== experienceFilter
        ) {
          return false;
        }
        if (
          availabilityFilter !== "all" &&
          dev.availability !== availabilityFilter
        ) {
          return false;
        }
        if (loc && !(dev.location ?? "").toLowerCase().includes(loc)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "recent") {
          return (
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
        }
        return b.relevanceScore - a.relevanceScore;
      });
  }, [
    availabilityFilter,
    developers,
    experienceFilter,
    locationFilter,
    query,
    skillFilter,
    sortBy,
  ]);

  const handleToggleFollow = async (dev: DeveloperDirectoryItem) => {
    setError(null);
    setBusyId(dev.id);
    const next = !dev.isFollowing;

    setDevelopers((prev) =>
      prev.map((d) => (d.id === dev.id ? { ...d, isFollowing: next } : d))
    );

    try {
      const supabase = createClient();
      if (next) {
        const { error: insError } = await supabase.from("follows").insert({
          follower_id: currentUserId,
          following_id: dev.id,
        });
        if (insError) throw insError;
        await emitNotification({
          userId: dev.id,
          actorId: currentUserId,
          type: "follower",
          title: `${currentUserName} started following you`,
          link: "/developers",
        });
      } else {
        const { error: delError } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", currentUserId)
          .eq("following_id", dev.id);
        if (delError) throw delError;
      }
      router.refresh();
    } catch (err) {
      setDevelopers((prev) =>
        prev.map((d) => (d.id === dev.id ? { ...d, isFollowing: !next } : d))
      );
      setError(
        err instanceof Error ? err.message : "Could not update follow state."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Explore Developers
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Discover builders by stack, experience, availability, and location.
          </p>
        </div>
        <Badge variant="amber">{filtered.length} developers</Badge>
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      {error && (
        <Card className="border-red-400/30 bg-red-950/35 px-4 py-3 text-xs text-red-200">
          {error}
        </Card>
      )}

      {/* Search & Multi-Faceted Filter Bar */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, @username, or skill..."
              className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#F5A623]/60 focus:outline-none"
            />
          </div>

          <select
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            aria-label="Filter by skill"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200 focus:border-[#F5A623]/60 focus:outline-none"
          >
            <option value="all">All Skills</option>
            {allSkills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={experienceFilter}
            onChange={(e) => setExperienceFilter(e.target.value)}
            aria-label="Filter by experience level"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200 focus:border-[#F5A623]/60 focus:outline-none"
          >
            <option value="all">All Experience</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            aria-label="Filter by availability"
            className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200 focus:border-[#F5A623]/60 focus:outline-none"
          >
            <option value="all">Any Availability</option>
            <option value="open">Open to collaborate</option>
            <option value="busy">Busy</option>
            <option value="not_looking">Not looking</option>
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Location..."
              aria-label="Filter by location"
              className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F5A623]/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                setSortBy((s) => (s === "relevance" ? "recent" : "relevance"))
              }
              title="Toggle sort order"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 hover:border-[#D49B4B]/40"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>{sortBy === "relevance" ? "Relevant" : "Recent"}</span>
            </button>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-zinc-500" />
          <h2 className="mt-3 font-display text-lg font-medium text-[#FFF3DC]">
            No developers match your filters
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Adjust your search or filters, or invite collaborators to DevConnect.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((dev) => (
            <Card
              key={dev.id}
              className="flex flex-col justify-between p-5 transition-colors hover:border-[#D49B4B]/35"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={
                      dev.username ? `/developers/${dev.username}` : "/developers"
                    }
                    className="flex min-w-0 items-center gap-3"
                  >
                    <Avatar name={dev.fullName} src={dev.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-sm font-semibold text-[#FFF3DC] hover:text-[#F5A623]">
                        {dev.fullName}
                      </h2>
                      <p className="truncate text-xs text-zinc-400">
                        {dev.username ? `@${dev.username}` : "Member"}
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleToggleFollow(dev)}
                    disabled={busyId === dev.id}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                      dev.isFollowing
                        ? "border border-[#D49B4B]/35 bg-[#F5A623]/12 text-[#FFF3DC]"
                        : "border border-white/12 bg-white/[0.04] text-zinc-200 hover:border-[#D49B4B]/45"
                    }`}
                  >
                    {dev.isFollowing ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5 text-[#F5A623]" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="line-clamp-2 min-h-[36px] text-xs leading-relaxed text-zinc-400">
                  {dev.bio || "Building on DevConnect."}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                  <Badge variant="default" className="capitalize">
                    {dev.experienceLevel}
                  </Badge>
                  <Badge
                    variant={dev.availability === "open" ? "success" : "muted"}
                  >
                    {dev.availability === "open"
                      ? "Open to collaborate"
                      : dev.availability === "busy"
                      ? "Busy"
                      : "Not looking"}
                  </Badge>
                  {dev.location && (
                    <span className="inline-flex items-center gap-1 text-zinc-400">
                      <MapPin className="h-3 w-3 text-[#D49B4B]" />
                      {dev.location}
                    </span>
                  )}
                </div>

                {dev.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {dev.skills.slice(0, 5).map((s) => (
                      <Badge key={s} variant="muted">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-white/8 pt-3">
                <Link
                  href={
                    dev.username ? `/developers/${dev.username}` : "/developers"
                  }
                  className="block rounded-xl border border-white/10 bg-white/[0.03] py-2 text-center text-xs font-medium text-zinc-200 transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC]"
                >
                  View Profile
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

