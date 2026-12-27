import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAuthenticatedShellData,
  getDashboardPayload,
} from "@/lib/supabase/dashboardQueries";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";

async function DashboardDataSection() {
  const { user, profile, schemaReady } = await getAuthenticatedShellData();

  if (!user || !profile) {
    redirect("/");
  }

  const payload = await getDashboardPayload(profile, schemaReady);
  return <DashboardClient initialData={payload} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardDataSection />
    </Suspense>
  );
}

