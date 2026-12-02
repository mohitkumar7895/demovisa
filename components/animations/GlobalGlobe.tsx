'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import * as THREE from 'three';

interface HubCoord {
  name: string;
  lat: number;
  lon: number;
}

const HUBS: HubCoord[] = [
  { name: 'London', lat: 51.5, lon: -0.12 },
  { name: 'New York', lat: 40.71, lon: -74.0 },
  { name: 'Toronto', lat: 43.65, lon: -79.38 },
  { name: 'Dubai', lat: 25.2, lon: 55.27 },
  { name: 'Mumbai', lat: 19.07, lon: 72.87 },
  { name: 'Singapore', lat: 1.35, lon: 103.82 },
  { name: 'Tokyo', lat: 35.67, lon: 139.65 },
  { name: 'Sydney', lat: -33.86, lon: 151.2 },
  { name: 'Berlin', lat: 52.52, lon: 13.4 },
];

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function buildArcPoints(a: HubCoord, b: HubCoord, radius: number): [number, number, number][] {
  const start = latLonToVec3(a.lat, a.lon, radius);
  const end = latLonToVec3(b.lat, b.lon, radius);
  const points: [number, number, number][] = [];
  const steps = 32;
  const dist = start.distanceTo(end);
  const peak = radius + dist * 0.28;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(start, end, t).normalize();
    const h = THREE.MathUtils.lerp(radius, peak, Math.sin(Math.PI * t));
    p.multiplyScalar(h);
    points.push([p.x, p.y, p.z]);
  }
  return points;
}

function GlobeScene({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const radius = 2.05;

  const hubPositions = useMemo(
    () => HUBS.map((h) => ({ ...h, pos: latLonToVec3(h.lat, h.lon, radius + 0.02) })),
    []
  );

  const routes = useMemo(
    () => [
      buildArcPoints(HUBS[4], HUBS[0], radius), // Mumbai -> London
      buildArcPoints(HUBS[4], HUBS[2], radius), // Mumbai -> Toronto
      buildArcPoints(HUBS[3], HUBS[1], radius), // Dubai -> New York
      buildArcPoints(HUBS[5], HUBS[7], radius), // Singapore -> Sydney
      buildArcPoints(HUBS[0], HUBS[8], radius), // London -> Berlin
      buildArcPoints(HUBS[5], HUBS[6], radius), // Singapore -> Tokyo
      buildArcPoints(HUBS[1], HUBS[2], radius), // NY -> Toronto
    ],
    []
  );

  useFrame((_, delta) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Core Midnight Navy Sphere */}
      <mesh>
        <sphereGeometry args={[radius, 48, 48]} />
        <meshStandardMaterial
          color="#0B1E38"
          roughness={0.65}
          metalness={0.25}
        />
      </mesh>

      {/* Wireframe Latitude/Longitude Grid */}
      <mesh>
        <sphereGeometry args={[radius + 0.008, 28, 20]} />
        <meshBasicMaterial color="#C9A86A" wireframe transparent opacity={0.18} />
      </mesh>

      {/* Atmospheric Gold Rim Ring */}
      <mesh rotation={[Math.PI / 2.2, 0.2, 0]}>
        <torusGeometry args={[radius + 0.24, 0.008, 12, 96]} />
        <meshBasicMaterial color="#C9A86A" transparent opacity={0.45} />
      </mesh>

      {/* Airport / Immigration Hub Markers */}
      {hubPositions.map((h) => (
        <mesh key={h.name} position={[h.pos.x, h.pos.y, h.pos.z]}>
          <sphereGeometry args={[0.042, 12, 12]} />
          <meshBasicMaterial color="#DFC48F" />
        </mesh>
      ))}

      {/* International Flight Arcs */}
      {routes.map((pts, idx) => (
        <Line
          key={idx}
          points={pts}
          color={idx % 2 === 0 ? '#C9A86A' : '#7FA8E0'}
          lineWidth={1.6}
          transparent
          opacity={0.78}
        />
      ))}
    </group>
  );
}

export function GlobalGlobe() {
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[340px] w-full sm:h-[420px] flex items-center justify-center rounded-full border border-gold/20 bg-royal/30">
        <div className="h-44 w-44 rounded-full border border-gold/40 animate-pulse bg-midnight/60" />
      </div>
    );
  }

  return (
    <div
      className="relative h-[340px] w-full sm:h-[440px] lg:h-[500px]"
      aria-label="Interactive 3D Global Immigration Globe"
    >
      <div className="pointer-events-none absolute inset-0 rounded-full bg-radial from-gold/15 via-transparent to-transparent blur-2xl" />
      <Canvas camera={{ position: [0, 0.6, 5.4], fov: 42 }} dpr={[1, 1.75]}>
        <ambientLight intensity={1.1} />
        <directionalLight position={[5, 4, 5]} intensity={1.6} color="#FFF3D6" />
        <pointLight position={[-4, -3, -4]} intensity={0.7} color="#5B8AD6" />
        <GlobeScene reducedMotion={reducedMotion} />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          rotateSpeed={0.55}
          autoRotate={!reducedMotion}
          autoRotateSpeed={0.35}
        />
      </Canvas>
    </div>
  );
}
