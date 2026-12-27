"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
  RefreshCw,
} from "lucide-react";
import {
  completePasswordReset,
  requestPasswordReset,
  verifyRecoveryCode,
} from "@/lib/utils/authService";
import { validatePasswordPolicy } from "@/lib/utils/passwordPolicy";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import { PasswordPolicyChecklist } from "@/components/authentication/PasswordPolicyChecklist";

interface ForgotPasswordFormProps {
  onBackToLogin: () => void;
}

type RecoveryStep = "request" | "verify" | "reset" | "done";

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const [step, setStep] = useState<RecoveryStep>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(
      () => setResendCooldown((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const validateEmail = (): boolean => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError("Please enter the email address associated with your account.");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Enter a valid email address (for example, name@example.com).");
      return false;
    }
    setEmailError(null);
    return true;
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!validateEmail()) return;

    setIsLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.success) {
        setError(result.error ?? "Unable to send recovery code.");
        return;
      }
      setInfoMessage(
        result.message ??
        "A unique one-time verification code has been sent to your email."
      );
      setResendCooldown(60);
      setStep("verify");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || isLoading) return;
    setError(null);
    setInfoMessage(null);
    if (!validateEmail()) return;

    setIsLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.success) {
        setError(result.error ?? "Could not resend recovery code.");
        return;
      }
      setResendCooldown(60);
      setInfoMessage("A fresh unique recovery code has been sent.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!validateEmail()) return;

    setIsLoading(true);
    try {
      const result = await verifyRecoveryCode(email, code);
      if (!result.success) {
        setError(result.error ?? "Invalid or expired verification code.");
        return;
      }
      setInfoMessage(
        result.message ?? "Code verified. Choose a new strong password."
      );
      setStep("reset");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const policyErr = validatePasswordPolicy(newPassword);
    if (policyErr) {
      setError(policyErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await completePasswordReset(newPassword);
      if (!result.success) {
        setError(result.error ?? "Could not update password.");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setCode("");
      setStep("done");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC]">
            {step === "request" && "Reset Password"}
            {step === "verify" && "Enter Unique Code"}
            {step === "reset" && "Create New Password"}
            {step === "done" && "Password Updated"}
          </h2>
          {step !== "done" && (
            <span className="rounded-full border border-[#D49B4B]/30 bg-[#F5A623]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#FFF3DC]">
              Step {step === "request" ? 1 : step === "verify" ? 2 : 3} of 3
            </span>
          )}
        </div>
        <p className="text-sm text-zinc-400">
          {step === "request" &&
            "Enter your account email to receive a unique one-time recovery code."}
          {step === "verify" &&
            "Enter the unique 6–8 digit verification code sent to your inbox."}
          {step === "reset" &&
            "Choose a strong password that satisfies the DevConnect security policy."}
          {step === "done" &&
            "Your new password is active and other sessions have been signed out."}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {error && (
          <AuthNotification
            key="forgot-error"
            tone="error"
            title="Recovery Issue"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}
        {infoMessage && step !== "done" && (
          <AuthNotification
            key="forgot-info"
            tone="success"
            title="Recovery Update"
            message={infoMessage}
            onDismiss={() => setInfoMessage(null)}
          />
        )}
      </AnimatePresence>

      {step === "request" && (
        <form onSubmit={handleRequestCode} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="block text-xs font-medium tracking-wide text-zinc-300"
            >
              Email Address
            </label>
            <div className="group relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                onBlur={() => {
                  if (email.trim()) validateEmail();
                }}
                placeholder="name@example.com"
                aria-invalid={Boolean(emailError)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
              />
            </div>
            {emailError && <p className="text-xs text-red-400">{emailError}</p>}
          </div>

          <motion.button
            type="submit"
            disabled={isLoading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            className="group relative flex min-h-[44px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08] shadow-[0_8px_24px_rgba(245,166,35,0.24)] transition-all hover:shadow-[0_10px_28px_rgba(245,166,35,0.38)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending Unique Code...</span>
              </>
            ) : (
              <>
                <span>Send Unique Code</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </motion.button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setInfoMessage(null);
              setStep("verify");
            }}
            className="w-full text-center text-xs font-medium text-[#F5A623] hover:text-[#FFF3DC]"
          >
            Already have a unique code? Enter it now
          </button>
        </form>
      )}

      {step === "verify" && (
        <form onSubmit={handleVerifyCode} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="verify-email"
              className="block text-xs font-medium tracking-wide text-zinc-300"
            >
              Account Email
            </label>
            <div className="group relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="recovery-otp"
                className="block text-xs font-medium tracking-wide text-zinc-300"
              >
                Unique One-Time Code
              </label>
              <button
                type="button"
                disabled={resendCooldown > 0 || isLoading}
                onClick={handleResendCode}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F5A623] hover:text-[#FFF3DC] disabled:text-zinc-500"
              >
                <RefreshCw className="h-3 w-3" />
                <span>
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend Code"}
                </span>
              </button>
            </div>
            <div className="group relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 group-focus-within:text-[#F5A623]" />
              <input
                id="recovery-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/[^\d\s]/g, ""))
                }
                placeholder="e.g. 482910"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 font-mono text-base tracking-[0.25em] text-[#FFF3DC] placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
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
                <span>Verifying Unique Code...</span>
              </>
            ) : (
              <>
                <span>Verify Code</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={handleUpdatePassword} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="recovery-new-password"
              className="block text-xs font-medium text-zinc-300"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="recovery-new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Strong password (8+ chars)"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-11 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none sm:text-sm"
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

          <PasswordPolicyChecklist password={newPassword} />

          <div className="space-y-1.5">
            <label
              htmlFor="recovery-confirm-password"
              className="block text-xs font-medium text-zinc-300"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="recovery-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none sm:text-sm"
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
                <span>Save New Password</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="space-y-4 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
            <p className="text-xs leading-relaxed text-emerald-100">
              Password reset complete. You can now sign in with your updated credentials.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08]"
          >
            <span>Continue to Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step !== "done" && (
        <button
          type="button"
          onClick={onBackToLogin}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </button>
      )}
    </div>
  );
}
