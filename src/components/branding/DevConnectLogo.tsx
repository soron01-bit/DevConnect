"use client";

import React from "react";
import { motion } from "framer-motion";

interface DevConnectLogoProps {
  lit?: boolean;
  size?: "sm" | "md" | "lg";
}

export function DevConnectLogo({ lit = true, size = "md" }: DevConnectLogoProps) {
  const iconDim = size === "sm" ? 28 : size === "lg" ? 40 : 34;
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center rounded-xl border border-white/10 bg-[#141418]/90 p-1.5 shadow-inner"
        style={{
          boxShadow: lit
            ? "0 0 22px rgba(245, 166, 35, 0.18), inset 0 1px 0 rgba(255, 243, 220, 0.14)"
            : "inset 0 1px 0 rgba(255,255,255,0.04)",
        }}
      >
        <svg
          width={iconDim}
          height={iconDim}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="devconnect-spark"
              x1="6"
              y1="6"
              x2="34"
              y2="34"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFF3DC" />
              <stop offset="50%" stopColor="#F5A623" />
              <stop offset="100%" stopColor="#D49B4B" />
            </linearGradient>
          </defs>
          {/* Connection bridge arc */}
          <path
            d="M11 25C11 16.5 16.5 11 25 11"
            stroke="url(#devconnect-spark)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity={lit ? 0.95 : 0.35}
          />
          <path
            d="M15 29C23.5 29 29 23.5 29 15"
            stroke="url(#devconnect-spark)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="2.5 3.5"
            strokeOpacity={lit ? 0.7 : 0.25}
          />
          {/* Left node */}
          <circle
            cx="11"
            cy="25"
            r="3.2"
            fill={lit ? "#FFF3DC" : "#52525b"}
            stroke="url(#devconnect-spark)"
            strokeWidth="1.5"
          />
          {/* Right node */}
          <circle
            cx="25"
            cy="11"
            r="3.2"
            fill={lit ? "#FFF3DC" : "#52525b"}
            stroke="url(#devconnect-spark)"
            strokeWidth="1.5"
          />
          {/* Central spark diamond */}
          <path
            d="M20 15.2L21.3 18.7L24.8 20L21.3 21.3L20 24.8L18.7 21.3L15.2 20L18.7 18.7L20 15.2Z"
            fill={lit ? "#F5A623" : "#71717a"}
          />
        </svg>
      </div>

      <div className="flex flex-col">
        <span
          className={`font-display font-semibold tracking-tight ${textSize} text-[#FFF3DC]`}
        >
          Dev<span className="text-[#F5A623]">Connect</span>
        </span>
      </div>
    </div>
  );
}

interface DevConnectBrandProps {
  visible: boolean;
}

export function DevConnectBrand({ visible }: DevConnectBrandProps) {
  return (
    <motion.div
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        y: visible ? 0 : 14,
      }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: visible ? 0.15 : 0 }}
      className="pointer-events-none flex flex-col gap-2 sm:gap-3"
      aria-hidden={!visible}
    >
      <DevConnectLogo lit={visible} size="md" />
      <div className="space-y-1">
        <h2 className="font-display text-xl font-medium tracking-tight text-[#FFF3DC] sm:text-2xl lg:text-[26px] xl:text-3xl">
          Connect. Collaborate. Create.
        </h2>
        <p className="max-w-sm text-xs leading-relaxed text-zinc-400 sm:text-sm xl:text-base">
          Where developers meet, ideas become reality.
        </p>
      </div>
    </motion.div>
  );
}

