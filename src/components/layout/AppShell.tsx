"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signOutUser } from "@/lib/utils/authService";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { TopNav } from "@/components/layout/TopNav";
import type { ShellNotificationItem, UserProfileRecord } from "@/types/dashboard";

interface AppShellProps {
  profile: UserProfileRecord;
  notifications: ShellNotificationItem[];
  unreadCount: number;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  notifications,
  unreadCount,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutUser();
      router.push("/");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="devconnect-app-shell min-h-dvh bg-[#070709] text-zinc-100 transition-colors duration-200">
      {/* Subtle ambient background glow inspired by the DevConnect lamp */}
      <div
        aria-hidden="true"
        className="devconnect-shell-glow pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_22%_12%,rgba(245,166,35,0.08),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(212,155,75,0.05),transparent_45%)]"
      />

      <AppSidebar
        profile={profile}
        unreadCount={unreadCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSignOut={handleSignOut}
        isSigningOut={isSigningOut}
      />

      <div className="relative z-10 flex min-h-dvh flex-col lg:pl-64">
        <TopNav
          profile={profile}
          notifications={notifications}
          unreadCount={unreadCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSignOut={handleSignOut}
          isSigningOut={isSigningOut}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

