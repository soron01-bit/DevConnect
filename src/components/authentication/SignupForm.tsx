"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  User,
} from "lucide-react";
import {
  continueWithGoogle,
  resendSignupCode,
  signUpWithEmail,
  verifySignupCode,
} from "@/lib/utils/authService";
import { evaluatePasswordPolicy } from "@/lib/utils/passwordPolicy";
import { AuthNotification } from "@/components/authentication/AuthNotification";
import type { AuthUser } from "@/types";

interface SignupFormProps {
  onSwitchToLogin: () => void;
  onAuthSuccess: (user: AuthUser, message: string) => void;
}

type SignupField =
  | "fullName"
  | "username"
  | "email"
  | "password"
  | "confirmPassword";

export function SignupForm({
  onSwitchToLogin,
  onAuthSuccess,
}: SignupFormProps) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(
      () => setResendCooldown((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<SignupField, string>>
  >({});

  const passwordStrength = useMemo(
    () => evaluatePasswordPolicy(password),
    [password]
  );

  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === password;

  const validateField = (
    field: SignupField,
    value: string,
    againstPassword = password
  ): string | undefined => {
    switch (field) {
      case "fullName": {
        const trimmed = value.trim();
        if (!trimmed) return "Full name is required.";
        if (trimmed.length < 2) return "Enter at least 2 characters.";
        return undefined;
      }
      case "username": {
        const trimmed = value.trim();
        if (!trimmed) return "Choose a username.";
        if (!/^[a-zA-Z0-9_-]{3,20}$/.test(trimmed)) {
          return "Use 3–20 letters, numbers, _ or -.";
        }
        return undefined;
      }
      case "email": {
        const trimmed = value.trim();
        if (!trimmed) return "Email address is required.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
          return "Enter a valid email address.";
        }
        return undefined;
      }
      case "password": {
        if (!value) return "Create a password.";
        if (value.length < 8) return "Use at least 8 characters.";
        if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
          return "Include at least one letter and one number.";
        }
        return undefined;
      }
      case "confirmPassword": {
        if (!value) return "Please confirm your password.";
        if (value !== againstPassword) return "Passwords do not match.";
        return undefined;
      }
    }
  };

  const validateAll = (): boolean => {
    const next: Partial<Record<SignupField, string>> = {
      fullName: validateField("fullName", fullName),
      username: validateField("username", username),
      email: validateField("email", email),
      password: validateField("password", password),
      confirmPassword: validateField("confirmPassword", confirmPassword, password),
    };

    const filtered: Partial<Record<SignupField, string>> = {};
    (Object.keys(next) as SignupField[]).forEach((k) => {
      if (next[k]) filtered[k] = next[k];
    });

    setFieldErrors(filtered);
    return Object.keys(filtered).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmationMessage(null);
    if (!validateAll()) return;

    setIsLoading(true);
    try {
      const result = await signUpWithEmail({
        fullName,
        username,
        email,
        password,
      });
      if (!result.success) {
        setError(result.error ?? "Could not create your account.");
        return;
      }
      if (result.confirmationRequired || !result.user) {
        setConfirmationMessage(
          result.message ??
            `Verification code sent to ${email.trim().toLowerCase()}. Enter it below.`
        );
        setResendCooldown(60);
        setPendingVerification(true);
        return;
      }
      onAuthSuccess(
        result.user,
        result.message ?? "Your DevConnect account is ready."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await verifySignupCode(email, otpCode, fullName, username);
      if (!result.success || !result.user) {
        setError(result.error ?? "Invalid or expired verification code.");
        return;
      }
      onAuthSuccess(
        result.user,
        result.message ?? "Email verified! Opening DevConnect..."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      const result = await resendSignupCode(email);
      if (!result.success) {
        setError(result.error ?? "Could not resend verification code.");
        return;
      }
      setResendCooldown(60);
      setConfirmationMessage(
        result.message ?? "A fresh verification code has been sent."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setError(null);
    setConfirmationMessage(null);
    setIsGoogleLoading(true);
    try {
      const result = await continueWithGoogle();
      if (!result.success) {
        setError(result.error ?? "Google sign-up could not start.");
        setIsGoogleLoading(false);
      }
      // On success, browser navigates to Google OAuth
    } catch {
      setError("Google sign-up could not start.");
      setIsGoogleLoading(false);
    }
  };

  if (pendingVerification) {
    return (
      <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC]">
            Verify Your Email
          </h2>
          <p className="text-sm text-zinc-400">
            Enter the unique verification code sent to{" "}
            <span className="font-medium text-zinc-200">{email.trim()}</span>.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <AuthNotification
              key="verify-error"
              tone="error"
              title="Verification Failed"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}
          {confirmationMessage && (
            <AuthNotification
              key="verify-sent"
              tone="success"
              title="Code Sent"
              message={confirmationMessage}
              onDismiss={() => setConfirmationMessage(null)}
            />
          )}
        </AnimatePresence>

        <div className="space-y-1.5">
          <label
            htmlFor="verify-signup-email"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="verify-signup-email"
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
              htmlFor="signup-otp-code"
              className="block text-xs font-medium tracking-wide text-zinc-300"
            >
              Verification Code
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
              id="signup-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/[^\d\s]/g, ""))
              }
              placeholder="e.g. 482910"
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2.5 pl-10 pr-4 font-mono text-base tracking-[0.25em] text-[#FFF3DC] placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[#F5A623]/60 focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:text-sm"
            />
          </div>
        </div>

        <motion.button
          type="submit"
          disabled={isLoading}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.985 }}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] via-[#E59B2D] to-[#D49B4B] px-4 py-2.5 text-sm font-semibold text-[#0B0A08] shadow-[0_8px_24px_rgba(245,166,35,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying Code...</span>
            </>
          ) : (
            <>
              <span>Verify & Activate Account</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setPendingVerification(false);
          }}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-[#FFF3DC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Edit Signup Details</span>
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-[#FFF3DC]">
          Join the Community
        </h2>
        <p className="text-sm text-zinc-400">
          Build together. Learn together. Grow together.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {error && (
          <AuthNotification
            key="signup-error"
            tone="error"
            title="Could Not Create Account"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}
        {confirmationMessage && (
          <AuthNotification
            key="signup-confirm-email"
            tone="success"
            title="Verify Your Email"
            message={confirmationMessage}
            onDismiss={() => setConfirmationMessage(null)}
          />
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Full Name */}
        <div className="space-y-1">
          <label
            htmlFor="signup-fullname"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Full Name
          </label>
          <div className="group relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="signup-fullname"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                const next = e.target.value;
                setFullName(next);
                if (fieldErrors.fullName) {
                  setFieldErrors((p) => ({
                    ...p,
                    fullName: validateField("fullName", next),
                  }));
                }
              }}
              placeholder="Your full name"
              aria-invalid={Boolean(fieldErrors.fullName)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2 pl-9 pr-3 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:min-h-[40px] sm:text-sm"
            />
          </div>
          {fieldErrors.fullName && (
            <p className="text-[11px] text-red-400">{fieldErrors.fullName}</p>
          )}
        </div>

        {/* Username */}
        <div className="space-y-1">
          <label
            htmlFor="signup-username"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Username
          </label>
          <div className="group relative">
            <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                const next = e.target.value;
                setUsername(next);
                if (fieldErrors.username) {
                  setFieldErrors((p) => ({
                    ...p,
                    username: validateField("username", next),
                  }));
                }
              }}
              placeholder="your-handle"
              aria-invalid={Boolean(fieldErrors.username)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2 pl-9 pr-3 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:min-h-[40px] sm:text-sm"
            />
          </div>
          {fieldErrors.username && (
            <p className="text-[11px] text-red-400">{fieldErrors.username}</p>
          )}
        </div>
      </div>

      {/* Email Address */}
      <div className="space-y-1">
        <label
          htmlFor="signup-email"
          className="block text-xs font-medium tracking-wide text-zinc-300"
        >
          Email Address
        </label>
        <div className="group relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              const next = e.target.value;
              setEmail(next);
              if (fieldErrors.email) {
                setFieldErrors((p) => ({
                  ...p,
                  email: validateField("email", next),
                }));
              }
            }}
            placeholder="name@example.com"
            aria-invalid={Boolean(fieldErrors.email)}
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2 pl-10 pr-4 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:min-h-[40px] sm:text-sm"
          />
        </div>
        {fieldErrors.email && (
          <p className="text-[11px] text-red-400">{fieldErrors.email}</p>
        )}
      </div>

      {/* Password & Confirm */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="signup-password"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Password
          </label>
          <div className="group relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                const next = e.target.value;
                setPassword(next);
                if (fieldErrors.password) {
                  setFieldErrors((p) => ({
                    ...p,
                    password: validateField("password", next),
                  }));
                }
                if (confirmPassword) {
                  setFieldErrors((p) => ({
                    ...p,
                    confirmPassword: validateField(
                      "confirmPassword",
                      confirmPassword,
                      next
                    ),
                  }));
                }
              }}
              placeholder="8+ chars & number"
              aria-invalid={Boolean(fieldErrors.password)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2 pl-9 pr-9 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:min-h-[40px] sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-[#F5A623]"
            >
              {showPassword ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-[11px] text-red-400">{fieldErrors.password}</p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="signup-confirm"
            className="block text-xs font-medium tracking-wide text-zinc-300"
          >
            Confirm Password
          </label>
          <div className="group relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-[#F5A623]" />
            <input
              id="signup-confirm"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                const next = e.target.value;
                setConfirmPassword(next);
                setFieldErrors((p) => ({
                  ...p,
                  confirmPassword: validateField("confirmPassword", next, password),
                }));
              }}
              placeholder="Repeat password"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0C10]/85 py-2 pl-9 pr-9 text-base text-zinc-100 placeholder:text-zinc-600 transition-all focus:border-[#F5A623]/60 focus:bg-[#111116] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 sm:min-h-[40px] sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-[#F5A623]"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword ? (
            <p className="text-[11px] text-red-400">
              {fieldErrors.confirmPassword}
            </p>
          ) : (
            passwordsMatch && (
              <p className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                <Check className="h-3 w-3" />
                Passwords match
              </p>
            )
          )}
        </div>
      </div>

      {/* Password Strength Meter */}
      {password.length > 0 && (
        <div className="space-y-1 pt-0.5">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1 rounded-full transition-colors duration-300 ${
                  passwordStrength.score >= step
                    ? passwordStrength.barColor
                    : "bg-white/10"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>Password strength</span>
            <span className="font-medium text-zinc-300">
              {passwordStrength.label}
            </span>
          </div>
        </div>
      )}

      {/* Create Account CTA */}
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
            <span>Creating Account...</span>
          </>
        ) : (
          <>
            <span>Create Account</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </>
        )}
      </motion.button>

      {/* Continue with Google */}
      <motion.button
        type="button"
        onClick={handleGoogleSignup}
        disabled={isLoading || isGoogleLoading}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.985 }}
        className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* Switch to Login or Enter Existing Code */}
      <div className="flex flex-col items-center gap-1.5 pt-0.5 text-center text-xs text-zinc-400">
        <button
          type="button"
          onClick={() => {
            setError(null);
            setConfirmationMessage(null);
            setPendingVerification(true);
          }}
          className="font-medium text-zinc-300 underline-offset-4 hover:text-[#FFF3DC] hover:underline"
        >
          Already received a verification code? Enter it here
        </button>
        <div>
          Already have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-medium text-[#F5A623] transition-colors hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
          >
            Sign In
          </button>
        </div>
      </div>
    </form>
  );
}
