"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import type { AuthMode, AuthUser } from "@/types";
import {
  getCurrentSessionUser,
  signOutUser,
} from "@/lib/utils/authService";
import { createClient } from "@/lib/supabase/client";
import { AuthTabs } from "@/components/authentication/AuthTabs";
import { LoginForm } from "@/components/authentication/LoginForm";
import { SignupForm } from "@/components/authentication/SignupForm";
import { ForgotPasswordForm } from "@/components/authentication/ForgotPasswordForm";
import { AuthNotification } from "@/components/authentication/AuthNotification";

interface AuthenticationRevealProps {
  visible: boolean;
  reducedMotion: boolean;
}

export function AuthenticationReveal({
  visible,
  reducedMotion,
}: AuthenticationRevealProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [authenticatedUser, setAuthenticatedUser] = useState<{
    user: AuthUser;
    message: string;
  } | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);

  // Sync active Supabase session and listen to auth state changes
  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const errParam = params.get("auth_error");
    if (errParam) {
      window.requestAnimationFrame(() => {
        if (active) setOauthError(errParam);
      });
    }

    void getCurrentSessionUser().then((user) => {
      if (active && user) {
        setAuthenticatedUser({
          user,
          message: "Active Supabase session verified.",
        });
      }
    });

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        setAuthenticatedUser(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleAuthSuccess = (user: AuthUser, message: string) => {
    setOauthError(null);
    setAuthenticatedUser({ user, message });
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthenticatedUser(null);
    setMode("login");
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          key="auth-reveal-panel"
          aria-label="DevConnect Authentication"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: 42, scale: 0.96 }
          }
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: 24, scale: 0.97 }
          }
          transition={{
            duration: reducedMotion ? 0.2 : 0.78,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative w-full"
        >
          {/* Subtle warm edge glow behind glass card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-[26px] bg-gradient-to-br from-[#F5A623]/20 via-[#D49B4B]/6 to-transparent opacity-80 blur-xl"
          />

          <motion.div
            layout={!reducedMotion}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#121217]/78 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,243,220,0.12)] backdrop-blur-2xl sm:p-7"
          >
            {/* Top warm hairline accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#F5A623]/55 to-transparent"
            />

            <AnimatePresence mode="wait" initial={false}>
              {authenticatedUser ? (
                <motion.div
                  key="auth-success-view"
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: 8 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.97, y: -8 }
                  }
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5 py-2"
                >
                  <div className="space-y-3 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5A623]/35 bg-[#F5A623]/12 text-[#F5A623] shadow-[0_0_28px_rgba(245,166,35,0.28)]">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display text-2xl font-semibold text-[#FFF3DC]">
                        Spark Connected
                      </h2>
                      <p className="text-xs text-zinc-400">
                        Authenticated via Supabase
                      </p>
                    </div>
                  </div>

                  <AuthNotification
                    tone="success"
                    title="Signed In"
                    message={authenticatedUser.message}
                  />

                  <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0A0A0D]/75 p-4 text-xs text-zinc-400">
                    <div className="flex items-center justify-between">
                      <span className="font-mono uppercase tracking-wider text-zinc-500">
                        Active Session
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#F5A623]">
                        <Sparkles className="h-3 w-3" />
                        {authenticatedUser.user.provider === "google"
                          ? "Google OAuth"
                          : "Email & Password"}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#FFF3DC]">
                        {authenticatedUser.user.fullName ||
                          authenticatedUser.user.email}
                      </p>
                      {authenticatedUser.user.username && (
                        <p className="text-[#D49B4B]">
                          @{authenticatedUser.user.username}
                        </p>
                      )}
                      <p className="mt-0.5 text-zinc-400">
                        {authenticatedUser.user.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 border-t border-white/8 pt-2.5 text-[11px] text-zinc-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#D49B4B]" />
                      <span>
                        {authenticatedUser.user.rememberMe
                          ? "Remember Me active — session persisted"
                          : "Temporary session — signs out when tab closes"}
                      </span>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    onClick={handleSignOut}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.985 }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#D49B4B]/45 hover:bg-white/[0.08] hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
                  >
                    <LogOut className="h-3.5 w-3.5 text-[#D49B4B]" />
                    <span>Sign Out</span>
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div
                  key="auth-forms-container"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
                  className="space-y-4"
                >
                  {oauthError && (
                    <AuthNotification
                      tone="error"
                      title="Authentication Notice"
                      message={oauthError}
                      onDismiss={() => setOauthError(null)}
                    />
                  )}

                  <AuthTabs mode={mode} onChange={setMode} />

                  <AnimatePresence mode="wait" initial={false}>
                    {mode === "login" && (
                      <motion.div
                        key="login-view"
                        initial={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: -14 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: 14 }
                        }
                        transition={{ duration: 0.24, ease: "easeOut" }}
                      >
                        <LoginForm
                          onSwitchToSignup={() => setMode("signup")}
                          onForgotPassword={() => setMode("forgot")}
                          onAuthSuccess={handleAuthSuccess}
                        />
                      </motion.div>
                    )}

                    {mode === "signup" && (
                      <motion.div
                        key="signup-view"
                        initial={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: 14 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: -14 }
                        }
                        transition={{ duration: 0.24, ease: "easeOut" }}
                      >
                        <SignupForm
                          onSwitchToLogin={() => setMode("login")}
                          onAuthSuccess={handleAuthSuccess}
                        />
                      </motion.div>
                    )}

                    {mode === "forgot" && (
                      <motion.div
                        key="forgot-view"
                        initial={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 12 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: -12 }
                        }
                        transition={{ duration: 0.24, ease: "easeOut" }}
                      >
                        <ForgotPasswordForm
                          onBackToLogin={() => setMode("login")}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
