"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Calendar,
  FileText,
  FolderKanban,
  MessageSquare,
  Plus,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { emitNotification, uploadUserMedia } from "@/lib/utils/mediaAndNotify";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import {
  ProjectVisibilityBadge,
  ProjectVisibilityControl,
  type ProjectVisibility,
} from "@/components/projects/ProjectVisibilityControl";

export type TaskStatus =
  | "backlog"
  | "todo"
  | "in_progress"
  | "in_review"
  | "completed";

export interface WorkspaceTask {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: "low" | "medium" | "high" | "urgent";
  assignedTo: string | null;
  dueDate: string | null;
  createdAt: string;
}

export interface WorkspaceMember {
  userId: string;
  role: string;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
}

export interface WorkspaceFile {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string | null;
  createdAt: string;
}

export interface WorkspaceActivityItem {
  id: string;
  action: string;
  details: string | null;
  createdAt: string;
}

interface WorkspaceClientProps {
  currentUserId: string;
  currentUserName: string;
  project: {
    id: string;
    title: string;
    shortDescription: string;
    status: string;
    recruitmentStatus: string;
    visibility: string;
    isOwner: boolean;
  };
  initialTasks: WorkspaceTask[];
  members: WorkspaceMember[];
  initialFiles: WorkspaceFile[];
  initialActivity: WorkspaceActivityItem[];
}

const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "in_review", label: "In Review" },
  { id: "completed", label: "Completed" },
];

