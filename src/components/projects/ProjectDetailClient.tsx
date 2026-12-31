"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Edit3,
  ExternalLink,
  FolderKanban,
  Github,
  Globe,
  ImagePlus,
  Loader2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  emitNotification,
  formatBytes,
  uploadUserMedia,
} from "@/lib/utils/mediaAndNotify";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import {
  ProjectVisibilityBadge,
  ProjectVisibilityControl,
  type ProjectVisibility,
} from "@/components/projects/ProjectVisibilityControl";
import {
  ProjectSettingsForm,
  type EditableProjectSettings,
} from "@/components/projects/ProjectSettingsForm";
import {
  ProjectRatingsPanel,
  StarRatingSummaryPill,
  type ProjectRatingItem,
} from "@/components/projects/ProjectRatingsPanel";

export interface ProjectDetailData {
  id: string;
  ownerId: string;
  title: string;
  shortDescription: string;
  detailedDescription: string | null;
  coverUrl: string | null;
  category: string;
  difficulty: string;
  visibility: string;
  recruitmentStatus: string;
  status: string;
  teamSizeLimit: number;
  openPositions: number;
  technologies: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  owner: {
    id: string;
    fullName: string;
    username: string | null;
    avatarUrl: string | null;
  };
  members: {
    userId: string;
    role: string;
    fullName: string;
    username: string | null;
    avatarUrl: string | null;
  }[];
  joinRequests: {
    id: string;
    applicantId: string;
    roleApplied: string;
    message: string | null;
    status: "pending" | "accepted" | "rejected";
    applicantName: string;
    applicantUsername: string | null;
    applicantAvatarUrl: string | null;
  }[];
  ratings: ProjectRatingItem[];
  myRequestStatus: "pending" | "accepted" | "rejected" | null;
  isMember: boolean;
  isOwner: boolean;
}

