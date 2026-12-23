"use client";

import React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { useAppTheme } from "@/components/shared/ThemeProvider";

export function SoundToggle() {
  const { soundEnabled, toggleSound } = useAppTheme();

  return (
    <motion.button
      type="button"
      onClick={toggleSound}
      aria-label={soundEnabled ? "Mute ambient sound effects" : "Enable sound effects"}
      aria-pressed={soundEnabled}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#121216]/75 px-3.5 py-2 text-xs font-medium tracking-wide text-zinc-300 backdrop-blur-md transition-colors hover:border-[#D49B4B]/40 hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        {soundEnabled ? (
          <Volume2 className="h-3.5 w-3.5 text-[#F5A623]" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-zinc-500 transition-colors group-hover:text-zinc-300" />
        )}
      </span>
      <span className="hidden sm:inline">
        {soundEnabled ? "Sound On" : "Sound Off"}
      </span>
    </motion.button>
  );
}

