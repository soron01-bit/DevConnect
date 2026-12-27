import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { SettingsClient } from "@/components/settings/SettingsClient";
import { Skeleton } from "@/components/ui/primitives";

async function SettingsLoader({
  searchParams,
}: {
  searchParams: Promise<{ github_notice?: string }>;
}) {
  await io();
  const { github_notice } = await searchParams;
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  let profileVisibility: "public" | "members_only" | "private" = "public";
  let showOnlineStatus = true;
  let allowMessagesFrom: "everyone" | "connections" | "none" = "everyone";
  let emailFollowers = true;
  let emailProjects = true;
  let emailMessages = false;
  let inAppAll = true;
  let githubConnectedUsername: string | null = null;

  if (schemaReady) {
    const supabase = await createClient();
    const [{ data: row }, { data: prefs }, { data: gh }] = await Promise.all([
      supabase
        .from("profiles")
        .select("profile_visibility, show_online_status, allow_messages_from")
        .eq("id", profile.id)
        .maybeSingle(),
      supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", profile.id)
        .maybeSingle(),
      supabase
        .from("connected_accounts")
        .select("provider_username")
        .eq("user_id", profile.id)
        .eq("provider", "github")
        .maybeSingle(),
    ]);

    if (row) {
      profileVisibility =
        (row.profile_visibility as "public" | "members_only" | "private") ||
        "public";
      showOnlineStatus = row.show_online_status ?? true;
      allowMessagesFrom =
        (row.allow_messages_from as "everyone" | "connections" | "none") ||
        "everyone";
    }
    if (prefs) {
      emailFollowers = Boolean(prefs.email_followers);
      emailProjects = Boolean(prefs.email_projects);
      emailMessages = Boolean(prefs.email_messages);
      inAppAll = Boolean(prefs.in_app_all);
    }
    if (gh?.provider_username) {
      githubConnectedUsername = String(gh.provider_username);
    }
  }

  return (
    <SettingsClient
      initial={{
        userId: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        username: profile.username ?? "",
        avatarUrl: profile.avatarUrl,
        coverUrl: profile.coverUrl,
        bio: profile.bio ?? "",
        location: profile.location ?? "",
        website: profile.website ?? "",
        profileVisibility,
        showOnlineStatus,
        allowMessagesFrom,
        emailFollowers,
        emailProjects,
        emailMessages,
        inAppAll,
        githubConnectedUsername,
      }}
      githubNotice={github_notice ?? null}
      schemaReady={schemaReady}
    />
  );
}

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ github_notice?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-4xl" />}>
      <SettingsLoader searchParams={searchParams} />
    </Suspense>
  );
}
