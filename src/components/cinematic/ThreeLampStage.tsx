"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ExperienceState, LampPullMetrics } from "@/types";
import type { SceneFraming } from "@/lib/animations/sceneFraming";
import { TableLamp } from "@/components/cinematic/TableLamp";
import { LampLighting } from "@/components/cinematic/LampLighting";
import { DustParticles } from "@/components/cinematic/DustParticles";

interface CameraRigProps {
  framing: SceneFraming;
  reducedMotion: boolean;
}

function CameraRig({ framing, reducedMotion }: CameraRigProps) {
  const pointerOffsetRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      pointerOffsetRef.current = { x: nx * 0.11, y: -ny * 0.07 };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetX = pointerOffsetRef.current.x;

    state.camera.position.x = THREE.MathUtils.damp(
      state.camera.position.x,
      targetX,
      3.0,
      dt
    );
    state.camera.position.y = THREE.MathUtils.damp(
      state.camera.position.y,
      framing.cameraY + pointerOffsetRef.current.y,
      3.0,
      dt
    );
    state.camera.position.z = THREE.MathUtils.damp(
      state.camera.position.z,
      framing.cameraZ,
      3.0,
      dt
    );
    state.camera.lookAt(0, framing.lookY, 0);
  });

  return null;
}

export interface ThreeLampStageProps {
  experienceState: ExperienceState;
  pullMetricsRef: React.RefObject<LampPullMetrics>;
  reducedMotion: boolean;
  framing: SceneFraming;
  cordAnchorRef: React.RefObject<HTMLDivElement | null>;
  onReady: () => void;
}

export function ThreeLampStage({
  experienceState,
  pullMetricsRef,
  reducedMotion,
  framing,
  cordAnchorRef,
  onReady,
}: ThreeLampStageProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 0.18, 4.6], fov: 38, near: 0.1, far: 30 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={() => {
        onReady();
      }}
      className="h-full w-full"
    >
      <color attach="background" args={["#070709"]} />
      <fog attach="fog" args={["#070709", 6.5, 18]} />

      <CameraRig framing={framing} reducedMotion={reducedMotion} />

      <LampLighting
        experienceState={experienceState}
        pullMetricsRef={pullMetricsRef}
        reducedMotion={reducedMotion}
        lampX={framing.lampX}
        lampY={framing.lampY}
      />

      <TableLamp
        experienceState={experienceState}
        pullMetricsRef={pullMetricsRef}
        reducedMotion={reducedMotion}
        lampX={framing.lampX}
        lampY={framing.lampY}
        cordAnchorRef={cordAnchorRef}
      />

      <DustParticles
        experienceState={experienceState}
        reducedMotion={reducedMotion}
        lampX={framing.lampX}
        lampY={framing.lampY}
      />
    </Canvas>
  );
}

