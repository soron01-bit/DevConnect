"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Bell,
  Bookmark,
  Compass,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Rocket,
  Settings,
  Users,
  X,
} from "lucide-react";
import { DevConnectLogo } from "@/components/branding/DevConnectLogo";
import { Avatar } from "@/components/ui/primitives";
import { cn } from "@/lib/utils/cn";
import type { UserProfileRecord } from "@/types/dashboard";

interface AppSidebarProps {
  profile: UserProfileRecord;
  unreadCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSignOut: () => void;
  isSigningOut: boolean;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Explore Developers", href: "/developers", icon: Users },
  { label: "Explore Projects", href: "/projects", icon: Compass },
  { label: "My Projects", href: "/projects?scope=mine", icon: FolderGit2 },
  { label: "Community Feed", href: "/community", icon: Rocket },
  { label: "Messages", href: "/messages", icon: MessageSquare },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Saved Items", href: "/saved", icon: Bookmark },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function AppSidebar({
  profile,
  unreadCount,
  mobileOpen,
  onCloseMobile,
  onSignOut,
  isSigningOut,
}: AppSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isMineScope = pathname === "/projects" && searchParams.get("scope") === "mine";

  const navContent = (
    <div className="flex h-full flex-col justify-between border-r border-white/10 bg-[#0B0B0F]/95 px-4 py-5 backdrop-blur-2xl">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link href="/dashboard" onClick={onCloseMobile}>
            <DevConnectLogo lit size="sm" />
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main Navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const baseHref = item.href.split("?")[0];
            const isActive =
              item.href === "/projects?scope=mine"
                ? isMineScope
                : item.href === "/projects"
                ? pathname.startsWith("/projects") && !isMineScope
                : pathname === baseHref ||
                  (baseHref !== "/dashboard" && pathname.startsWith(baseHref));
            const Icon = item.icon;
            const showBadge = item.href === "/notifications" && unreadCount > 0;

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onCloseMobile}
                className={cn(
                  "group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "border border-[#D49B4B]/30 bg-gradient-to-r from-[#F5A623]/15 via-[#D49B4B]/8 to-transparent text-[#FFF3DC] shadow-[inset_0_1px_0_rgba(255,243,220,0.08)]"
                    : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      isActive
                        ? "text-[#F5A623]"
                        : "text-zinc-500 group-hover:text-zinc-300"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {showBadge && (
                  <span className="rounded-full bg-[#F5A623] px-1.5 py-0.5 text-[10px] font-semibold text-[#0B0A08]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Summary & Logout */}
      <div className="space-y-3 border-t border-white/8 pt-4">
        <Link
          href={profile.username ? `/developers/${profile.username}` : "/settings"}
          onClick={onCloseMobile}
          className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-[#D49B4B]/35 hover:bg-white/[0.04]"
        >
          <Avatar name={profile.fullName} src={profile.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#FFF3DC]">
              {profile.fullName}
            </p>
            <p className="truncate text-[11px] text-zinc-400">
              {profile.username ? `@${profile.username}` : profile.email}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={onSignOut}
          disabled={isSigningOut}
          className="flex w-full items-center gap-2.5 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-red-400/25 hover:bg-red-950/20 hover:text-red-200 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

