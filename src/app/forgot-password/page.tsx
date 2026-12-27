"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { DevConnectLogo } from "@/components/branding/DevConnectLogo";
import { ForgotPasswordForm } from "@/components/authentication/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  const router = useRouter();

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center bg-[#070709] px-4 py-10 text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(212,155,75,0.16)_0%,#070709_70%)]"
      />
      <div className="relative z-10 w-full max-w-md space-y-6 rounded-3xl border border-white/12 bg-[#121217]/82 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-8">
        <DevConnectLogo lit size="md" />
        <ForgotPasswordForm onBackToLogin={() => router.push("/")} />
      </div>
    </main>
  );
}

