import { useState, useMemo, useRef, useEffect, useCallback, Suspense, type ChangeEvent } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import {
  OrbitControls,
  Environment,
  PerspectiveCamera,
  shaderMaterial,
  Float,
  Stars,
  Sparkles,
  useTexture
} from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { MathUtils } from 'three';
import * as random from 'maath/random';
import { GestureRecognizer, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";

// --- 动态生成照片列表 (top.jpg + 1.jpg 到 31.jpg) ---
const TOTAL_NUMBERED_PHOTOS = 31;
// 修改：将 top.jpg 加入到数组开头
const bodyPhotoPaths = [
  `${import.meta.env.BASE_URL}photos/top.jpg`,
  ...Array.from({ length: TOTAL_NUMBERED_PHOTOS }, (_, i) => `${import.meta.env.BASE_URL}photos/${i + 1}.jpg`)
];

// Width and touch capabilities are both relevant: landscape phones also need the lighter scene.
const IS_COMPACT_DEVICE = typeof window !== 'undefined' && (
  window.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)').matches
);
const IS_REDUCED_MOTION = typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- 视觉配置：棉花糖粉 × 冰晶蓝 ---
const CONFIG = {
  colors: {
    emerald: '#FF91C8',
    gold: '#B7E8FF',
    silver: '#E0F1FF',
    red: '#FF85C7',
    green: '#8BCDF8',
    white: '#FFFFFF',
    warmLight: '#FFB8DE',
    lights: ['#FF84C5', '#77CAFF', '#FFE7F5', '#B1E8FF', '#DCC5FF'],
    borders: ['#FFF4FB', '#FFD1E9', '#E5F4FF', '#BDE8FF', '#E8D9FF'],
    giftColors: ['#F89BCB', '#A3DFFF', '#E8CAFF', '#FCE1F5'],
    candyColors: ['#FFA0D1', '#E2F5FF']
  },
  counts: {
    foliage: IS_COMPACT_DEVICE ? 8500 : 15000,
    ornaments: IS_COMPACT_DEVICE ? 62 : 140,
    elements: IS_COMPACT_DEVICE ? 72 : 170,
    lights: IS_COMPACT_DEVICE ? 220 : 420
  },
  tree: { height: 22, radius: 9 }, // 树体尺寸
  photos: {
    // top 属性不再需要，因为已经移入 body
    body: bodyPhotoPaths
  }
};

// --- Shader Material (Foliage) ---
const FoliageMaterial = shaderMaterial(
  { uTime: 0, uColor: new THREE.Color(CONFIG.colors.emerald), uProgress: 0 },
  `uniform float uTime; uniform float uProgress; attribute vec3 aTargetPos; attribute float aRandom;
  varying vec2 vUv; varying float vMix; varying float vHeight;
  float cubicInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 0.5 * pow(2.0 * t - 2.0, 3.0) + 1.0; }
  void main() {
    vUv = uv;
    vec3 noise = vec3(sin(uTime * 1.5 + position.x), cos(uTime + position.y), sin(uTime * 1.5 + position.z)) * 0.15;
    float t = cubicInOut(uProgress);
    vec3 finalPos = mix(position, aTargetPos + noise, t);
    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_PointSize = (60.0 * (1.0 + aRandom)) / -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
    vMix = t;
    vHeight = clamp((aTargetPos.y + 11.0) / 22.0, 0.0, 1.0);
  }`,
  `uniform vec3 uColor; varying float vMix; varying float vHeight;
  void main() {
    float r = distance(gl_PointCoord, vec2(0.5)); if (r > 0.5) discard;
    vec3 icyBlue = vec3(0.43, 0.79, 1.0);
    float shimmer = 0.22 + 0.31 * (0.5 + 0.5 * sin(vHeight * 19.0));
    vec3 tintedColor = mix(uColor, icyBlue, shimmer);
    vec3 finalColor = mix(tintedColor * 0.35, tintedColor * 1.4, vMix);
    gl_FragColor = vec4(finalColor, 1.0);
  }`
);
extend({ FoliageMaterial });

// --- Helper: Tree Shape ---
const getTreePosition = () => {
  const h = CONFIG.tree.height; const rBase = CONFIG.tree.radius;
  const y = (Math.random() * h) - (h / 2); const normalizedY = (y + (h/2)) / h;
  const currentRadius = rBase * (1 - normalizedY); const theta = Math.random() * Math.PI * 2;
  const r = Math.random() * currentRadius;
  return [r * Math.cos(theta), y, r * Math.sin(theta)];
};

