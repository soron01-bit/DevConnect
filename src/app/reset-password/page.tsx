"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  completePasswordReset,
  verifyRecoveryCode,
} from "@/lib/utils/authService";
import { validatePasswordPolicy } from "@/lib/utils/passwordPolicy";
import { DevConnectLogo } from "@/components/branding/DevConnectLogo";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import { PasswordPolicyChecklist } from "@/components/authentication/PasswordPolicyChecklist";

export default function ResetPasswordPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [verified, setVerified] = useState(false);

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    const checkRecoverySession = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (active && user) {
          setVerified(true);
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    };
    void checkRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setIsLoading(true);
    try {
      const result = await verifyRecoveryCode(email, code);
      if (!result.success) {
        setError(result.error ?? "Invalid or expired recovery code.");
        return;
      }
      setVerified(true);
      setInfo(result.message ?? "Recovery code verified.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const policyError = validatePasswordPolicy(password);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await completePasswordReset(password);
      if (!result.success) {
        setError(result.error ?? "Could not update password.");
        return;
      }
      setSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center bg-[#070709] px-4 py-10 text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(212,155,75,0.16)_0%,#070709_70%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md space-y-6 rounded-3xl border border-white/12 bg-[#121217]/82 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-8"
      >
        <DevConnectLogo lit size="md" />

        {checkingSession ? (
          <div className="flex items-center gap-2 py-8 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
            <span>Checking recovery session...</span>
          </div>
        ) : success ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/12 text-[#F5A623]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-[#FFF3DC]">
                  Password Updated
                </h1>
                <p className="text-xs text-zinc-400">
                  Your new credentials are active and other sessions were signed out.
                </p>
              </div>
            </div>

            <Link
              href="/"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08]"
            >
              <span>Return to DevConnect</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : !verified ? (
          <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-semibold text-[#FFF3DC]">
                Verify Recovery Code
              </h1>
              <p className="text-sm text-zinc-400">
                Enter your email and the unique one-time code sent by Supabase.
              </p>
            </div>

            {error && (
              <AuthNotification
                tone="error"
                title="Verification Failed"
                message={error}
                onDismiss={() => setError(null)}
              />
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="reset-email"
                className="block text-xs font-medium text-zinc-300"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-code"
                className="block text-xs font-medium text-zinc-300"
              >
                Unique One-Time Code
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/[^\d\s]/g, ""))
                  }
                  placeholder="e.g. 482910"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 font-mono text-base tracking-[0.25em] text-[#FFF3DC] placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08] disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying Code...</span>
                </>
              ) : (
                <>
                  <span>Verify & Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <Link
              href="/forgot-password"
              className="block text-center text-xs font-medium text-[#F5A623] hover:text-[#FFF3DC]"
            >
              Need a fresh code? Request one here
            </Link>

            <Link
              href="/"
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-[#FFF3DC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to DevConnect</span>
            </Link>
          </form>
        ) : (
          <form onSubmit={handleSubmitPassword} noValidate className="space-y-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-semibold text-[#FFF3DC]">
                Set New Password
              </h1>
              <p className="text-sm text-zinc-400">
                Choose a strong password meeting the DevConnect security policy.
              </p>
            </div>

            {error && (
              <AuthNotification
                tone="error"
                title="Update Failed"
                message={error}
                onDismiss={() => setError(null)}
              />
            )}
            {info && (
              <AuthNotification
                tone="success"
                title="Verified"
                message={info}
                onDismiss={() => setInfo(null)}
              />
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="new-password"
                className="block text-xs font-medium text-zinc-300"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ chars, upper/lowercase & number"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-11 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <PasswordPolicyChecklist password={password} />

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-new-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="confirm-new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08] disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <span>Update Password</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <Link
              href="/"
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-[#FFF3DC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to DevConnect</span>
            </Link>
          </form>
        )}
      </motion.div>
    </main>
  );
}
