"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { lampSoundEngine } from "@/lib/utils/soundEffects";
import type { LampInteractionFlags, LampPullMetrics } from "@/types";

export const LAMP_ACTIVATION_THRESHOLD_PX = 68;
export const LAMP_MAX_PULL_PX = 118;

interface UseLampInteractionOptions {
  disabled: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onPullStart?: () => void;
  onPullCancel?: () => void;
  onActivate: () => void;
}

interface SpringState {
  y: number;
  vy: number;
  x: number;
  vx: number;
  midLagX: number;
  midLagVx: number;
  targetY: number;
  targetX: number;
}

type PhysicsListener = (metrics: LampPullMetrics) => void;

const INITIAL_METRICS: LampPullMetrics = {
  pullProgress: 0,
  pullOffsetPx: 0,
  swayOffsetPx: 0,
  midLagX: 0,
  isHovered: false,
  isDragging: false,
  thresholdReached: false,
};

export function useLampInteraction({
  disabled,
  soundEnabled,
  reducedMotion,
  onPullStart,
  onPullCancel,
  onActivate,
}: UseLampInteractionOptions) {
  // Discrete UI state: only updates on hover/drag/threshold transitions (never per-frame)
  const [uiFlags, setUiFlags] = useState<LampInteractionFlags>({
    isHovered: false,
    isDragging: false,
    thresholdReached: false,
  });
  const [pullHintPulse, setPullHintPulse] = useState(false);

  // Continuous 60fps spring metrics stored in a ref for zero-rerender rendering
  const metricsRef = useRef<LampPullMetrics>({ ...INITIAL_METRICS });
  const listenersRef = useRef<Set<PhysicsListener>>(new Set());

  const springRef = useRef<SpringState>({
    y: 0,
    vy: 0,
    x: 0,
    vx: 0,
    midLagX: 0,
    midLagVx: 0,
    targetY: 0,
    targetX: 0,
  });

  const isDraggingRef = useRef(false);
  const startPointRef = useRef({ x: 0, y: 0 });
  const thresholdTriggeredRef = useRef(false);
  const lastTickBucketRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const hintTimeoutRef = useRef<number | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  const disabledRef = useRef(disabled);
  const onActivateRef = useRef(onActivate);
  const onPullCancelRef = useRef(onPullCancel);
  const stepPhysicsRef = useRef<() => void>(() => {});

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    disabledRef.current = disabled;
    onActivateRef.current = onActivate;
    onPullCancelRef.current = onPullCancel;
  }, [soundEnabled, disabled, onActivate, onPullCancel]);

  const subscribePhysics = useCallback((listener: PhysicsListener) => {
    listenersRef.current.add(listener);
    listener(metricsRef.current);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const notifyListeners = useCallback(() => {
    const current = metricsRef.current;
    listenersRef.current.forEach((listener) => listener(current));
  }, []);

  const triggerHintPulse = useCallback(() => {
    setPullHintPulse(true);
    if (hintTimeoutRef.current) {
      window.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = window.setTimeout(() => {
      setPullHintPulse(false);
    }, 1050);
  }, []);

  const stepPhysics = useCallback(() => {
    const s = springRef.current;

    const stiffnessY = isDraggingRef.current ? 0.38 : 0.145;
    const dampingY = isDraggingRef.current ? 0.68 : 0.76;
    const stiffnessX = isDraggingRef.current ? 0.24 : 0.085;
    const dampingX = isDraggingRef.current ? 0.72 : 0.87;

    const ay = (s.targetY - s.y) * stiffnessY;
    s.vy = (s.vy + ay) * dampingY;
    s.y += s.vy;

    const ax = (s.targetX - s.x) * stiffnessX;
    s.vx = (s.vx + ax) * dampingX;
    s.x += s.vx;

    const amid = (s.x * 0.45 - s.midLagX) * 0.18;
    s.midLagVx = (s.midLagVx + amid) * 0.8;
    s.midLagX += s.midLagVx;

    const settled =
      !isDraggingRef.current &&
      Math.abs(s.y - s.targetY) < 0.08 &&
      Math.abs(s.vy) < 0.08 &&
      Math.abs(s.x - s.targetX) < 0.08 &&
      Math.abs(s.vx) < 0.08 &&
      Math.abs(s.midLagX) < 0.08;

    if (settled) {
      s.y = s.targetY;
      s.vy = 0;
      s.x = s.targetX;
      s.vx = 0;
      s.midLagX = 0;
      s.midLagVx = 0;
    }

    const clampedY = Math.max(-10, Math.min(LAMP_MAX_PULL_PX, s.y));
    const progress = Math.max(
      0,
      Math.min(1.25, clampedY / LAMP_ACTIVATION_THRESHOLD_PX)
    );

    metricsRef.current.pullOffsetPx = clampedY;
    metricsRef.current.swayOffsetPx = s.x;
    metricsRef.current.midLagX = s.midLagX;
    metricsRef.current.pullProgress = progress;
    metricsRef.current.thresholdReached = thresholdTriggeredRef.current;

    notifyListeners();

    if (!settled) {
      rafRef.current = window.requestAnimationFrame(() => stepPhysicsRef.current());
    } else {
      rafRef.current = null;
    }
  }, [notifyListeners]);

  useEffect(() => {
    stepPhysicsRef.current = stepPhysics;
  }, [stepPhysics]);

  const ensurePhysicsRunning = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => stepPhysicsRef.current());
    }
  }, []);

  const finishDrag = useCallback(
    (pointerId?: number) => {
      if (!isDraggingRef.current) return;
      if (
        pointerId !== undefined &&
        activePointerIdRef.current !== null &&
        pointerId !== activePointerIdRef.current
      ) {
        return;
      }

      isDraggingRef.current = false;
      activePointerIdRef.current = null;

      const didTrigger = thresholdTriggeredRef.current;

      springRef.current.targetY = 0;
      springRef.current.targetX = 0;
      springRef.current.vy -= didTrigger ? 7.5 : 3.4;
      springRef.current.vx +=
        (springRef.current.x >= 0 ? -1 : 1) * (didTrigger ? 3.6 : 1.6);

      metricsRef.current.isDragging = false;
      setUiFlags((prev) =>
        prev.isDragging ? { ...prev, isDragging: false } : prev
      );

      ensurePhysicsRunning();

      if (!didTrigger) {
        triggerHintPulse();
        onPullCancelRef.current?.();
      }
    },
    [ensurePhysicsRunning, triggerHintPulse]
  );

  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (
        activePointerIdRef.current !== null &&
        e.pointerId !== activePointerIdRef.current
      ) {
        return;
      }

      const rawDy = Math.max(0, e.clientY - startPointRef.current.y);
      const rawDx = e.clientX - startPointRef.current.x;

      const resistedDy =
        rawDy <= LAMP_ACTIVATION_THRESHOLD_PX
          ? rawDy
          : LAMP_ACTIVATION_THRESHOLD_PX +
            (rawDy - LAMP_ACTIVATION_THRESHOLD_PX) * 0.38;

      const clampedTargetY = Math.min(LAMP_MAX_PULL_PX, resistedDy);
      const clampedTargetX = Math.max(-26, Math.min(26, rawDx * 0.3));

      springRef.current.targetY = clampedTargetY;
      springRef.current.targetX = clampedTargetX;
      ensurePhysicsRunning();

      const progress = clampedTargetY / LAMP_ACTIVATION_THRESHOLD_PX;
      const tickBucket = Math.floor(clampedTargetY / 20);
      if (tickBucket > lastTickBucketRef.current && !thresholdTriggeredRef.current) {
        lastTickBucketRef.current = tickBucket;
        lampSoundEngine.playPullTick(soundEnabledRef.current, Math.min(1, progress));
      }

      if (
        !thresholdTriggeredRef.current &&
        clampedTargetY >= LAMP_ACTIVATION_THRESHOLD_PX
      ) {
        thresholdTriggeredRef.current = true;
        metricsRef.current.thresholdReached = true;
        setUiFlags((prev) =>
          prev.thresholdReached ? prev : { ...prev, thresholdReached: true }
        );
        lampSoundEngine.playLampActivate(soundEnabledRef.current);
        springRef.current.vy += 5.2;
        onActivateRef.current();
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      finishDrag(e.pointerId);
    };

    window.addEventListener("pointermove", handleWindowPointerMove, { passive: true });
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerUp);

    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerUp);
    };
  }, [ensurePhysicsRunning, finishDrag]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (hintTimeoutRef.current) {
        window.clearTimeout(hintTimeoutRef.current);
      }
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabledRef.current) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      e.preventDefault();
      e.stopPropagation();

      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore if target cannot capture pointer
      }

      activePointerIdRef.current = e.pointerId;
      isDraggingRef.current = true;
      thresholdTriggeredRef.current = false;
      lastTickBucketRef.current = 0;
      startPointRef.current = { x: e.clientX, y: e.clientY };

      metricsRef.current.isDragging = true;
      metricsRef.current.thresholdReached = false;
      setUiFlags((prev) => ({
        ...prev,
        isDragging: true,
        thresholdReached: false,
      }));

      onPullStart?.();
    },
    [onPullStart]
  );

  const handlePointerEnter = useCallback(() => {
    if (disabledRef.current) return;
    metricsRef.current.isHovered = true;
    setUiFlags((prev) => (prev.isHovered ? prev : { ...prev, isHovered: true }));
  }, []);

  const handlePointerLeave = useCallback(() => {
    metricsRef.current.isHovered = false;
    setUiFlags((prev) => (prev.isHovered ? { ...prev, isHovered: false } : prev));
  }, []);

  const triggerKeyboardPull = useCallback(() => {
    if (disabledRef.current || thresholdTriggeredRef.current) return;

    onPullStart?.();

    if (reducedMotion) {
      thresholdTriggeredRef.current = true;
      metricsRef.current.thresholdReached = true;
      setUiFlags((prev) => ({ ...prev, thresholdReached: true }));
      lampSoundEngine.playLampActivate(soundEnabledRef.current);
      onActivateRef.current();
      return;
    }

    thresholdTriggeredRef.current = false;
    springRef.current.targetY = LAMP_ACTIVATION_THRESHOLD_PX + 12;
    springRef.current.vy = 7.5;
    ensurePhysicsRunning();

    window.setTimeout(() => {
      thresholdTriggeredRef.current = true;
      metricsRef.current.thresholdReached = true;
      setUiFlags((prev) => ({ ...prev, thresholdReached: true }));
      lampSoundEngine.playLampActivate(soundEnabledRef.current);
      onActivateRef.current();

      window.setTimeout(() => {
        springRef.current.targetY = 0;
        springRef.current.vy = -6.5;
        springRef.current.vx = 2.8;
        ensurePhysicsRunning();
      }, 150);
    }, 190);
  }, [ensurePhysicsRunning, onPullStart, reducedMotion]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (disabledRef.current) return;
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        triggerKeyboardPull();
      }
    },
    [triggerKeyboardPull]
  );

  const resetInteraction = useCallback(() => {
    isDraggingRef.current = false;
    thresholdTriggeredRef.current = false;
    activePointerIdRef.current = null;
    lastTickBucketRef.current = 0;
    springRef.current = {
      y: 0,
      vy: 0,
      x: 0,
      vx: 0,
      midLagX: 0,
      midLagVx: 0,
      targetY: 0,
      targetX: 0,
    };
    metricsRef.current = { ...INITIAL_METRICS };
    notifyListeners();
    setUiFlags({
      isHovered: false,
      isDragging: false,
      thresholdReached: false,
    });
  }, [notifyListeners]);

  return {
    metricsRef,
    uiFlags,
    pullHintPulse,
    subscribePhysics,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      onKeyDown: handleKeyDown,
    },
    triggerKeyboardPull,
    resetInteraction,
  };
}