// --- Component: Foliage ---
const Foliage = ({ state }: { state: 'CHAOS' | 'FORMED' }) => {
  const materialRef = useRef<any>(null);
  const { positions, targetPositions, randoms } = useMemo(() => {
    const count = CONFIG.counts.foliage;
    const positions = new Float32Array(count * 3); const targetPositions = new Float32Array(count * 3); const randoms = new Float32Array(count);
    const spherePoints = random.inSphere(new Float32Array(count * 3), { radius: 25 }) as Float32Array;
    for (let i = 0; i < count; i++) {
      positions[i*3] = spherePoints[i*3]; positions[i*3+1] = spherePoints[i*3+1]; positions[i*3+2] = spherePoints[i*3+2];
      const [tx, ty, tz] = getTreePosition();
      targetPositions[i*3] = tx; targetPositions[i*3+1] = ty; targetPositions[i*3+2] = tz;
      randoms[i] = Math.random();
    }
    return { positions, targetPositions, randoms };
  }, []);
  useFrame((rootState, delta) => {
    if (materialRef.current) {
      materialRef.current.uTime = rootState.clock.elapsedTime;
      const targetProgress = state === 'FORMED' ? 1 : 0;
      materialRef.current.uProgress = MathUtils.damp(materialRef.current.uProgress, targetProgress, 1.5, delta);
    }
  });
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aTargetPos" args={[targetPositions, 3]} />
        <bufferAttribute attach="attributes-aRandom" args={[randoms, 1]} />
      </bufferGeometry>
      {/* @ts-ignore */}
      <foliageMaterial ref={materialRef} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
};

