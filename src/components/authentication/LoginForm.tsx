"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { continueWithGoogle, signInWithEmail } from "@/lib/utils/authService";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import type { AuthUser } from "@/types";

interface LoginFormProps {
  onSwitchToSignup: () => void;
  onForgotPassword: () => void;
  onAuthSuccess: (user: AuthUser, message: string) => void;
}

export function LoginForm({
  onSwitchToSignup,
  onForgotPassword,
  onAuthSuccess,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  const validateField = (field: "email" | "password", value: string): string | undefined => {
    if (field === "email") {
      const trimmed = value.trim();
      if (!trimmed) return "Email address is required.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return "Enter a valid email address (for example, name@example.com).";
      }
      return undefined;
    }

    if (!value) return "Password is required.";
    if (value.length < 6) return "Password must be at least 6 characters.";
    return undefined;
  };

  const validateAll = (): boolean => {
    const emailErr = validateField("email", email);
    const passwordErr = validateField("password", password);
    setFieldErrors({ email: emailErr, password: passwordErr });
    return !emailErr && !passwordErr;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validateAll()) return;

    setIsLoading(true);
    try {
      const result = await signInWithEmail({ email, password, rememberMe });
      if (!result.success || !result.user) {
        setError(result.error ?? "Unable to sign in. Please try again.");
        return;
      }
      onAuthSuccess(
        result.user,
        result.message ?? "Signed in to DevConnect (Demo Mode)."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const result = await continueWithGoogle();
      if (!result.success) {
        setError(result.error ?? "Google sign-in could not start.");
        setIsGoogleLoading(false);
      }
      // On success, browser navigates to Google OAuth
    } catch {
      setError("Google sign-in could not start.");
      setIsGoogleLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC]">
          Welcome Back
        </h2>
        <p className="text-sm text-zinc-400">
          Your developer journey continues here.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {error && (
          <AuthNotification
            key="login-error"
            tone="error"
            title="Sign-In Failed"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}
      </AnimatePresence>

      <div className="space-y-3.5">
        {/* Email Address */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Email Address
          </label>
          <div className="group relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                const next = e.target.value;
                setEmail(next);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    email: validateField("email", next),
                  }));
                }
              }}
              onBlur={() => {
                if (email.trim()) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    email: validateField("email", email),
                  }));
                }
              }}
              placeholder="name@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
            />
          </div>
          {fieldErrors.email && (
            <p className="text-xs text-red-400">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Password
          </label>
          <div className="group relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                const next = e.target.value;
                setPassword(next);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    password: validateField("password", next),
                  }));
                }
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-11 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 transition-colors hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-[#F5A623]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-xs text-red-400">{fieldErrors.password}</p>
          )}
        </div>
      </div>

      {/* Remember Me & Forgot Password */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-400 transition-colors hover:text-zinc-200">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-white/20 bg-[#0C0C10] accent-[#F5A623]"
          />
          <span>Remember Me</span>
        </label>

        <button
          type="button"
          onClick={onForgotPassword}
          disabled={isLoading || isGoogleLoading}
          className="font-medium text-[#D49B4B] transition-colors hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] disabled:opacity-50"
        >
          Forgot Password?
        </button>
      </div>

      {/* Sign In CTA */}
      <motion.button
        type="submit"
        disabled={isLoading || isGoogleLoading}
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
            <span>Signing In...</span>
          </>
        ) : (
          <>
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </motion.button>

      {/* Divider */}
      <div className="relative flex items-center py-0.5">
        <div className="flex-grow border-t border-white/10" />
        <span className="mx-3 shrink-0 text-[11px] uppercase tracking-widest text-zinc-500">
          or
        </span>
        <div className="flex-grow border-t border-white/10" />
      </div>

      {/* Continue with Google */}
      <motion.button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading || isGoogleLoading}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.985 }}
        className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isGoogleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-2H12z"
            />
          </svg>
        )}
        <span>Continue with Google</span>
      </motion.button>

      {/* Switch to Signup */}
      <div className="pt-1 text-center text-xs text-zinc-400">
        New to DevConnect?{" "}
        <button
          type="button"
          onClick={onSwitchToSignup}
          className="font-medium text-[#F5A623] transition-colors hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
        >
          Create an Account
        </button>
      </div>
    </form>
  );
}