export function ProjectDetailClient({
  currentUserId,
  currentUserName,
  initialProject,
}: {
  currentUserId: string;
  currentUserName: string;
  initialProject: ProjectDetailData;
}) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [ratings, setRatings] = useState<ProjectRatingItem[]>(
    initialProject.ratings
  );
  const [roleApplied, setRoleApplied] = useState("Full-Stack Contributor");
  const [joinMessage, setJoinMessage] = useState("");
  const [submittingJoin, setSubmittingJoin] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleProjectCoverUpload = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    setNotice(null);
    try {
      const {
        url,
        error: uploadErr,
        originalBytes,
        compressedBytes,
        savedPercent,
      } = await uploadUserMedia(currentUserId, "projects", file);
      if (uploadErr || !url) {
        throw new Error(uploadErr ?? "Cover upload failed.");
      }
      const supabase = createClient();
      const { error: dbErr } = await supabase
        .from("projects")
        .update({ cover_url: url })
        .eq("id", project.id)
        .eq("owner_id", currentUserId);
      if (dbErr) throw dbErr;

      setProject((p) => ({ ...p, coverUrl: url }));
      const stats =
        originalBytes && compressedBytes && savedPercent && savedPercent > 0
          ? ` (compressed ${savedPercent}%: ${formatBytes(originalBytes)} → ${formatBytes(compressedBytes)})`
          : "";
      setNotice({
        tone: "success",
        text: `Project cover updated${stats}.`,
      });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Could not update project cover.",
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleRequestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingJoin(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("project_join_requests").insert({
        project_id: project.id,
        applicant_id: currentUserId,
        role_applied: roleApplied.trim() || "Contributor",
        message: joinMessage.trim() || null,
        status: "pending",
      });
      if (error) throw error;

      await emitNotification({
        userId: project.ownerId,
        actorId: currentUserId,
        type: "join_request",
        title: `${currentUserName} requested to join ${project.title}`,
        body: roleApplied.trim(),
        link: `/projects/${project.id}`,
      });

      setProject((p) => ({ ...p, myRequestStatus: "pending" }));
      setJoinMessage("");
      setNotice({
        tone: "success",
        text: "Join request sent to the project owner.",
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Could not send join request.",
      });
    } finally {
      setSubmittingJoin(false);
    }
  };

  const handleReviewRequest = async (
    reqId: string,
    applicantId: string,
    decision: "accepted" | "rejected"
  ) => {
    setReviewingId(reqId);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("project_join_requests")
        .update({ status: decision, reviewed_by: currentUserId })
        .eq("id", reqId);

      if (updErr) throw updErr;

      if (decision === "accepted") {
        await supabase.from("project_members").upsert(
          {
            project_id: project.id,
            user_id: applicantId,
            role: "member",
          },
          { onConflict: "project_id,user_id" }
        );
        await supabase.from("project_activity").insert({
          project_id: project.id,
          actor_id: currentUserId,
          action: "member_joined",
          details: "Accepted a new team collaborator",
        });
      }

      await emitNotification({
        userId: applicantId,
        actorId: currentUserId,
        type: decision === "accepted" ? "join_accepted" : "join_rejected",
        title:
          decision === "accepted"
            ? `Your request to join ${project.title} was accepted`
            : `Update on your request for ${project.title}`,
        link: `/projects/${project.id}`,
      });

      setProject((p) => ({
        ...p,
        joinRequests: p.joinRequests.map((r) =>
          r.id === reqId ? { ...r, status: decision } : r
        ),
      }));
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Review failed.",
      });
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-zinc-200 hover:border-[#D49B4B]/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Explore Projects</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {project.isOwner && (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D49B4B]/40 bg-[#F5A623]/12 px-4 py-2 text-xs font-semibold text-[#FFF3DC] hover:bg-[#F5A623]/20"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>Edit Project</span>
            </button>
          )}
          {(project.isMember || project.isOwner) && (
            <Link
              href={`/projects/${project.id}/workspace`}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
            >
              <FolderKanban className="h-4 w-4" />
              <span>Open Workspace</span>
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <AuthNotification
          tone={notice.tone}
          message={notice.text}
          onDismiss={() => setNotice(null)}
        />
      )}

      <Card className="overflow-hidden">
        <div className="relative h-44 w-full border-b border-white/10 bg-gradient-to-br from-[#23190F] via-[#13131A] to-[#0B0B0F] sm:h-56">
          {project.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.coverUrl}
              alt={project.title}
              className="h-full w-full object-cover"
            />
          )}
          {project.isOwner && (
            <label className="absolute right-4 top-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-md hover:border-[#F5A623]/50">
              {uploadingCover ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5 text-[#F5A623]" />
              )}
              <span>
                {uploadingCover
                  ? "Compressing & Uploading..."
                  : project.coverUrl
                  ? "Change Cover"
                  : "Upload Cover"}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingCover}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void handleProjectCoverUpload(f);
                }}
              />
            </label>
          )}
        </div>
        <div className="space-y-4 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <ProjectVisibilityBadge visibility={project.visibility} />
            <Badge variant="amber" className="capitalize">
              {project.status}
            </Badge>
            <Badge variant="default" className="capitalize">
              {project.category}
            </Badge>
            <Badge variant="muted" className="capitalize">
              {project.difficulty}
            </Badge>
            <Badge
              variant={
                project.recruitmentStatus === "open" ? "success" : "muted"
              }
            >
              {project.openPositions} open position(s)
            </Badge>
            <StarRatingSummaryPill
              average={
                ratings.length > 0
                  ? ratings.reduce((s, r) => s + r.rating, 0) / ratings.length
                  : 0
              }
              count={ratings.length}
            />
          </div>

          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            {project.title}
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">
            {project.shortDescription}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#D49B4B]/40"
              >
                <Github className="h-4 w-4 text-[#F5A623]" />
                <span>Repository</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#D49B4B]/40"
              >
                <Globe className="h-4 w-4 text-[#F5A623]" />
                <span>Live Demo</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {project.isOwner && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#D49B4B]/45 bg-[#F5A623]/8 px-3.5 py-2 text-xs font-medium text-[#FFF3DC] hover:border-[#F5A623] hover:bg-[#F5A623]/15"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#F5A623]" />
                <span>
                  {project.liveUrl || project.githubUrl
                    ? "Edit Links & Details"
                    : "Add Live Demo / GitHub Link"}
                </span>
              </button>
            )}
          </div>
        </div>
      </Card>

      {project.isOwner && (
        <Card className="p-5 sm:p-6">
          <ProjectVisibilityControl
            value={project.visibility === "private" ? "private" : "public"}
            projectId={project.id}
            actorId={currentUserId}
            onChange={(next: ProjectVisibility) =>
              setProject((p) => ({ ...p, visibility: next }))
            }
            onSaved={(_next, status) => {
              setNotice(status);
              router.refresh();
            }}
          />
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-3 p-6">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Project Overview
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-300">
              {project.detailedDescription || project.shortDescription}
            </p>
            {project.technologies.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {project.technologies.map((t) => (
                  <Badge key={t} variant="amber">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          <ProjectRatingsPanel
            projectId={project.id}
            projectTitle={project.title}
            ownerId={project.ownerId}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            isOwner={project.isOwner}
            ratings={ratings}
            onRatingsChange={setRatings}
          />

          {/* Owner Join Request Review Panel */}
          {project.isOwner && (
            <Card className="space-y-4 p-6">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Join Requests ({project.joinRequests.length})
              </h2>
              {project.joinRequests.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  No join requests received yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {project.joinRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0B10] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <Avatar
                          name={req.applicantName}
                          src={req.applicantAvatarUrl}
                          size="sm"
                        />
                        <div className="space-y-1 text-xs">
                          <Link
                            href={
                              req.applicantUsername
                                ? `/developers/${req.applicantUsername}`
                                : "/developers"
                            }
                            className="font-semibold text-[#FFF3DC] hover:text-[#F5A623]"
                          >
                            {req.applicantName}
                          </Link>
                          <p className="text-[#D49B4B]">
                            Role: {req.roleApplied}
                          </p>
                          {req.message && (
                            <p className="text-zinc-400">{req.message}</p>
                          )}
                        </div>
                      </div>

                      {req.status === "pending" ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={reviewingId === req.id}
                            onClick={() =>
                              handleReviewRequest(
                                req.id,
                                req.applicantId,
                                "accepted"
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === req.id}
                            onClick={() =>
                              handleReviewRequest(
                                req.id,
                                req.applicantId,
                                "rejected"
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/25"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <Badge
                          variant={
                            req.status === "accepted" ? "success" : "muted"
                          }
                          className="capitalize"
                        >
                          {req.status}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Right: Team & Join Box */}
        <div className="space-y-6">
          {!project.isMember && !project.isOwner && (
            <Card className="space-y-4 p-5">
              <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                Join This Project
              </h2>
              {project.myRequestStatus ? (
                <Badge
                  variant={
                    project.myRequestStatus === "accepted"
                      ? "success"
                      : "amber"
                  }
                  className="capitalize"
                >
                  Request {project.myRequestStatus}
                </Badge>
              ) : (
                <form onSubmit={handleRequestJoin} className="space-y-3">
                  <input
                    value={roleApplied}
                    onChange={(e) => setRoleApplied(e.target.value)}
                    placeholder="Role you'd like to help with"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                  />
                  <textarea
                    rows={3}
                    value={joinMessage}
                    onChange={(e) => setJoinMessage(e.target.value)}
                    placeholder="Introduce your relevant skills or ideas..."
                    className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-xs text-zinc-100"
                  />
                  <button
                    type="submit"
                    disabled={
                      submittingJoin || project.recruitmentStatus !== "open"
                    }
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 text-xs font-semibold text-[#0B0A08] disabled:opacity-50"
                  >
                    {submittingJoin ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {project.recruitmentStatus === "open"
                        ? "Request to Join"
                        : "Recruitment Closed"}
                    </span>
                  </button>
                </form>
              )}
            </Card>
          )}

          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                Team ({project.members.length}/{project.teamSizeLimit})
              </h2>
              <Users className="h-4 w-4 text-[#F5A623]" />
            </div>

            <div className="space-y-2.5">
              {project.members.map((m) => (
                <Link
                  key={m.userId}
                  href={
                    m.username ? `/developers/${m.username}` : "/developers"
                  }
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0B0B10] p-2.5 hover:border-[#D49B4B]/35"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={m.fullName} src={m.avatarUrl} size="sm" />
                    <div className="text-xs">
                      <p className="font-medium text-[#FFF3DC]">{m.fullName}</p>
                      <p className="text-[11px] text-zinc-400">
                        {m.username ? `@${m.username}` : "Member"}
                      </p>
                    </div>
                  </div>
                  <Badge variant="muted" className="capitalize">
                    {m.role}
                  </Badge>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Full Edit Project Settings Modal (Owner) */}
      {editOpen && project.isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto p-6">
            <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  Edit Project Settings
                </h2>
                <p className="text-xs text-zinc-400">
                  Update details, Live Demo / GitHub links, cover image, team limits, or visibility.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit project modal"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ProjectSettingsForm
              project={project}
              userId={currentUserId}
              onSaved={(updated: EditableProjectSettings) => {
                setProject((prev) => ({ ...prev, ...updated }));
                setNotice({
                  tone: "success",
                  text: "Project settings updated successfully.",
                });
                setEditOpen(false);
              }}
              onCancel={() => setEditOpen(false)}
            />
          </Card>
        </div>
      )}
    </div>
  );
}