// --- Component: Photo Ornaments (Double-Sided Polaroid) ---
const PhotoOrnaments = ({ state, photoPaths, onSelect }: { state: 'CHAOS' | 'FORMED'; photoPaths: string[]; onSelect: (index: number, position: THREE.Vector3) => void }) => {
  const textures = useTexture(photoPaths);
  // The photos are uploaded locally. Preserve their sRGB color and prevent
  // decorative scene exposure / bloom from washing out skin and white clothing.
  useEffect(() => {
    textures.forEach(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
    });
  }, [textures]);
  const count = CONFIG.counts.ornaments;
  const groupRef = useRef<THREE.Group>(null);

  const borderGeometry = useMemo(() => new THREE.PlaneGeometry(1.2, 1.5), []);
  const photoGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  const data = useMemo(() => {
    return new Array(count).fill(0).map((_, i) => {
      const chaosPos = new THREE.Vector3((Math.random()-0.5)*70, (Math.random()-0.5)*70, (Math.random()-0.5)*70);
      const h = CONFIG.tree.height; const y = (Math.random() * h) - (h / 2);
      const rBase = CONFIG.tree.radius;
      const currentRadius = (rBase * (1 - (y + (h/2)) / h)) + 0.5;
      const theta = Math.random() * Math.PI * 2;
      const targetPos = new THREE.Vector3(currentRadius * Math.cos(theta), y, currentRadius * Math.sin(theta));

      const isBig = Math.random() < 0.2;
      const baseScale = isBig ? 2.2 : 0.8 + Math.random() * 0.6;
      const weight = 0.8 + Math.random() * 1.2;
      const borderColor = CONFIG.colors.borders[Math.floor(Math.random() * CONFIG.colors.borders.length)];

      const rotationSpeed = {
        x: (Math.random() - 0.5) * 1.0,
        y: (Math.random() - 0.5) * 1.0,
        z: (Math.random() - 0.5) * 1.0
      };
      const chaosRotation = new THREE.Euler(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);

      return {
        chaosPos, targetPos, scale: baseScale, weight,
        textureIndex: i % textures.length,
        borderColor,
        currentPos: chaosPos.clone(),
        chaosRotation,
        rotationSpeed,
        wobbleOffset: Math.random() * 10,
        wobbleSpeed: 0.5 + Math.random() * 0.5
      };
    });
  }, [textures, count]);

  useFrame((stateObj, delta) => {
    if (!groupRef.current) return;
    const isFormed = state === 'FORMED';
    const time = stateObj.clock.elapsedTime;

    groupRef.current.children.forEach((group, i) => {
      const objData = data[i];
      const target = isFormed ? objData.targetPos : objData.chaosPos;

      objData.currentPos.lerp(target, delta * (isFormed ? 0.8 * objData.weight : 0.5));
      group.position.copy(objData.currentPos);

      if (isFormed) {
         const targetLookPos = new THREE.Vector3(group.position.x * 2, group.position.y + 0.5, group.position.z * 2);
         group.lookAt(targetLookPos);

         const wobbleX = Math.sin(time * objData.wobbleSpeed + objData.wobbleOffset) * 0.05;
         const wobbleZ = Math.cos(time * objData.wobbleSpeed * 0.8 + objData.wobbleOffset) * 0.05;
         group.rotation.x += wobbleX;
         group.rotation.z += wobbleZ;

      } else {
         group.rotation.x += delta * objData.rotationSpeed.x;
         group.rotation.y += delta * objData.rotationSpeed.y;
         group.rotation.z += delta * objData.rotationSpeed.z;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((obj, i) => (
        <group key={i} scale={[obj.scale, obj.scale, obj.scale]} rotation={state === 'CHAOS' ? obj.chaosRotation : [0,0,0]}
          onClick={(event) => {
            event.stopPropagation();
            const hitPosition = new THREE.Vector3();
            event.object.getWorldPosition(hitPosition);
            onSelect(obj.textureIndex, hitPosition);
          }}>
          {/* 正面 */}
          <group position={[0, 0, 0.015]}>
            <mesh geometry={photoGeometry}>
              <meshBasicMaterial
                map={textures[obj.textureIndex]}
                color="#DADADA"
                toneMapped={false}
                side={THREE.FrontSide}
              />
            </mesh>
            <mesh geometry={borderGeometry} position={[0, -0.15, -0.01]}>
              <meshStandardMaterial color={obj.borderColor} roughness={0.9} metalness={0} side={THREE.FrontSide} />
            </mesh>
          </group>
          {/* 背面 */}
          <group position={[0, 0, -0.015]} rotation={[0, Math.PI, 0]}>
            <mesh geometry={photoGeometry}>
              <meshBasicMaterial
                map={textures[obj.textureIndex]}
                color="#DADADA"
                toneMapped={false}
                side={THREE.FrontSide}
              />
            </mesh>
            <mesh geometry={borderGeometry} position={[0, -0.15, -0.01]}>
              <meshStandardMaterial color={obj.borderColor} roughness={0.9} metalness={0} side={THREE.FrontSide} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
};

// --- Component: Christmas Elements ---
const ChristmasElements = ({ state }: { state: 'CHAOS' | 'FORMED' }) => {
  const count = CONFIG.counts.elements;
  const groupRef = useRef<THREE.Group>(null);

  const boxGeometry = useMemo(() => new THREE.BoxGeometry(0.8, 0.8, 0.8), []);
  const sphereGeometry = useMemo(() => new THREE.SphereGeometry(0.5, 16, 16), []);
  const caneGeometry = useMemo(() => new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), []);

  const data = useMemo(() => {
    return new Array(count).fill(0).map(() => {
      const chaosPos = new THREE.Vector3((Math.random()-0.5)*60, (Math.random()-0.5)*60, (Math.random()-0.5)*60);
      const h = CONFIG.tree.height;
      const y = (Math.random() * h) - (h / 2);
      const rBase = CONFIG.tree.radius;
      const currentRadius = (rBase * (1 - (y + (h/2)) / h)) * 0.95;
      const theta = Math.random() * Math.PI * 2;

      const targetPos = new THREE.Vector3(currentRadius * Math.cos(theta), y, currentRadius * Math.sin(theta));

      const type = Math.floor(Math.random() * 3);
      let color; let scale = 1;
      if (type === 0) { color = CONFIG.colors.giftColors[Math.floor(Math.random() * CONFIG.colors.giftColors.length)]; scale = 0.8 + Math.random() * 0.4; }
      else if (type === 1) { color = CONFIG.colors.giftColors[Math.floor(Math.random() * CONFIG.colors.giftColors.length)]; scale = 0.6 + Math.random() * 0.4; }
      else { color = Math.random() > 0.5 ? CONFIG.colors.red : CONFIG.colors.white; scale = 0.7 + Math.random() * 0.3; }

      const rotationSpeed = { x: (Math.random()-0.5)*2.0, y: (Math.random()-0.5)*2.0, z: (Math.random()-0.5)*2.0 };
      return { type, chaosPos, targetPos, color, scale, currentPos: chaosPos.clone(), chaosRotation: new THREE.Euler(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI), rotationSpeed };
    });
  }, [boxGeometry, sphereGeometry, caneGeometry]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const isFormed = state === 'FORMED';
    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const objData = data[i];
      const target = isFormed ? objData.targetPos : objData.chaosPos;
      objData.currentPos.lerp(target, delta * 1.5);
      mesh.position.copy(objData.currentPos);
      mesh.rotation.x += delta * objData.rotationSpeed.x; mesh.rotation.y += delta * objData.rotationSpeed.y; mesh.rotation.z += delta * objData.rotationSpeed.z;
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((obj, i) => {
        let geometry; if (obj.type === 0) geometry = boxGeometry; else if (obj.type === 1) geometry = sphereGeometry; else geometry = caneGeometry;
        return ( <mesh key={i} scale={[obj.scale, obj.scale, obj.scale]} geometry={geometry} rotation={obj.chaosRotation}>
          <meshStandardMaterial color={obj.color} roughness={0.3} metalness={0.4} emissive={obj.color} emissiveIntensity={0.2} />
        </mesh> )})}
    </group>
  );
};

// --- Component: Fairy Lights ---
const FairyLights = ({ state }: { state: 'CHAOS' | 'FORMED' }) => {
  const count = CONFIG.counts.lights;
  const groupRef = useRef<THREE.Group>(null);
  const geometry = useMemo(() => new THREE.SphereGeometry(0.8, 8, 8), []);

  const data = useMemo(() => {
    return new Array(count).fill(0).map(() => {
      const chaosPos = new THREE.Vector3((Math.random()-0.5)*60, (Math.random()-0.5)*60, (Math.random()-0.5)*60);
      const h = CONFIG.tree.height; const y = (Math.random() * h) - (h / 2); const rBase = CONFIG.tree.radius;
      const currentRadius = (rBase * (1 - (y + (h/2)) / h)) + 0.3; const theta = Math.random() * Math.PI * 2;
      const targetPos = new THREE.Vector3(currentRadius * Math.cos(theta), y, currentRadius * Math.sin(theta));
      const color = CONFIG.colors.lights[Math.floor(Math.random() * CONFIG.colors.lights.length)];
      const speed = 2 + Math.random() * 3;
      return { chaosPos, targetPos, color, speed, currentPos: chaosPos.clone(), timeOffset: Math.random() * 100 };
    });
  }, []);

  useFrame((stateObj, delta) => {
    if (!groupRef.current) return;
    const isFormed = state === 'FORMED';
    const time = stateObj.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const objData = data[i];
      const target = isFormed ? objData.targetPos : objData.chaosPos;
      objData.currentPos.lerp(target, delta * 2.0);
      const mesh = child as THREE.Mesh;
      mesh.position.copy(objData.currentPos);
      const intensity = (Math.sin(time * objData.speed + objData.timeOffset) + 1) / 2;
      if (mesh.material) { (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = isFormed ? 3 + intensity * 4 : 0; }
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((obj, i) => ( <mesh key={i} scale={[0.15, 0.15, 0.15]} geometry={geometry}>
          <meshStandardMaterial color={obj.color} emissive={obj.color} emissiveIntensity={0} toneMapped={false} />
        </mesh> ))}
    </group>
  );
};

// --- Component: Top Star (No Photo, Pure Gold 3D Star) ---
const TopStar = ({ state }: { state: 'CHAOS' | 'FORMED' }) => {
  const groupRef = useRef<THREE.Group>(null);

  const starShape = useMemo(() => {
    const shape = new THREE.Shape();
    const outerRadius = 1.3; const innerRadius = 0.7; const points = 5;
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      i === 0 ? shape.moveTo(radius*Math.cos(angle), radius*Math.sin(angle)) : shape.lineTo(radius*Math.cos(angle), radius*Math.sin(angle));
    }
    shape.closePath();
    return shape;
  }, []);

  const starGeometry = useMemo(() => {
    return new THREE.ExtrudeGeometry(starShape, {
      depth: 0.4, // 增加一点厚度
      bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 3,
    });
  }, [starShape]);

  // 纯金材质
  const goldMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: CONFIG.colors.gold,
    emissive: CONFIG.colors.gold,
    emissiveIntensity: 1.5, // 适中亮度，既发光又有质感
    roughness: 0.1,
    metalness: 1.0,
  }), []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.5;
      const targetScale = state === 'FORMED' ? 1 : 0;
      groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 3);
    }
  });

  return (
    <group ref={groupRef} position={[0, CONFIG.tree.height / 2 + 1.8, 0]}>
      <Float speed={2} rotationIntensity={0.2} floatIntensity={0.2}>
        <mesh geometry={starGeometry} material={goldMaterial} />
      </Float>
    </group>
  );
};

