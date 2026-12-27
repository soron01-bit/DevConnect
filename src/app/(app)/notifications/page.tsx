import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { NotificationsClient } from "@/components/notifications/NotificationsClient";
import { Skeleton } from "@/components/ui/primitives";

async function NotificationsLoader() {
  await io();
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <NotificationsClient
        userId={profile.id}
        initialNotifications={[]}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, is_read, created_at")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <NotificationsClient
      userId={profile.id}
      initialNotifications={(data ?? []).map((n) => ({
        id: String(n.id),
        type: String(n.type),
        title: String(n.title),
        body: n.body ? String(n.body) : null,
        link: n.link ? String(n.link) : null,
        isRead: Boolean(n.is_read),
        createdAt: String(n.created_at),
      }))}
      schemaReady
    />
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl" />}>
      <NotificationsLoader />
    </Suspense>
  );
}
