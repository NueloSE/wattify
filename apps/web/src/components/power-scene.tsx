"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const AMBER = "#F9AD26";
const CREAM = "#F6F1EB";

// The cable runs from the solar array over the pole into the house. Power flows along it; payments flow back,
// a little above it.
const CABLE_POINTS = [
  [-1.05, 0.95, -0.45],
  [-0.5, 1.75, 0.05],
  [0.1, 2.15, 0.5],
  [0.5, 1.7, 0.4],
  [0.86, 1.0, 0.25],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const CABLE = new THREE.CatmullRomCurve3(CABLE_POINTS);
const PAYMENT_PATH = new THREE.CatmullRomCurve3(CABLE_POINTS.map((p) => p.clone().add(new THREE.Vector3(0, 0.16, 0))).reverse());

const PULSES = 6;
const COINS = 3;
const FOV = 34;
const TARGET = new THREE.Vector3(0, 0.8, 0);
// From the island towards the camera: about 20° above it, a touch to the right.
const VIEW = new THREE.Vector3(0.03, 0.37, 1).normalize();
// What must stay in frame, in scene units: the island, the pole and the sun.
const FIT = { width: 6.8, height: 4.6 };

const damp = THREE.MathUtils.damp;

/** A small solar mini-grid: power runs to the house while it pays, and stops when it doesn't. */
function MiniGrid({ on, still }: { on: boolean; still: boolean }) {
  const level = useRef(on ? 1 : 0);
  const world = useRef<THREE.Group>(null);
  const lean = useRef(new THREE.Vector2());
  const windows = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2016", emissive: AMBER, emissiveIntensity: 0 }), []);
  const lamp = useRef<THREE.PointLight>(null);
  const pulses = useRef<THREE.Group>(null);
  const coins = useRef<THREE.Group>(null);
  // Without animation a frame is drawn only on request: draw the switch.
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [on, invalidate]);

  useFrame(({ clock, camera, pointer, size }, dt) => {
    const t = still ? 0 : clock.elapsedTime;
    level.current = still ? (on ? 1 : 0) : damp(level.current, on ? 1 : 0, 5, dt);
    const l = level.current;

    windows.emissiveIntensity = 0.04 + l * 2.4;
    lamp.current!.intensity = l * 3;
    pulses.current!.children.forEach((pulse, i) => {
      pulse.position.copy(CABLE.getPointAt((t * 0.22 + i / PULSES) % 1));
      pulse.scale.setScalar(l);
    });
    coins.current!.children.forEach((coin, i) => {
      coin.position.copy(PAYMENT_PATH.getPointAt((t * 0.18 + i / COINS) % 1));
      coin.rotation.y = t * 3;
      coin.scale.setScalar(l);
    });

    if (!still) {
      world.current!.rotation.y = -0.35 + Math.sin(t * 0.25) * 0.18;
      lean.current.set(damp(lean.current.x, pointer.x, 2.5, dt), damp(lean.current.y, pointer.y, 2.5, dt));
    }
    // Stand back just far enough to fit the island in whatever box the canvas has.
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const distance = Math.max(FIT.height / (2 * half), FIT.width / (2 * half * (size.width / size.height)));
    camera.position.copy(VIEW).multiplyScalar(distance).add(TARGET);
    camera.position.x += lean.current.x * distance * 0.06;
    camera.position.y += lean.current.y * distance * 0.04;
    camera.lookAt(TARGET);
  });

  return (
    <group ref={world} rotation-y={-0.35}>
      {/* the ground: one island of earth */}
      <mesh position-y={-0.201}>
        <cylinderGeometry args={[3, 2.85, 0.4, 64]} />
        <meshStandardMaterial color="#7A5F43" roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[3, 64]} />
        <meshStandardMaterial color="#D9C7A5" roughness={0.9} />
      </mesh>

      {/* solar array */}
      <group position={[-1.55, 0, -0.55]}>
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} position={[x, 0.3, 0.12]} castShadow>
            <boxGeometry args={[0.05, 0.6, 0.05]} />
            <meshStandardMaterial color="#8C8F96" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
        <group position-y={0.62} rotation-x={-0.55}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.3, 0.04, 0.95]} />
            <meshStandardMaterial color="#B9BEC6" metalness={0.7} roughness={0.35} />
          </mesh>
          {[-0.42, 0, 0.42].map((x) => (
            <mesh key={x} position={[x, 0.025, 0]}>
              <boxGeometry args={[0.38, 0.02, 0.86]} />
              <meshStandardMaterial color="#1E2A47" metalness={0.5} roughness={0.25} />
            </mesh>
          ))}
        </group>
      </group>

      {/* the pole that carries the cable */}
      <mesh position={[0.1, 1.08, 0.5]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 2.16, 12]} />
        <meshStandardMaterial color="#5A4632" roughness={0.9} />
      </mesh>
      <mesh position={[0.1, 2.12, 0.5]} castShadow>
        <boxGeometry args={[0.55, 0.05, 0.05]} />
        <meshStandardMaterial color="#5A4632" roughness={0.9} />
      </mesh>
      <mesh castShadow>
        <tubeGeometry args={[CABLE, 80, 0.02, 6, false]} />
        <meshStandardMaterial color="#2B211A" roughness={0.6} />
      </mesh>

      {/* the house */}
      <group position={[1.5, 0, 0.1]}>
        <mesh position-y={0.475} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.95, 1.1]} />
          <meshStandardMaterial color="#EFE4D2" roughness={0.85} />
        </mesh>
        <mesh position-y={1.24} rotation-y={Math.PI / 4} scale={[1, 1, 0.85]} castShadow>
          <coneGeometry args={[1.05, 0.6, 4]} />
          <meshStandardMaterial color="#4A3424" roughness={0.8} />
        </mesh>
        <mesh position={[-0.28, 0.27, 0.556]}>
          <boxGeometry args={[0.3, 0.52, 0.02]} />
          <meshStandardMaterial color="#211910" roughness={0.7} />
        </mesh>
        <mesh position={[0.25, 0.56, 0.556]} material={windows}>
          <boxGeometry args={[0.32, 0.26, 0.02]} />
        </mesh>
        <mesh position={[0.656, 0.56, 0]} rotation-y={Math.PI / 2} material={windows}>
          <boxGeometry args={[0.32, 0.26, 0.02]} />
        </mesh>
        <pointLight ref={lamp} position={[0.25, 0.6, 0.9]} color={AMBER} intensity={0} distance={2.4} decay={1.8} />
      </group>

      {/* power to the house */}
      <group ref={pulses}>
        {Array.from({ length: PULSES }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.075, 16, 16]} />
            <meshBasicMaterial color={AMBER} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* payments to the mini-grid */}
      <group ref={coins}>
        {Array.from({ length: COINS }, (_, i) => (
          <mesh key={i} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.1, 0.1, 0.026, 24]} />
            <meshStandardMaterial color={CREAM} emissive={CREAM} emissiveIntensity={0.5} metalness={0.3} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* the sun */}
      <mesh position={[-2.7, 2, -2.4]}>
        <sphereGeometry args={[0.32, 32, 32]} />
        <meshBasicMaterial color="#FFD27A" toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function PowerScene({ on, still, paused }: { on: boolean; still: boolean; paused: boolean }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      frameloop={paused ? "never" : still ? "demand" : "always"}
      camera={{ fov: FOV }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      fallback={null}
    >
      <hemisphereLight args={["#FFE9C7", "#2A2016", 0.9]} />
      <directionalLight
        position={[-4, 6, 3]}
        intensity={2.4}
        color="#FFF1DA"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <MiniGrid on={on} still={still} />
    </Canvas>
  );
}