// --- Main Scene Experience: particle tree + cinematic photo flight ---
type SceneMode = 'CHAOS' | 'FORMED';
type SelectedPhoto = { index: number; position: THREE.Vector3 } | null;

const Experience = ({
  sceneState, rotationSpeed, photoPaths, onSelectPhoto, focusPosition
}: {
  sceneState: SceneMode;
  rotationSpeed: number;
  photoPaths: string[];
  onSelectPhoto: (index: number, position: THREE.Vector3) => void;
  focusPosition: THREE.Vector3 | null;
}) => {
  const controlsRef = useRef<any>(null);
  const returningRef = useRef(false);
  const previouslyFocusedRef = useRef(false);
  const homePosition = useMemo(() => new THREE.Vector3(0, 8, 60), []);
  const centerPosition = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useEffect(() => {
    if (focusPosition) {
      previouslyFocusedRef.current = true;
      returningRef.current = false;
    } else if (previouslyFocusedRef.current) {
      previouslyFocusedRef.current = false;
      returningRef.current = true;
    }
  }, [focusPosition]);

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const smooth = 1 - Math.exp(-2.6 * Math.min(delta, 0.05));

    if (focusPosition) {
      controls.enabled = false;
      const outward = new THREE.Vector3(focusPosition.x, 0, focusPosition.z);
      if (outward.lengthSq() < 0.04) outward.set(0, 0, 1);
      outward.normalize();
      const destination = focusPosition.clone().addScaledVector(outward, 7.4);
      destination.y += 0.7;
      camera.position.lerp(destination, smooth);
      controls.target.lerp(focusPosition, smooth);
      controls.update();
    } else if (returningRef.current) {
      controls.enabled = false;
      camera.position.lerp(homePosition, smooth);
      controls.target.lerp(centerPosition, smooth);
      controls.update();
      if (camera.position.distanceTo(homePosition) < 0.15 && controls.target.length() < 0.15) {
        returningRef.current = false;
        controls.enabled = true;
      }
    } else {
      controls.enabled = true;
      if (rotationSpeed !== 0) {
        controls.setAzimuthalAngle(controls.getAzimuthalAngle() + rotationSpeed);
        controls.update();
      }
    }
  });

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 8, 60]} fov={45} />
      <OrbitControls
        ref={controlsRef}
        enableRotate={!focusPosition}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        enablePan={false}
        enableZoom={!focusPosition}
        minDistance={2}
        maxDistance={120}
        enableDamping
        autoRotate={!IS_REDUCED_MOTION && rotationSpeed === 0 && sceneState === 'FORMED' && !focusPosition}
        autoRotateSpeed={0.24}
        maxPolarAngle={Math.PI / 1.7}
      />

      <color attach="background" args={['#0B1633']} />
      <Stars radius={120} depth={70} count={IS_COMPACT_DEVICE ? 1700 : 4700} factor={4} saturation={0} fade speed={0.8} />
      <Environment preset="night" background={false} />

      <ambientLight intensity={0.52} color="#739FDC" />
      <pointLight position={[30, 25, 35]} intensity={105} color="#FFA5D7" />
      <pointLight position={[-30, 10, -30]} intensity={88} color="#6CCBFF" />
      <pointLight position={[0, -20, 10]} intensity={35} color="#ECF6FF" />

      <group position={[0, -6, 0]}>
        <Foliage state={sceneState} />
        <Suspense fallback={null}>
          <PhotoOrnaments state={sceneState} photoPaths={photoPaths} onSelect={onSelectPhoto} />
          <ChristmasElements state={sceneState} />
          <FairyLights state={sceneState} />
          <TopStar state={sceneState} />
        </Suspense>
        <Sparkles count={IS_COMPACT_DEVICE ? 260 : 570} scale={50} size={7} speed={0.35} opacity={0.46} color={CONFIG.colors.silver} />
        <Sparkles count={IS_COMPACT_DEVICE ? 110 : 260} scale={35} size={5} speed={0.26} opacity={0.6} color="#78D2FF" />
      </group>

      <EffectComposer multisampling={IS_COMPACT_DEVICE ? 0 : 4}>
        <Bloom luminanceThreshold={0.86} luminanceSmoothing={0.12} intensity={IS_COMPACT_DEVICE ? 0.72 : 0.98} radius={0.55} mipmapBlur />
        <Vignette eskil={false} offset={0.18} darkness={0.92} />
      </EffectComposer>
    </>
  );
};

