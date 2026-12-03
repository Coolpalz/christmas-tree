import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

type Ornament = {
  type: number;
  color: string;
  target: THREE.Vector3;
  scattered: THREE.Vector3;
  current: THREE.Vector3;
  scale: number;
  phase: number;
  speed: number;
};

const COLORS = ['#f9c6de', '#9ad6ff', '#f8e2a9', '#d8c4fa', '#fff7e6', '#e6accb'];
const GOLD = '#efd5a1';

function Shape({ type, color }: { type: number; color: string }) {
  const satin = <meshPhysicalMaterial color={color} metalness={0.1} roughness={0.22} clearcoat={0.8} clearcoatRoughness={0.12} />;
  const metal = <meshStandardMaterial color={GOLD} metalness={0.74} roughness={0.2} emissive="#7e5532" emissiveIntensity={0.13} />;

  if (type === 0) return (
    // A hand-blown glass bauble with a champagne-gold neck and hook.
    <group>
      <mesh><sphereGeometry args={[0.46, 18, 16]} />{satin}</mesh>
      <mesh position={[0, 0.49, 0]}><cylinderGeometry args={[0.13, 0.19, 0.18, 12]} />{metal}</mesh>
      <mesh position={[0, 0.67, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.12, 0.033, 6, 20]} />{metal}
      </mesh>
      <mesh position={[-0.16, 0.2, 0.39]}>
        <sphereGeometry args={[0.075, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.55} toneMapped={false} />
      </mesh>
    </group>
  );
  if (type === 1) return (
    // Wrapped gift, two narrow satin ribbons and a central bow.
    <group>
      <mesh><boxGeometry args={[0.85, 0.78, 0.85]} />{satin}</mesh>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.13, 0.81, 0.89]} />{metal}
      </mesh>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.89, 0.81, 0.13]} />{metal}
      </mesh>
      <mesh position={[0, 0.43, 0]}>
        <sphereGeometry args={[0.12, 12, 12]} />{metal}
      </mesh>
      <mesh position={[-0.17, 0.49, 0]} rotation={[0, 0, 0.65]}>
        <torusGeometry args={[0.19, 0.065, 8, 16, Math.PI * 1.8]} />{metal}
      </mesh>
      <mesh position={[0.17, 0.49, 0]} rotation={[0, 0, -0.65]}>
        <torusGeometry args={[0.19, 0.065, 8, 16, Math.PI * 1.8]} />{metal}
      </mesh>
    </group>
  );
  if (type === 2) return (
    // Five-pointed hanging star, warm pearlescent gold.
    <group>
      <mesh rotation={[0, 0, -0.12]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color={color} metalness={0.48} roughness={0.17} emissive={color} emissiveIntensity={0.22} />
      </mesh>
      <mesh position={[0, 0.66, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.1, 0.029, 6, 14]} />{metal}
      </mesh>
    </group>
  );
  if (type === 3) return (
    // Little snowbell, using a spherical dome and gold rim.
    <group>
      <mesh position={[0, 0.03, 0]} scale={[1, 0.88, 1]}>
        <sphereGeometry args={[0.43, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.57]} />
        {satin}
      </mesh>
      <mesh position={[0, -0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.37, 0.06, 8, 24]} />{metal}
      </mesh>
      <mesh position={[0, -0.36, 0]}>
        <sphereGeometry args={[0.12, 10, 10]} />{metal}
      </mesh>
      <mesh position={[0, 0.48, 0]}>
        <sphereGeometry args={[0.1, 10, 10]} />{metal}
      </mesh>
    </group>
  );
  if (type === 4) return (
    // Icy snowflake, visible from both directions.
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation={[0, 0, i * Math.PI / 3]}>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.066, 0.53, 0.055]} />
            <meshStandardMaterial color={color} metalness={0.33} roughness={0.22} emissive={color} emissiveIntensity={0.19} />
          </mesh>
          <mesh position={[-0.115, 0.36, 0]} rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[0.045, 0.27, 0.045]} />{metal}
          </mesh>
          <mesh position={[0.115, 0.36, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.045, 0.27, 0.045]} />{metal}
          </mesh>
        </group>
      ))}
      <mesh><sphereGeometry args={[0.09, 12, 12]} />{metal}</mesh>
    </group>
  );
  return (
    // Tiny velvet bow, made from two folded ribbon loops.
    <group>
      <mesh position={[-0.24, 0.02, 0]} rotation={[0, 0, -0.52]}>
        <torusGeometry args={[0.22, 0.105, 8, 16, Math.PI * 1.9]} />{satin}
      </mesh>
      <mesh position={[0.24, 0.02, 0]} rotation={[0, 0, 0.52]}>
        <torusGeometry args={[0.22, 0.105, 8, 16, Math.PI * 1.9]} />{satin}
      </mesh>
      <mesh><sphereGeometry args={[0.12, 10, 10]} />{metal}</mesh>
      <mesh position={[-0.11, -0.32, 0]} rotation={[0, 0, -0.19]}><boxGeometry args={[0.16, 0.45, 0.055]} />{satin}</mesh>
      <mesh position={[0.11, -0.32, 0]} rotation={[0, 0, 0.19]}><boxGeometry args={[0.16, 0.45, 0.055]} />{satin}</mesh>
    </group>
  );
}

