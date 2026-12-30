"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  ChevronDown,
  FolderPlus,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppTheme } from "@/components/shared/ThemeProvider";
import { Avatar, Badge } from "@/components/ui/primitives";
import type { ShellNotificationItem, UserProfileRecord } from "@/types/dashboard";

interface TopNavProps {
  profile: UserProfileRecord;
  notifications: ShellNotificationItem[];
  unreadCount: number;
  onOpenMobileMenu: () => void;
  onSignOut: () => void;
  isSigningOut: boolean;
}

interface SearchHit {
  kind: "developer" | "project";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export function TopNav({
  profile,
  notifications: initialNotifications,
  unreadCount: initialUnread,
  onOpenMobileMenu,
  onSignOut,
  isSigningOut,
}: TopNavProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useAppTheme();

  const [notifications, setNotifications] = useState(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnread);

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const createWrapRef = useRef<HTMLDivElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (createWrapRef.current && !createWrapRef.current.contains(target)) {
        setCreateOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Live Supabase search across public developer profiles & public projects
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!cancelled) setSearching(true);
      try {
        const supabase = createClient();
        const safePattern = `%${q.replace(/[%_]/g, "")}%`;

        const [devsRes, projsRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, full_name, username")
            .or(`full_name.ilike.${safePattern},username.ilike.${safePattern}`)
            .limit(4),
          supabase
            .from("projects")
            .select("id, title, category")
            .eq("visibility", "public")
            .ilike("title", safePattern)
            .limit(4),
        ]);

        if (cancelled) return;

        const hits: SearchHit[] = [];
        if (Array.isArray(devsRes.data)) {
          for (const d of devsRes.data) {
            hits.push({
              kind: "developer",
              id: String(d.id),
              title: String(d.full_name || d.username || "Developer"),
              subtitle: d.username ? `@${d.username}` : "Developer Profile",
              href: d.username ? `/developers/${d.username}` : "/developers",
            });
          }
        }
        if (Array.isArray(projsRes.data)) {
          for (const p of projsRes.data) {
            hits.push({
              kind: "project",
              id: String(p.id),
              title: String(p.title),
              subtitle: `Project · ${String(p.category || "web")}`,
              href: `/projects/${p.id}`,
            });
          }
        }
        setSearchResults(hits);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", profile.id)
        .eq("is_read", false);
    } catch {
      // Ignore if notifications table is not migrated yet
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-[#0A0A0E]/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      {/* Left: Mobile Drawer Trigger + Global Search */}
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-zinc-300 hover:border-[#D49B4B]/40 hover:text-[#FFF3DC] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div ref={searchWrapRef} className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              const next = e.target.value;
              setSearchQuery(next);
              setSearchOpen(true);
              if (next.trim().length < 2) {
                setSearchResults([]);
                setSearching(false);
              }
            }}
            placeholder="Search developers, projects..."
            aria-label="Global search"
            className="h-10 w-full rounded-xl border border-white/10 bg-[#121218]/90 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-[#F5A623]/55 focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20"
          />

          {searchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-white/12 bg-[#121218]/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl">
              {searching ? (
                <p className="px-3 py-2 text-xs text-zinc-400">Searching...</p>
              ) : searchResults.length === 0 ? (
                <p className="px-3 py-2 text-xs text-zinc-400">
                  No matching developers or public projects found.
                </p>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((hit) => (
                    <Link
                      key={`${hit.kind}-${hit.id}`}
                      href={hit.href}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors hover:bg-white/[0.06]"
                    >
                      <div>
                        <p className="font-medium text-[#FFF3DC]">{hit.title}</p>
                        <p className="text-[11px] text-zinc-400">{hit.subtitle}</p>
                      </div>
                      <Badge variant="muted" className="capitalize">
                        {hit.kind}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Quick Create, Notifications, Messages, Theme, Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Quick Create */}
        <div ref={createWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setCreateOpen((p) => !p)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-3 text-xs font-semibold text-[#0B0A08] shadow-[0_4px_18px_rgba(245,166,35,0.22)] transition-opacity hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Create</span>
          </button>

          {createOpen && (
            <div className="absolute right-0 top-11 z-40 w-52 rounded-2xl border border-white/12 bg-[#121218]/95 p-1.5 shadow-2xl backdrop-blur-xl">
              <Link
                href="/projects/create"
                onClick={() => setCreateOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
              >
                <FolderPlus className="h-4 w-4 text-[#F5A623]" />
                <span>New Project</span>
              </Link>
              <Link
                href="/onboarding"
                onClick={() => setCreateOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
              >
                <Sparkles className="h-4 w-4 text-[#D49B4B]" />
                <span>Update Skills & Profile</span>
              </Link>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div ref={notifWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((p) => !p)}
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F5A623] px-1 text-[10px] font-bold text-[#0B0A08]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/12 bg-[#121218]/95 p-3 shadow-2xl backdrop-blur-xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#FFF3DC]">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-[#F5A623] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  You&apos;re all caught up.
                </p>
              ) : (
                <div className="max-h-64 space-y-1.5 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        n.isRead
                          ? "border-white/5 bg-white/[0.02] text-zinc-400"
                          : "border-[#D49B4B]/25 bg-[#F5A623]/8 text-zinc-200"
                      }`}
                    >
                      <p className="font-medium text-[#FFF3DC]">{n.title}</p>
                      {n.body && <p className="mt-0.5 text-[11px]">{n.body}</p>}
                    </div>
                  ))}
                </div>
              )}
              <Link
                href="/notifications"
                onClick={() => setNotifOpen(false)}
                className="mt-2 block rounded-xl border border-white/8 py-1.5 text-center text-[11px] font-medium text-zinc-300 hover:bg-white/[0.05]"
              >
                View all notifications
              </Link>
            </div>
          )}
        </div>

        {/* Messages */}
        <Link
          href="/messages"
          aria-label="Messages"
          className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC] sm:flex"
        >
          <MessageSquare className="h-4 w-4" />
        </Link>

        {/* Dark / Light Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            resolvedTheme === "dark"
              ? "Switch to Light Mode"
              : "Switch to Dark Mode"
          }
          title={
            resolvedTheme === "dark"
              ? "Switch to Light Mode"
              : "Switch to Dark Mode"
          }
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC]"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4 text-[#F5A623]" />
          ) : (
            <Moon className="h-4 w-4 text-[#B56A00]" />
          )}
        </button>

        {/* User Avatar + Profile Dropdown */}
        <div ref={profileWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            aria-expanded={profileOpen}
            aria-label="Open profile menu"
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] py-1 pl-1.5 pr-2.5 transition-colors hover:border-[#D49B4B]/40"
          >
            <Avatar name={profile.fullName} src={profile.avatarUrl} size="sm" />
            <span className="hidden max-w-[110px] truncate text-xs font-medium text-zinc-200 md:inline">
              {profile.fullName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-white/12 bg-[#121218]/95 p-2 shadow-2xl backdrop-blur-xl">
              <div className="border-b border-white/8 px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-[#FFF3DC]">
                  {profile.fullName}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {profile.username ? `@${profile.username}` : profile.email}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">Profile completion</span>
                  <span className="font-semibold text-[#F5A623]">
                    {profile.completionPercentage}%
                  </span>
                </div>
              </div>

              <div className="space-y-1 py-1.5">
                {profile.username && (
                  <Link
                    href={`/developers/${profile.username}`}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <Avatar
                      name={profile.fullName}
                      src={profile.avatarUrl}
                      size="sm"
                      className="h-4 w-4 text-[9px]"
                    />
                    <span>My Developer Profile</span>
                  </Link>
                )}
                <Link
                  href="/onboarding"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                >
                  <UserCheck className="h-4 w-4 text-[#F5A623]" />
                  <span>Edit Profile & Skills</span>
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                >
                  <Settings className="h-4 w-4 text-zinc-400" />
                  <span>Photo & Settings</span>
                </Link>
              </div>

              <div className="border-t border-white/8 pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                  disabled={isSigningOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/30 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

