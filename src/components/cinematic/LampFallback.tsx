"use client";

import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type {
  ExperienceState,
  LampInteractionFlags,
  LampPullMetrics,
} from "@/types";
import type { ViewportTier } from "@/hooks/useViewportLayout";
import { isLampLitState } from "@/lib/animations/experienceMachine";

interface LampFallbackProps {
  experienceState: ExperienceState;
  uiFlags: LampInteractionFlags;
  subscribePhysics: (listener: (metrics: LampPullMetrics) => void) => () => void;
  reducedMotion: boolean;
  shiftLeftForAuth: boolean;
  viewportTier: ViewportTier;
  isLandscape: boolean;
  cordAnchorRef: React.RefObject<HTMLDivElement | null>;
}

export function LampFallback({
  experienceState,
  uiFlags,
  subscribePhysics,
  reducedMotion,
  shiftLeftForAuth,
  viewportTier,
  isLandscape,
  cordAnchorRef,
}: LampFallbackProps) {
  const isLit = isLampLitState(experienceState);
  const fobRef = useRef<SVGGElement>(null);
  const cordPathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const syncAnchor = () => {
      if (!fobRef.current || !cordAnchorRef.current) return;
      const rect = fobRef.current.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      cordAnchorRef.current.style.left = `${(rect.left + rect.width / 2).toFixed(1)}px`;
      cordAnchorRef.current.style.top = `${(rect.top + rect.height / 2).toFixed(1)}px`;
    };

    const unsubscribe = subscribePhysics((metrics) => {
      const stretch = metrics.pullOffsetPx * 0.92;
      const sway = metrics.swayOffsetPx * 0.85;
      const endX = 248 + sway;
      const endY = 258 + stretch;
      const ctrlX = 248 + metrics.midLagX * 0.85;
      const ctrlY = 165 + (endY - 165) * 0.5;

      if (cordPathRef.current) {
        cordPathRef.current.setAttribute(
          "d",
          `M248 165 Q${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`
        );
      }
      if (fobRef.current) {
        fobRef.current.setAttribute(
          "transform",
          `translate(${endX.toFixed(1)}, ${endY.toFixed(1)})`
        );
      }
      syncAnchor();
    });

    window.addEventListener("resize", syncAnchor);
    return () => {
      unsubscribe();
      window.removeEventListener("resize", syncAnchor);
    };
  }, [cordAnchorRef, subscribePhysics, shiftLeftForAuth, viewportTier, isLandscape]);

  const isSideBySide =
    viewportTier === "desktop-wide" ||
    viewportTier === "desktop" ||
    viewportTier === "laptop" ||
    (viewportTier === "tablet" && isLandscape);

  let transformClass = "";
  if (shiftLeftForAuth) {
    if (isSideBySide) {
      transformClass =
        viewportTier === "laptop" || viewportTier === "tablet"
          ? "-translate-x-[23vw] scale-[0.88]"
          : "-translate-x-[21vw]";
    } else if (viewportTier === "tablet") {
      transformClass = "-translate-y-[22vh] scale-[0.82]";
    } else {
      transformClass = "-translate-y-[27vh] scale-[0.64]";
    }
  } else {
    transformClass =
      viewportTier === "mobile"
        ? "-translate-y-7 scale-[0.82]"
        : viewportTier === "tablet"
        ? "-translate-y-4 scale-[0.94]"
        : "";
  }

  return (
    <div
      className={`pointer-events-none relative flex h-full w-full items-center justify-center transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${transformClass}`}
    >
      <motion.div
        animate={{
          opacity: isLit ? 1 : 0,
          scale: isLit ? 1 : 0.72,
        }}
        transition={{ duration: reducedMotion ? 0.2 : 1.0, ease: [0.22, 1, 0.36, 1] }}
        className="absolute h-[420px] w-[420px] rounded-full blur-3xl sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255,214,148,0.28) 0%, rgba(245,166,35,0.14) 36%, rgba(212,155,75,0.04) 62%, transparent 78%)",
        }}
      />

      <svg
        viewBox="0 0 420 460"
        className="relative z-10 h-[310px] w-[290px] sm:h-[390px] sm:w-[360px] lg:h-[430px] lg:w-[400px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fallback-brass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8E672B" />
            <stop offset="35%" stopColor="#E4B86F" />
            <stop offset="70%" stopColor="#B8883D" />
            <stop offset="100%" stopColor="#6E4E1E" />
          </linearGradient>
          <linearGradient id="fallback-shade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#262630" />
            <stop offset="50%" stopColor="#14141A" />
            <stop offset="100%" stopColor="#0C0C10" />
          </linearGradient>
          <linearGradient id="fallback-cone" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#FFF3DC" stopOpacity="0.48" />
            <stop offset="38%" stopColor="#F5A623" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#D49B4B" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="fallback-desk-pool" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#F5A623" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#D49B4B" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0A0A0C" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fallback-bulb" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#FFFDF7" />
            <stop offset="55%" stopColor="#FFCA7A" />
            <stop offset="100%" stopColor="#F5A623" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse
          cx="210"
          cy="394"
          rx="185"
          ry="34"
          fill="url(#fallback-desk-pool)"
          opacity={isLit ? 1 : 0}
          style={{ transition: "opacity 900ms ease" }}
        />

        <polygon
          points="132,168 288,168 380,392 40,392"
          fill="url(#fallback-cone)"
          opacity={isLit ? 1 : 0}
          style={{ transition: "opacity 750ms ease" }}
        />

        <ellipse cx="210" cy="392" rx="64" ry="13" fill="#18181F" stroke="#2A2A34" strokeWidth="1" />
        <path d="M150 385 C150 374, 270 374, 270 385 L274 392 C274 401, 146 401, 146 392 Z" fill="#14141A" />
        <ellipse cx="210" cy="378" rx="22" ry="6" fill="url(#fallback-brass)" />

        <rect x="205" y="168" width="10" height="210" rx="4" fill="url(#fallback-brass)" />

        <circle
          cx="210"
          cy="172"
          r="24"
          fill="url(#fallback-bulb)"
          opacity={isLit ? 0.96 : 0}
          style={{ transition: "opacity 500ms ease" }}
        />

        <ellipse
          cx="210"
          cy="168"
          rx="90"
          ry="16"
          fill={isLit ? "#8F5F22" : "#1B1B22"}
          stroke="#B98B42"
          strokeWidth="1.5"
          style={{ transition: "fill 650ms ease" }}
        />

        <path
          d="M152 84 C152 77, 268 77, 268 84 L300 168 C300 176, 120 176, 120 168 Z"
          fill="url(#fallback-shade)"
          stroke="#2C2C36"
          strokeWidth="1.2"
        />
        <ellipse cx="210" cy="83" rx="58" ry="8" fill="#1B1B23" stroke="#30303B" strokeWidth="1" />
        <rect x="203" y="72" width="14" height="10" rx="3" fill="url(#fallback-brass)" />

        <path
          ref={cordPathRef}
          d="M248 165 Q248 211.5 248 258"
          stroke="#B9904B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <g ref={fobRef} transform="translate(248, 258)">
          <circle cx="0" cy="0" r="3" fill="#E5BA73" />
          <path
            d="M-5.5 3 L5.5 3 L7 19 C7 22, -7 22, -7 19 Z"
            fill="url(#fallback-brass)"
            stroke={uiFlags.isHovered || uiFlags.isDragging ? "#FFF3DC" : "#8E672B"}
            strokeWidth="1"
          />
        </g>
      </svg>
    </div>
  );
}
