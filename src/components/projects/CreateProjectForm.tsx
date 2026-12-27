"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatBytes, uploadUserMedia } from "@/lib/utils/mediaAndNotify";
import { Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";

export function CreateProjectForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [detailedDescription, setDetailedDescription] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [category, setCategory] = useState("web");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [technologiesRaw, setTechnologiesRaw] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [teamSizeLimit, setTeamSizeLimit] = useState(5);
  const [openPositions, setOpenPositions] = useState(2);
  const [recruitmentStatus, setRecruitmentStatus] = useState<"open" | "paused" | "closed">("open");

  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverCompressionNote, setCoverCompressionNote] = useState<string | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCoverUpload = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    setCoverCompressionNote(null);
    const {
      url,
      error: err,
      originalBytes,
      compressedBytes,
      savedPercent,
    } = await uploadUserMedia(userId, "projects", file);
    setUploadingCover(false);
    if (err || !url) {
      setError(err ?? "Cover upload failed.");
      return;
    }
    setCoverUrl(url);
    if (
      originalBytes !== undefined &&
      compressedBytes !== undefined &&
      savedPercent !== undefined &&
      savedPercent > 0
    ) {
      setCoverCompressionNote(
        `Compressed ${savedPercent}% (${formatBytes(originalBytes)} → ${formatBytes(compressedBytes)})`
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Project title must be at least 3 characters.");
      return;
    }
    if (shortDescription.trim().length < 10) {
      setError("Provide a short description (at least 10 characters).");
      return;
    }

    const technologies = technologiesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: project, error: projErr } = await supabase
        .from("projects")
        .insert({
          owner_id: userId,
          title: title.trim(),
          short_description: shortDescription.trim(),
          detailed_description: detailedDescription.trim() || null,
          cover_url: coverUrl.trim() || null,
          category,
          difficulty,
          visibility,
          recruitment_status: recruitmentStatus,
          status: "active",
          team_size_limit: Math.max(1, Math.min(50, teamSizeLimit)),
          open_positions: Math.max(0, Math.min(20, openPositions)),
          technologies,
          github_url: githubUrl.trim() || null,
          live_url: liveUrl.trim() || null,
        })
        .select("id")
        .single();

      if (projErr || !project) {
        throw projErr ?? new Error("Could not create project.");
      }

      await supabase.from("project_members").upsert(
        {
          project_id: project.id,
          user_id: userId,
          role: "owner",
        },
        { onConflict: "project_id,user_id" }
      );

      await supabase.from("project_activity").insert({
        project_id: project.id,
        actor_id: userId,
        action: "project_created",
        details: `Created project "${title.trim()}"`,
      });

      router.push(`/projects/${project.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create project. Check Supabase SQL migrations."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Create Project
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Launch a collaborative workspace and recruit developers.
          </p>
        </div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-zinc-200 hover:border-[#D49B4B]/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </Link>
      </div>

      {error && (
        <AuthNotification
          tone="error"
          title="Could Not Create Project"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Project Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Realtime AI Code Reviewer"
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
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
              placeholder="One-sentence summary of what you're building"
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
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
              placeholder="Architecture, goals, milestones, and what collaborators will work on..."
              className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
            />
          </div>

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
                  className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs text-zinc-200 hover:border-[#D49B4B]/40">
                  {uploadingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-[#F5A623]" />
                  )}
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      void handleCoverUpload(f);
                    }}
                  />
                </label>
              </div>
              {coverCompressionNote && (
                <p className="text-[11px] text-emerald-300">
                  {coverCompressionNote}
                </p>
              )}
              {coverUrl && (
                <div className="mt-2 h-24 overflow-hidden rounded-xl border border-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverUrl}
                    alt="Project cover preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Technologies (comma-separated)
              </label>
              <input
                value={technologiesRaw}
                onChange={(e) => setTechnologiesRaw(e.target.value)}
                placeholder="Next.js, TypeScript, Supabase, Tailwind"
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
              >
                <option value="web">Web App</option>
                <option value="mobile">Mobile</option>
                <option value="ai">AI / ML</option>
                <option value="devtools">Developer Tools</option>
                <option value="opensource">Open Source</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(
                    e.target.value as "beginner" | "intermediate" | "advanced"
                  )
                }
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as "public" | "private")
                }
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
              >
                <option value="public">Public</option>
                <option value="private">Private (Members only)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Team Size Limit
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={teamSizeLimit}
                onChange={(e) => setTeamSizeLimit(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Open Positions
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={openPositions}
                onChange={(e) => setOpenPositions(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Recruitment
              </label>
              <select
                value={recruitmentStatus}
                onChange={(e) =>
                  setRecruitmentStatus(
                    e.target.value as "open" | "paused" | "closed"
                  )
                }
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
              >
                <option value="open">Open</option>
                <option value="paused">Paused</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                GitHub Repository URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Live Demo URL
              </label>
              <input
                type="url"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://demo.example.com"
                className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2.5 text-sm font-semibold text-[#0B0A08] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Project...</span>
                </>
              ) : (
                <>
                  <span>Launch Project</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}

