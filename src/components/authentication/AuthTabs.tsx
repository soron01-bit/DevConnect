"use client";

import React from "react";
import { motion } from "framer-motion";
import type { AuthMode } from "@/types";

interface AuthTabsProps {
  mode: AuthMode;
  onChange: (mode: "login" | "signup") => void;
}

const TABS: { id: "login" | "signup"; label: string }[] = [
  { id: "login", label: "Sign In" },
  { id: "signup", label: "Create Account" },
];

export function AuthTabs({ mode, onChange }: AuthTabsProps) {
  const activeTab = mode === "signup" ? "signup" : "login";

  return (
    <div
      role="tablist"
      aria-label="Authentication mode"
      className="relative grid grid-cols-2 rounded-xl border border-white/10 bg-[#0B0B0E]/80 p-1"
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 rounded-lg px-2.5 py-2 text-xs font-medium tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] sm:px-4 sm:text-sm ${
              isActive ? "text-[#FFF3DC]" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="devconnect-auth-tab-pill"
                transition={{ type: "spring", stiffness: 360, damping: 30 }}
                className="absolute inset-0 -z-10 rounded-lg border border-[#D49B4B]/30 bg-gradient-to-b from-[#25211B] to-[#171512] shadow-[0_2px_14px_rgba(245,166,35,0.14)]"
              />
            )}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
