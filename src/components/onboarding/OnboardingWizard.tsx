"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import { ProfilePhotoControl } from "@/components/shared/ProfilePhotoControl";
import type { ExperienceLevel, UserProfileRecord } from "@/types/dashboard";

const CURATED_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Rust",
  "Go",
  "Next.js",
  "React",
  "Node.js",
  "Tailwind CSS",
  "PostgreSQL",
  "Supabase",
  "Docker",
  "PyTorch",
  "Three.js",
];

const INTEREST_OPTIONS = [
  "Web development",
  "Mobile development",
  "AI/ML",
  "Cybersecurity",
  "Blockchain",
  "Game development",
  "Open-source development",
];

const COLLAB_OPTIONS = [
  "Looking for teammates",
  "Looking for projects",
  "Open to freelance collaboration",
  "Interested in hackathons",
];

interface OnboardingWizardProps {
  profile: UserProfileRecord;
}

export function OnboardingWizard({ profile }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(profile.fullName || "");
  const [username, setUsername] = useState(profile.username || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [bio, setBio] = useState(profile.bio || "");
  const [location, setLocation] = useState(profile.location || "");

  const [selectedSkills, setSelectedSkills] = useState<string[]>(profile.skills);
  const [customSkill, setCustomSkill] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile.experienceLevel
  );
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [collaborationPrefs, setCollaborationPrefs] = useState<string[]>(
    profile.collaborationPrefs
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string
  ) => {
    setter(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
    );
  };

  const addCustomSkill = () => {
    const cleaned = customSkill.trim();
    if (!cleaned || cleaned.length > 40) return;
    if (!selectedSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSelectedSkills((prev) => [...prev, cleaned]);
    }
    setCustomSkill("");
  };

  const handleComplete = async () => {
    setError(null);
    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (cleanName.length < 2) {
      setStep(1);
      setError("Please enter your full name.");
      return;
    }
    if (!/^[a-zA-Z0-9_-]{3,20}$/.test(cleanUsername)) {
      setStep(1);
      setError("Username must be 3–20 letters, numbers, _ or -.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: profile.id,
          full_name: cleanName,
          username: cleanUsername,
          email: profile.email,
          avatar_url: avatarUrl,
          bio: bio.trim() || null,
          location: location.trim() || null,
          experience_level: experienceLevel,
          interests,
          collaboration_prefs: collaborationPrefs,
          onboarding_completed: true,
        },
        { onConflict: "id" }
      );

      if (profileError) {
        throw new Error(profileError.message);
      }

      // Persist selected skills into skills + user_skills
      if (selectedSkills.length > 0) {
        const skillPayloads = selectedSkills.map((name) => ({
          name,
          slug: name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, ""),
          category: "general",
        }));

        await supabase
          .from("skills")
          .upsert(skillPayloads, { onConflict: "slug", ignoreDuplicates: true });

        const { data: skillRows } = await supabase
          .from("skills")
          .select("id, name")
          .in("name", selectedSkills);

        await supabase.from("user_skills").delete().eq("user_id", profile.id);

        if (Array.isArray(skillRows) && skillRows.length > 0) {
          await supabase.from("user_skills").insert(
            skillRows.map((s) => ({
              user_id: profile.id,
              skill_id: s.id,
              proficiency: experienceLevel,
            }))
          );
        }
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save onboarding profile. Ensure SQL migrations are applied."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D49B4B]/30 bg-[#F5A623]/10 px-3 py-1 text-xs font-medium text-[#FFF3DC]">
          <Sparkles className="h-3.5 w-3.5 text-[#F5A623]" />
          <span>Step {step} of 5 · Developer Onboarding</span>
        </div>
        <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
          Tailor your DevConnect profile
        </h1>
        <div className="grid grid-cols-5 gap-2 pt-1">
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                s <= step ? "bg-[#F5A623]" : "bg-white/10"
              }`}
            />
          ))}
        </div>
      </div>

      {error && (
        <AuthNotification
          tone="error"
          title="Could Not Save Profile"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <Card className="p-6 sm:p-8">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Basic Information
            </h2>
            <ProfilePhotoControl
              userId={profile.id}
              fullName={fullName || profile.fullName}
              avatarUrl={avatarUrl}
              onChange={(url) => {
                setAvatarUrl(url);
                router.refresh();
              }}
              onStatus={(status) => {
                if (status.tone === "error") setError(status.text);
                else setError(null);
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your-handle"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Location (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country or Remote"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell fellow developers what you build and enjoy working on..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Skills & Technologies
            </h2>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...CURATED_SKILLS, ...selectedSkills])).map(
                (skill) => {
                  const active = selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() =>
                        toggleItem(selectedSkills, setSelectedSkills, skill)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#F5A623]/60 bg-[#F5A623]/15 text-[#FFF3DC]"
                          : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {active && <Check className="h-3 w-3 text-[#F5A623]" />}
                      <span>{skill}</span>
                    </button>
                  );
                }
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
                placeholder="Add custom skill..."
                className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomSkill}
                className="inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.05] px-4 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Experience Level
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["beginner", "intermediate", "advanced"] as const).map(
                (lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setExperienceLevel(lvl)}
                    className={`rounded-2xl border p-4 text-left capitalize transition-colors ${
                      experienceLevel === lvl
                        ? "border-[#F5A623]/60 bg-[#F5A623]/12 text-[#FFF3DC]"
                        : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <p className="font-display text-sm font-semibold">{lvl}</p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {lvl === "beginner"
                        ? "Building foundations & first collaborations"
                        : lvl === "intermediate"
                        ? "Shipping full features & team projects"
                        : "Architecting systems & mentoring peers"}
                    </p>
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Interests
            </h2>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleItem(interests, setInterests, item)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#F5A623]/60 bg-[#F5A623]/15 text-[#FFF3DC]"
                        : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-[#F5A623]" />}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Collaboration Preferences
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {COLLAB_OPTIONS.map((pref) => {
                const active = collaborationPrefs.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() =>
                      toggleItem(
                        collaborationPrefs,
                        setCollaborationPrefs,
                        pref
                      )
                    }
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-medium transition-colors ${
                      active
                        ? "border-[#F5A623]/60 bg-[#F5A623]/15 text-[#FFF3DC]"
                        : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <span>{pref}</span>
                    {active && <Check className="h-4 w-4 text-[#F5A623]" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(5, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2.5 text-xs font-semibold text-[#0B0A08]"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleComplete}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2.5 text-xs font-semibold text-[#0B0A08] disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>Save & Enter Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}

