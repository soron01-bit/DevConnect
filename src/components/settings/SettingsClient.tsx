"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  ExternalLink,
  Github,
  Loader2,
  Lock,
  Palette,
  Shield,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validatePasswordPolicy } from "@/lib/utils/passwordPolicy";
import { useAppTheme, type AppThemeMode } from "@/components/shared/ThemeProvider";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import { Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";
import {
  ProfileCoverControl,
  ProfilePhotoControl,
} from "@/components/shared/ProfilePhotoControl";

interface SettingsClientProps {
  initial: {
    userId: string;
    email: string;
    fullName: string;
    username: string;
    avatarUrl: string | null;
    coverUrl: string | null;
    bio: string;
    location: string;
    website: string;
    profileVisibility: "public" | "members_only" | "private";
    showOnlineStatus: boolean;
    allowMessagesFrom: "everyone" | "connections" | "none";
    emailFollowers: boolean;
    emailProjects: boolean;
    emailMessages: boolean;
    inAppAll: boolean;
    githubConnectedUsername: string | null;
  };
  githubNotice: string | null;
  schemaReady: boolean;
}

export function SettingsClient({
  initial,
  githubNotice,
  schemaReady,
}: SettingsClientProps) {
  const router = useRouter();
  const [section, setSection] = useState<
    "account" | "profile" | "privacy" | "notifications" | "appearance" | "github"
  >("account");

  const [fullName, setFullName] = useState(initial.fullName);
  const [username, setUsername] = useState(initial.username);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initial.avatarUrl);
  const [coverUrl, setCoverUrl] = useState<string | null>(initial.coverUrl);
  const [newPassword, setNewPassword] = useState("");
  const [bio, setBio] = useState(initial.bio);
  const [location, setLocation] = useState(initial.location);
  const [website, setWebsite] = useState(initial.website);

  const [visibility, setVisibility] = useState(initial.profileVisibility);
  const [showOnline, setShowOnline] = useState(initial.showOnlineStatus);
  const [allowMessages, setAllowMessages] = useState(initial.allowMessagesFrom);

  const [emailFollowers, setEmailFollowers] = useState(initial.emailFollowers);
  const [emailProjects, setEmailProjects] = useState(initial.emailProjects);
  const [emailMessages, setEmailMessages] = useState(initial.emailMessages);
  const [inAppAll, setInAppAll] = useState(initial.inAppAll);

  const { theme, setTheme } = useAppTheme();

  const [ghUsername, setGhUsername] = useState(initial.githubConnectedUsername);
  const [ghRepos, setGhRepos] = useState<
    { id: number; name: string; description: string | null; language: string | null; url: string }[]
  >([]);
  const [loadingRepos, setLoadingRepos] = useState(false);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(
    githubNotice === "not_configured"
      ? {
          tone: "info",
          text: "GitHub OAuth requires GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env.local.",
        }
      : githubNotice === "connected"
      ? { tone: "success", text: "GitHub account connected successfully." }
      : null
  );

  useEffect(() => {
    if (!ghUsername) return;
    let active = true;
    const load = async () => {
      setLoadingRepos(true);
      try {
        const res = await fetch("/api/github/repos");
        const json = (await res.json()) as {
          repos?: {
            id: number;
            name: string;
            description: string | null;
            language: string | null;
            url: string;
          }[];
        };
        if (active && Array.isArray(json.repos)) {
          setGhRepos(json.repos);
        }
      } finally {
        if (active) setLoadingRepos(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [ghUsername]);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
        })
        .eq("id", initial.userId);
      if (error) throw error;

      if (newPassword.trim()) {
        const policyError = validatePasswordPolicy(newPassword);
        if (policyError) {
          throw new Error(policyError);
        }
        const { error: pwErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (pwErr) throw pwErr;
        setNewPassword("");
      }

      setNotice({ tone: "success", text: "Account settings updated." });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          bio: bio.trim() || null,
          location: location.trim() || null,
          website: website.trim() || null,
        })
        .eq("id", initial.userId);
      if (error) throw error;
      setNotice({ tone: "success", text: "Profile details updated." });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to save profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          profile_visibility: visibility,
          show_online_status: showOnline,
          allow_messages_from: allowMessages,
        })
        .eq("id", initial.userId);
      if (error) throw error;
      setNotice({ tone: "success", text: "Privacy preferences saved." });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Failed to save privacy.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("notification_preferences").upsert({
        user_id: initial.userId,
        email_followers: emailFollowers,
        email_projects: emailProjects,
        email_messages: emailMessages,
        in_app_all: inAppAll,
      });
      if (error) throw error;
      setNotice({
        tone: "success",
        text: "Notification preferences saved.",
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Failed to save preferences.",
      });
    } finally {
      setSaving(false);
    }
  };

  const applyAppearance = (mode: AppThemeMode) => {
    setTheme(mode);
    setNotice({
      tone: "success",
      text: `Workspace appearance set to ${mode} mode.`,
    });
  };

  const handleDisconnectGithub = async () => {
    await fetch("/api/github/repos", { method: "DELETE" });
    setGhUsername(null);
    setGhRepos([]);
    setNotice({ tone: "info", text: "GitHub integration disconnected." });
  };

  const sections = [
    { id: "account", label: "Account", icon: Lock },
    { id: "profile", label: "Profile & Photo", icon: User },
    { id: "privacy", label: "Privacy", icon: Shield },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "github", label: "GitHub", icon: Github },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage your account, privacy, notifications, and GitHub connection.
        </p>
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      {notice && (
        <AuthNotification
          tone={notice.tone}
          message={notice.text}
          onDismiss={() => setNotice(null)}
        />
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
        <Card className="h-fit space-y-1 p-2">
          {sections.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4 text-[#F5A623]" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </Card>

        <Card className="p-6 md:col-span-3">
          {section === "account" && (
            <form onSubmit={handleSaveAccount} className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Account Settings
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-300">Full Name</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-300">Username</label>
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">Email</label>
                <input
                  disabled
                  value={initial.email}
                  className="h-10 w-full rounded-xl border border-white/8 bg-[#09090D] px-3 text-sm text-zinc-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">
                  Change Password (optional)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new 8+ char password"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2 text-xs font-semibold text-[#0B0A08]"
              >
                {saving ? "Saving..." : "Save Account"}
              </button>
            </form>
          )}

          {section === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Profile Photo & Details
              </h2>
              <ProfilePhotoControl
                userId={initial.userId}
                fullName={fullName}
                avatarUrl={avatarUrl}
                onChange={(url) => {
                  setAvatarUrl(url);
                  router.refresh();
                }}
                onStatus={(status) => setNotice(status)}
              />
              <ProfileCoverControl
                userId={initial.userId}
                fullName={fullName}
                coverUrl={coverUrl}
                onChange={(url) => {
                  setCoverUrl(url);
                  router.refresh();
                }}
                onStatus={(status) => setNotice(status)}
              />
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Developer bio..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-sm text-zinc-100"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Location"
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                />
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="Website URL"
                  className="h-10 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-sm text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2 text-xs font-semibold text-[#0B0A08]"
              >
                {saving ? "Saving..." : "Save Profile"}
              </button>
            </form>
          )}

          {section === "privacy" && (
            <form onSubmit={handleSavePrivacy} className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Privacy Controls
              </h2>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">
                  Profile Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(
                      e.target.value as "public" | "members_only" | "private"
                    )
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="public">Public (visible in search & discovery)</option>
                  <option value="members_only">Members Only</option>
                  <option value="private">Private (hidden from directory)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300">
                  Who can message you
                </label>
                <select
                  value={allowMessages}
                  onChange={(e) =>
                    setAllowMessages(
                      e.target.value as "everyone" | "connections" | "none"
                    )
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                >
                  <option value="everyone">Everyone on DevConnect</option>
                  <option value="connections">Connections only</option>
                  <option value="none">No direct messages</option>
                </select>
              </div>
              <label className="flex items-center gap-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={showOnline}
                  onChange={(e) => setShowOnline(e.target.checked)}
                  className="accent-[#F5A623]"
                />
                <span>Show online presence status in Messaging</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2 text-xs font-semibold text-[#0B0A08]"
              >
                {saving ? "Saving..." : "Save Privacy"}
              </button>
            </form>
          )}

          {section === "notifications" && (
            <form onSubmit={handleSaveNotifications} className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                Notification Preferences
              </h2>
              <div className="space-y-2.5 text-xs text-zinc-300">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={inAppAll}
                    onChange={(e) => setInAppAll(e.target.checked)}
                    className="accent-[#F5A623]"
                  />
                  <span>Enable real-time in-app notifications</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={emailFollowers}
                    onChange={(e) => setEmailFollowers(e.target.checked)}
                    className="accent-[#F5A623]"
                  />
                  <span>Email updates for new followers</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={emailProjects}
                    onChange={(e) => setEmailProjects(e.target.checked)}
                    className="accent-[#F5A623]"
                  />
                  <span>Email updates for project invitations & requests</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={emailMessages}
                    onChange={(e) => setEmailMessages(e.target.checked)}
                    className="accent-[#F5A623]"
                  />
                  <span>Email digest for unread direct messages</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-5 py-2 text-xs font-semibold text-[#0B0A08]"
              >
                {saving ? "Saving..." : "Save Preferences"}
              </button>
            </form>
          )}

          {section === "appearance" && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                  Appearance
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Switch your authenticated workspace between Dark, Light, or System preference. The cinematic lamp landing page stays dark.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(["dark", "light", "system"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => applyAppearance(m)}
                    className={`rounded-2xl border p-4 text-left capitalize transition-colors ${
                      theme === m
                        ? "border-[#F5A623]/60 bg-[#F5A623]/12 text-[#FFF3DC]"
                        : "border-white/10 bg-[#0B0B10] text-zinc-300"
                    }`}
                  >
                    <p className="font-display text-sm font-semibold">{m}</p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      {m === "dark"
                        ? "Deep studio charcoal"
                        : m === "light"
                        ? "Crisp daylight studio paper"
                        : "Follow OS preference"}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === "github" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
                    GitHub Integration
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Connect your GitHub account via server-side OAuth to display
                    public repositories.
                  </p>
                </div>
                {ghUsername ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="success">Connected: @{ghUsername}</Badge>
                    <button
                      type="button"
                      onClick={handleDisconnectGithub}
                      className="rounded-xl border border-red-400/25 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/30"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <a
                    href="/api/github/connect"
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08]"
                  >
                    <Github className="h-4 w-4" />
                    <span>Connect GitHub</span>
                  </a>
                )}
              </div>

              {loadingRepos && (
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                  <span>Loading public repositories...</span>
                </div>
              )}

              {ghRepos.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {ghRepos.map((repo) => (
                    <a
                      key={repo.id}
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-xs hover:border-[#D49B4B]/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#FFF3DC]">
                          {repo.name}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-zinc-500" />
                      </div>
                      {repo.description && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                          {repo.description}
                        </p>
                      )}
                      {repo.language && (
                        <Badge variant="muted" className="mt-2">
                          {repo.language}
                        </Badge>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

