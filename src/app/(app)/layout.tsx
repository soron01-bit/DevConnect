import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { AppShell } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/primitives";

function AppShellLoadingFallback() {
  return (
    <div className="flex min-h-dvh bg-[#070709] p-6">
      <div className="hidden w-64 pr-6 lg:block">
        <Skeleton className="h-full w-full" />
      </div>
      <div className="flex-1 space-y-6">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

async function AuthenticatedAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile, notifications, unreadCount } =
    await getAuthenticatedShellData();

  if (!user || !profile) {
    redirect("/");
  }

  return (
    <AppShell
      profile={profile}
      notifications={notifications}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AppShellLoadingFallback />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}

