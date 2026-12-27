import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  DevelopersDirectoryClient,
  type DeveloperDirectoryItem,
} from "@/components/developers/DevelopersDirectoryClient";
import { Skeleton } from "@/components/ui/primitives";
import type { AvailabilityStatus, ExperienceLevel } from "@/types/dashboard";

async function DevelopersDirectoryLoader() {
  await io();
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <DevelopersDirectoryClient
        currentUserId={profile.id}
        currentUserName={profile.fullName}
        initialDevelopers={[]}
        allSkills={[]}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const [profilesRes, skillsRes, userSkillsRes, followsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, username, avatar_url, bio, location, experience_level, availability, updated_at"
      )
      .neq("id", profile.id)
      .neq("profile_visibility", "private")
      .order("updated_at", { ascending: false })
      .limit(60),
    supabase.from("skills").select("name").order("name"),
    supabase.from("user_skills").select("user_id, skills(name)"),
    supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", profile.id),
  ]);

  const followingSet = new Set(
    (followsRes.data ?? []).map((f) => String(f.following_id))
  );

  const skillMap = new Map<string, string[]>();
  for (const row of userSkillsRes.data ?? []) {
    const nested = row.skills as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(nested) ? nested[0]?.name : nested?.name;
    if (name) {
      const list = skillMap.get(String(row.user_id)) ?? [];
      list.push(name);
      skillMap.set(String(row.user_id), list);
    }
  }

  const mySkillSet = new Set(profile.skills.map((s) => s.toLowerCase()));

  const items: DeveloperDirectoryItem[] = (profilesRes.data ?? []).map((p) => {
    const skills = skillMap.get(String(p.id)) ?? [];
    const relevanceScore = skills.filter((s) =>
      mySkillSet.has(s.toLowerCase())
    ).length;

    return {
      id: String(p.id),
      fullName: String(p.full_name || p.username || "Developer"),
      username: p.username ? String(p.username) : null,
      avatarUrl: p.avatar_url ? String(p.avatar_url) : null,
      bio: p.bio ? String(p.bio) : null,
      location: p.location ? String(p.location) : null,
      experienceLevel: (p.experience_level || "intermediate") as ExperienceLevel,
      availability: (p.availability || "open") as AvailabilityStatus,
      skills,
      updatedAt: String(p.updated_at || ""),
      isFollowing: followingSet.has(String(p.id)),
      relevanceScore,
    };
  });

  const allSkills = (skillsRes.data ?? []).map((s) => String(s.name));

  return (
    <DevelopersDirectoryClient
      currentUserId={profile.id}
      currentUserName={profile.fullName}
      initialDevelopers={items}
      allSkills={allSkills}
      schemaReady
    />
  );
}

export default function DevelopersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DevelopersDirectoryLoader />
    </Suspense>
  );
}
