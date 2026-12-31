import React, { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  ProjectDetailClient,
  type ProjectDetailData,
} from "@/components/projects/ProjectDetailClient";
import { Card, Skeleton } from "@/components/ui/primitives";

async function ProjectDetailLoader({ projectId }: { projectId: string }) {
  await io();
  const { user, profile } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  const supabase = await createClient();
  const { data: p } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .maybeSingle();

  if (!p) {
    return (
      <Card className="p-10 text-center">
        <h1 className="font-display text-xl font-semibold text-[#FFF3DC]">
          Project not found
        </h1>
        <Link
          href="/projects"
          className="mt-4 inline-block rounded-xl border border-white/12 px-4 py-2 text-xs text-zinc-200"
        >
          Back to Projects
        </Link>
      </Card>
    );
  }

  const isOwner = String(p.owner_id) === profile.id;

  const [membersRes, myReqRes, allReqsRes, ratingsRes] = await Promise.all([
    supabase
      .from("project_members")
      .select("user_id, role, profiles(id, full_name, username, avatar_url)")
      .eq("project_id", projectId),
    supabase
      .from("project_join_requests")
      .select("status")
      .eq("project_id", projectId)
      .eq("applicant_id", profile.id)
      .maybeSingle(),
    isOwner
      ? supabase
          .from("project_join_requests")
          .select(
            "id, applicant_id, role_applied, message, status, profiles:applicant_id(full_name, username, avatar_url)"
          )
          .eq("project_id", projectId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("project_ratings")
      .select(
        "id, rater_id, rating, review, updated_at, profiles:rater_id(full_name, username, avatar_url)"
      )
      .eq("project_id", projectId)
      .order("updated_at", { ascending: false }),
  ]);

  const members = (membersRes.data ?? []).map((m) => {
    const prof = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      userId: String(m.user_id),
      role: String(m.role),
      fullName: String(prof?.full_name || prof?.username || "Developer"),
      username: prof?.username ? String(prof.username) : null,
      avatarUrl: prof?.avatar_url ? String(prof.avatar_url) : null,
    };
  });

  const ownerMember = members.find((m) => m.userId === String(p.owner_id));
  const isMember =
    isOwner || members.some((m) => m.userId === profile.id);

  const joinRequests = (allReqsRes.data ?? []).map((r) => {
    const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    return {
      id: String(r.id),
      applicantId: String(r.applicant_id),
      roleApplied: String(r.role_applied || "Contributor"),
      message: r.message ? String(r.message) : null,
      status: r.status as "pending" | "accepted" | "rejected",
      applicantName: String(prof?.full_name || prof?.username || "Developer"),
      applicantUsername: prof?.username ? String(prof.username) : null,
      applicantAvatarUrl: prof?.avatar_url ? String(prof.avatar_url) : null,
    };
  });

  const ratings = (ratingsRes.error ? [] : ratingsRes.data ?? []).map((r) => {
    const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    return {
      id: String(r.id),
      raterId: String(r.rater_id),
      rating: Number(r.rating),
      review: r.review ? String(r.review) : null,
      raterName: String(prof?.full_name || prof?.username || "Developer"),
      raterUsername: prof?.username ? String(prof.username) : null,
      raterAvatarUrl: prof?.avatar_url ? String(prof.avatar_url) : null,
      updatedAt: String(r.updated_at || ""),
    };
  });

  const detail: ProjectDetailData = {
    id: String(p.id),
    ownerId: String(p.owner_id),
    title: String(p.title),
    shortDescription: String(p.short_description),
    detailedDescription: p.detailed_description
      ? String(p.detailed_description)
      : null,
    coverUrl: p.cover_url ? String(p.cover_url) : null,
    category: String(p.category || "web"),
    difficulty: String(p.difficulty || "intermediate"),
    visibility: String(p.visibility || "public"),
    recruitmentStatus: String(p.recruitment_status || "open"),
    status: String(p.status || "active"),
    teamSizeLimit: Number(p.team_size_limit ?? 5),
    openPositions: Number(p.open_positions ?? 0),
    technologies: (p.technologies ?? []) as string[],
    githubUrl: p.github_url ? String(p.github_url) : null,
    liveUrl: p.live_url ? String(p.live_url) : null,
    owner: {
      id: String(p.owner_id),
      fullName: ownerMember?.fullName ?? "Project Owner",
      username: ownerMember?.username ?? null,
      avatarUrl: ownerMember?.avatarUrl ?? null,
    },
    members,
    joinRequests,
    ratings,
    myRequestStatus:
      (myReqRes.data?.status as "pending" | "accepted" | "rejected") ?? null,
    isMember,
    isOwner,
  };

  return (
    <ProjectDetailClient
      currentUserId={profile.id}
      currentUserName={profile.fullName}
      initialProject={detail}
    />
  );
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ProjectDetailLoader projectId={id} />
    </Suspense>
  );
}
