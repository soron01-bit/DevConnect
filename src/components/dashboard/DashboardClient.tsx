"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  FolderGit2,
  GitPullRequest,
  MailQuestion,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import type {
  ActivityFeedItem,
  DashboardPayload,
  RecommendedDeveloperCard,
} from "@/types/dashboard";

interface DashboardClientProps {
  initialData: DashboardPayload;
}

function formatRelativeTime(iso: string, nowMs: number | null): string {
  if (nowMs === null) {
    return iso.slice(0, 10);
  }
  const diffMs = nowMs - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getActivityIcon(type: ActivityFeedItem["type"]) {
  switch (type) {
    case "follower":
      return UserPlus;
    case "invitation":
      return MailQuestion;
    case "task":
      return CheckCircle2;
    case "project_update":
      return GitPullRequest;
    default:
      return Activity;
  }
}

export function DashboardClient({ initialData }: DashboardClientProps) {
  const router = useRouter();
  const { profile, stats, activeProjects, recommendedProjects, recentActivity, schemaReady } =
    initialData;

  const [developers, setDevelopers] = useState<RecommendedDeveloperCard[]>(
    initialData.recommendedDevelopers
  );
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);
  const [connectionsCount, setConnectionsCount] = useState(stats.connections);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setNowMs(Date.now());
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const handleToggleFollow = async (dev: RecommendedDeveloperCard) => {
    setActionError(null);
    setFollowBusyId(dev.id);
    const nextState = !dev.isFollowing;

    // Optimistic update with rollback on error
    setDevelopers((prev) =>
      prev.map((d) => (d.id === dev.id ? { ...d, isFollowing: nextState } : d))
    );
    setConnectionsCount((c) => Math.max(0, c + (nextState ? 1 : -1)));

    try {
      const supabase = createClient();
      if (nextState) {
        const { error } = await supabase.from("follows").insert({
          follower_id: profile.id,
          following_id: dev.id,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", profile.id)
          .eq("following_id", dev.id);
        if (error) throw error;
      }
      router.refresh();
    } catch (err) {
      // Revert optimistic update
      setDevelopers((prev) =>
        prev.map((d) => (d.id === dev.id ? { ...d, isFollowing: !nextState } : d))
      );
      setConnectionsCount((c) => Math.max(0, c + (nextState ? -1 : 1)));
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to update connection right now."
      );
    } finally {
      setFollowBusyId(null);
    }
  };

  const statCards = [
    {
      label: "Total Projects",
      value: stats.totalProjects,
      icon: FolderGit2,
      accent: "text-[#F5A623]",
    },
    {
      label: "Active Collaborations",
      value: stats.activeCollaborations,
      icon: GitPullRequest,
      accent: "text-[#FFF3DC]",
    },
    {
      label: "Pending Invitations",
      value: stats.pendingInvitations,
      icon: MailQuestion,
      accent: "text-[#D49B4B]",
    },
    {
      label: "Connections",
      value: connectionsCount,
      icon: Users,
      accent: "text-[#F5A623]",
    },
    {
      label: "Tasks Completed",
      value: stats.tasksCompleted,
      icon: CheckCircle2,
      accent: "text-emerald-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Database migration status notice when SQL migrations haven't been run yet */}
      {!schemaReady && (
        <Card className="border-[#F5A623]/35 bg-[#1D160E]/85 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F5A623]" />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-[#FFF3DC]">
                  Supabase Database Tables Pending Setup
                </p>
                <p className="text-zinc-300">
                  Run{" "}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#F5A623]">
                    supabase/migrations/001_profiles.sql
                  </code>{" "}
                  and{" "}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#F5A623]">
                    supabase/migrations/002_phase2_core.sql
                  </code>{" "}
                  in your Supabase SQL Editor to enable live projects, skills,
                  follows, and activity tracking.
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {actionError && (
        <Card className="border-red-400/30 bg-red-950/35 px-4 py-3 text-xs text-red-200">
          {actionError}
        </Card>
      )}

      {/* 1. Welcome Hero & Profile Completion */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#F5A623]/10 blur-3xl"
          />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar name={profile.fullName} src={profile.avatarUrl} size="lg" />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC] sm:text-3xl">
                    Welcome back, {profile.fullName}
                  </h1>
                  {profile.username && (
                    <Badge variant="amber">@{profile.username}</Badge>
                  )}
                </div>
                <p className="max-w-xl text-sm text-zinc-400">
                  {profile.bio ||
                    "Your developer workspace is illuminated. Discover collaborators, manage active builds, and ship together."}
                </p>

                {/* Profile Completion Progress */}
                <div className="max-w-sm space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Profile completion</span>
                    <span className="font-semibold text-[#F5A623]">
                      {profile.completionPercentage}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D49B4B] to-[#F5A623] transition-all duration-500"
                      style={{ width: `${profile.completionPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D49B4B]/35 bg-[#F5A623]/12 px-4 py-2.5 text-xs font-semibold text-[#FFF3DC] transition-colors hover:bg-[#F5A623]/20"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F5A623]" />
                <span>
                  {profile.completionPercentage < 100
                    ? "Complete Profile"
                    : "Edit Profile"}
                </span>
              </Link>
              <Link
                href="/developers"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
              >
                <Users className="h-3.5 w-3.5 text-zinc-400" />
                <span>Explore Developers</span>
              </Link>
              <Link
                href="/projects"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2.5 text-xs font-semibold text-[#0B0A08] shadow-[0_6px_20px_rgba(245,166,35,0.22)] transition-opacity hover:opacity-95"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Explore Projects</span>
              </Link>
            </div>
          </div>
        </Card>
      </motion.section>

      {/* 2. Statistics Grid */}
      <section aria-label="Workspace Statistics">
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card
                key={stat.label}
                className="p-4 transition-colors hover:border-[#D49B4B]/30 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">
                    {stat.label}
                  </span>
                  <Icon className={`h-4 w-4 ${stat.accent}`} />
                </div>
                <p className="mt-3 font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
                  {stat.value}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. Main Content Columns: Active Projects + Recommended + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left 2 columns: My Active Projects & Recommended Projects */}
        <div className="space-y-6 xl:col-span-2">
          {/* My Active Projects */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  My Active Projects
                </h2>
                <p className="text-xs text-zinc-400">
                  Projects you own or collaborate on
                </p>
              </div>
              <Link
                href="/projects/create"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#F5A623] hover:underline"
              >
                <span>New Project</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activeProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-8 text-center">
                <FolderGit2 className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="mt-3 text-sm font-medium text-[#FFF3DC]">
                  No active projects yet
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-400">
                  Start a new collaborative build or browse open repositories to
                  join a team.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Link
                    href="/projects"
                    className="rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
                  >
                    Browse Projects
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {activeProjects.map((project) => (
                  <div
                    key={project.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0B0B10]/90 p-4 transition-colors hover:border-[#D49B4B]/35"
                  >
                    <div className="space-y-3">
                      <div className="relative h-24 w-full overflow-hidden rounded-xl border border-white/8 bg-gradient-to-br from-[#241B11] via-[#13131A] to-[#0B0B0E]">
                        {project.coverUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={project.coverUrl}
                            alt={project.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                        <div className="absolute right-2.5 top-2.5">
                          <Badge variant="amber" className="capitalize">
                            {project.status}
                          </Badge>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-base font-semibold text-[#FFF3DC]">
                          {project.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                          {project.shortDescription}
                        </p>
                      </div>

                      {project.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {project.technologies.slice(0, 4).map((tech) => (
                            <Badge key={tech} variant="muted">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 space-y-3 border-t border-white/8 pt-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                          <span>{project.teamMemberCount} member(s)</span>
                          <span className="text-[#F5A623]">
                            {project.progressPercentage}% complete
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#F5A623]"
                            style={{ width: `${project.progressPercentage}%` }}
                          />
                        </div>
                      </div>

                      <Link
                        href={`/projects/${project.id}`}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC]"
                      >
                        <span>View Project</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recommended Projects */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  Recommended Projects
                </h2>
                <p className="text-xs text-zinc-400">
                  Public builds aligned with your technical stack
                </p>
              </div>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#F5A623] hover:underline"
              >
                <span>All Projects</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recommendedProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center">
                <Compass className="mx-auto h-6 w-6 text-zinc-500" />
                <p className="mt-2.5 text-sm font-medium text-[#FFF3DC]">
                  No public project matches yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Add skills to your profile or check back as builders publish
                  new projects.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {recommendedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0B0B10]/90 p-4 transition-colors hover:border-[#D49B4B]/35"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#FFF3DC]">
                          {proj.title}
                        </h3>
                        <Badge variant="default">
                          {proj.openPositions} open
                        </Badge>
                      </div>
                      <p className="line-clamp-2 text-xs text-zinc-400">
                        {proj.shortDescription}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        By {proj.ownerName}
                        {proj.ownerUsername ? ` (@${proj.ownerUsername})` : ""}
                      </p>
                      {proj.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {proj.technologies.slice(0, 3).map((t) => (
                            <Badge key={t} variant="muted">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <Link
                      href={`/projects/${proj.id}`}
                      className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium text-zinc-200 hover:border-[#D49B4B]/40 hover:text-[#FFF3DC]"
                    >
                      <span>Inspect Project</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Recommended Developers & Recent Activity */}
        <div className="space-y-6">
          {/* Recommended Developers */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  Recommended Developers
                </h2>
                <p className="text-xs text-zinc-400">
                  Builders with complementary skills
                </p>
              </div>
              <Link
                href="/developers"
                className="text-xs font-medium text-[#F5A623] hover:underline"
              >
                Explore
              </Link>
            </div>

            {developers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center">
                <Users className="mx-auto h-6 w-6 text-zinc-500" />
                <p className="mt-2.5 text-sm font-medium text-[#FFF3DC]">
                  No other developers yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  As more developers join DevConnect, skill-matched peers will
                  appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {developers.map((dev) => (
                  <div
                    key={dev.id}
                    className="rounded-2xl border border-white/8 bg-[#0B0B10]/85 p-3.5 transition-colors hover:border-[#D49B4B]/30"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={
                          dev.username
                            ? `/developers/${dev.username}`
                            : "/developers"
                        }
                        className="flex min-w-0 items-center gap-3"
                      >
                        <Avatar
                          name={dev.fullName}
                          src={dev.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#FFF3DC] hover:text-[#F5A623]">
                            {dev.fullName}
                          </p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {dev.username ? `@${dev.username}` : dev.experienceLevel}
                          </p>
                        </div>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(dev)}
                        disabled={followBusyId === dev.id}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          dev.isFollowing
                            ? "border border-[#D49B4B]/35 bg-[#F5A623]/12 text-[#FFF3DC]"
                            : "border border-white/12 bg-white/[0.04] text-zinc-200 hover:border-[#D49B4B]/40"
                        }`}
                      >
                        {dev.isFollowing ? (
                          <>
                            <UserCheck className="h-3 w-3 text-[#F5A623]" />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3 w-3" />
                            <span>Follow</span>
                          </>
                        )}
                      </button>
                    </div>

                    {dev.skills.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {dev.skills.slice(0, 3).map((skill) => (
                          <Badge key={skill} variant="muted">
                            {skill}
                          </Badge>
                        ))}
                        {dev.matchingSkillsCount > 0 && (
                          <Badge variant="amber">
                            {dev.matchingSkillsCount} shared
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Activity */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  Recent Activity
                </h2>
                <p className="text-xs text-zinc-400">
                  Live updates from your network
                </p>
              </div>
              <Link
                href="/notifications"
                className="text-xs font-medium text-[#F5A623] hover:underline"
              >
                All
              </Link>
            </div>

            {recentActivity.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center">
                <Activity className="mx-auto h-6 w-6 text-zinc-500" />
                <p className="mt-2.5 text-sm font-medium text-[#FFF3DC]">
                  No recent activity yet
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Followers, project updates, comments, invitations, and
                  completed tasks will stream here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((item) => {
                  const Icon = getActivityIcon(item.type);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 rounded-xl border border-white/6 bg-[#0B0B10]/70 px-3 py-2.5"
                    >
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D49B4B]/25 bg-[#F5A623]/10 text-[#F5A623]">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#FFF3DC]">
                          {item.title}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                            {item.description}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-zinc-500">
                          {formatRelativeTime(item.timestamp, nowMs)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

