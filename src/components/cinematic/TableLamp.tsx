"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { ExperienceState, LampPullMetrics } from "@/types";
import { isLampLitState } from "@/lib/animations/experienceMachine";

interface TableLampProps {
  experienceState: ExperienceState;
  pullMetricsRef: React.RefObject<LampPullMetrics>;
  reducedMotion: boolean;
  lampX: number;
  lampY: number;
  cordAnchorRef?: React.RefObject<HTMLDivElement | null>;
}

const CORD_SEGMENTS = 24;

export function TableLamp({
  experienceState,
  pullMetricsRef,
  reducedMotion,
  lampX,
  lampY,
  cordAnchorRef,
}: TableLampProps) {
  const lampGroupRef = useRef<THREE.Group>(null);
  const headAssemblyRef = useRef<THREE.Group>(null);
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const filamentMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const innerShadeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const fobMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cordInstancesRef = useRef<THREE.InstancedMesh>(null);
  const cordMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const fobGroupRef = useRef<THREE.Group>(null);

  const glowRef = useRef(0);
  const midSwayRef = useRef(0);
  const shadeTiltRef = useRef(0);

  const tempVec = useMemo(() => new THREE.Vector3(), []);
  const pointVec = useMemo(() => new THREE.Vector3(), []);
  const tangentVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const cordCurve = useMemo(
    () =>
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.38, 0),
        new THREE.Vector3(0, -0.76, 0)
      ),
    []
  );

  const { size, camera } = useThree();

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const isLit = isLampLitState(experienceState);
    const pullMetrics = pullMetricsRef.current;

    const targetGlow = isLit ? 1.0 : 0.0;
    glowRef.current = THREE.MathUtils.damp(
      glowRef.current,
      targetGlow,
      reducedMotion ? 16 : isLit ? 3.5 : 6.5,
      dt
    );

    const g = glowRef.current;
    // Faint warm pre-ignition on filament only when pulled past 65%
    const preWarm = !isLit ? Math.max(0, pullMetrics.pullProgress - 0.65) * 0.35 : 0;
    const totalGlow = Math.min(1, g + preWarm);

    if (bulbMatRef.current) {
      bulbMatRef.current.emissiveIntensity = totalGlow * 3.8;
    }
    if (filamentMatRef.current) {
      filamentMatRef.current.opacity = totalGlow * 0.96;
    }
    if (innerShadeMatRef.current) {
      innerShadeMatRef.current.emissiveIntensity = g * 0.98;
    }
    if (fobMatRef.current) {
      const hoverBoost =
        pullMetrics.isHovered || pullMetrics.isDragging ? 0.52 : 0.14;
      fobMatRef.current.emissiveIntensity =
        hoverBoost + pullMetrics.pullProgress * 0.75 + g * 0.2;
    }
    if (cordMatRef.current) {
      const cordActive =
        pullMetrics.isHovered || pullMetrics.isDragging ? 0.44 : 0.2;
      cordMatRef.current.emissiveIntensity = cordActive + g * 0.12;
    }

    // Smooth lamp positioning across dark -> illuminated auth reveal
    if (lampGroupRef.current) {
      lampGroupRef.current.position.x = THREE.MathUtils.damp(
        lampGroupRef.current.position.x,
        lampX,
        4.2,
        dt
      );
      lampGroupRef.current.position.y = THREE.MathUtils.damp(
        lampGroupRef.current.position.y,
        lampY,
        4.2,
        dt
      );
    }

    // Subtle mechanical shade tilt under cord tension (right-side pull)
    const targetTilt =
      !isLit && !reducedMotion
        ? -Math.min(0.032, pullMetrics.pullProgress * 0.024) +
          (pullMetrics.swayOffsetPx / 100) * 0.02
        : 0;
    shadeTiltRef.current = THREE.MathUtils.damp(
      shadeTiltRef.current,
      targetTilt,
      9,
      dt
    );
    if (headAssemblyRef.current) {
      headAssemblyRef.current.rotation.z = shadeTiltRef.current;
    }

    // Physical cord stretch & catenary pendulum bow (zero geometry allocations)
    const stretchUnits = (pullMetrics.pullOffsetPx / 100) * 0.64;
    const swayUnits = (pullMetrics.swayOffsetPx / 100) * 0.56;
    const idleSway =
      !pullMetrics.isDragging && !reducedMotion
        ? Math.sin(state.clock.elapsedTime * 1.1) * 0.007
        : 0;

    const endX = swayUnits + idleSway;
    const endY = -0.76 - stretchUnits;

    // Midpoint trails behind the handle for realistic rope whip & catenary curve
    midSwayRef.current = THREE.MathUtils.damp(
      midSwayRef.current,
      endX * 0.46,
      7.5,
      dt
    );

    cordCurve.v0.set(0, 0, 0);
    cordCurve.v1.set(midSwayRef.current, endY * 0.5, 0.012);
    cordCurve.v2.set(endX, endY, 0);

    if (cordInstancesRef.current) {
      const segLength = Math.max(0.032, Math.abs(endY) / CORD_SEGMENTS);
      for (let i = 0; i < CORD_SEGMENTS; i++) {
        const t = (i + 0.5) / CORD_SEGMENTS;
        cordCurve.getPoint(t, pointVec);
        cordCurve.getTangent(t, tangentVec);

        dummyObj.position.copy(pointVec);
        dummyObj.quaternion.setFromUnitVectors(upVec, tangentVec.normalize());
        dummyObj.scale.set(1, segLength * 24, 1);
        dummyObj.updateMatrix();
        cordInstancesRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      cordInstancesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (fobGroupRef.current) {
      fobGroupRef.current.position.set(endX, endY - 0.045, 0);
      fobGroupRef.current.rotation.z = Math.atan2(endX, Math.abs(endY)) * 0.72;
    }

    // Project pull weight position to DOM overlay for 60fps zero-rerender tracking
    if (fobGroupRef.current && cordAnchorRef?.current) {
      fobGroupRef.current.getWorldPosition(tempVec);
      tempVec.project(camera);
      const xPx = (tempVec.x * 0.5 + 0.5) * size.width;
      const yPx = (-tempVec.y * 0.5 + 0.5) * size.height;
      cordAnchorRef.current.style.left = `${xPx.toFixed(1)}px`;
      cordAnchorRef.current.style.top = `${yPx.toFixed(1)}px`;
    }
  });

  return (
    <group ref={lampGroupRef} position={[lampX, lampY, 0]}>
      {/* Dark Matte Slate Desk Surface with subtle satin reflection */}
      <mesh
        position={[0.25, -1.36, 0.1]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[18, 12]} />
        <meshStandardMaterial
          color="#0F0F13"
          roughness={0.42}
          metalness={0.24}
        />
      </mesh>

      {/* Subtle architectural desk mat */}
      <mesh position={[0.15, -1.352, 0.2]} receiveShadow>
        <boxGeometry args={[3.4, 0.016, 1.7]} />
        <meshStandardMaterial
          color="#15151B"
          roughness={0.72}
          metalness={0.12}
        />
      </mesh>

      {/* Minimalist Workspace Silhouettes (emerge when lamp turns ON) */}
      <group position={[-0.92, -1.26, 0.42]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.11, 0.095, 0.2, 24]} />
          <meshStandardMaterial color="#1A1A20" roughness={0.5} metalness={0.1} />
        </mesh>
        <mesh position={[0.11, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.05, 0.016, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#1A1A20" roughness={0.5} metalness={0.1} />
        </mesh>
      </group>

      <group position={[0.98, -1.33, 0.35]} rotation={[0, -0.24, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.032, 0.62]} />
          <meshStandardMaterial color="#1E1F26" roughness={0.36} metalness={0.74} />
        </mesh>
      </group>

      {/* === TABLE LAMP ASSEMBLY === */}
      {/* Heavy Matte Charcoal Weighted Base */}
      <mesh position={[0, -1.29, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.47, 0.12, 48]} />
        <meshStandardMaterial color="#16161C" roughness={0.62} metalness={0.35} />
      </mesh>

      {/* Brushed Brass Base Collar */}
      <mesh position={[0, -1.21, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 0.05, 36]} />
        <meshStandardMaterial color="#C99A4E" roughness={0.28} metalness={0.88} />
      </mesh>

      {/* Slender Brushed Brass Vertical Stem */}
      <mesh position={[0, -0.24, 0]} castShadow>
        <cylinderGeometry args={[0.034, 0.04, 1.94, 24]} />
        <meshStandardMaterial color="#C5964A" roughness={0.26} metalness={0.88} />
      </mesh>

      {/* Machined Dark Anodized Collar Joint */}
      <mesh position={[0, 0.68, 0]} castShadow>
        <cylinderGeometry args={[0.068, 0.056, 0.14, 28]} />
        <meshStandardMaterial color="#1A1A20" roughness={0.45} metalness={0.65} />
      </mesh>

      {/* Shade + Socket + Cord Head Assembly (subtly tilts under pull tension) */}
      <group ref={headAssemblyRef} position={[0, 0.68, 0]}>
        {/* Lamp Shade Top Cap (Brushed Brass Finial) */}
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.075, 0.08, 28]} />
          <meshStandardMaterial color="#D49B4B" roughness={0.25} metalness={0.9} />
        </mesh>

        {/* Outer Architectural Tapered Shade */}
        <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.78, 0.56, 56, 1, true]} />
          <meshStandardMaterial
            color="#131318"
            roughness={0.56}
            metalness={0.44}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Shade Top Disc */}
        <mesh position={[0, 0.465, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <circleGeometry args={[0.382, 48]} />
          <meshStandardMaterial color="#15151B" roughness={0.52} metalness={0.48} />
        </mesh>

        {/* Shade Lower Rim Brass Accent Ring */}
        <mesh position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.78, 0.011, 12, 64]} />
          <meshStandardMaterial color="#B98B42" roughness={0.3} metalness={0.86} />
        </mesh>

        {/* Inner Warm Champagne-Gold Reflector Liner */}
        <mesh position={[0, 0.186, 0]}>
          <cylinderGeometry args={[0.37, 0.768, 0.55, 56, 1, true]} />
          <meshStandardMaterial
            ref={innerShadeMatRef}
            color="#D49B4B"
            emissive="#F5A623"
            emissiveIntensity={0}
            roughness={0.35}
            metalness={0.62}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Warm Frosted / Amber Diffuser Bulb */}
        <mesh position={[0, -0.04, 0]}>
          <sphereGeometry args={[0.145, 32, 24]} />
          <meshStandardMaterial
            ref={bulbMatRef}
            color="#1E1B18"
            emissive="#FFD79A"
            emissiveIntensity={0}
            roughness={0.22}
            metalness={0.05}
          />
        </mesh>

        {/* Inner Glowing Tungsten Filament Core (completely dark when OFF) */}
        <mesh position={[0, -0.04, 0]}>
          <torusGeometry args={[0.045, 0.008, 10, 24]} />
          <meshBasicMaterial
            ref={filamentMatRef}
            color="#FFF7E6"
            transparent
            opacity={0}
          />
        </mesh>

        {/* === PHYSICAL BEADED PULL CORD ASSEMBLY === */}
        <group position={[0.25, -0.06, 0.14]}>
          {/* Brass pull-chain eyelet grommet */}
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.03, 16]} />
            <meshStandardMaterial color="#D49B4B" roughness={0.25} metalness={0.9} />
          </mesh>

          {/* Zero-allocation segmented beaded pull cord */}
          <instancedMesh
            ref={cordInstancesRef}
            args={[undefined, undefined, CORD_SEGMENTS]}
          >
            <capsuleGeometry args={[0.013, 0.022, 6, 10]} />
            <meshStandardMaterial
              ref={cordMatRef}
              color="#C89E59"
              emissive="#966C29"
              emissiveIntensity={0.2}
              roughness={0.38}
              metalness={0.68}
            />
          </instancedMesh>

          {/* Machined Knurled Brass Pull Fob Weight */}
          <group ref={fobGroupRef} position={[0, -0.805, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.032, 0.042, 0.11, 24]} />
              <meshStandardMaterial
                ref={fobMatRef}
                color="#D8A452"
                emissive="#F5A623"
                emissiveIntensity={0.14}
                roughness={0.22}
                metalness={0.9}
              />
            </mesh>
            <mesh position={[0, 0.058, 0]}>
              <sphereGeometry args={[0.022, 16, 12]} />
              <meshStandardMaterial color="#E5BA73" roughness={0.2} metalness={0.92} />
            </mesh>
            <mesh position={[0, -0.055, 0]}>
              <sphereGeometry args={[0.041, 16, 12]} />
              <meshStandardMaterial color="#C89342" roughness={0.26} metalness={0.9} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
