import React, { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  WorkspaceClient,
  type TaskStatus,
  type WorkspaceTask,
} from "@/components/projects/WorkspaceClient";
import { Card, Skeleton } from "@/components/ui/primitives";

async function WorkspaceLoader({ projectId }: { projectId: string }) {
  await io();
  const { user, profile } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  const supabase = await createClient();
  const [{ data: project }, { data: membersRows }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", projectId).maybeSingle(),
    supabase
      .from("project_members")
      .select("user_id, role, profiles(full_name, username, avatar_url)")
      .eq("project_id", projectId),
  ]);

  if (!project) {
    return (
      <Card className="p-10 text-center">
        <h1 className="font-display text-xl font-semibold text-[#FFF3DC]">
          Workspace not found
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

  const isOwner = String(project.owner_id) === profile.id;
  const members = (membersRows ?? []).map((m) => {
    const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      userId: String(m.user_id),
      role: String(m.role),
      fullName: String(p?.full_name || p?.username || "Member"),
      username: p?.username ? String(p.username) : null,
      avatarUrl: p?.avatar_url ? String(p.avatar_url) : null,
    };
  });

  const isAuthorized =
    isOwner || members.some((m) => m.userId === profile.id);

  if (!isAuthorized) {
    return (
      <Card className="p-10 text-center">
        <h1 className="font-display text-xl font-semibold text-[#FFF3DC]">
          Members Only Workspace
        </h1>
        <p className="mt-2 text-xs text-zinc-400">
          Only accepted project members can access this workspace.
        </p>
        <Link
          href={`/projects/${projectId}`}
          className="mt-4 inline-block rounded-xl bg-[#F5A623] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
        >
          Request to Join Project
        </Link>
      </Card>
    );
  }

  const [{ data: tasksRows }, { data: filesRows }, { data: activityRows }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true }),
      supabase
        .from("project_files")
        .select("id, file_name, file_url, file_type, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_activity")
        .select("id, action, details, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const initialTasks: WorkspaceTask[] = (tasksRows ?? []).map((t) => ({
    id: String(t.id),
    projectId: String(t.project_id),
    title: String(t.title),
    description: t.description ? String(t.description) : null,
    status: t.status as TaskStatus,
    priority: t.priority as WorkspaceTask["priority"],
    assignedTo: t.assigned_to ? String(t.assigned_to) : null,
    dueDate: t.due_date ? String(t.due_date) : null,
    createdAt: String(t.created_at),
  }));

  return (
    <WorkspaceClient
      currentUserId={profile.id}
      currentUserName={profile.fullName}
      project={{
        id: String(project.id),
        title: String(project.title),
        shortDescription: String(project.short_description),
        detailedDescription: project.detailed_description
          ? String(project.detailed_description)
          : null,
        coverUrl: project.cover_url ? String(project.cover_url) : null,
        category: String(project.category || "web"),
        difficulty: String(project.difficulty || "intermediate"),
        status: String(project.status),
        recruitmentStatus: String(project.recruitment_status),
        visibility: String(project.visibility),
        teamSizeLimit: Number(project.team_size_limit ?? 5),
        openPositions: Number(project.open_positions ?? 0),
        technologies: (project.technologies ?? []) as string[],
        githubUrl: project.github_url ? String(project.github_url) : null,
        liveUrl: project.live_url ? String(project.live_url) : null,
        isOwner,
      }}
      initialTasks={initialTasks}
      members={members}
      initialFiles={(filesRows ?? []).map((f) => ({
        id: String(f.id),
        fileName: String(f.file_name),
        fileUrl: String(f.file_url),
        fileType: f.file_type ? String(f.file_type) : null,
        createdAt: String(f.created_at),
      }))}
      initialActivity={(activityRows ?? []).map((a) => ({
        id: String(a.id),
        action: String(a.action),
        details: a.details ? String(a.details) : null,
        createdAt: String(a.created_at),
      }))}
    />
  );
}

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full" />}>
      <WorkspaceLoader projectId={id} />
    </Suspense>
  );
}

