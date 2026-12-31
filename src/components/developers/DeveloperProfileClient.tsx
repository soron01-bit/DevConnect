"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Edit3,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  emitNotification,
  saveProfileMedia,
  uploadUserMedia,
} from "@/lib/utils/mediaAndNotify";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import { ProfilePhotoControl } from "@/components/shared/ProfilePhotoControl";
import { ProjectVisibilityBadge } from "@/components/projects/ProjectVisibilityControl";
import { StarRatingSummaryPill } from "@/components/projects/ProjectRatingsPanel";
import type { AvailabilityStatus, ExperienceLevel } from "@/types/dashboard";

export interface DeveloperProfileViewData {
  id: string;
  fullName: string;
  username: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  githubUsername: string | null;
  experienceLevel: ExperienceLevel;
  availability: AvailabilityStatus;
  skills: string[];
  interests: string[];
  collaborationPrefs: string[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isOwner: boolean;
  experiences: {
    id: string;
    role: string;
    company: string;
    period: string;
    description: string | null;
  }[];
  education: {
    id: string;
    institution: string;
    degree: string;
    period: string;
  }[];
  projects: {
    id: string;
    title: string;
    shortDescription: string;
    status: string;
    visibility: "public" | "private";
    technologies: string[];
    ratingAvg: number;
    ratingCount: number;
  }[];
}

export function DeveloperProfileClient({
  currentUserId,
  currentUserName,
  initialProfile,
}: {
  currentUserId: string;
  currentUserName: string;
  initialProfile: DeveloperProfileViewData;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [followBusy, setFollowBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"avatars" | "covers" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Edit state
  const [fullName, setFullName] = useState(profile.fullName);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");
  const [githubUsername, setGithubUsername] = useState(
    profile.githubUsername ?? ""
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile.experienceLevel
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    profile.availability
  );
  const [newExpRole, setNewExpRole] = useState("");
  const [newExpCompany, setNewExpCompany] = useState("");
  const [newExpPeriod, setNewExpPeriod] = useState("");
  const [newEduSchool, setNewEduSchool] = useState("");
  const [newEduDegree, setNewEduDegree] = useState("");
  const [newEduPeriod, setNewEduPeriod] = useState("");

  const handleToggleFollow = async () => {
    setError(null);
    setFollowBusy(true);
    const next = !profile.isFollowing;
    setProfile((p) => ({
      ...p,
      isFollowing: next,
      followersCount: Math.max(0, p.followersCount + (next ? 1 : -1)),
    }));
    try {
      const supabase = createClient();
      if (next) {
        const { error: e } = await supabase.from("follows").insert({
          follower_id: currentUserId,
          following_id: profile.id,
        });
        if (e) throw e;
        await emitNotification({
          userId: profile.id,
          actorId: currentUserId,
          type: "follower",
          title: `${currentUserName} followed you`,
          link: `/developers/${profile.username}`,
        });
      } else {
        const { error: e } = await supabase
          .from("follows")
          .delete()
          .eq("follower_id", currentUserId)
          .eq("following_id", profile.id);
        if (e) throw e;
      }
      router.refresh();
    } catch (err) {
      setProfile((p) => ({
        ...p,
        isFollowing: !next,
        followersCount: Math.max(0, p.followersCount + (next ? -1 : 1)),
      }));
      setError(err instanceof Error ? err.message : "Could not update follow.");
    } finally {
      setFollowBusy(false);
    }
  };

  const handleStartMessage = async () => {
    setError(null);
    setMessageBusy(true);
    try {
      const supabase = createClient();
      // Check existing 1-to-1 conversation
      const { data: myMemberships } = await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", currentUserId);

      const myConvIds = (myMemberships ?? []).map((m) => m.conversation_id);
      if (myConvIds.length > 0) {
        const { data: shared } = await supabase
          .from("conversation_members")
          .select("conversation_id, conversations!inner(is_group)")
          .eq("user_id", profile.id)
          .in("conversation_id", myConvIds);

        const direct = (shared ?? []).find((row) => {
          const c = row.conversations as { is_group?: boolean } | { is_group?: boolean }[];
          const isGroup = Array.isArray(c) ? c[0]?.is_group : c?.is_group;
          return !isGroup;
        });

        if (direct) {
          router.push(`/messages/${direct.conversation_id}`);
          return;
        }
      }

      const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .insert({
          is_group: false,
          created_by: currentUserId,
        })
        .select("id")
        .single();

      if (convErr || !conv) throw convErr ?? new Error("Failed to create chat.");

      await supabase.from("conversation_members").insert([
        { conversation_id: conv.id, user_id: currentUserId },
        { conversation_id: conv.id, user_id: profile.id },
      ]);

      router.push(`/messages/${conv.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start conversation."
      );
    } finally {
      setMessageBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: upErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim() || profile.fullName,
          bio: bio.trim() || null,
          location: location.trim() || null,
          website: website.trim() || null,
          github_username: githubUsername.trim() || null,
          experience_level: experienceLevel,
          availability,
        })
        .eq("id", currentUserId);

      if (upErr) throw upErr;

      setProfile((p) => ({
        ...p,
        fullName: fullName.trim() || p.fullName,
        bio: bio.trim() || null,
        location: location.trim() || null,
        website: website.trim() || null,
        githubUsername: githubUsername.trim() || null,
        experienceLevel,
        availability,
      }));
      setEditOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (
    kind: "avatars" | "covers",
    file?: File | null
  ) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    setUploadingKind(kind);
    try {
      const { url, error: uploadErr } = await uploadUserMedia(
        currentUserId,
        kind,
        file
      );
      if (uploadErr || !url) {
        setError(uploadErr ?? "Upload failed.");
        return;
      }

      const { error: dbErr } = await saveProfileMedia(currentUserId, kind, url);
      if (dbErr) {
        setError(dbErr);
        return;
      }

      setProfile((p) => ({
        ...p,
        avatarUrl: kind === "avatars" ? url : p.avatarUrl,
        coverUrl: kind === "covers" ? url : p.coverUrl,
      }));
      setNotice(
        kind === "avatars"
          ? "Profile photo updated."
          : "Cover banner updated."
      );
      router.refresh();
    } finally {
      setUploadingKind(null);
    }
  };

  const handleAddExperience = async () => {
    if (!newExpRole.trim() || !newExpCompany.trim() || !newExpPeriod.trim()) return;
    const supabase = createClient();
    const { data, error: e } = await supabase
      .from("user_experiences")
      .insert({
        user_id: currentUserId,
        role: newExpRole.trim(),
        company: newExpCompany.trim(),
        period: newExpPeriod.trim(),
      })
      .select("id, role, company, period, description")
      .single();
    if (!e && data) {
      setProfile((p) => ({ ...p, experiences: [data, ...p.experiences] }));
      setNewExpRole("");
      setNewExpCompany("");
      setNewExpPeriod("");
    }
  };

  const handleAddEducation = async () => {
    if (!newEduSchool.trim() || !newEduDegree.trim() || !newEduPeriod.trim()) return;
    const supabase = createClient();
    const { data, error: e } = await supabase
      .from("user_education")
      .insert({
        user_id: currentUserId,
        institution: newEduSchool.trim(),
        degree: newEduDegree.trim(),
        period: newEduPeriod.trim(),
      })
      .select("id, institution, degree, period")
      .single();
    if (!e && data) {
      setProfile((p) => ({ ...p, education: [data, ...p.education] }));
      setNewEduSchool("");
      setNewEduDegree("");
      setNewEduPeriod("");
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <AuthNotification
          tone="error"
          title="Profile Notice"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}
      {notice && (
        <AuthNotification
          tone="success"
          title="Saved"
          message={notice}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* Cover & Identity Card */}
      <Card className="overflow-hidden">
        <div className="relative h-36 w-full bg-gradient-to-r from-[#21180E] via-[#13131A] to-[#1A1612] sm:h-48">
          {profile.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.coverUrl}
              alt={`${profile.fullName} cover`}
              className="h-full w-full object-cover"
            />
          )}
          {profile.isOwner && (
            <label className="absolute right-4 top-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-md hover:border-[#F5A623]/50">
              {uploadingKind === "covers" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
              )}
              <span>
                {uploadingKind === "covers" ? "Uploading..." : "Change Cover"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                disabled={uploadingKind !== null}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void handleImageUpload("covers", file);
                }}
              />
            </label>
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="relative w-fit">
                <Avatar
                  name={profile.fullName}
                  src={profile.avatarUrl}
                  size="lg"
                  className="h-20 w-20 ring-4 ring-[#0D0D12] sm:h-24 sm:w-24"
                />
                {profile.isOwner && (
                  <label
                    aria-label="Update profile photo"
                    className="absolute bottom-0 right-0 cursor-pointer rounded-full border border-white/20 bg-[#181820] p-1.5 text-xs text-[#F5A623] shadow-lg hover:border-[#F5A623]/60"
                  >
                    {uploadingKind === "avatars" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Edit3 className="h-3.5 w-3.5" />
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      disabled={uploadingKind !== null}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        void handleImageUpload("avatars", file);
                      }}
                    />
                  </label>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-semibold text-[#FFF3DC]">
                    {profile.fullName}
                  </h1>
                  <Badge variant="amber">@{profile.username}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                  <span className="capitalize">{profile.experienceLevel}</span>
                  <span>·</span>
                  <span>
                    <strong className="text-zinc-200">
                      {profile.followersCount}
                    </strong>{" "}
                    followers
                  </span>
                  <span>
                    <strong className="text-zinc-200">
                      {profile.followingCount}
                    </strong>{" "}
                    following
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {profile.isOwner ? (
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D49B4B]/35 bg-[#F5A623]/12 px-4 py-2 text-xs font-semibold text-[#FFF3DC] hover:bg-[#F5A623]/20"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#F5A623]" />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    disabled={followBusy}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                      profile.isFollowing
                        ? "border border-[#D49B4B]/35 bg-[#F5A623]/12 text-[#FFF3DC]"
                        : "bg-gradient-to-r from-[#F5A623] to-[#D49B4B] text-[#0B0A08]"
                    }`}
                  >
                    {profile.isFollowing ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5 text-[#F5A623]" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleStartMessage}
                    disabled={messageBusy}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#D49B4B]/40"
                  >
                    {messageBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageSquare className="h-3.5 w-3.5 text-[#F5A623]" />
                    )}
                    <span>Message</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-zinc-300">
            {profile.bio || "No bio added yet."}
          </p>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-zinc-400">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#F5A623]" />
                {profile.location}
              </span>
            )}
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[#D49B4B] hover:text-[#FFF3DC]"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{profile.website}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {profile.githubUsername && (
              <a
                href={`https://github.com/${profile.githubUsername}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[#D49B4B] hover:text-[#FFF3DC]"
              >
                <Github className="h-3.5 w-3.5" />
                <span>@{profile.githubUsername}</span>
              </a>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Skills, Interests, Collaboration */}
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
              Skills & Technologies
            </h2>
            {profile.skills.length === 0 ? (
              <p className="text-xs text-zinc-400">No skills added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map((s) => (
                  <Badge key={s} variant="amber">
                    {s}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
              Collaboration & Interests
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {profile.collaborationPrefs.map((c) => (
                <Badge key={c} variant="success">
                  {c}
                </Badge>
              ))}
              {profile.interests.map((i) => (
                <Badge key={i} variant="muted">
                  {i}
                </Badge>
              ))}
              {profile.collaborationPrefs.length === 0 &&
                profile.interests.length === 0 && (
                  <p className="text-xs text-zinc-400">
                    No preferences specified yet.
                  </p>
                )}
            </div>
          </Card>
        </div>

        {/* Right: Projects, Experience, Education */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4 p-5">
            <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
              Projects ({profile.projects.length})
            </h2>
            {profile.projects.length === 0 ? (
              <p className="text-xs text-zinc-400">No public projects yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.projects.map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/projects/${proj.id}`}
                    className="rounded-xl border border-white/10 bg-[#0B0B10] p-4 transition-colors hover:border-[#D49B4B]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-semibold text-[#FFF3DC]">
                        {proj.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StarRatingSummaryPill
                          average={proj.ratingAvg}
                          count={proj.ratingCount}
                          compact
                        />
                        {profile.isOwner && (
                          <ProjectVisibilityBadge visibility={proj.visibility} />
                        )}
                        <Badge variant="amber">{proj.status}</Badge>
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                      {proj.shortDescription}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#F5A623]" />
              <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                Experience
              </h2>
            </div>
            {profile.experiences.length === 0 ? (
              <p className="text-xs text-zinc-400">No experience added yet.</p>
            ) : (
              <div className="space-y-3">
                {profile.experiences.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-start justify-between rounded-xl border border-white/8 bg-[#0B0B10] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#FFF3DC]">{exp.role}</p>
                      <p className="text-zinc-400">
                        {exp.company} · {exp.period}
                      </p>
                    </div>
                    {profile.isOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          const supabase = createClient();
                          await supabase
                            .from("user_experiences")
                            .delete()
                            .eq("id", exp.id);
                          setProfile((p) => ({
                            ...p,
                            experiences: p.experiences.filter(
                              (x) => x.id !== exp.id
                            ),
                          }));
                        }}
                        aria-label="Remove experience"
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {profile.isOwner && (
              <div className="grid grid-cols-1 gap-2 border-t border-white/8 pt-3 sm:grid-cols-4">
                <input
                  placeholder="Role"
                  value={newExpRole}
                  onChange={(e) => setNewExpRole(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <input
                  placeholder="Company"
                  value={newExpCompany}
                  onChange={(e) => setNewExpCompany(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <input
                  placeholder="2023 - Present"
                  value={newExpPeriod}
                  onChange={(e) => setNewExpPeriod(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddExperience}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#D49B4B]/35 bg-[#F5A623]/12 text-xs font-medium text-[#FFF3DC]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#F5A623]" />
              <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                Education
              </h2>
            </div>
            {profile.education.length === 0 ? (
              <p className="text-xs text-zinc-400">No education added yet.</p>
            ) : (
              <div className="space-y-3">
                {profile.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="flex items-start justify-between rounded-xl border border-white/8 bg-[#0B0B10] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#FFF3DC]">
                        {edu.institution}
                      </p>
                      <p className="text-zinc-400">
                        {edu.degree} · {edu.period}
                      </p>
                    </div>
                    {profile.isOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          const supabase = createClient();
                          await supabase
                            .from("user_education")
                            .delete()
                            .eq("id", edu.id);
                          setProfile((p) => ({
                            ...p,
                            education: p.education.filter((x) => x.id !== edu.id),
                          }));
                        }}
                        aria-label="Remove education"
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {profile.isOwner && (
              <div className="grid grid-cols-1 gap-2 border-t border-white/8 pt-3 sm:grid-cols-4">
                <input
                  placeholder="Institution"
                  value={newEduSchool}
                  onChange={(e) => setNewEduSchool(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <input
                  placeholder="Degree / Focus"
                  value={newEduDegree}
                  onChange={(e) => setNewEduDegree(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <input
                  placeholder="2021 - 2025"
                  value={newEduPeriod}
                  onChange={(e) => setNewEduPeriod(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-[#0B0B10] px-2.5 text-xs text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddEducation}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#D49B4B]/35 bg-[#F5A623]/12 text-xs font-medium text-[#FFF3DC]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-lg p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <ProfilePhotoControl
                userId={currentUserId}
                fullName={fullName || profile.fullName}
                avatarUrl={profile.avatarUrl}
                onChange={(url) => {
                  setProfile((p) => ({ ...p, avatarUrl: url }));
                  router.refresh();
                }}
                onStatus={(status) => {
                  if (status.tone === "error") setError(status.text);
                  else setNotice(status.text);
                }}
              />
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Developer bio..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-sm text-zinc-100"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Location"
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                />
                <input
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="GitHub username"
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                />
              </div>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourwebsite.dev"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(e.target.value as ExperienceLevel)
                  }
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
                <select
                  value={availability}
                  onChange={(e) =>
                    setAvailability(e.target.value as AvailabilityStatus)
                  }
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="open">Open to collaborate</option>
                  <option value="busy">Busy</option>
                  <option value="not_looking">Not looking</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

