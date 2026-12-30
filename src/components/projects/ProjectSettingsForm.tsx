"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Globe,
  Github,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatBytes, uploadUserMedia } from "@/lib/utils/mediaAndNotify";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import {
  ProjectVisibilityControl,
  type ProjectVisibility,
} from "@/components/projects/ProjectVisibilityControl";

export interface EditableProjectSettings {
  id: string;
  title: string;
  shortDescription: string;
  detailedDescription: string | null;
  coverUrl: string | null;
  category: string;
  difficulty: string;
  visibility: string;
  status: string;
  recruitmentStatus: string;
  teamSizeLimit: number;
  openPositions: number;
  technologies: string[];
  githubUrl: string | null;
  liveUrl: string | null;
}

interface ProjectSettingsFormProps {
  project: EditableProjectSettings;
  userId: string;
  onSaved: (updated: EditableProjectSettings) => void;
  onCancel?: () => void;
}

function normalizeUrlInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Complete project editor allowing owners to update every project field after launch:
 * title, descriptions, Live Demo & GitHub URLs, compressed cover image, tech stack,
 * category, difficulty, status, recruitment, team limits, visibility, and deletion.
 */
export function ProjectSettingsForm({
  project,
  userId,
  onSaved,
  onCancel,
}: ProjectSettingsFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(project.title);
  const [shortDescription, setShortDescription] = useState(
    project.shortDescription
  );
  const [detailedDescription, setDetailedDescription] = useState(
    project.detailedDescription ?? ""
  );
  const [coverUrl, setCoverUrl] = useState(project.coverUrl ?? "");
  const [category, setCategory] = useState(project.category || "web");
  const [difficulty, setDifficulty] = useState(
    project.difficulty || "intermediate"
  );
  const [visibility, setVisibility] = useState<ProjectVisibility>(
    project.visibility === "private" ? "private" : "public"
  );
  const [status, setStatus] = useState(project.status || "active");
  const [recruitmentStatus, setRecruitmentStatus] = useState(
    project.recruitmentStatus || "open"
  );
  const [teamSizeLimit, setTeamSizeLimit] = useState(project.teamSizeLimit);
  const [openPositions, setOpenPositions] = useState(project.openPositions);
  const [technologiesRaw, setTechnologiesRaw] = useState(
    project.technologies.join(", ")
  );
  const [githubUrl, setGithubUrl] = useState(project.githubUrl ?? "");
  const [liveUrl, setLiveUrl] = useState(project.liveUrl ?? "");

  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverNote, setCoverNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleCoverUpload = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    setCoverNote(null);
    setNotice(null);
    try {
      const { url, error, originalBytes, compressedBytes, savedPercent } =
        await uploadUserMedia(userId, "projects", file);
      if (error || !url) {
        setNotice({ tone: "error", text: error ?? "Cover upload failed." });
        return;
      }
      setCoverUrl(url);
      if (
        originalBytes !== undefined &&
        compressedBytes !== undefined &&
        savedPercent !== undefined &&
        savedPercent > 0
      ) {
        setCoverNote(
          `Compressed ${savedPercent}% (${formatBytes(originalBytes)} → ${formatBytes(compressedBytes)})`
        );
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (title.trim().length < 3) {
      setNotice({
        tone: "error",
        text: "Project title must be at least 3 characters.",
      });
      return;
    }
    if (shortDescription.trim().length < 10) {
      setNotice({
        tone: "error",
        text: "Short description must be at least 10 characters.",
      });
      return;
    }

    const cleanLiveUrl = normalizeUrlInput(liveUrl);
    const cleanGithubUrl = normalizeUrlInput(githubUrl);
    const technologies = technologiesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const clampedTeamLimit = Math.max(1, Math.min(50, Number(teamSizeLimit) || 5));
    const clampedOpenPositions = Math.max(
      0,
      Math.min(20, Number(openPositions) || 0)
    );

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        title: title.trim(),
        short_description: shortDescription.trim(),
        detailed_description: detailedDescription.trim() || null,
        cover_url: coverUrl.trim() || null,
        category,
        difficulty,
        visibility,
        status,
        recruitment_status: recruitmentStatus,
        team_size_limit: clampedTeamLimit,
        open_positions: clampedOpenPositions,
        technologies,
        github_url: cleanGithubUrl,
        live_url: cleanLiveUrl,
      };

      const { error } = await supabase
        .from("projects")
        .update(payload)
        .eq("id", project.id)
        .eq("owner_id", userId);

      if (error) throw error;

      await supabase.from("project_activity").insert({
        project_id: project.id,
        actor_id: userId,
        action: "settings_updated",
        details: `Updated project settings (${status}, ${visibility}${cleanLiveUrl ? ", live link updated" : ""})`,
      });

      const updated: EditableProjectSettings = {
        id: project.id,
        title: payload.title,
        shortDescription: payload.short_description,
        detailedDescription: payload.detailed_description,
        coverUrl: payload.cover_url,
        category: payload.category,
        difficulty: payload.difficulty,
        visibility: payload.visibility,
        status: payload.status,
        recruitmentStatus: payload.recruitment_status,
        teamSizeLimit: payload.team_size_limit,
        openPositions: payload.open_positions,
        technologies: payload.technologies,
        githubUrl: payload.github_url,
        liveUrl: payload.live_url,
      };

      setLiveUrl(cleanLiveUrl ?? "");
      setGithubUrl(cleanGithubUrl ?? "");
      setNotice({
        tone: "success",
        text: "All project settings saved successfully.",
      });
      onSaved(updated);
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not save project settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    setDeleting(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", project.id)
        .eq("owner_id", userId);
      if (error) throw error;

      router.push("/projects?scope=mine");
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Could not delete project.",
      });
      setDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {notice && (
        <AuthNotification
          tone={notice.tone}
          message={notice.text}
          onDismiss={() => setNotice(null)}
        />
      )}

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Project Title *
        </label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project title"
          className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Short Description *
        </label>
        <input
          required
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          placeholder="Concise summary of the project"
          className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Detailed Description & Objectives
        </label>
        <textarea
          rows={4}
          value={detailedDescription}
          onChange={(e) => setDetailedDescription(e.target.value)}
          placeholder="Architecture, goals, milestones, and collaborator notes..."
          className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
        />
      </div>

      {/* Links: Live Demo & GitHub */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Globe className="h-3.5 w-3.5 text-[#F5A623]" />
            <span>Live Demo Link</span>
          </label>
          <input
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="https://your-app.vercel.app"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Github className="h-3.5 w-3.5 text-[#F5A623]" />
            <span>GitHub Repository URL</span>
          </label>
          <input
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="https://github.com/username/repo"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Cover Image & Tech Stack */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Cover Image URL or Upload
          </label>
          <div className="flex gap-2">
            <input
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://..."
              className="h-10 flex-1 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs text-zinc-200 hover:border-[#D49B4B]/40">
              {uploadingCover ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-[#F5A623]" />
              )}
              <span>Upload</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingCover}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void handleCoverUpload(f);
                }}
              />
            </label>
          </div>
          {coverNote && (
            <p className="text-[11px] text-emerald-300">{coverNote}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Technologies (comma-separated)
          </label>
          <input
            value={technologiesRaw}
            onChange={(e) => setTechnologiesRaw(e.target.value)}
            placeholder="Next.js, TypeScript, Supabase"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Category, Difficulty, Status, Recruitment */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
          >
            <option value="web">Web App</option>
            <option value="mobile">Mobile</option>
            <option value="ai">AI / ML</option>
            <option value="devtools">Developer Tools</option>
            <option value="opensource">Open Source</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Project Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
          >
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Recruitment</label>
          <select
            value={recruitmentStatus}
            onChange={(e) => setRecruitmentStatus(e.target.value)}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
          >
            <option value="open">Open</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Team Limits */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Team Size Limit</label>
          <input
            type="number"
            min={1}
            max={50}
            value={teamSizeLimit}
            onChange={(e) => setTeamSizeLimit(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs text-zinc-300">Open Positions</label>
          <input
            type="number"
            min={0}
            max={20}
            value={openPositions}
            onChange={(e) => setOpenPositions(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
          />
        </div>
      </div>

      {/* Visibility */}
      <ProjectVisibilityControl value={visibility} onChange={setVisibility} />

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <div>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/25 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Project</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteProject()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Confirm Delete</span>
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.04]"
            >
              Close
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploadingCover}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2.5 text-xs font-semibold text-[#0B0A08] disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Save All Settings</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}