// --- Gesture Controller ---
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const GestureController = ({ onGesture, onMove, onStatus, debugMode }: any) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let gestureRecognizer: GestureRecognizer | null = null;
    let requestRef = 0;
    let cameraStream: MediaStream | null = null;
    let cancelled = false;
    let lastInference = 0;
    const minInferenceInterval = IS_COMPACT_DEVICE ? 72 : 40;

    const setup = async () => {
      onStatus("DOWNLOADING AI...");
      try {
        const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm");
        const modelAssetPath = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
        const options = (delegate: 'GPU' | 'CPU') => ({
          baseOptions: { modelAssetPath, delegate },
          runningMode: "VIDEO" as const,
          numHands: 1
        });
        // Some mobile browsers do not support the GPU delegate.
        try {
          gestureRecognizer = await GestureRecognizer.createFromOptions(vision, options('GPU'));
        } catch {
          gestureRecognizer = await GestureRecognizer.createFromOptions(vision, options('CPU'));
        }
        if (cancelled) { gestureRecognizer.close(); return; }
        onStatus("REQUESTING CAMERA...");
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false
          });
          cameraStream = stream;
          if (cancelled) { stream.getTracks().forEach(track => track.stop()); return; }
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
            if (cancelled) return;
            onStatus("AI READY: SHOW HAND");
            predictWebcam();
          }
        } else {
            onStatus("ERROR: CAMERA PERMISSION DENIED");
        }
      } catch (err: any) {
        onStatus(`ERROR: ${err.message || 'MODEL FAILED'}`);
      }
    };

    const predictWebcam = () => {
      if (gestureRecognizer && videoRef.current && canvasRef.current) {
        const now = performance.now();
        if (videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
            videoRef.current.videoWidth > 0 && now - lastInference >= minInferenceInterval) {
            lastInference = now;
            const results = gestureRecognizer.recognizeForVideo(videoRef.current, now);
            const ctx = canvasRef.current.getContext("2d");
            if (ctx && debugMode) {
                ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                canvasRef.current.width = videoRef.current.videoWidth; canvasRef.current.height = videoRef.current.videoHeight;
                if (results.landmarks) for (const landmarks of results.landmarks) {
                        const drawingUtils = new DrawingUtils(ctx);
                        drawingUtils.drawConnectors(landmarks, GestureRecognizer.HAND_CONNECTIONS, { color: "#FFD700", lineWidth: 2 });
                        drawingUtils.drawLandmarks(landmarks, { color: "#FF0000", lineWidth: 1 });
                }
            } else if (ctx && !debugMode) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

            if (results.gestures.length > 0) {
              const name = results.gestures[0][0].categoryName; const score = results.gestures[0][0].score;
              if (score > 0.4) {
                 if (name === "Open_Palm") onGesture("CHAOS"); if (name === "Closed_Fist") onGesture("FORMED");
                 if (debugMode) onStatus(`DETECTED: ${name}`);
              }
              if (results.landmarks.length > 0) {
                const speed = (0.5 - results.landmarks[0][0].x) * 0.15;
                onMove(Math.abs(speed) > 0.01 ? speed : 0);
              }
            } else { onMove(0); if (debugMode) onStatus("AI READY: NO HAND"); }
        }
        requestRef = requestAnimationFrame(predictWebcam);
      }
    };
    setup();
    return () => {
      cancelled = true;
      cancelAnimationFrame(requestRef);
      cameraStream?.getTracks().forEach(track => track.stop());
      gestureRecognizer?.close();
    };
  }, [onGesture, onMove, onStatus, debugMode]);

  return (
    <>
      <video ref={videoRef} style={{ opacity: debugMode ? 0.6 : 0, position: 'fixed', top: 0, right: 0, width: debugMode ? '320px' : '1px', zIndex: debugMode ? 100 : -1, pointerEvents: 'none', transform: 'scaleX(-1)' }} playsInline muted autoPlay />
      <canvas ref={canvasRef} style={{ position: 'fixed', top: 0, right: 0, width: debugMode ? '320px' : '1px', height: debugMode ? 'auto' : '1px', zIndex: debugMode ? 101 : -1, pointerEvents: 'none', transform: 'scaleX(-1)' }} />
    </>
  );
};

