"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Loader2, Mail } from "lucide-react";
import { requestPasswordReset } from "@/lib/utils/authService";
import { AuthNotification } from "@/components/authentication/AuthNotification";

interface ForgotPasswordFormProps {
  onBackToLogin: () => void;
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const validate = (): boolean => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!validate()) return;

    setIsLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.success) {
        setError(result.error ?? "Unable to process recovery request.");
        return;
      }
      setSuccessMessage(
        result.message ??
          "If an account exists for that email, a password reset link has been sent."
      );
      setEmail("");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC]">
          Reset Password
        </h2>
        <p className="text-sm text-zinc-400">
          Enter your email and we&apos;ll send you a recovery link.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {error && (
          <AuthNotification
            key="forgot-error"
            tone="error"
            title="Validation Issue"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}
        {successMessage && (
          <AuthNotification
            key="forgot-success"
            tone="success"
            title="Recovery Email Sent"
            message={successMessage}
            onDismiss={() => setSuccessMessage(null)}
          />
        )}
      </AnimatePresence>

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
              if (email.trim()) validate();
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
        className="group relative flex min-h-[44px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08] shadow-[0_8px_24px_rgba(245,166,35,0.24)] transition-all hover:shadow-[0_10px_28px_rgba(245,166,35,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF3DC] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100 motion-reduce:hidden"
        />
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Preparing Recovery Link...</span>
          </>
        ) : (
          <>
            <span>Send Recovery Link</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </motion.button>

      <button
        type="button"
        onClick={onBackToLogin}
        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Sign In</span>
      </button>
    </form>
  );
}

