import type { ViewportTier } from "@/hooks/useViewportLayout";

export interface SceneFraming {
  cameraZ: number;
  cameraY: number;
  lookY: number;
  lampX: number;
  lampY: number;
  isSideBySide: boolean;
}

export function getSceneFraming(
  tier: ViewportTier,
  width: number,
  isLandscape: boolean,
  shiftForAuth: boolean
): SceneFraming {
  const isSideBySide =
    tier === "desktop-wide" ||
    tier === "desktop" ||
    tier === "laptop" ||
    (tier === "tablet" && isLandscape);

  if (!shiftForAuth) {
    switch (tier) {
      case "desktop-wide":
        return {
          cameraZ: 4.55,
          cameraY: 0.18,
          lookY: -0.05,
          lampX: 0,
          lampY: 0.12,
          isSideBySide,
        };
      case "desktop":
        return {
          cameraZ: 4.6,
          cameraY: 0.18,
          lookY: -0.05,
          lampX: 0,
          lampY: 0.12,
          isSideBySide,
        };
      case "laptop":
        return {
          cameraZ: 4.9,
          cameraY: 0.18,
          lookY: -0.06,
          lampX: 0,
          lampY: 0.15,
          isSideBySide,
        };
      case "tablet":
        return {
          cameraZ: 5.55,
          cameraY: 0.16,
          lookY: -0.18,
          lampX: 0,
          lampY: 0.24,
          isSideBySide,
        };
      case "mobile":
        return {
          cameraZ: width < 380 ? 6.45 : 6.15,
          cameraY: 0.16,
          lookY: -0.26,
          lampX: 0,
          lampY: 0.4,
          isSideBySide,
        };
    }
  }

  switch (tier) {
    case "desktop-wide":
      return {
        cameraZ: 4.65,
        cameraY: 0.18,
        lookY: -0.05,
        lampX: -1.05,
        lampY: 0.12,
        isSideBySide,
      };
    case "desktop":
      return {
        cameraZ: 4.75,
        cameraY: 0.18,
        lookY: -0.05,
        lampX: -0.95,
        lampY: 0.12,
        isSideBySide,
      };
    case "laptop":
      return {
        cameraZ: 5.35,
        cameraY: 0.16,
        lookY: -0.14,
        lampX: -1.02,
        lampY: 0.22,
        isSideBySide,
      };
    case "tablet":
      if (isLandscape) {
        return {
          cameraZ: 5.8,
          cameraY: 0.16,
          lookY: -0.08,
          lampX: -1.05,
          lampY: 0.18,
          isSideBySide,
        };
      }
      return {
        cameraZ: 8.2,
        cameraY: 0.05,
        lookY: -1.35,
        lampX: 0,
        lampY: 0.02,
        isSideBySide,
      };
    case "mobile":
      return {
        cameraZ: width < 380 ? 11.2 : 10.6,
        cameraY: 0.05,
        lookY: -2.05,
        lampX: 0,
        lampY: 0,
        isSideBySide,
      };
  }
}

