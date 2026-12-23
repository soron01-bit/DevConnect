"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ExperienceState } from "@/types";
import { isLampLitState } from "@/lib/animations/experienceMachine";

interface DustParticlesProps {
  experienceState: ExperienceState;
  reducedMotion: boolean;
  lampX: number;
  lampY: number;
}

const BEAM_PARTICLE_COUNT = 84;
const AMBIENT_PARTICLE_COUNT = 42;

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PARTICLE_VERTEX_SHADER = `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  varying float vTwinkle;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float shimmer = uReducedMotion > 0.5
      ? 0.85
      : 0.55 + 0.45 * sin(uTime * 1.4 + aPhase);
    vTwinkle = shimmer;
    gl_PointSize = aScale * uPixelRatio * (190.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PARTICLE_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vTwinkle;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    // Soft Gaussian bokeh disc falloff
    float softDisc = exp(-dist * dist * 16.0);
    gl_FragColor = vec4(uColor, softDisc * uOpacity * vTwinkle);
  }
`;

export function DustParticles({
  experienceState,
  reducedMotion,
  lampX,
  lampY,
}: DustParticlesProps) {
  const beamPointsRef = useRef<THREE.Points>(null);
  const beamMatRef = useRef<THREE.ShaderMaterial>(null);
  const ambientPointsRef = useRef<THREE.Points>(null);
  const ambientMatRef = useRef<THREE.ShaderMaterial>(null);
  const visibilityRef = useRef(0);

  const beamData = useMemo(() => {
    const rng = createSeededRng(20261223);
    const pos = new Float32Array(BEAM_PARTICLE_COUNT * 3);
    const base = new Float32Array(BEAM_PARTICLE_COUNT * 3);
    const scales = new Float32Array(BEAM_PARTICLE_COUNT);
    const phases = new Float32Array(BEAM_PARTICLE_COUNT);
    const speeds = new Float32Array(BEAM_PARTICLE_COUNT);

    for (let i = 0; i < BEAM_PARTICLE_COUNT; i++) {
      const h = rng();
      const radiusAtH = 0.22 + h * 1.18;
      const r = Math.sqrt(rng()) * radiusAtH;
      const theta = rng() * Math.PI * 2;

      const x = Math.cos(theta) * r;
      const y = 0.68 - h * 1.92;
      const z = Math.sin(theta) * r * 0.72;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;

      scales[i] = 0.45 + rng() * 0.95;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.24 + rng() * 0.42;
    }

    return { positions: pos, basePositions: base, scales, phases, speeds };
  }, []);

  const ambientData = useMemo(() => {
    const rng = createSeededRng(99114422);
    const pos = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
    const base = new Float32Array(AMBIENT_PARTICLE_COUNT * 3);
    const scales = new Float32Array(AMBIENT_PARTICLE_COUNT);
    const phases = new Float32Array(AMBIENT_PARTICLE_COUNT);
    const speeds = new Float32Array(AMBIENT_PARTICLE_COUNT);

    for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
      const x = (rng() - 0.5) * 6.8;
      const y = (rng() - 0.5) * 3.8;
      const z = -1.6 + rng() * 2.4;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;

      scales[i] = 0.35 + rng() * 0.65;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.14 + rng() * 0.22;
    }

    return { positions: pos, basePositions: base, scales, phases, speeds };
  }, []);

  const beamUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#FFE4B5") },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: 0 },
    }),
    []
  );

  const ambientUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#D49B4B") },
      uOpacity: { value: 0.04 },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uReducedMotion: { value: 0 },
    }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const isLit = isLampLitState(experienceState);
    const targetOpacity = isLit ? (reducedMotion ? 0.3 : 0.62) : 0;

    visibilityRef.current = THREE.MathUtils.damp(
      visibilityRef.current,
      targetOpacity,
      2.6,
      dt
    );

    const t = state.clock.elapsedTime;
    const dpr = Math.min(state.gl.getPixelRatio(), 2);

    if (beamMatRef.current) {
      beamMatRef.current.uniforms.uOpacity.value = visibilityRef.current;
      beamMatRef.current.uniforms.uTime.value = t;
      beamMatRef.current.uniforms.uPixelRatio.value = dpr;
      beamMatRef.current.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    }

    if (ambientMatRef.current) {
      ambientMatRef.current.uniforms.uOpacity.value =
        0.04 + visibilityRef.current * 0.22;
      ambientMatRef.current.uniforms.uTime.value = t;
      ambientMatRef.current.uniforms.uPixelRatio.value = dpr;
      ambientMatRef.current.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    }

    if (reducedMotion) return;

    if (beamPointsRef.current && visibilityRef.current > 0.01) {
      const posAttr = beamPointsRef.current.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;

      for (let i = 0; i < BEAM_PARTICLE_COUNT; i++) {
        const idx = i * 3;
        const phase = beamData.phases[i];
        const speed = beamData.speeds[i];

        posAttr.array[idx] =
          beamData.basePositions[idx] + Math.sin(t * speed + phase) * 0.08;
        posAttr.array[idx + 1] =
          beamData.basePositions[idx + 1] +
          Math.cos(t * speed * 0.72 + phase) * 0.055 +
          ((t * 0.016 * speed + phase) % 0.14) -
          0.07;
        posAttr.array[idx + 2] =
          beamData.basePositions[idx + 2] +
          Math.sin(t * speed * 0.8 + phase * 1.3) * 0.06;
      }
      posAttr.needsUpdate = true;
    }

    if (ambientPointsRef.current) {
      const ambAttr = ambientPointsRef.current.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;

      for (let i = 0; i < AMBIENT_PARTICLE_COUNT; i++) {
        const idx = i * 3;
        const phase = ambientData.phases[i];
        const speed = ambientData.speeds[i];

        ambAttr.array[idx] =
          ambientData.basePositions[idx] + Math.sin(t * speed + phase) * 0.14;
        ambAttr.array[idx + 1] =
          ambientData.basePositions[idx + 1] +
          Math.cos(t * speed * 0.65 + phase) * 0.1;
      }
      ambAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Floating dust motes illuminated inside the warm lamp beam */}
      <points
        ref={beamPointsRef}
        position={[lampX, lampY, 0.06]}
        renderOrder={3}
      >
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[beamData.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-aScale"
            args={[beamData.scales, 1]}
          />
          <bufferAttribute
            attach="attributes-aPhase"
            args={[beamData.phases, 1]}
          />
        </bufferGeometry>
        <shaderMaterial
          ref={beamMatRef}
          vertexShader={PARTICLE_VERTEX_SHADER}
          fragmentShader={PARTICLE_FRAGMENT_SHADER}
          uniforms={beamUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Subtle atmospheric background particles */}
      <points ref={ambientPointsRef} position={[0, 0, -0.4]} renderOrder={1}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[ambientData.positions, 3]}
          />
          <bufferAttribute
            attach="attributes-aScale"
            args={[ambientData.scales, 1]}
          />
          <bufferAttribute
            attach="attributes-aPhase"
            args={[ambientData.phases, 1]}
          />
        </bufferGeometry>
        <shaderMaterial
          ref={ambientMatRef}
          vertexShader={PARTICLE_VERTEX_SHADER}
          fragmentShader={PARTICLE_FRAGMENT_SHADER}
          uniforms={ambientUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
