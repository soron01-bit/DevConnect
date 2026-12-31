import React, { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  DeveloperProfileClient,
  type DeveloperProfileViewData,
} from "@/components/developers/DeveloperProfileClient";
import { Card, Skeleton } from "@/components/ui/primitives";
import type { AvailabilityStatus, ExperienceLevel } from "@/types/dashboard";

async function DeveloperProfileLoader({ username }: { username: string }) {
  await io();
  const { user, profile: viewer } = await getAuthenticatedShellData();
  if (!user || !viewer) redirect("/");

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();

  if (!target) {
    return (
      <Card className="p-10 text-center">
        <h1 className="font-display text-xl font-semibold text-[#FFF3DC]">
          Developer not found
        </h1>
        <p className="mt-2 text-xs text-zinc-400">
          No developer profile exists for @{username}.
        </p>
        <Link
          href="/developers"
          className="mt-4 inline-block rounded-xl border border-white/12 px-4 py-2 text-xs text-zinc-200"
        >
          Back to Explore Developers
        </Link>
      </Card>
    );
  }

  const targetId = String(target.id);
  const isOwner = viewer.id === targetId;

  const [
    skillsRes,
    expRes,
    eduRes,
    projRes,
    followersRes,
    followingRes,
    isFollowingRes,
  ] = await Promise.all([
    supabase
      .from("user_skills")
      .select("skills(name)")
      .eq("user_id", targetId),
    supabase
      .from("user_experiences")
      .select("id, role, company, period, description")
      .eq("user_id", targetId)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_education")
      .select("id, institution, degree, period")
      .eq("user_id", targetId)
      .order("created_at", { ascending: false }),
    (isOwner
      ? supabase
          .from("projects")
          .select("id, title, short_description, status, visibility, technologies")
          .eq("owner_id", targetId)
      : supabase
          .from("projects")
          .select("id, title, short_description, status, visibility, technologies")
          .eq("owner_id", targetId)
          .eq("visibility", "public")
    ).order("updated_at", { ascending: false }),
    supabase
      .from("follows")
      .select("follower_id", { count: "exact", head: true })
      .eq("following_id", targetId),
    supabase
      .from("follows")
      .select("following_id", { count: "exact", head: true })
      .eq("follower_id", targetId),
    supabase
      .from("follows")
      .select("follower_id")
      .eq("follower_id", viewer.id)
      .eq("following_id", targetId)
      .maybeSingle(),
  ]);

  const rawProjects = projRes.data ?? [];
  const projectIds = rawProjects.map((p) => String(p.id));
  const ratingAgg = new Map<string, { sum: number; count: number }>();

  if (projectIds.length > 0) {
    const { data: ratingRows, error: ratingErr } = await supabase
      .from("project_ratings")
      .select("project_id, rating")
      .in("project_id", projectIds);
    if (!ratingErr && Array.isArray(ratingRows)) {
      for (const r of ratingRows) {
        const pid = String(r.project_id);
        const curr = ratingAgg.get(pid) ?? { sum: 0, count: 0 };
        ratingAgg.set(pid, {
          sum: curr.sum + Number(r.rating),
          count: curr.count + 1,
        });
      }
    }
  }

  const skills = (skillsRes.data ?? [])
    .map((r) => {
      const n = r.skills as { name?: string } | { name?: string }[] | null;
      return Array.isArray(n) ? n[0]?.name : n?.name;
    })
    .filter((s): s is string => Boolean(s));

  const viewData: DeveloperProfileViewData = {
    id: targetId,
    fullName: String(target.full_name || target.username || "Developer"),
    username: String(target.username || username),
    avatarUrl: target.avatar_url ? String(target.avatar_url) : null,
    coverUrl: target.cover_url ? String(target.cover_url) : null,
    bio: target.bio ? String(target.bio) : null,
    location: target.location ? String(target.location) : null,
    website: target.website ? String(target.website) : null,
    githubUsername: target.github_username ? String(target.github_username) : null,
    experienceLevel: (target.experience_level || "intermediate") as ExperienceLevel,
    availability: (target.availability || "open") as AvailabilityStatus,
    skills,
    interests: (target.interests ?? []) as string[],
    collaborationPrefs: (target.collaboration_prefs ?? []) as string[],
    followersCount: followersRes.count ?? 0,
    followingCount: followingRes.count ?? 0,
    isFollowing: Boolean(isFollowingRes.data),
    isOwner,
    experiences: (expRes.data ?? []).map((e) => ({
      id: String(e.id),
      role: String(e.role),
      company: String(e.company),
      period: String(e.period),
      description: e.description ? String(e.description) : null,
    })),
    education: (eduRes.data ?? []).map((e) => ({
      id: String(e.id),
      institution: String(e.institution),
      degree: String(e.degree),
      period: String(e.period),
    })),
    projects: rawProjects.map((p) => {
      const agg = ratingAgg.get(String(p.id));
      return {
        id: String(p.id),
        title: String(p.title),
        shortDescription: String(p.short_description),
        status: String(p.status),
        visibility: p.visibility === "private" ? "private" : "public",
        technologies: (p.technologies ?? []) as string[],
        ratingAvg: agg && agg.count > 0 ? agg.sum / agg.count : 0,
        ratingCount: agg?.count ?? 0,
      };
    }),
  };

  return (
    <DeveloperProfileClient
      currentUserId={viewer.id}
      currentUserName={viewer.fullName}
      initialProfile={viewData}
    />
  );
}

export default async function DeveloperProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DeveloperProfileLoader username={username} />
    </Suspense>
  );
}
