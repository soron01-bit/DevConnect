"use client";

import { useEffect, useState } from "react";

export type ViewportTier =
  | "desktop-wide"
  | "desktop"
  | "laptop"
  | "tablet"
  | "mobile";

export interface ViewportMetrics {
  width: number;
  height: number;
  tier: ViewportTier;
  isLandscape: boolean;
}

function classifyViewport(width: number, height: number): ViewportMetrics {
  let tier: ViewportTier = "desktop";
  if (width >= 1600) {
    tier = "desktop-wide";
  } else if (width >= 1280) {
    tier = "desktop";
  } else if (width >= 1024) {
    tier = "laptop";
  } else if (width >= 768) {
    tier = "tablet";
  } else {
    tier = "mobile";
  }

  return {
    width,
    height,
    tier,
    isLandscape: width > height,
  };
}

export function useViewportLayout(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>({
    width: 1440,
    height: 900,
    tier: "desktop",
    isLandscape: true,
  });

  useEffect(() => {
    const update = () => {
      setMetrics(classifyViewport(window.innerWidth, window.innerHeight));
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  return metrics;
}

