import { Component, useState, useMemo, useRef, useEffect, useCallback, Suspense, type ChangeEvent, type ErrorInfo, type ReactNode } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import {
  OrbitControls,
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
import { FairytaleOrnaments, FairytaleGarland } from './FairytaleOrnaments';
import { publicChristmasPostcards } from './ChristmasPostcards';

// Public demo uses original, illustrated holiday postcards (no personal photos).
// Visitors can replace them by uploading local image files.
const bodyPhotoPaths = publicChristmasPostcards;

// Width and touch capabilities are both relevant: landscape phones also need the lighter scene.
const IS_COMPACT_DEVICE = typeof window !== 'undefined' && (
  window.matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)').matches
);
const IS_REDUCED_MOTION = typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- 视觉配置：棉花糖粉 × 冰晶蓝 ---
const CONFIG = {
  colors: {
    emerald: '#f2a8d2',
    gold: '#ffe4ae',
    silver: '#d7eaff',
    red: '#f7b2c9',
    green: '#a5d5fc',
    white: '#fffbf4',
    warmLight: '#ffe8bb',
    lights: ['#ffdf9e', '#ffd0e5', '#a8dcff', '#fff7e6', '#d7c9fb'],
    borders: ['#f5ddb6', '#d9e5ff', '#ffdfec', '#e6d1fb'],
    giftColors: ['#ffe1cb', '#b6dbf8', '#fbd0e7', '#eddbab'],
    candyColors: ['#ffd5e7', '#fff8eb']
  },
  counts: {
    foliage: IS_COMPACT_DEVICE ? 8500 : 15000,
    ornaments: IS_COMPACT_DEVICE ? 16 : 22,
    elements: IS_COMPACT_DEVICE ? 76 : 138,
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
  { uTime: 0, uColor: new THREE.Color(CONFIG.colors.emerald), uProgress: 1 },
  `uniform float uTime; uniform float uProgress; attribute vec3 aTargetPos; attribute float aRandom;
  varying vec2 vUv; varying float vMix; varying float vHeight;
  float cubicInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 0.5 * pow(2.0 * t - 2.0, 3.0) + 1.0; }
  void main() {
    vUv = uv;
    vec3 noise = vec3(sin(uTime * 1.5 + position.x), cos(uTime + position.y), sin(uTime * 1.5 + position.z)) * 0.15;
    float t = cubicInOut(uProgress);
    vec3 finalPos = mix(position, aTargetPos + noise, t);
    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_PointSize = max(1.6, (115.0 * (1.0 + aRandom)) / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
    vMix = t;
    vHeight = clamp((aTargetPos.y + 11.0) / 22.0, 0.0, 1.0);
  }`,
  `uniform vec3 uColor; varying float vMix; varying float vHeight;
  void main() {
    float r = distance(gl_PointCoord, vec2(0.5)); if (r > 0.5) discard;
    vec3 frostedBlue = vec3(0.47, 0.72, 1.0);
    vec3 candleGold = vec3(1.0, 0.80, 0.49);
    float shimmer = 0.18 + 0.34 * (0.5 + 0.5 * sin(vHeight * 17.0));
    vec3 tintedColor = mix(uColor, frostedBlue, shimmer);
    tintedColor = mix(tintedColor, candleGold, 0.12 + 0.12 * sin(vHeight * 22.0));
    vec3 finalColor = mix(tintedColor * 0.50, tintedColor * 1.2, vMix);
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

// --- Floating memory charms: slim gilded frames rather than thick pastel cards. ---
const PhotoOrnaments = ({
  state, photoPaths, onSelect, focusedIndex
}: {
  state: 'CHAOS' | 'FORMED';
  photoPaths: string[];
  onSelect: (index: number, position: THREE.Vector3) => void;
  focusedIndex: number | null;
}) => {
  const textures = useTexture(photoPaths);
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

  const groupRef = useRef<THREE.Group>(null);
  const planeGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const frameGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 0.065), []);
  const count = Math.min(photoPaths.length, CONFIG.counts.ornaments);
  const data = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const t = 0.13 + ((i * 0.61803398875) % 1) * 0.76;
      const y = -10.3 + 20.2 * t;
      const radius = 9.55 * (1 - t) + 0.7;
      const a = i * 2.39996 + 0.4;
      const target = new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
      const scatter = new THREE.Vector3(Math.cos(a) * (18 + (i % 5) * 2), y * 1.36, Math.sin(a) * (18 + (i % 4) * 2));
      const image = textures[i]?.image as { width?: number; height?: number } | undefined;
      const aspect = Math.min(2.3, Math.max(0.47, (image?.width || 1) / (image?.height || 1)));
      const w = aspect >= 1 ? 1.24 : 1.24 * aspect;
      const h = aspect >= 1 ? 1.24 / aspect : 1.24;
      return {
        target, scatter, current: target.clone(), width: w, height: h,
        scale: (i % 5 === 0 ? 1.25 : 0.9) * (0.85 + (1 - t) * 0.5),
        phase: i * 0.72,
        border: CONFIG.colors.borders[i % CONFIG.colors.borders.length]
      };
    });
  }, [textures, count]);

  useFrame(({ camera, clock }, delta) => {
    if (!groupRef.current) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 3.4);
    groupRef.current.children.forEach((group, i) => {
      const d = data[i];
      const isFocused = focusedIndex === i;
      const target = state === 'CHAOS' && !isFocused ? d.scatter : d.target;
      group.position.lerp(target, k);
      const grow = isFocused ? 2.15 : state === 'CHAOS' ? 1.15 : 1;
      const displaySize = d.scale * grow;
      group.scale.lerp(new THREE.Vector3(displaySize, displaySize, displaySize), k);
      if (isFocused) {
        // A memory charm turns toward the viewer as the camera approaches.
        group.quaternion.slerp(camera.quaternion, k);
      } else if (state === 'FORMED') {
        const outward = new THREE.Vector3(group.position.x * 2, group.position.y + 0.4, group.position.z * 2);
        group.lookAt(outward);
        group.rotation.z = Math.sin(clock.elapsedTime * 0.5 + d.phase) * 0.025;
      } else {
        group.rotation.y += delta * 0.18;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((d, i) => (
        <group key={i} position={d.target} scale={d.scale}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}
          onClick={event => {
            event.stopPropagation();
            const position = new THREE.Vector3();
            event.eventObject.getWorldPosition(position);
            onSelect(i, position);
          }}>
          <mesh geometry={frameGeometry} scale={[d.width + 0.2, d.height + 0.25, 1]} position={[0, -0.035, 0]}>
            <meshStandardMaterial color="#dfc494" metalness={0.78} roughness={0.2} />
          </mesh>
          <mesh geometry={planeGeometry} scale={[d.width + 0.11, d.height + 0.15, 1]} position={[0, -0.035, 0.039]}>
            <meshBasicMaterial color="#fff9ed" toneMapped={false} />
          </mesh>
          <mesh geometry={planeGeometry} scale={[d.width, d.height, 1]} position={[0, 0, 0.046]}>
            <meshBasicMaterial map={textures[i]} color="#f3f3f3" toneMapped={false} />
          </mesh>
          <mesh geometry={frameGeometry} scale={[d.width + 0.2, d.height + 0.25, 1]} position={[0, -0.035, -0.04]}>
            <meshStandardMaterial color="#ddc19b" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh geometry={planeGeometry} scale={[d.width, d.height, 1]} rotation={[0, Math.PI, 0]} position={[0, 0, -0.079]}>
            <meshBasicMaterial map={textures[i]} color="#f3f3f3" toneMapped={false} />
          </mesh>
          <mesh position={[0, d.height / 2 + 0.16, 0]}>
            <torusGeometry args={[0.09, 0.023, 6, 16]} />
            <meshStandardMaterial color="#f7dbab" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, d.height / 2 + 0.26, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshBasicMaterial color="#fff0c8" toneMapped={false} />
          </mesh>
        </group>
      ))}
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
  sceneState, rotationSpeed, photoPaths, onSelectPhoto, focusPosition, focusedPhotoIndex
}: {
  sceneState: SceneMode;
  rotationSpeed: number;
  photoPaths: string[];
  onSelectPhoto: (index: number, position: THREE.Vector3) => void;
  focusPosition: THREE.Vector3 | null;
  focusedPhotoIndex: number | null;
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
      const destination = focusPosition.clone().addScaledVector(outward, IS_COMPACT_DEVICE ? 5.9 : 5.35);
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

      <color attach="background" args={['#0d1235']} />
      <Stars radius={120} depth={70} count={IS_COMPACT_DEVICE ? 1700 : 4700} factor={4} saturation={0} fade speed={0.8} />

      <ambientLight intensity={0.68} color="#b4baf8" />
      <pointLight position={[22, 28, 32]} intensity={88} color="#ffd2de" />
      <pointLight position={[-22, 12, -20]} intensity={78} color="#a1cfff" />
      <pointLight position={[0, -14, 21]} intensity={49} color="#ffe9b6" />

      <group position={[0, -6, 0]}>
        <Foliage state={sceneState} />
        <FairytaleOrnaments state={sceneState} compact={IS_COMPACT_DEVICE} />
        <FairytaleGarland state={sceneState} />
        <FairyLights state={sceneState} />
        <TopStar state={sceneState} />
        <Suspense fallback={null}>
          <PhotoOrnaments state={sceneState} photoPaths={photoPaths} onSelect={onSelectPhoto} focusedIndex={focusPosition ? focusedPhotoIndex : null} />
        </Suspense>
        <Sparkles count={IS_COMPACT_DEVICE ? 260 : 570} scale={50} size={7} speed={0.35} opacity={0.46} color={CONFIG.colors.silver} />
        <Sparkles count={IS_COMPACT_DEVICE ? 110 : 260} scale={35} size={5} speed={0.26} opacity={0.6} color="#78D2FF" />
      </group>

      <EffectComposer multisampling={IS_COMPACT_DEVICE ? 0 : 4}>
        <Bloom luminanceThreshold={0.89} luminanceSmoothing={0.13} intensity={IS_COMPACT_DEVICE ? 0.62 : 0.85} radius={0.58} mipmapBlur />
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

// If WebGL crashes, show a visible diagnostic instead of an unhelpful blue screen.
class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error?.message || '3D rendering failed' };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Christmas tree rendering failed', error, info.componentStack);
  }
  render() {
    if (this.state.error) return (
      <div className="scene-error" role="alert">
        <strong>圣诞树加载遇到问题</strong>
        <span>3D 渲染没有正常启动，请尝试刷新或更换浏览器。</span>
        <small>{this.state.error}</small>
      </div>
    );
    return this.props.children;
  }
}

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
  const [rotationSpeed, setRotationSpeed] = useState(0);
  const [aiStatus, setAiStatus] = useState('手势尚未开启');
  // MediaPipe callbacks must be stable: otherwise status changes remount the camera.
  const onGesture = useCallback((mode: SceneMode) => setSceneState(mode), []);
  const onMove = useCallback((speed: number) => setRotationSpeed(speed), []);
  const onStatus = useCallback((status: string) => setAiStatus(status), []);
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
    setSelectedPhoto(previous => {
      if (!previous) return null;
      const count = Math.min(photoPaths.length, CONFIG.counts.ornaments);
      const index = (previous.index + step + count) % count;
      const t = 0.13 + ((index * 0.61803398875) % 1) * 0.76;
      const y = -10.3 + 20.2 * t;
      const radius = 9.55 * (1 - t) + 0.7;
      const a = index * 2.39996 + 0.4;
      return {
        index,
        position: new THREE.Vector3(Math.cos(a) * radius, y - 6, Math.sin(a) * radius)
      };
    });
  };

  return (
    <div className="dream-app">
      <div className="scene-layer">
        <SceneErrorBoundary>
        <Canvas dpr={[1, IS_COMPACT_DEVICE ? 1.35 : 1.8]}
          gl={{ toneMapping: THREE.ReinhardToneMapping, antialias: !IS_COMPACT_DEVICE, powerPreference: 'high-performance' }}
          shadows={!IS_COMPACT_DEVICE}>
          <Experience
            sceneState={sceneState}
            rotationSpeed={rotationSpeed}
            photoPaths={photoPaths}
            onSelectPhoto={onSelectPhoto}
            focusPosition={selectedPhoto?.position || null}
            focusedPhotoIndex={selectedPhoto?.index ?? null}
          />
        </Canvas>
        </SceneErrorBoundary>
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
        <span className="tiny-star">✦ &nbsp; A Christmas Wish &nbsp; ✦</span>
        <h1>Merry Christmas</h1>
        <h2>天天开心</h2>
        <span className="thin-line" />
        <p className="dream-subtitle">A LITTLE FAIRYTALE, JUST FOR YOU</p>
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

      <p className="dream-side-note">轻触树上闪亮的<strong>回忆相框</strong> · 一起走进童话</p>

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
        <div className="memory-overlay memory-focus-overlay">
          <div className="memory-scrim memory-focus-scrim" onClick={() => setSelectedPhoto(null)} aria-hidden="true" />
          <div className="memory-focus-heading" role="status">
            <span className="memory-focus-star">✦ &nbsp; A LITTLE MEMORY &nbsp; ✦</span>
            <span className="memory-focus-caption">A Moment to Remember</span>
          </div>
          <div className="memory-focus-actions" aria-label="照片聚焦控制">
            <button className="memory-nav-button" onClick={() => changeMemory(-1)}>← 上一张</button>
            <button className="memory-nav-button memory-return" onClick={() => setSelectedPhoto(null)}>✧ 返回圣诞树</button>
            <button className="memory-nav-button" onClick={() => changeMemory(1)}>下一张 →</button>
          </div>
        </div>
      )}
    </div>
  );
}
