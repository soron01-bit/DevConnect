"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ExperienceState, LampPullMetrics } from "@/types";
import { isLampLitState } from "@/lib/animations/experienceMachine";

interface LampLightingProps {
  experienceState: ExperienceState;
  pullMetricsRef: React.RefObject<LampPullMetrics>;
  reducedMotion: boolean;
  lampX: number;
  lampY: number;
}

const CONE_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CONE_FRAGMENT_SHADER = `
  uniform float uIntensity;
  uniform float uPeakAlpha;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    float verticalFade = smoothstep(0.0, 0.78, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    float edgeFresnel = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float softEdge = pow(edgeFresnel, 2.1);
    float alpha = verticalFade * softEdge * uIntensity * uPeakAlpha;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const TABLE_POOL_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TABLE_POOL_FRAGMENT_SHADER = `
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r2 = dot(centered, centered);
    // Physically natural inverse-square warm core + soft ambient falloff
    float core = exp(-r2 * 6.5);
    float halo = exp(-r2 * 2.2);
    vec3 warmWhite = vec3(1.0, 0.93, 0.80);
    vec3 amber = vec3(0.95, 0.64, 0.16);
    vec3 col = mix(amber, warmWhite, core * 0.55);
    float alpha = (core * 0.24 + halo * 0.16) * uIntensity * smoothstep(1.0, 0.35, sqrt(r2));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function LampLighting({
  experienceState,
  pullMetricsRef,
  reducedMotion,
  lampX,
  lampY,
}: LampLightingProps) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const warmRimRef = useRef<THREE.DirectionalLight>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const bulbPointRef = useRef<THREE.PointLight>(null);
  const bouncePointRef = useRef<THREE.PointLight>(null);
  const innerConeMatRef = useRef<THREE.ShaderMaterial>(null);
  const outerConeMatRef = useRef<THREE.ShaderMaterial>(null);
  const tablePoolMatRef = useRef<THREE.ShaderMaterial>(null);
  const spotTarget = useMemo(() => new THREE.Object3D(), []);

  const flashRef = useRef(0);
  const prevLitRef = useRef(false);
  const bulbIntensityRef = useRef(0);
  const roomIntensityRef = useRef(0);

  const innerConeUniforms = useMemo(
    () => ({
      uIntensity: { value: 0 },
      uPeakAlpha: { value: 0.17 },
      uColor: { value: new THREE.Color("#FFE7BD") },
    }),
    []
  );

  const outerConeUniforms = useMemo(
    () => ({
      uIntensity: { value: 0 },
      uPeakAlpha: { value: 0.12 },
      uColor: { value: new THREE.Color("#F5A623") },
    }),
    []
  );

  const tablePoolUniforms = useMemo(
    () => ({
      uIntensity: { value: 0 },
    }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const isLit = isLampLitState(experienceState);

    if (isLit && !prevLitRef.current) {
      flashRef.current = reducedMotion ? 0 : 1.0;
    }
    prevLitRef.current = isLit;

    if (flashRef.current > 0.001) {
      flashRef.current = THREE.MathUtils.damp(flashRef.current, 0, 14, dt);
    } else {
      flashRef.current = 0;
    }

    const targetIntensity = isLit ? 1.0 : 0.0;
    bulbIntensityRef.current = THREE.MathUtils.damp(
      bulbIntensityRef.current,
      targetIntensity,
      reducedMotion ? 18 : isLit ? 4.8 : 6.0,
      dt
    );
    roomIntensityRef.current = THREE.MathUtils.damp(
      roomIntensityRef.current,
      targetIntensity,
      reducedMotion ? 18 : isLit ? 2.5 : 5.5,
      dt
    );

    const bulbLit = bulbIntensityRef.current;
    const roomLit = roomIntensityRef.current;
    const spark = flashRef.current;
    const pullProgress = pullMetricsRef.current.pullProgress;
    const preSpark = !isLit ? Math.max(0, pullProgress - 0.65) * 0.25 : 0;

    if (ambientRef.current) {
      ambientRef.current.intensity = 0.022 + roomLit * 0.28;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 0.48 + roomLit * 0.22;
    }

    if (warmRimRef.current) {
      warmRimRef.current.intensity = 0.2 + roomLit * 0.16;
    }

    if (spotLightRef.current) {
      spotTarget.position.set(lampX, lampY - 1.35, 0.15);
      spotTarget.updateMatrixWorld();
      spotLightRef.current.intensity = roomLit * 38 + spark * 15;
    }

    if (bulbPointRef.current) {
      bulbPointRef.current.intensity =
        bulbLit * 9.5 + spark * 7.5 + preSpark * 2.0;
    }

    if (bouncePointRef.current) {
      bouncePointRef.current.intensity = roomLit * 4.8 + spark * 1.8;
    }

    const conePower = roomLit + spark * 0.28;
    if (innerConeMatRef.current) {
      innerConeMatRef.current.uniforms.uIntensity.value = conePower;
    }
    if (outerConeMatRef.current) {
      outerConeMatRef.current.uniforms.uIntensity.value = conePower;
    }
    if (tablePoolMatRef.current) {
      tablePoolMatRef.current.uniforms.uIntensity.value = roomLit + spark * 0.22;
    }
  });

  return (
    <group>
      <ambientLight ref={ambientRef} intensity={0.022} color="#9BA4B5" />
      <directionalLight
        ref={rimLightRef}
        position={[-2.6, 3.6, -2.8]}
        intensity={0.48}
        color="#64748B"
      />
      <directionalLight
        ref={warmRimRef}
        position={[3.0, 2.2, -1.8]}
        intensity={0.2}
        color="#D49B4B"
      />

      <primitive object={spotTarget} />

      <spotLight
        ref={spotLightRef}
        position={[lampX, lampY + 0.88, 0.06]}
        target={spotTarget}
        angle={0.74}
        penumbra={0.9}
        decay={1.45}
        distance={11}
        intensity={0}
        color="#FFBE6B"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      />

      <pointLight
        ref={bulbPointRef}
        position={[lampX, lampY + 0.64, 0.06]}
        intensity={0}
        distance={5.5}
        decay={1.8}
        color="#FFF0D1"
      />

      <pointLight
        ref={bouncePointRef}
        position={[lampX + 0.12, lampY - 0.82, 0.45]}
        intensity={0}
        distance={6.5}
        decay={1.7}
        color="#E59838"
      />

      {/* Inner warm volumetric core beam */}
      <mesh position={[lampX, lampY - 0.14, 0.06]} renderOrder={2}>
        <coneGeometry args={[1.28, 2.38, 40, 1, true]} />
        <shaderMaterial
          ref={innerConeMatRef}
          vertexShader={CONE_VERTEX_SHADER}
          fragmentShader={CONE_FRAGMENT_SHADER}
          uniforms={innerConeUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Outer soft amber volumetric scatter halo */}
      <mesh position={[lampX, lampY - 0.16, 0.06]} renderOrder={2}>
        <coneGeometry args={[1.82, 2.42, 40, 1, true]} />
        <shaderMaterial
          ref={outerConeMatRef}
          vertexShader={CONE_VERTEX_SHADER}
          fragmentShader={CONE_FRAGMENT_SHADER}
          uniforms={outerConeUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Realistic radial table light falloff & warm surface sheen */}
      <mesh
        position={[lampX, lampY - 1.342, 0.12]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[4.4, 3.6]} />
        <shaderMaterial
          ref={tablePoolMatRef}
          vertexShader={TABLE_POOL_VERTEX_SHADER}
          fragmentShader={TABLE_POOL_FRAGMENT_SHADER}
          uniforms={tablePoolUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
