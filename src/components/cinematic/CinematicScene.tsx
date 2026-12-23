"use client";

import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, RotateCcw } from "lucide-react";

import type { ExperienceState } from "@/types";
import {
  isAuthVisibleState,
  isLampLitState,
  transitionExperience,
} from "@/lib/animations/experienceMachine";
import { getSceneFraming } from "@/lib/animations/sceneFraming";
import { lampSoundEngine } from "@/lib/utils/soundEffects";
import { useLampInteraction } from "@/hooks/useLampInteraction";
import { useViewportLayout } from "@/hooks/useViewportLayout";
import { useAppTheme } from "@/components/shared/ThemeProvider";
import { SoundToggle } from "@/components/shared/SoundToggle";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { DevConnectBrand } from "@/components/branding/DevConnectLogo";
import { LampPullCord } from "@/components/cinematic/LampPullCord";
import { LampFallback } from "@/components/cinematic/LampFallback";
import { AuthenticationReveal } from "@/components/authentication/AuthenticationReveal";

// Lazy-load Three.js / R3F WebGL bundle on client only
const LazyThreeLampStage = dynamic(
  () =>
    import("@/components/cinematic/ThreeLampStage").then(
      (mod) => mod.ThreeLampStage
    ),
  { ssr: false }
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") ||
          canvas.getContext("webgl") ||
          canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export function CinematicScene() {
  const { soundEnabled, reducedMotion } = useAppTheme();
  const viewport = useViewportLayout();

  const [experienceState, setExperienceState] =
    useState<ExperienceState>("INITIAL_DARK");
  const [webglReady, setWebglReady] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const cordAnchorRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const supported = detectWebGLSupport();
      if (!supported) {
        setUseFallback(true);
        setIsLoading(false);
      }
    });

    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, 1100);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
    };
  }, []);

  const clearTimeline = useCallback(() => {
    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimeline();
  }, [clearTimeline]);

  const handleActivateLamp = useCallback(() => {
    clearTimeline();

    setExperienceState((prev) =>
      transitionExperience(prev, "LAMP_ACTIVATING")
    );

    const tl = gsap.timeline();
    timelineRef.current = tl;

    if (reducedMotion) {
      tl.call(
        () => {
          setExperienceState((prev) =>
            transitionExperience(prev, "LAMP_ILLUMINATED")
          );
        },
        undefined,
        0.12
      )
        .call(
          () => {
            setExperienceState((prev) =>
              transitionExperience(prev, "AUTH_REVEAL")
            );
          },
          undefined,
          0.26
        )
        .call(
          () => {
            setExperienceState((prev) =>
              transitionExperience(prev, "AUTHENTICATION_READY")
            );
          },
          undefined,
          0.42
        );
      return;
    }

    tl.call(
      () => {
        setExperienceState((prev) =>
          transitionExperience(prev, "LAMP_ILLUMINATED")
        );
      },
      undefined,
      0.5
    )
      .call(
        () => {
          setExperienceState((prev) =>
            transitionExperience(prev, "AUTH_REVEAL")
          );
        },
        undefined,
        1.15
      )
      .call(
        () => {
          setExperienceState((prev) =>
            transitionExperience(prev, "AUTHENTICATION_READY")
          );
        },
        undefined,
        1.75
      );
  }, [clearTimeline, reducedMotion]);

  const handlePullStart = useCallback(() => {
    setExperienceState((prev) =>
      prev === "INITIAL_DARK"
        ? transitionExperience(prev, "LAMP_INTERACTION")
        : prev
    );
  }, []);

  const handlePullCancel = useCallback(() => {
    setExperienceState((prev) =>
      prev === "LAMP_INTERACTION"
        ? transitionExperience(prev, "INITIAL_DARK")
        : prev
    );
  }, []);

  const isLit = isLampLitState(experienceState);
  const showAuth = isAuthVisibleState(experienceState);

  const framing = getSceneFraming(
    viewport.tier,
    viewport.width,
    viewport.isLandscape,
    showAuth
  );

  const {
    metricsRef,
    uiFlags,
    pullHintPulse,
    subscribePhysics,
    handlers: cordHandlers,
    triggerKeyboardPull,
    resetInteraction,
  } = useLampInteraction({
    disabled: isLit,
    soundEnabled,
    reducedMotion,
    onPullStart: handlePullStart,
    onPullCancel: handlePullCancel,
    onActivate: handleActivateLamp,
  });

  const handleReplay = useCallback(() => {
    clearTimeline();
    lampSoundEngine.playLampReset(soundEnabled);
    resetInteraction();
    setExperienceState("INITIAL_DARK");
  }, [clearTimeline, resetInteraction, soundEnabled]);

  const handleWebGLReady = useCallback(() => {
    setWebglReady(true);
    setIsLoading(false);
  }, []);

  const handleWebGLError = useCallback(() => {
    setUseFallback(true);
    setIsLoading(false);
  }, []);

  const isShortLaptop = framing.isSideBySide && viewport.height < 740;

  return (
    <main
      className={`relative min-h-dvh w-full max-w-full bg-[#070709] text-zinc-100 select-none ${
        showAuth
          ? framing.isSideBySide && !isShortLaptop
            ? "overflow-hidden"
            : "overflow-x-hidden overflow-y-auto"
          : "h-dvh touch-none overflow-hidden"
      }`}
    >
      <LoadingScreen visible={isLoading && !webglReady && !useFallback} />

      {/* Deep ambient radial background depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-opacity duration-1000"
        style={{
          background: isLit
            ? framing.isSideBySide
              ? "radial-gradient(circle at 32% 44%, rgba(212,155,75,0.14) 0%, rgba(20,17,14,0.4) 42%, #070709 80%)"
              : "radial-gradient(circle at 50% 24%, rgba(212,155,75,0.16) 0%, rgba(20,17,14,0.42) 38%, #070709 76%)"
            : "radial-gradient(circle at 50% 42%, rgba(28,30,38,0.34) 0%, #070709 68%)",
        }}
      />

      {/* Warm screen-wide atmosphere bloom on switch activation */}
      <AnimatePresence>
        {experienceState === "LAMP_ACTIVATING" && !reducedMotion && (
          <motion.div
            key="activation-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.32, 0.08] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(circle_at_50%_40%,rgba(255,232,188,0.38),transparent_62%)]"
          />
        )}
      </AnimatePresence>

      {/* Top minimal utility controls */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-4 sm:px-7 sm:py-5 lg:px-8 lg:py-6">
        <div className="pointer-events-auto">
          {experienceState === "AUTHENTICATION_READY" && (
            <motion.button
              type="button"
              onClick={handleReplay}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#121216]/80 px-3.5 py-2 text-xs font-medium tracking-wide text-zinc-300 backdrop-blur-md transition-colors hover:border-[#D49B4B]/45 hover:text-[#FFF3DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#D49B4B]" />
              <span>Replay Experience</span>
            </motion.button>
          )}
        </div>

        <div className="pointer-events-auto">
          <SoundToggle />
        </div>
      </header>

      {/* Lazy-Loaded 3D WebGL Stage or Lightweight CSS/SVG Fallback */}
      <div className="fixed inset-0 z-0">
        {!useFallback ? (
          <SceneErrorBoundary onError={handleWebGLError}>
            <Suspense fallback={null}>
              <LazyThreeLampStage
                experienceState={experienceState}
                pullMetricsRef={metricsRef}
                reducedMotion={reducedMotion}
                framing={framing}
                cordAnchorRef={cordAnchorRef}
                onReady={handleWebGLReady}
              />
            </Suspense>
          </SceneErrorBoundary>
        ) : (
          <LampFallback
            experienceState={experienceState}
            uiFlags={uiFlags}
            subscribePhysics={subscribePhysics}
            reducedMotion={reducedMotion}
            shiftLeftForAuth={showAuth}
            viewportTier={viewport.tier}
            isLandscape={viewport.isLandscape}
            cordAnchorRef={cordAnchorRef}
          />
        )}
      </div>

      {/* Synchronized Interactive Pull-Cord Hit Overlay */}
      <LampPullCord
        cordAnchorRef={cordAnchorRef}
        uiFlags={uiFlags}
        subscribePhysics={subscribePhysics}
        disabled={isLit}
        pullHintPulse={pullHintPulse}
        handlers={cordHandlers}
      />

      {/* INITIAL DARKNESS: Narrative Hook & Pull Hint */}
      <AnimatePresence>
        {!isLit && (
          <motion.section
            key="dark-intro-copy"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Welcome to DevConnect"
            className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex flex-col items-center px-5 text-center sm:bottom-10 md:bottom-12"
          >
            <h1 className="font-display max-w-xl text-xl font-medium tracking-tight text-[#FFF3DC]/92 sm:text-3xl md:text-4xl">
              Sometimes, all it takes is one spark.
            </h1>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400 sm:mt-2.5 sm:text-base">
              Pull the cord to discover what&apos;s possible.
            </p>

            <motion.div
              animate={
                pullHintPulse
                  ? { scale: [1, 1.08, 1], opacity: [0.7, 1, 0.8] }
                  : { opacity: [0.55, 0.9, 0.55] }
              }
              transition={{
                duration: pullHintPulse ? 0.5 : 2.8,
                repeat: pullHintPulse ? 1 : Infinity,
                ease: "easeInOut",
              }}
              className="mt-4 flex flex-col items-center gap-2 sm:mt-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D49B4B]/25 bg-[#111115]/70 px-4 py-1.5 backdrop-blur-sm">
                <ArrowDown className="h-3.5 w-3.5 text-[#F5A623]" />
                <span className="font-mono text-[10px] font-medium tracking-[0.24em] text-[#D49B4B] uppercase sm:text-[11px] sm:tracking-[0.26em]">
                  PULL TO CONNECT
                </span>
              </div>

              <button
                type="button"
                onClick={triggerKeyboardPull}
                className="sr-only pointer-events-auto rounded-full border border-[#F5A623]/50 bg-[#111115] px-3 py-1 text-xs text-[#FFF3DC] focus:not-sr-only focus:mt-2 focus:outline-2 focus:outline-[#F5A623]"
              >
                Keyboard shortcut: Switch on lamp
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ILLUMINATED WORKSPACE: Adaptive Composition across Desktop, Laptop, Tablet, and Mobile */}
      {framing.isSideBySide ? (
        <div className="pointer-events-none relative z-30 flex min-h-dvh w-full flex-row items-center justify-between">
          <div className="flex w-[52%] flex-col justify-end self-end px-8 pb-10 lg:w-[54%] lg:px-10 lg:pb-12 xl:w-[56%] xl:px-16 xl:pb-14 2xl:px-20 2xl:pb-16">
            <DevConnectBrand visible={showAuth} />
          </div>

          <div className="pointer-events-auto flex w-[46%] min-w-[360px] max-w-[440px] items-center justify-center py-6 pr-6 lg:w-[44%] lg:min-w-[376px] lg:max-w-[460px] lg:pr-8 xl:w-[40%] xl:max-w-[510px] xl:pr-12 2xl:w-[37%] 2xl:max-w-[540px] 2xl:pr-16">
            <AuthenticationReveal
              visible={showAuth}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>
      ) : (
        <div className="pointer-events-none relative z-30 flex min-h-dvh w-full flex-col">
          <div
            aria-hidden="true"
            className="h-[34dvh] min-h-[210px] w-full shrink-0 md:h-[40dvh] md:min-h-[300px]"
          />

          <div className="pointer-events-auto flex flex-1 flex-col justify-end bg-gradient-to-b from-transparent via-[#070709]/88 to-[#070709] px-4 pb-6 pt-4 sm:px-6 md:items-center md:px-8 md:pb-10">
            <div className="mx-auto w-full max-w-[440px] space-y-4 md:max-w-[490px] md:space-y-5">
              {showAuth && (
                <div className="px-1">
                  <DevConnectBrand visible={showAuth} />
                </div>
              )}

              <AuthenticationReveal
                visible={showAuth}
                reducedMotion={reducedMotion}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
