import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { Skeleton } from "@/components/ui/primitives";

async function OnboardingContent() {
  const { user, profile } = await getAuthenticatedShellData();
  if (!user || !profile) {
    redirect("/");
  }
  return <OnboardingWizard profile={profile} />;
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-2xl" />}>
      <OnboardingContent />
    </Suspense>
  );
}