export function WorkspaceClient({
  currentUserId,
  currentUserName,
  project: initialProject,
  initialTasks,
  members,
  initialFiles,
  initialActivity,
}: WorkspaceClientProps) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [tab, setTab] = useState<
    "kanban" | "team" | "files" | "activity" | "settings"
  >("kanban");
  const [tasks, setTasks] = useState<WorkspaceTask[]>(initialTasks);
  const [files, setFiles] = useState<WorkspaceFile[]>(initialFiles);
  const [activity, setActivity] =
    useState<WorkspaceActivityItem[]>(initialActivity);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Create Task modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newStatus, setNewStatus] = useState<TaskStatus>("todo");
  const [newPriority, setNewPriority] = useState<
    "low" | "medium" | "high" | "urgent"
  >("medium");
  const [newAssignee, setNewAssignee] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  // Active Task Drawer
  const [activeTask, setActiveTask] = useState<WorkspaceTask | null>(null);
  const [comments, setComments] = useState<
    { id: string; authorName: string; content: string; createdAt: string }[]
  >([]);
  const [commentText, setCommentText] = useState("");

  // Realtime task sync across authorized project members
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`workspace-tasks-${project.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `project_id=eq.${project.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const r = payload.new as Record<string, unknown>;
            const nextTask: WorkspaceTask = {
              id: String(r.id),
              projectId: String(r.project_id),
              title: String(r.title),
              description: r.description ? String(r.description) : null,
              status: r.status as TaskStatus,
              priority: r.priority as WorkspaceTask["priority"],
              assignedTo: r.assigned_to ? String(r.assigned_to) : null,
              dueDate: r.due_date ? String(r.due_date) : null,
              createdAt: String(r.created_at),
            };
            setTasks((prev) =>
              prev.some((t) => t.id === nextTask.id)
                ? prev
                : [...prev, nextTask]
            );
          } else if (payload.eventType === "UPDATE" && payload.new) {
            const r = payload.new as Record<string, unknown>;
            setTasks((prev) =>
              prev.map((t) =>
                t.id === String(r.id)
                  ? {
                      ...t,
                      title: String(r.title),
                      description: r.description ? String(r.description) : null,
                      status: r.status as TaskStatus,
                      priority: r.priority as WorkspaceTask["priority"],
                      assignedTo: r.assigned_to ? String(r.assigned_to) : null,
                      dueDate: r.due_date ? String(r.due_date) : null,
                    }
                  : t
              )
            );
          } else if (payload.eventType === "DELETE" && payload.old) {
            const oldId = String((payload.old as Record<string, unknown>).id);
            setTasks((prev) => prev.filter((t) => t.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [project.id]);

  const loadComments = async (taskId: string) => {
    const supabase = createClient();
    const { data } = await supabase
      .from("task_comments")
      .select("id, content, created_at, profiles:author_id(full_name, username)")
      .eq("task_id", taskId)
      .order("created_at", { ascending: true });

    setComments(
      (data ?? []).map((c) => {
        const p = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
        return {
          id: String(c.id),
          authorName: String(p?.full_name || p?.username || "Member"),
          content: String(c.content),
          createdAt: String(c.created_at),
        };
      })
    );
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("tasks")
        .insert({
          project_id: project.id,
          title: newTitle.trim(),
          description: newDesc.trim() || null,
          status: newStatus,
          priority: newPriority,
          assigned_to: newAssignee || null,
          created_by: currentUserId,
          due_date: newDueDate ? new Date(newDueDate).toISOString() : null,
        })
        .select("*")
        .single();

      if (insErr || !data) throw insErr ?? new Error("Failed to create task.");

      if (newAssignee && newAssignee !== currentUserId) {
        await emitNotification({
          userId: newAssignee,
          actorId: currentUserId,
          type: "task",
          title: `${currentUserName} assigned you "${newTitle.trim()}"`,
          link: `/projects/${project.id}/workspace`,
        });
      }

      await supabase.from("project_activity").insert({
        project_id: project.id,
        actor_id: currentUserId,
        action: "task_created",
        details: `Created task "${newTitle.trim()}"`,
      });

      setNewTitle("");
      setNewDesc("");
      setNewAssignee("");
      setNewDueDate("");
      setCreateOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task.");
    }
  };

  const moveTaskStatus = async (taskId: string, nextStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    if (activeTask?.id === taskId) {
      setActiveTask((t) => (t ? { ...t, status: nextStatus } : null));
    }

    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("tasks")
        .update({ status: nextStatus })
        .eq("id", taskId);
      if (updErr) throw updErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not move task.");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const supabase = createClient();
      await supabase.from("tasks").delete().eq("id", taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setActiveTask(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete task.");
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask || !commentText.trim()) return;
    const supabase = createClient();
    const { data, error: cErr } = await supabase
      .from("task_comments")
      .insert({
        task_id: activeTask.id,
        author_id: currentUserId,
        content: commentText.trim(),
      })
      .select("id, content, created_at")
      .single();

    if (!cErr && data) {
      setComments((prev) => [
        ...prev,
        {
          id: String(data.id),
          authorName: currentUserName,
          content: String(data.content),
          createdAt: String(data.created_at),
        },
      ]);
      setCommentText("");
    }
  };

  const handleFileUpload = async (file?: File | null) => {
    if (!file) return;
    const { url, error: upErr } = await uploadUserMedia(
      currentUserId,
      "projects",
      file,
      true
    );
    if (upErr || !url) {
      setError(upErr ?? "File upload failed.");
      return;
    }
    const supabase = createClient();
    const { data } = await supabase
      .from("project_files")
      .insert({
        project_id: project.id,
        uploaded_by: currentUserId,
        file_name: file.name,
        file_url: url,
        file_type: file.type || null,
        file_size: file.size,
      })
      .select("id, file_name, file_url, file_type, created_at")
      .single();

    if (data) {
      setFiles((prev) => [
        {
          id: String(data.id),
          fileName: String(data.file_name),
          fileUrl: String(data.file_url),
          fileType: data.file_type ? String(data.file_type) : null,
          createdAt: String(data.created_at),
        },
        ...prev,
      ]);
      setActivity((prev) => [
        {
          id: `local_${Date.now()}`,
          action: "file_uploaded",
          details: `Uploaded ${file.name}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSettingsNotice(null);
    setSavingSettings(true);
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("projects")
        .update({
          status: project.status,
          recruitment_status: project.recruitmentStatus,
          visibility: project.visibility,
        })
        .eq("id", project.id)
        .eq("owner_id", currentUserId);
      if (err) {
        setError(err.message);
        return;
      }

      await supabase.from("project_activity").insert({
        project_id: project.id,
        actor_id: currentUserId,
        action: "settings_updated",
        details: `Updated workspace settings (${project.status}, ${project.recruitmentStatus}, ${project.visibility})`,
      });

      setSettingsNotice(
        project.visibility === "private"
          ? "Workspace settings saved. Project is Private (hidden from discovery and non-members)."
          : "Workspace settings saved. Project is Public (visible in Explore, Search, and profiles)."
      );
      router.refresh();
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={`/projects/${project.id}`}
            className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-zinc-300 hover:border-[#D49B4B]/40"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold text-[#FFF3DC] sm:text-2xl">
                {project.title} · Workspace
              </h1>
              <ProjectVisibilityBadge visibility={project.visibility} />
            </div>
            <p className="text-xs text-zinc-400">
              Realtime Kanban & team collaboration
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Task</span>
        </button>
      </div>

      {error && (
        <AuthNotification
          tone="error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Workspace Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: "kanban", label: "Kanban Board", icon: FolderKanban },
            { id: "team", label: "Team Members", icon: Users },
            { id: "files", label: "Files & Resources", icon: FileText },
            { id: "activity", label: "Activity", icon: Activity },
            ...(project.isOwner
              ? [{ id: "settings" as const, label: "Settings", icon: Settings }]
              : []),
          ] satisfies ReadonlyArray<{
            id: "kanban" | "team" | "files" | "activity" | "settings";
            label: string;
            icon: typeof FolderKanban;
          }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border border-[#D49B4B]/35 bg-[#F5A623]/15 text-[#FFF3DC]"
                  : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Kanban Board */}
      {tab === "kanban" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedTaskId) {
                    void moveTaskStatus(draggedTaskId, col.id);
                    setDraggedTaskId(null);
                  }
                }}
                className="flex min-h-[340px] flex-col rounded-2xl border border-white/10 bg-[#0B0B10]/90 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#FFF3DC]">
                    {col.label}
                  </span>
                  <Badge variant="muted">{colTasks.length}</Badge>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((task) => {
                    const assignee = members.find(
                      (m) => m.userId === task.assignedTo
                    );
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onClick={() => {
                          setActiveTask(task);
                          void loadComments(task.id);
                        }}
                        className="cursor-pointer rounded-xl border border-white/10 bg-[#14141B] p-3 text-left transition-colors hover:border-[#D49B4B]/45"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#FFF3DC]">
                            {task.title}
                          </p>
                          <Badge
                            variant={
                              task.priority === "urgent" ||
                              task.priority === "high"
                                ? "amber"
                                : "muted"
                            }
                            className="capitalize"
                          >
                            {task.priority}
                          </Badge>
                        </div>
                        {task.description && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-2.5 flex items-center justify-between text-[10px] text-zinc-400">
                          <span>
                            {assignee ? assignee.fullName : "Unassigned"}
                          </span>
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {task.dueDate.slice(0, 10)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Team Tab */}
      {tab === "team" && (
        <Card className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <div
              key={m.userId}
              className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0B0B10] p-3"
            >
              <div className="flex items-center gap-3">
                <Avatar name={m.fullName} src={m.avatarUrl} size="sm" />
                <div className="text-xs">
                  <p className="font-semibold text-[#FFF3DC]">{m.fullName}</p>
                  <p className="text-zinc-400">
                    {m.username ? `@${m.username}` : "Member"}
                  </p>
                </div>
              </div>
              <Badge variant="amber" className="capitalize">
                {m.role}
              </Badge>
            </div>
          ))}
        </Card>
      )}

      {/* Files Tab */}
      {tab === "files" && (
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
              Files & Resources
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D49B4B]/35 bg-[#F5A623]/12 px-3.5 py-2 text-xs font-medium text-[#FFF3DC]">
              <Upload className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>Upload File</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>
          </div>
          {files.length === 0 ? (
            <p className="text-xs text-zinc-400">No files shared yet.</p>
          ) : (
            <div className="space-y-2">
              {files.map((f) => (
                <a
                  key={f.id}
                  href={f.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0B0B10] px-4 py-2.5 text-xs hover:border-[#D49B4B]/40"
                >
                  <span className="font-medium text-[#FFF3DC]">{f.fileName}</span>
                  <span className="text-zinc-400">Open</span>
                </a>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Activity Tab */}
      {tab === "activity" && (
        <Card className="space-y-3 p-5">
          {activity.length === 0 ? (
            <p className="text-xs text-zinc-400">No recorded activity yet.</p>
          ) : (
            activity.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-white/8 bg-[#0B0B10] px-4 py-2.5 text-xs"
              >
                <p className="font-medium text-[#FFF3DC]">
                  {a.details || a.action}
                </p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {a.createdAt.slice(0, 10)}
                </p>
              </div>
            ))
          )}
        </Card>
      )}

      {/* Settings Tab (Owner) */}
      {tab === "settings" && project.isOwner && (
        <Card className="max-w-2xl p-6">
          <form onSubmit={handleUpdateSettings} className="space-y-5">
            {settingsNotice && (
              <AuthNotification
                tone="success"
                title="Settings Updated"
                message={settingsNotice}
                onDismiss={() => setSettingsNotice(null)}
              />
            )}

            <ProjectVisibilityControl
              value={
                project.visibility === "private" ? "private" : "public"
              }
              onChange={(next: ProjectVisibility) =>
                setProject((p) => ({ ...p, visibility: next }))
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">Project Status</label>
                <select
                  value={project.status}
                  onChange={(e) =>
                    setProject((p) => ({ ...p, status: e.target.value }))
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">Recruitment</label>
                <select
                  value={project.recruitmentStatus}
                  onChange={(e) =>
                    setProject((p) => ({
                      ...p,
                      recruitmentStatus: e.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="open">Open</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2.5 text-xs font-semibold text-[#0B0A08] disabled:opacity-60"
            >
              {savingSettings ? "Saving..." : "Save Workspace Settings"}
            </button>
          </form>
        </Card>
      )}

      {/* Create Task Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                New Task
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Task title"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
              <textarea
                rows={3}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Description..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-sm text-zinc-100"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                >
                  {COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(
                      e.target.value as "low" | "medium" | "high" | "urgent"
                    )
                  }
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] py-2.5 text-xs font-semibold text-[#0B0A08]"
              >
                Create Task
              </button>
            </form>
          </Card>
        </div>
      )}

      {/* Task Details Drawer Modal */}
      {activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-lg space-y-4 p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  {activeTask.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {activeTask.description || "No description"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-white/8 py-3">
              <select
                value={activeTask.status}
                onChange={(e) =>
                  void moveTaskStatus(
                    activeTask.id,
                    e.target.value as TaskStatus
                  )
                }
                className="h-9 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
              >
                {COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleDeleteTask(activeTask.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-red-400/25 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Task</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <MessageSquare className="h-3.5 w-3.5 text-[#F5A623]" />
                <span>Comments ({comments.length})</span>
              </div>
              <div className="max-h-44 space-y-2 overflow-y-auto">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-white/8 bg-[#0B0B10] px-3 py-2 text-xs"
                  >
                    <p className="font-semibold text-[#FFF3DC]">
                      {c.authorName}
                    </p>
                    <p className="mt-0.5 text-zinc-300">{c.content}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="h-9 flex-1 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#F5A623] px-3.5 text-xs font-semibold text-[#0B0A08]"
                >
                  Post
                </button>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

