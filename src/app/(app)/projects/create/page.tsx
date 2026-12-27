import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { CreateProjectForm } from "@/components/projects/CreateProjectForm";
import { Skeleton } from "@/components/ui/primitives";

async function CreateProjectLoader() {
  await io();
  const { user, profile } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  return <CreateProjectForm userId={profile.id} />;
}

export default function CreateProjectPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl" />}>
      <CreateProjectLoader />
    </Suspense>
  );
}
