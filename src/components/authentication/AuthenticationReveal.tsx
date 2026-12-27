"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Sparkles } from "lucide-react";
import type { AuthMode, AuthUser } from "@/types";
import {
  getCurrentSessionUser,
  resolvePostAuthDestination,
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
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [redirectingTo, setRedirectingTo] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);

  const navigateIntoWorkspace = useCallback(
    async (userId: string) => {
      const params = new URLSearchParams(window.location.search);
      const requestedNext = params.get("next");
      const destination =
        requestedNext && requestedNext.startsWith("/")
          ? requestedNext
          : await resolvePostAuthDestination(userId);

      setRedirectingTo(destination);
      router.replace(destination);
      router.refresh();
    },
    [router]
  );

  // Sync active Supabase session and redirect authenticated users into /dashboard or /onboarding
  useEffect(() => {
    if (!visible) return;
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
        void navigateIntoWorkspace(user.id);
      }
    });

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        setRedirectingTo(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigateIntoWorkspace, visible]);

  const handleAuthSuccess = (user: AuthUser) => {
    setOauthError(null);
    void navigateIntoWorkspace(user.id);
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
              {redirectingTo ? (
                <motion.div
                  key="auth-redirect-view"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center space-y-4 py-10 text-center"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5A623]/35 bg-[#F5A623]/12 text-[#F5A623] shadow-[0_0_28px_rgba(245,166,35,0.28)]">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-semibold text-[#FFF3DC]">
                      Entering DevConnect
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Session verified. Loading your workspace...
                    </p>
                  </div>
                  <Loader2 className="h-5 w-5 animate-spin text-[#F5A623]" />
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
