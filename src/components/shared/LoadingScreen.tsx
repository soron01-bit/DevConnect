"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAppTheme } from "@/components/shared/ThemeProvider";

interface LoadingScreenProps {
  visible: boolean;
}

export function LoadingScreen({ visible }: LoadingScreenProps) {
  const { reducedMotion } = useAppTheme();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, filter: "blur(6px)" }
          }
          transition={{ duration: reducedMotion ? 0.2 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060608]"
          aria-live="polite"
          aria-label="Preparing DevConnect studio"
        >
          <div className="relative flex flex-col items-center gap-5 px-6">
            {/* Spark Emblem */}
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.8 }}
              animate={
                reducedMotion
                  ? { opacity: 1 }
                  : { opacity: [0.45, 1, 0.55], scale: [0.96, 1.06, 0.96] }
              }
              transition={
                reducedMotion
                  ? { duration: 0.2 }
                  : { duration: 2.0, repeat: Infinity, ease: "easeInOut" }
              }
              className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-[#D49B4B]/30 bg-[#121115] shadow-[0_0_32px_rgba(245,166,35,0.22)]"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 3L14.1 9.9L21 12L14.1 14.1L12 21L9.9 14.1L3 12L9.9 9.9L12 3Z"
                  fill="#F5A623"
                />
              </svg>
            </motion.div>

            {/* Expanding Golden Hairline */}
            <div className="relative h-px w-36 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ x: "-100%" }}
                animate={reducedMotion ? { x: "0%" } : { x: ["-100%", "100%"] }}
                transition={
                  reducedMotion
                    ? { duration: 0.2 }
                    : { duration: 1.35, repeat: Infinity, ease: "easeInOut" }
                }
                className="h-full w-1/2 bg-gradient-to-r from-transparent via-[#F5A623] to-transparent"
              />
            </div>

            <span className="font-mono text-[10px] uppercase tracking-[0.32em] text-zinc-400">
              Entering Studio
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
