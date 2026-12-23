"use client";

import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { LampInteractionFlags, LampPullMetrics } from "@/types";
import { LAMP_ACTIVATION_THRESHOLD_PX } from "@/hooks/useLampInteraction";

interface LampPullCordOverlayProps {
  cordAnchorRef: React.RefObject<HTMLDivElement | null>;
  uiFlags: LampInteractionFlags;
  subscribePhysics: (listener: (metrics: LampPullMetrics) => void) => () => void;
  disabled: boolean;
  pullHintPulse: boolean;
  handlers: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
  };
}

/**
 * Synchronized accessible pointer-capture & keyboard hit target covering both
 * the hanging pull cord shaft and the brass pull fob.
 * Tension readout updates via direct DOM refs to avoid per-frame React re-renders.
 */
export function LampPullCord({
  cordAnchorRef,
  uiFlags,
  subscribePhysics,
  disabled,
  pullHintPulse,
  handlers,
}: LampPullCordOverlayProps) {
  const fillRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (disabled) return;
    return subscribePhysics((metrics) => {
      const pct = Math.min(100, Math.round(metrics.pullProgress * 100));
      const isNearThreshold = metrics.pullProgress >= 0.85;

      if (fillRef.current) {
        fillRef.current.style.height = `${Math.min(100, metrics.pullProgress * 100)}%`;
        fillRef.current.style.backgroundColor = isNearThreshold
          ? "#FFF3DC"
          : "#F5A623";
      }

      if (labelRef.current) {
        if (metrics.isDragging) {
          labelRef.current.textContent = isNearThreshold
            ? "Spark Ready"
            : `Pull ${Math.max(
                0,
                Math.round(LAMP_ACTIVATION_THRESHOLD_PX - metrics.pullOffsetPx)
              )}px`;
        } else if (pullHintPulse) {
          labelRef.current.textContent = "Pull Down Further";
        } else {
          labelRef.current.textContent = "Grab & Pull";
        }
      }

      if (sliderRef.current) {
        sliderRef.current.setAttribute("aria-valuenow", String(pct));
      }
    });
  }, [disabled, pullHintPulse, subscribePhysics]);

  if (disabled) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      aria-hidden={disabled}
    >
      <div
        ref={(node) => {
          cordAnchorRef.current = node;
          sliderRef.current = node;
        }}
        role="slider"
        tabIndex={0}
        aria-label="Lamp pull cord. Drag downward, or press Enter or Space while focused to switch on the lamp."
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-valuetext={
          uiFlags.thresholdReached
            ? "Lamp switched on"
            : "Pull downward to activate lamp"
        }
        onPointerDown={handlers.onPointerDown}
        onPointerEnter={handlers.onPointerEnter}
        onPointerLeave={handlers.onPointerLeave}
        onKeyDown={handlers.onKeyDown}
        style={{
          left: "55%",
          top: "51%",
          touchAction: "none",
        }}
        className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-[74%] select-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5A623] ${
          uiFlags.isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div className="relative flex h-48 w-24 items-end justify-center pb-5 sm:h-44 sm:w-20">
          <motion.div
            animate={{
              scale: uiFlags.isDragging
                ? 1.28
                : uiFlags.isHovered || pullHintPulse
                ? 1.1
                : 0.92,
              opacity: uiFlags.isDragging
                ? 0.95
                : uiFlags.isHovered
                ? 0.72
                : pullHintPulse
                ? 0.85
                : 0.25,
            }}
            transition={{ duration: 0.22 }}
            className="h-11 w-11 rounded-full border border-[#F5A623]/45 bg-[#F5A623]/10 shadow-[0_0_24px_rgba(245,166,35,0.28)]"
          />

          {(uiFlags.isHovered || uiFlags.isDragging || pullHintPulse) && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute top-[154px] flex flex-col items-center gap-1 whitespace-nowrap"
            >
              <div className="h-8 w-1 overflow-hidden rounded-full bg-white/10">
                <div
                  ref={fillRef}
                  className="w-full rounded-full transition-colors duration-150"
                  style={{ height: "0%", backgroundColor: "#F5A623" }}
                />
              </div>
              <span
                ref={labelRef}
                className="rounded-full border border-white/10 bg-[#0A0A0C]/85 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.18em] text-[#F5A623] uppercase backdrop-blur-sm"
              >
                {pullHintPulse ? "Pull Down Further" : "Grab & Pull"}
              </span>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
