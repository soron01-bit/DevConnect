import React, { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { Card, Skeleton } from "@/components/ui/primitives";

async function AdminLoader() {
  await io();
  const { user, profile } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  const supabase = await createClient();
  // Server-enforced admin role verification against admin_roles table
  const { data: adminRow } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!adminRow?.role) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#F5A623]" />
        <h1 className="mt-3 font-display text-xl font-semibold text-[#FFF3DC]">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-xs text-zinc-400">
          Your account is not listed in{" "}
          <code className="text-[#F5A623]">public.admin_roles</code>. Admin
          access is enforced strictly on the server and via RLS.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-block rounded-xl border border-white/12 px-4 py-2 text-xs text-zinc-200"
        >
          Return to Dashboard
        </Link>
      </Card>
    );
  }

  const [usersRes, projectsRes, postsRes, openReportsRes, reportsListRes] =
    await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("projects").select("id", { count: "exact", head: true }),
      supabase.from("posts").select("id", { count: "exact", head: true }),
      supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("status", "open"),
      supabase
        .from("reports")
        .select("id, target_type, target_id, reason, status, created_at")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  return (
    <AdminDashboardClient
      role={String(adminRow.role)}
      stats={{
        usersCount: usersRes.count ?? 0,
        projectsCount: projectsRes.count ?? 0,
        postsCount: postsRes.count ?? 0,
        openReportsCount: openReportsRes.count ?? 0,
      }}
      initialReports={(reportsListRes.data ?? []).map((r) => ({
        id: String(r.id),
        targetType: String(r.target_type),
        targetId: String(r.target_id),
        reason: String(r.reason),
        status: r.status as "open" | "resolved" | "dismissed",
        createdAt: String(r.created_at),
      }))}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AdminLoader />
    </Suspense>
  );
}