export function FairytaleOrnaments({ state, compact }: { state: 'FORMED' | 'CHAOS'; compact: boolean }) {
  const group = useRef<THREE.Group>(null);
  const items = useMemo<Ornament[]>(() => {
    const count = compact ? 76 : 138;
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      const y = -10.4 + t * 20.1;
      // Spiral distribution, with the decor on the outside of the foliage.
      const radius = (9.35 * (1 - t) + 0.35) * (0.93 + 0.11 * Math.sin(i * 2.4));
      const angle = i * 2.39996 + Math.sin(i * 1.7) * 0.22;
      return {
        type: i % 6,
        color: COLORS[(i * 7 + Math.floor(i / 9)) % COLORS.length],
        target: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
        scattered: new THREE.Vector3(Math.cos(angle) * (15 + (i % 8) * 1.7), y * 1.34, Math.sin(angle) * (15 + (i % 9) * 1.3)),
        current: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
        scale: (i % 7 === 0 ? 1.07 : 0.72) * (0.65 + (1 - t) * 0.5),
        phase: i * 0.83,
        speed: 0.6 + (i % 6) * 0.07
      };
    });
  }, [compact]);

  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 2.4);
    const time = clock.elapsedTime;
    group.current.children.forEach((child, i) => {
      const d = items[i];
      child.position.lerp(state === 'FORMED' ? d.target : d.scattered, k);
      child.rotation.y += delta * (state === 'FORMED' ? 0.13 : 0.36);
      child.rotation.z = Math.sin(time * d.speed + d.phase) * (state === 'FORMED' ? 0.065 : 0.22);
    });
  });
  return (
    <group ref={group}>
      {items.map((d, i) => (
        <group key={i} position={d.target} scale={d.scale}>
          <Shape type={d.type} color={d.color} />
        </group>
      ))}
    </group>
  );
}

export function FairytaleGarland({ state }: { state: 'FORMED' | 'CHAOS' }) {
  const ref = useRef<THREE.Group>(null);
  const spiral = useMemo(() => {
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < 380; i++) {
      const t = i / 379;
      const y = -10.65 + t * 21.2;
      const radius = 9.9 * (1 - t) + 0.20;
      const theta = t * Math.PI * 2 * 7.5;
      positions.push(new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(positions), 760, 0.042, 5, false);
  }, []);
  useFrame((_, delta) => {
    if (!ref.current) return;
    const target = state === 'FORMED' ? 1 : 0.001;
    const next = THREE.MathUtils.damp(ref.current.scale.x, target, 2.5, Math.min(delta, 0.05));
    ref.current.scale.setScalar(next);
  });
  return (
    <group ref={ref}>
      <mesh geometry={spiral}>
        <meshStandardMaterial color="#ffdcad" metalness={0.72} roughness={0.21} emissive="#e2a1b7" emissiveIntensity={0.21} />
      </mesh>
    </group>
  );
}
