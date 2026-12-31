import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  ProjectsDirectoryClient,
  type ProjectDirectoryItem,
} from "@/components/projects/ProjectsDirectoryClient";
import { Skeleton } from "@/components/ui/primitives";

async function ProjectsLoader({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  await io();
  const { scope } = await searchParams;
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <ProjectsDirectoryClient
        currentUserId={profile.id}
        initialProjects={[]}
        initialScope={scope === "mine" ? "mine" : "all"}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const [projectsRes, membersRes, savedRes, ratingsRes] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, owner_id, title, short_description, cover_url, category, difficulty, visibility, status, recruitment_status, team_size_limit, open_positions, technologies, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(50),
    supabase.from("project_members").select("project_id, user_id"),
    supabase.from("saved_projects").select("project_id, user_id"),
    supabase.from("project_ratings").select("project_id, rating"),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const ownerIds = Array.from(new Set(rawProjects.map((p) => String(p.owner_id))));
  const ownerMap = new Map<
    string,
    { full_name: string | null; username: string | null; avatar_url: string | null }
  >();

  if (ownerIds.length > 0) {
    const { data: owners } = await supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url")
      .in("id", ownerIds);
    for (const o of owners ?? []) {
      ownerMap.set(String(o.id), {
        full_name: o.full_name,
        username: o.username,
        avatar_url: o.avatar_url,
      });
    }
  }

  const memberCount = new Map<string, number>();
  const myMemberships = new Set<string>();
  for (const m of membersRes.data ?? []) {
    const pid = String(m.project_id);
    memberCount.set(pid, (memberCount.get(pid) ?? 0) + 1);
    if (String(m.user_id) === profile.id) myMemberships.add(pid);
  }

  const bookmarkCount = new Map<string, number>();
  const myBookmarks = new Set<string>();
  for (const s of savedRes.data ?? []) {
    const pid = String(s.project_id);
    bookmarkCount.set(pid, (bookmarkCount.get(pid) ?? 0) + 1);
    if (String(s.user_id) === profile.id) myBookmarks.add(pid);
  }

  const ratingAgg = new Map<string, { sum: number; count: number }>();
  if (!ratingsRes.error) {
    for (const r of ratingsRes.data ?? []) {
      const pid = String(r.project_id);
      const curr = ratingAgg.get(pid) ?? { sum: 0, count: 0 };
      ratingAgg.set(pid, {
        sum: curr.sum + Number(r.rating),
        count: curr.count + 1,
      });
    }
  }

  const items: ProjectDirectoryItem[] = rawProjects.map((p) => {
    const owner = ownerMap.get(String(p.owner_id));
    const pid = String(p.id);
    const agg = ratingAgg.get(pid);
    return {
      id: pid,
      ownerId: String(p.owner_id),
      title: String(p.title),
      shortDescription: String(p.short_description),
      coverUrl: p.cover_url ? String(p.cover_url) : null,
      category: String(p.category || "web"),
      difficulty: String(p.difficulty || "intermediate"),
      visibility: p.visibility === "private" ? "private" : "public",
      status: String(p.status || "active"),
      recruitmentStatus: String(p.recruitment_status || "open"),
      teamSizeLimit: Number(p.team_size_limit ?? 5),
      openPositions: Number(p.open_positions ?? 0),
      technologies: (p.technologies ?? []) as string[],
      ownerName: owner?.full_name || owner?.username || "DevConnect Builder",
      ownerUsername: owner?.username ?? null,
      ownerAvatarUrl: owner?.avatar_url ?? null,
      memberCount: Math.max(1, memberCount.get(pid) ?? 1),
      bookmarkCount: bookmarkCount.get(pid) ?? 0,
      isBookmarked: myBookmarks.has(pid),
      isMember: myMemberships.has(pid),
      ratingAvg: agg && agg.count > 0 ? agg.sum / agg.count : 0,
      ratingCount: agg?.count ?? 0,
      updatedAt: String(p.updated_at || ""),
    };
  });

  return (
    <ProjectsDirectoryClient
      currentUserId={profile.id}
      initialProjects={items}
      initialScope={scope === "mine" ? "mine" : "all"}
      schemaReady
    />
  );
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ProjectsLoader searchParams={searchParams} />
    </Suspense>
  );
}