// --- App entry: dreamy memory gallery, local photo/music import, opt-in gestures ---
const MAX_PERSONAL_PHOTOS = 24;

async function preparePhoto(file: File): Promise<string> {
  if (typeof createImageBitmap !== 'function') return URL.createObjectURL(file);
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d');
    if (!context) return URL.createObjectURL(file);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    return URL.createObjectURL(jpg || file);
  } finally {
    bitmap.close();
  }
}

export default function GrandTreeApp() {
  const [sceneState, setSceneState] = useState<SceneMode>('FORMED');
  // MediaPipe callbacks must be stable: otherwise status changes remount the camera.
  const onGesture = useCallback((mode: SceneMode) => setSceneState(mode), []);
  const onMove = useCallback((speed: number) => setRotationSpeed(speed), []);
  const onStatus = useCallback((status: string) => setAiStatus(status), []);
  const [rotationSpeed, setRotationSpeed] = useState(0);
  const [aiStatus, setAiStatus] = useState('手势尚未开启');
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [photoPaths, setPhotoPaths] = useState<string[]>(bodyPhotoPaths);
  const [selectedPhoto, setSelectedPhoto] = useState<SelectedPhoto>(null);
  const [showMemory, setShowMemory] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState('');
  const [musicPlaying, setMusicPlaying] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const photoUrlsRef = useRef<string[]>([]);
  const musicUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      photoUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
      if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedPhoto) {
      setShowMemory(false);
      return;
    }
    setShowMemory(false);
    const timeout = window.setTimeout(() => setShowMemory(true), IS_REDUCED_MOTION ? 0 : 920);
    return () => window.clearTimeout(timeout);
  }, [selectedPhoto]);

  useEffect(() => {
    if (!musicUrl || !audioRef.current) return;
    audioRef.current.volume = 0.45;
    audioRef.current.play()
      .then(() => setMusicPlaying(true))
      .catch(() => setMusicPlaying(false));
  }, [musicUrl]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const onSelectPhoto = (index: number, position: THREE.Vector3) => {
    setSceneState('FORMED');
    setSelectedPhoto({ index, position: position.clone() });
  };

  const onUploadPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const photos = Array.from(input.files || [])
      .filter(file => file.type.startsWith('image/'))
      .slice(0, MAX_PERSONAL_PHOTOS);
    input.value = '';
    if (!photos.length) return;
    const urls = await Promise.all(photos.map(async file => {
      try { return await preparePhoto(file); }
      catch { return URL.createObjectURL(file); }
    }));
    photoUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    photoUrlsRef.current = urls;
    setSelectedPhoto(null);
    setPhotoPaths(urls);
    setSceneState('FORMED');
  };

  const onUploadMusic = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    const url = URL.createObjectURL(file);
    musicUrlRef.current = url;
    setMusicUrl(url);
    setMusicName(file.name);
    setMusicPlaying(false);
  };

  const toggleMusic = () => {
    if (!musicUrl) {
      musicInputRef.current?.click();
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false));
    } else {
      audio.pause();
      setMusicPlaying(false);
    }
  };

  const changeMemory = (step: number) => {
    setSelectedPhoto(previous => previous
      ? { index: (previous.index + step + photoPaths.length) % photoPaths.length, position: previous.position }
      : null);
  };

  return (
    <div className="dream-app">
      <div className="scene-layer">
        <Canvas dpr={[1, IS_COMPACT_DEVICE ? 1.35 : 1.8]}
          gl={{ toneMapping: THREE.ReinhardToneMapping, antialias: !IS_COMPACT_DEVICE, powerPreference: 'high-performance' }}
          shadows={!IS_COMPACT_DEVICE}>
          <Experience
            sceneState={sceneState}
            rotationSpeed={rotationSpeed}
            photoPaths={photoPaths}
            onSelectPhoto={onSelectPhoto}
            focusPosition={selectedPhoto?.position || null}
          />
        </Canvas>
      </div>

      {cameraEnabled && (
        <GestureController
          onGesture={onGesture}
          onMove={onMove}
          onStatus={onStatus}
          debugMode={debugMode}
        />
      )}

      <header className="dream-header">
        <span className="tiny-star">✧ ✦ ✧</span>
        <h1>Merry Christmas</h1>
        <h2>天天开心</h2>
        <span className="thin-line" />
        <p className="dream-subtitle">A LITTLE UNIVERSE OF PINK &amp; BLUE</p>
      </header>

      {musicName && <div className="dream-music-title">♫ {musicName}</div>}
      {cameraEnabled && (
        <>
          <div className={'dream-status' + (aiStatus.includes('ERROR') ? ' error' : '')}>{aiStatus}</div>
          <button
            className="dream-button dream-debug"
            onClick={() => setDebugMode(value => !value)}
            aria-label="显示或隐藏摄像头调试"
          >{debugMode ? '关闭预览' : '摄像头预览'}</button>
        </>
      )}

      <p className="dream-side-note">轻触树上的<strong>照片</strong> · 镜头穿越进入回忆 · 拖动旋转视角</p>

      <div className="dream-toolbar" aria-label="圣诞树控制面板">
        <button className="dream-button primary" onClick={() => {
          setSelectedPhoto(null);
          setSceneState(value => value === 'FORMED' ? 'CHAOS' : 'FORMED');
        }}>{sceneState === 'FORMED' ? '✨ 散开星光' : '🎄 聚合圣诞树'}</button>
        <button className="dream-button" onClick={() => photoInputRef.current?.click()}>
          📷 {photoPaths === bodyPhotoPaths ? '添加照片' : '更换照片 (' + photoPaths.length + ')'}
        </button>
        <button className={'dream-button' + (musicPlaying ? ' is-active' : '')} onClick={toggleMusic}>
          {musicPlaying ? '♫ 暂停音乐' : musicUrl ? '♫ 播放音乐' : '♫ 导入音乐'}
        </button>
        <button className={'dream-button' + (cameraEnabled ? ' is-active' : '')} onClick={() => {
          setCameraEnabled(value => !value);
          setRotationSpeed(0);
          setDebugMode(false);
        }}>{cameraEnabled ? '✋ 关闭手势' : '✋ 开启手势'}</button>
      </div>

      <input ref={photoInputRef} className="dream-file" type="file" accept="image/*" multiple onChange={onUploadPhotos} aria-label="选择最多24张私人照片" />
      <input ref={musicInputRef} className="dream-file" type="file" accept="audio/*" onChange={onUploadMusic} aria-label="选择本地背景音乐" />
      <audio ref={audioRef} src={musicUrl || undefined} loop preload="metadata" onPause={() => setMusicPlaying(false)} onPlay={() => setMusicPlaying(true)} />

      {selectedPhoto && !showMemory && <div className="photo-flight" aria-hidden="true" />}

      {selectedPhoto && showMemory && (
        <div className={'memory-overlay entrance-' + (selectedPhoto.index % 5)}>
          <div className="memory-scrim" onClick={() => setSelectedPhoto(null)} />
          <div className="memory-card" role="dialog" aria-modal="true" aria-label="圣诞回忆照片">
            <span className="memory-bow" aria-hidden="true">🎀</span>
            <button className="memory-close" onClick={() => setSelectedPhoto(null)} aria-label="返回圣诞树">×</button>
            <div className="memory-image-wrap">
              <img className="memory-image" src={photoPaths[selectedPhoto.index]} alt={'圣诞回忆照片 ' + (selectedPhoto.index + 1)} />
            </div>
            <div className="memory-caption">Our Little Christmas Magic ♡</div>
            <div className="memory-small">愿每一份回忆都闪闪发光 · 天天开心</div>
            <div className="memory-navigation">
              <button className="memory-nav-button" onClick={() => changeMemory(-1)}>← 上一张</button>
              <button className="memory-nav-button" onClick={() => changeMemory(1)}>下一张 →</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
