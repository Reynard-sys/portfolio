"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import gsap from "gsap";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Github,
  Orbit,
  RotateCcw,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { NakamaFriend } from "./nakamaMockData";
import { PortfolioSitePreview } from "./PortfolioSitePreview";
import { barrelOathAudio } from "./barrelOathAudio";
import {
  ResourceTracker,
  createAnimeOcean,
  createCelBarrelLidTexture,
  createCelBarrelSideTexture,
  createGrandLineSkySystem,
  createHighResPortfolioFrontTexture,
  createOnePieceCardBackTexture,
  createStormAtmosphere,
  createToonGradientMap,
  supportsWebGL,
} from "./goingMerry3DKit";

/* ============================================================================
   CUSTOM GLSL: SWIRLING KNOCK-UP STREAM WATER FUNNEL (ANIME CEL-SHADED GEYSER)
   - Seamless radial wrap via 2*PI*vUv.x (zero UV seam!)
   - Fresnel-hollowed eye-of-the-vortex so the Oak Barrel & Treasure Core read
     at 100% razor contrast inside the roaring spiraling turquoise column!
   ============================================================================ */

const KNOCKUP_FUNNEL_VS = `
  uniform float uTime;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    float ang = uv.x * 6.2831853;
    float wave = sin(uv.y * 14.0 - uTime * 6.2 + ang * 3.0) * 0.085
               + cos(uv.y * 8.5 - uTime * 4.4 - ang * 2.0) * 0.05;
    float midMask = sin(uv.y * 3.14159265);
    float radialPush = (wave + uSurge * 0.24) * (0.35 + midMask * 0.65);
    vec2 dirXZ = normalize(p.xz + vec2(0.0001));
    p.xz += dirXZ * radialPush;

    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const KNOCKUP_FUNNEL_FS = `
  uniform float uTime;
  uniform float uDawn;
  uniform float uDark;
  uniform float uFlash;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    float ang = vUv.x * 6.2831853;

    // Seamless upward-spiraling anime cel water bands
    float spiralA = sin(ang * 4.0 - vUv.y * 16.0 + uTime * 5.6);
    float spiralB = sin(ang * 7.0 - vUv.y * 24.0 + uTime * 8.1);
    float spiralC = cos(ang * 3.0 - vUv.y * 10.0 + uTime * 3.9);
    float swirl = spiralA * 0.5 + spiralB * 0.32 + spiralC * 0.18;

    // 3-step anime cel water bands
    float celMid = step(-0.1, swirl);
    float celBright = step(0.36, swirl);
    float foamRibbon = smoothstep(0.56, 0.72, spiralA * 0.55 + spiralB * 0.45);
    float baseFoam = smoothstep(0.24, 0.0, vUv.y) * smoothstep(-0.2, 0.4, spiralB);
    float crestFoam = smoothstep(0.76, 0.96, vUv.y) * smoothstep(-0.1, 0.45, spiralA);
    float foam = clamp(foamRibbon * 0.85 + baseFoam * 0.9 + crestFoam * 0.7, 0.0, 1.0);

    // Sunlit Jaya Turquoise vs Reverse Mountain Storm Teal vs New World Bioluminescent Violet
    vec3 deepSunLight  = vec3(0.04, 0.42, 0.66);
    vec3 midSunLight   = vec3(0.11, 0.68, 0.84);
    vec3 highSunLight  = vec3(0.42, 0.90, 0.96);

    vec3 deepStorm     = vec3(0.05, 0.18, 0.38);
    vec3 midStorm      = vec3(0.12, 0.38, 0.60);
    vec3 highStorm     = vec3(0.32, 0.64, 0.82);

    vec3 deepDark      = vec3(0.10, 0.08, 0.32);
    vec3 midDark       = vec3(0.24, 0.24, 0.68);
    vec3 highDark      = vec3(0.36, 0.80, 0.96);

    vec3 cDeep = mix(mix(deepStorm, deepSunLight, uDawn), deepDark, uDark);
    vec3 cMid  = mix(mix(midStorm, midSunLight, uDawn), midDark, uDark);
    vec3 cHigh = mix(mix(highStorm, highSunLight, uDawn), highDark, uDark);

    vec3 waterCol = mix(cDeep, cMid, celMid);
    waterCol = mix(waterCol, cHigh, celBright * 0.75);

    vec3 foamCol = mix(
      vec3(0.92, 0.98, 1.0),
      vec3(0.78, 0.94, 1.0),
      uDark * 0.6
    );
    vec3 col = mix(waterCol, foamCol, foam);
    col += vec3(0.65, 0.88, 1.0) * (uFlash * 0.45 + uSurge * 0.22);

    // Fresnel edge boost: bold translucent anime edge silhouettes, clearer eye in the middle
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormalW);
    float fresnel = pow(1.0 - abs(dot(N, V)), 1.55);

    float edgeFade = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    // Keep the middle barrel eye window softly airy so the weathered oak barrel pops cleanly
    float eyeWindow = 1.0 - 0.48 * exp(-pow((vUv.y - 0.43) * 5.0, 2.0));
    float alpha = edgeFade * clamp(0.16 * eyeWindow + fresnel * 0.56 + foam * 0.34 + uSurge * 0.15, 0.0, 0.82);

    gl_FragColor = vec4(col, alpha);
  }
`;

interface HelixCardRig {
  friend: NakamaFriend;
  index: number;
  baseAngle: number;
  baseY: number;
  group: THREE.Group;
  frontMat: THREE.MeshBasicMaterial;
  backMat: THREE.MeshBasicMaterial;
  trimMat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  hoverAmt: number;
  clearFade: number;
}

interface OakShardRig {
  mesh: THREE.Mesh;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

interface BurstChipRig {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface ShockRingRig {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
  riseSpeed: number;
  active: boolean;
}

interface SeaKingRig {
  root: THREE.Group;
  head: THREE.Group;
  segments: THREE.Mesh[];
  orbitR: number;
  speed: number;
  phase: number;
  baseY: number;
}

function getAdaptiveHelixSpec(nCards: number, viewportW: number) {
  const mobilePad = viewportW < 640 ? 1.85 : 0;
  if (nCards <= 6) {
    return {
      helixR: 4.85,
      turns: 1.0,
      vSpan: 2.0,
      cardW: 2.15,
      cardH: 1.43,
      baseCamDist: 10.6 + mobilePad,
    };
  }
  if (nCards <= 10) {
    return {
      helixR: 5.4,
      turns: 1.38,
      vSpan: 2.85,
      cardW: 1.98,
      cardH: 1.32,
      baseCamDist: 11.4 + mobilePad,
    };
  }
  return {
    helixR: 5.9,
    turns: 1.85,
    vSpan: 3.7,
    cardW: 1.84,
    cardH: 1.22,
    baseCamDist: 12.2 + mobilePad,
  };
}

/**
 * FINALIST 03 · GRAND LINE KNOCK-UP STREAM SEA HELIX (5–15 NAKAMA EDITION)
 * - ZERO Gura Glass & ZERO blank studio void — 100% Living One Piece Sea!
 * - Full-bleed cel-shaded Grand Line ocean maelstrom + custom GLSL swirling
 *   Knock-Up Stream water funnel + rising sea-spray foam torus rings + Sky Island
 *   cumulonimbus clouds + orbiting golden Log Pose brass rings + Sunlit Sea /
 *   Storm Squall transition + Dark Mode circling 3D Sea King silhouettes!
 * - Centerpiece: Weathered Cel-Shaded Going Merry Oak Barrel with burned Jolly
 *   Roger, forged iron hoops, rope collar & 5-stage Conqueror's Haki Smash ->
 *   TREASURE BREAK (ドン!!) revealing the spinning Golden Straw Hat atop an
 *   Eternal Log Pose Compass orbited by 8 twinkling Grand Line stars!
 * - Adaptive 5–15 Crew Ascending Helix with One Piece Sea Chart backplates,
 *   vertical elevation focus glide, automatic front-center barrel sightline
 *   parting, and Knock-Up Zero-G Adrift mode with ocean updraft wave pulses!
 */
export function Barrel6GHelix({
  crew,
  isDark,
}: {
  crew: NakamaFriend[];
  isDark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const timersRef = useRef<number[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredBarrel, setHoveredBarrel] = useState(false);
  const [zeroG, setZeroG] = useState(false);
  const [seaState, setSeaState] = useState<"sunlit" | "storm">("sunlit");
  const [crackStage, setCrackStage] = useState(0); // 0..4 Haki fractures, 5 = Treasure Break!
  const [impactCut, setImpactCut] = useState(false);
  const [donFlash, setDonFlash] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [webglReady, setWebglReady] = useState(true);

  const zeroGRef = useRef(zeroG);
  zeroGRef.current = zeroG;
  const seaStateRef = useRef(seaState);
  seaStateRef.current = seaState;
  const crackRef = useRef(crackStage);
  crackRef.current = crackStage;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const crewRef = useRef(crew);
  crewRef.current = crew;

  const actionsRef = useRef<{
    focusCard: (friendId: string | null) => void;
    hitBarrel: () => void;
    reassembleBarrel: () => void;
    toggleZeroG: (next: boolean) => void;
    triggerStormFlash: () => void;
  } | null>(null);

  const selectedFriend = useMemo(
    () => (selectedId ? crew.find((f) => f.id === selectedId) ?? null : null),
    [crew, selectedId]
  );
  const hoveredFriend = useMemo(
    () => (hoveredId ? crew.find((f) => f.id === hoveredId) ?? null : null),
    [crew, hoveredId]
  );
  const crewKey = useMemo(() => crew.map((f) => f.id).join("|"), [crew]);

  // Keep selection valid if crew size toggles between 5..15
  useEffect(() => {
    if (selectedId && !crew.some((f) => f.id === selectedId)) {
      setSelectedId(null);
    }
  }, [crew, selectedId]);

  // Smoothly auto-scroll active crew pill into view on single-row index bar
  useEffect(() => {
    if (!selectedId) return;
    const btn = pillRefs.current[selectedId];
    if (btn) {
      btn.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [selectedId]);

  // GSAP floating right-side Inspector Sheet entrance
  useEffect(() => {
    const el = inspectorRef.current;
    if (!el || !selectedFriend) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { x: 26, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.34, ease: "power3.out" }
    );
  }, [selectedFriend]);

  // Escape closes Inspector Sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selectedRef.current) {
        setSelectedId(null);
        actionsRef.current?.focusCard(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSelectFriend = useCallback((id: string | null) => {
    setSelectedId(id);
    actionsRef.current?.focusCard(id);
    if (id && sfxRef.current) {
      barrelOathAudio.playBarrelStomp(1.12);
    }
  }, []);

  const handleStepSelected = useCallback(
    (delta: 1 | -1) => {
      const list = crewRef.current;
      if (!list.length) return;
      const cur = list.findIndex((f) => f.id === selectedRef.current);
      const nextIdx = cur < 0 ? 0 : (cur + delta + list.length) % list.length;
      const next = list[nextIdx];
      if (next) handleSelectFriend(next.id);
    },
    [handleSelectFriend]
  );

  const handleToggleZeroG = useCallback(() => {
    setZeroG((prev) => {
      const next = !prev;
      actionsRef.current?.toggleZeroG(next);
      if (sfxRef.current) {
        barrelOathAudio.playBarrelStomp(next ? 1.32 : 0.94);
      }
      return next;
    });
  }, []);

  const handleToggleSeaState = useCallback(() => {
    setSeaState((prev) => {
      const next = prev === "sunlit" ? "storm" : "sunlit";
      if (next === "storm") {
        actionsRef.current?.triggerStormFlash();
      }
      if (sfxRef.current) {
        barrelOathAudio.playBarrelStomp(next === "storm" ? 0.78 : 1.24);
      }
      return next;
    });
  }, []);

  // Main Full-Bleed One Piece Knock-Up Stream 3D Engine
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    if (!supportsWebGL()) {
      setWebglReady(false);
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Reset transient interactive state cleanly when crew roster size rebuilds the 3D scene
    setCrackStage(0);
    setHoveredId(null);
    setHoveredBarrel(false);
    setImpactCut(false);
    setDonFlash(false);

    const tracker = new ResourceTracker();
    const initW = Math.max(1, host.clientWidth);
    const initH = Math.max(1, host.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x6bb8e8, 0.0145);
    scene.fog = fog;

    const toonGradient = createToonGradientMap(tracker);
    const inkOutlineMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x160d29,
        side: THREE.BackSide,
      })
    );

    const activeCrew = crewRef.current;
    const nCards = Math.max(1, activeCrew.length);
    let helixSpec = getAdaptiveHelixSpec(nCards, initW);

    const camera = new THREE.PerspectiveCamera(43, initW / initH, 0.1, 160);
    const camRig = {
      pitch: 0.14,
      dist: helixSpec.baseCamDist,
      panX: 0,
      targetY: 0.15,
      fov: 43,
      shake: 0,
    };

    /* ------------------------------------------------------------------------
       1. CEL-SHADED GRAND LINE LIGHTING RIG
       ------------------------------------------------------------------------ */
    const hemiLight = new THREE.HemisphereLight(0xcbeeff, 0x0b4b6e, 1.15);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5d6, 1.65);
    sunLight.position.set(7, 12, 8);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-8, 4, -9);
    scene.add(rimLight);

    // Upward Knock-Up Stream caustic bounce light illuminating the oak barrel & cards
    const vortexBounceLight = new THREE.PointLight(0x38bdf8, 3.8, 16);
    vortexBounceLight.position.set(0, -1.9, 0);
    scene.add(vortexBounceLight);

    // Inner Haki / Treasure Core warm amber light (pulses with cracks & Treasure Break!)
    const treasureLight = new THREE.PointLight(0xfbbf24, 0.6, 12);
    treasureLight.position.set(0, 0.35, 0);
    scene.add(treasureLight);

    /* ------------------------------------------------------------------------
       2. FULL-BLEED GRAND LINE SKY + RED LINE CLIFFS + SUNBEAMS + SEAGULLS + OCEAN + STORM
       ------------------------------------------------------------------------ */
    const sky = createGrandLineSkySystem(tracker, toonGradient);
    scene.add(sky.group);

    const ocean = createAnimeOcean(tracker, {
      y: -3.1,
      wakeRadius: 2.8,
      vortex: 1.0,
    });
    scene.add(ocean.mesh);

    const storm = createStormAtmosphere(tracker, { rainCount: 850 });
    scene.add(storm.group);

    /* ------------------------------------------------------------------------
       3. MONUMENTAL 3D SWIRLING KNOCK-UP STREAM WATER FUNNEL + RISING FOAM RINGS
       ------------------------------------------------------------------------ */
    const funnelProfile: THREE.Vector2[] = [];
    const funnelSegs = 26;
    const funnelMinY = -3.3;
    const funnelMaxY = 4.4;
    const sampleFunnelRadius = (t: number) => {
      // Wide swirling whirlpool skirt -> sculpted waist cradling the Oak Barrel -> flaring sky-plume crest!
      const baseFlare = Math.pow(Math.max(0, 1 - t * 2.7), 2.1) * 1.85;
      const topFlare = Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.75) * 0.78;
      const waist = 1.24 + Math.sin(t * Math.PI) * 0.12;
      return waist + baseFlare + topFlare;
    };
    for (let i = 0; i <= funnelSegs; i++) {
      const t = i / funnelSegs;
      const y = THREE.MathUtils.lerp(funnelMinY, funnelMaxY, t);
      funnelProfile.push(new THREE.Vector2(sampleFunnelRadius(t), y));
    }

    const funnelUniforms = {
      uTime: { value: 0 },
      uDawn: { value: seaStateRef.current === "sunlit" ? 1 : 0 },
      uDark: { value: isDarkRef.current ? 1 : 0 },
      uFlash: { value: 0 },
      uSurge: { value: 0 },
    };
    const funnelMat = tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: KNOCKUP_FUNNEL_VS,
        fragmentShader: KNOCKUP_FUNNEL_FS,
        uniforms: funnelUniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const funnelMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.LatheGeometry(funnelProfile, 44)),
      funnelMat
    );
    funnelMesh.renderOrder = 1;
    scene.add(funnelMesh);

    /* ------------------------------------------------------------------------
       4. RING OF PUFFY 3D SKY ISLAND CUMULONIMBUS CLOUDS
       ------------------------------------------------------------------------ */
    const skyCloudsGroup = new THREE.Group();
    scene.add(skyCloudsGroup);
    const cloudMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xfffdf8,
        gradientMap: toonGradient,
      })
    );
    const puffGeo = tracker.trackGeo(new THREE.IcosahedronGeometry(1, 1));
    const cloudCount = 10;
    for (let c = 0; c < cloudCount; c++) {
      const cg = new THREE.Group();
      const ang = (c / cloudCount) * Math.PI * 2 + 0.28;
      const dist = 24 + (c % 3) * 5.2;
      const cy = 3.2 + (c % 4) * 1.9;
      cg.position.set(Math.sin(ang) * dist, cy, Math.cos(ang) * dist);
      cg.lookAt(0, cy, 0);

      const puffSpecs: Array<[number, number, number, number, number, number]> = [
        [0, 0.25, 0, 2.7, 1.55, 1.85],
        [-2.0, -0.15, 0.2, 1.95, 1.25, 1.45],
        [2.05, -0.1, -0.15, 2.1, 1.3, 1.5],
        [-0.85, 0.95, 0.1, 1.75, 1.25, 1.4],
        [0.95, 0.85, -0.1, 1.65, 1.15, 1.35],
      ];
      puffSpecs.forEach(([px, py, pz, sx, sy, sz]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(sx, sy, sz);
        cg.add(puff);
      });
      skyCloudsGroup.add(cg);
    }

    /* ------------------------------------------------------------------------
       5. DARK MODE SPECIAL DETAIL: 3 EERIE CIRCLING 3D SEA KING SILHOUETTES!
       ------------------------------------------------------------------------ */
    const seaKingsGroup = new THREE.Group();
    seaKingsGroup.visible = isDarkRef.current;
    scene.add(seaKingsGroup);

    const seaKingBodyMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0x160a2e,
        emissive: 0x3b1366,
        emissiveIntensity: 0.55,
        gradientMap: toonGradient,
      })
    );
    const seaKingFinMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4c1d95,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.65,
        roughness: 0.4,
      })
    );
    const seaKingEyeMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );

    const skSegGeo = tracker.trackGeo(new THREE.SphereGeometry(0.46, 10, 8));
    const skFinGeo = tracker.trackGeo(new THREE.ConeGeometry(0.18, 0.72, 5));
    const skHeadGeo = tracker.trackGeo(new THREE.ConeGeometry(0.56, 1.55, 7));
    skHeadGeo.rotateX(Math.PI / 2);
    const skHornGeo = tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.78, 5));
    const skEyeGeo = tracker.trackGeo(new THREE.SphereGeometry(0.095, 8, 8));

    const seaKings: SeaKingRig[] = [];
    const skSpecs = [
      { orbitR: 10.0, speed: 0.22, phase: 0.3, baseY: -2.42, scale: 1.25 },
      { orbitR: 12.2, speed: -0.18, phase: 2.4, baseY: -2.35, scale: 1.42 },
      { orbitR: 14.0, speed: 0.15, phase: 4.5, baseY: -2.28, scale: 1.56 },
    ];
    skSpecs.forEach((sp) => {
      const root = new THREE.Group();
      seaKingsGroup.add(root);

      const head = new THREE.Group();
      head.scale.setScalar(sp.scale);
      const snout = new THREE.Mesh(skHeadGeo, seaKingBodyMat);
      head.add(snout);

      // Swept Sea King Horns
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(skHornGeo, seaKingFinMat);
        horn.position.set(side * 0.28, 0.38, -0.25);
        horn.rotation.set(-0.62, 0, side * -0.45);
        head.add(horn);

        const eye = new THREE.Mesh(skEyeGeo, seaKingEyeMat);
        eye.position.set(side * 0.26, 0.14, 0.26);
        head.add(eye);
      });
      root.add(head);

      const segments: THREE.Mesh[] = [];
      for (let s = 0; s < 7; s++) {
        const seg = new THREE.Mesh(skSegGeo, seaKingBodyMat);
        const taper = (1 - s * 0.1) * sp.scale;
        seg.scale.set(taper * 0.9, taper * 1.15, taper * 1.25);
        const fin = new THREE.Mesh(skFinGeo, seaKingFinMat);
        fin.position.set(0, 0.56, 0);
        fin.rotation.x = -0.3;
        seg.add(fin);
        root.add(seg);
        segments.push(seg);
      }

      seaKings.push({
        root,
        head,
        segments,
        orbitR: sp.orbitR,
        speed: sp.speed,
        phase: sp.phase,
        baseY: sp.baseY,
      });
    });

    /* ------------------------------------------------------------------------
       6. CENTERPIECE: CEL-SHADED 3D WEATHERED OAK PIRATE BARREL (ZERO GLASS!)
          + 4 FORGED IRON HOOPS + HEMP ROPE COLLAR + 4 HAKI FRACTURE WEBS
       ------------------------------------------------------------------------ */
    const barrelRoot = new THREE.Group();
    scene.add(barrelRoot);

    const intactBarrel = new THREE.Group();
    barrelRoot.add(intactBarrel);

    const barrelH = 2.02;
    const baseR = 0.76;
    const bProfile: THREE.Vector2[] = [];
    const bSegs = 18;
    for (let i = 0; i <= bSegs; i++) {
      const t = i / bSegs;
      const y = (t - 0.5) * barrelH;
      const r = baseR + Math.sin(t * Math.PI) * 0.22;
      bProfile.push(new THREE.Vector2(r, y));
    }

    const sideTex = createCelBarrelSideTexture(tracker);
    const lidTex = createCelBarrelLidTexture(tracker);
    const oakSideMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ map: sideTex, gradientMap: toonGradient })
    );
    const oakLidMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ map: lidTex, gradientMap: toonGradient })
    );
    const ironHoopMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x252438, gradientMap: toonGradient })
    );
    const ropeHempMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xd4a353, gradientMap: toonGradient })
    );
    const oakRimMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x7c431f, gradientMap: toonGradient })
    );

    const barrelBody = new THREE.Mesh(
      tracker.trackGeo(new THREE.LatheGeometry(bProfile, 36)),
      oakSideMat
    );
    barrelBody.userData = { kind: "barrel" };
    intactBarrel.add(barrelBody);

    // Crisp Black Inverted-Hull Manga Ink Outline
    const outlineProfile = bProfile.map(
      (p, i) =>
        new THREE.Vector2(
          p.x + 0.048,
          i === 0 ? p.y - 0.032 : i === bSegs ? p.y + 0.032 : p.y
        )
    );
    intactBarrel.add(
      new THREE.Mesh(
        tracker.trackGeo(new THREE.LatheGeometry(outlineProfile, 36)),
        inkOutlineMat
      )
    );

    // Top & Bottom Carved Grand Line Compass Lids
    const lidGeo = tracker.trackGeo(
      new THREE.CylinderGeometry(baseR * 0.96, baseR * 0.96, 0.08, 34)
    );
    const topLid = new THREE.Mesh(lidGeo, oakLidMat);
    topLid.position.y = barrelH * 0.5 - 0.04;
    topLid.userData = { kind: "barrel" };
    intactBarrel.add(topLid);

    const botLid = new THREE.Mesh(lidGeo, oakLidMat);
    botLid.position.y = -barrelH * 0.5 + 0.04;
    intactBarrel.add(botLid);

    // Oak Lid Rim Toruses
    [barrelH * 0.5 - 0.01, -barrelH * 0.5 + 0.01].forEach((ry) => {
      const rim = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(baseR * 0.98, 0.048, 10, 34)),
        oakRimMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = ry;
      intactBarrel.add(rim);
    });

    // 4 Forged Iron Hoops
    [0.78, 0.34, -0.34, -0.78].forEach((hy) => {
      const t = (hy + barrelH * 0.5) / barrelH;
      const r = baseR + Math.sin(t * Math.PI) * 0.22 + 0.022;
      const hoop = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(r, 0.036, 10, 36)),
        ironHoopMat
      );
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      intactBarrel.add(hoop);
    });

    // Tied Golden-Hemp Pirate Rope Collar + Knot Tails around Upper Waist
    const ropeGroup = new THREE.Group();
    ropeGroup.position.y = 0.54;
    intactBarrel.add(ropeGroup);
    [0.04, -0.04].forEach((ry, idx) => {
      const coil = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(0.92, 0.044, 10, 34)),
        ropeHempMat
      );
      coil.rotation.x = Math.PI / 2 + (idx === 0 ? 0.04 : -0.04);
      coil.position.y = ry;
      ropeGroup.add(coil);
      const coilOut = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(0.92, 0.058, 8, 34)),
        inkOutlineMat
      );
      coilOut.rotation.copy(coil.rotation);
      coilOut.position.copy(coil.position);
      ropeGroup.add(coilOut);
    });
    // Knot Boss + 2 Hanging Hemp Tails on front starboard side
    const knotMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.115, 10, 10)),
      ropeHempMat
    );
    knotMesh.position.set(0.42, 0, 0.85);
    ropeGroup.add(knotMesh);
    [-1, 1].forEach((side) => {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.42, 0, 0.85),
        new THREE.Vector3(0.46 + side * 0.09, -0.22, 0.94),
        new THREE.Vector3(0.42 + side * 0.16, -0.48, 0.92),
      ]);
      const tail = new THREE.Mesh(
        tracker.trackGeo(new THREE.TubeGeometry(tailCurve, 8, 0.034, 7, false)),
        ropeHempMat
      );
      ropeGroup.add(tail);
    });

    // Generous Invisible Hit Cylinder for effortless barrel clicking
    const barrelHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 2.25, 16)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    barrelHitMesh.userData = { kind: "barrel" };
    intactBarrel.add(barrelHitMesh);

    // 4 Progressive Glowing Golden-Amber Conqueror's Haki Fracture Seam Webs!
    const crackGroups: THREE.Group[] = [];
    const hakiCrackOuterMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.96,
      })
    );
    const hakiCrackCoreMat = tracker.trackMat(
      new THREE.LineBasicMaterial({
        color: 0x1a040e,
        transparent: true,
        opacity: 0.95,
      })
    );
    for (let stage = 0; stage < 4; stage++) {
      const cg = new THREE.Group();
      cg.visible = false;
      const baseAngle = (stage / 4) * Math.PI * 2 + 0.35;
      for (let b = 0; b < 5; b++) {
        const pts: THREE.Vector3[] = [];
        let a = baseAngle + (b - 2) * 0.24;
        let y = (stage % 2 === 0 ? 0.28 : -0.24) + (b - 2) * 0.16;
        for (let s = 0; s <= 5; s++) {
          const t = THREE.MathUtils.clamp((y + barrelH * 0.5) / barrelH, 0.06, 0.94);
          const r = baseR + Math.sin(t * Math.PI) * 0.22 + 0.056;
          pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
          a += (Math.sin(stage * 9 + b * 5 + s * 3) * 0.5) * 0.34;
          y = THREE.MathUtils.clamp(
            y + Math.cos(stage * 7 + b * 4 + s * 6) * 0.34,
            -0.88,
            0.88
          );
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          tracker.trackGeo(new THREE.TubeGeometry(curve, 12, 0.017, 5, false)),
          hakiCrackOuterMat
        );
        const coreLine = new THREE.Line(
          tracker.trackGeo(new THREE.BufferGeometry().setFromPoints(pts)),
          hakiCrackCoreMat
        );
        cg.add(tube, coreLine);
      }
      intactBarrel.add(cg);
      crackGroups.push(cg);
    }

    /* ------------------------------------------------------------------------
       7. LEGENDARY TREASURE CORE: SPINNING GOLDEN STRAW HAT + ETERNAL LOG POSE
          COMPASS + 8 TWINKLING GRAND LINE STARS!
       ------------------------------------------------------------------------ */
    const coreGroup = new THREE.Group();
    coreGroup.visible = false;
    barrelRoot.add(coreGroup);

    const goldTreasureMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.84,
      })
    );
    const hatStrawMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.42,
        gradientMap: toonGradient,
      })
    );
    const hatRibbonMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.55,
        gradientMap: toonGradient,
      })
    );
    const logOrbMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.35,
        roughness: 0.14,
        metalness: 0.2,
        transparent: true,
        opacity: 0.78,
      })
    );
    const needleRedMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    const needleGoldMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );

    // Ornate Eternal Log Pose Pedestal & Twin Spinning Brass Gimbals
    const poseBase = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.46, 0.16, 20)),
      goldTreasureMat
    );
    poseBase.position.y = -0.68;
    const poseNeck = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 16)),
      goldTreasureMat
    );
    poseNeck.position.y = -0.52;

    const gimbalOuter = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.48, 0.036, 10, 36)),
      goldTreasureMat
    );
    gimbalOuter.position.y = -0.14;
    const gimbalInner = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.39, 0.028, 10, 32)),
      goldTreasureMat
    );
    gimbalInner.position.y = -0.14;
    gimbalInner.rotation.y = Math.PI / 2;

    const logOrb = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.28, 20, 16)),
      logOrbMat
    );
    logOrb.position.y = -0.14;

    // Eternal Log Pose Needle spinning steadily inside the orb
    const needleGroup = new THREE.Group();
    needleGroup.position.y = -0.14;
    const needleNorth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.055, 0.25, 6)),
      needleRedMat
    );
    needleNorth.rotation.x = Math.PI / 2;
    needleNorth.position.z = 0.12;
    const needleSouth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.055, 0.25, 6)),
      needleGoldMat
    );
    needleSouth.rotation.x = -Math.PI / 2;
    needleSouth.position.z = -0.12;
    needleGroup.add(needleNorth, needleSouth);

    // Legendary Golden Straw Hat perched regally atop the Eternal Pose!
    const strawHatGroup = new THREE.Group();
    strawHatGroup.position.set(0, 0.48, 0);
    strawHatGroup.rotation.set(0.14, 0, -0.12);

    const hatBrimGeo = tracker.trackGeo(
      new THREE.CylinderGeometry(0.68, 0.74, 0.055, 32)
    );
    const hatBrim = new THREE.Mesh(hatBrimGeo, hatStrawMat);
    const hatBrimOut = new THREE.Mesh(hatBrimGeo, inkOutlineMat);
    hatBrimOut.scale.set(1.045, 1.35, 1.045);

    const hatDomeGeo = tracker.trackGeo(
      new THREE.SphereGeometry(0.41, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    );
    const hatDome = new THREE.Mesh(hatDomeGeo, hatStrawMat);
    hatDome.position.y = 0.02;
    const hatDomeOut = new THREE.Mesh(hatDomeGeo, inkOutlineMat);
    hatDomeOut.position.y = 0.02;
    hatDomeOut.scale.setScalar(1.06);

    const hatBand = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.422, 0.422, 0.115, 24)),
      hatRibbonMat
    );
    hatBand.position.y = 0.085;

    strawHatGroup.add(hatBrim, hatBrimOut, hatDome, hatDomeOut, hatBand);

    // Radiant Golden Halo + 8 Twinkling Grand Line Stars orbiting the Treasure Core
    const coreHalo = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(1.04, 0.03, 12, 48)),
      goldTreasureMat
    );
    const starOrbitGroup = new THREE.Group();
    const starMeshes: THREE.Mesh[] = [];
    const starGeo = tracker.trackGeo(new THREE.OctahedronGeometry(0.095, 0));
    const starMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(
        Math.cos(a) * 1.24,
        Math.sin(a * 2) * 0.34,
        Math.sin(a) * 1.24
      );
      starOrbitGroup.add(star);
      starMeshes.push(star);
    }

    const coreHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(1.08, 12, 10)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    coreHitMesh.userData = { kind: "barrel" };

    coreGroup.add(
      poseBase,
      poseNeck,
      gimbalOuter,
      gimbalInner,
      logOrb,
      needleGroup,
      strawHatGroup,
      coreHalo,
      starOrbitGroup,
      coreHitMesh
    );

    /* ------------------------------------------------------------------------
       8. 48 REAL 3D WEATHERED OAK STAVE SPLINTERS & FORGED IRON HOOP SHARDS
          (ZERO GLASS SHARDS!) + SMASH BURST CHIPS + WHIRLPOOL SHOCKWAVE SPHERE
       ------------------------------------------------------------------------ */
    const shardGroup = new THREE.Group();
    shardGroup.visible = false;
    barrelRoot.add(shardGroup);

    const shards: OakShardRig[] = [];
    const oakStaveGeo = tracker.trackGeo(new THREE.BoxGeometry(0.18, 0.66, 0.075));
    const ironShardGeo = tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.065));
    const oakToneMats = [
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0x9a5b2c, gradientMap: toonGradient })
      ),
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0x7e451e, gradientMap: toonGradient })
      ),
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0xa86634, gradientMap: toonGradient })
      ),
    ];

    for (let i = 0; i < 48; i++) {
      const isIronHoop = i >= 34;
      const ang = (i / (isIronHoop ? 14 : 34)) * Math.PI * 2 + (isIronHoop ? 0.2 : (i % 3) * 0.14);
      const y = isIronHoop
        ? [-0.76, -0.32, 0.32, 0.76][i % 4]
        : (i / 34 - 0.5) * 1.72;
      const t = THREE.MathUtils.clamp((y + barrelH * 0.5) / barrelH, 0.08, 0.92);
      const r = baseR + Math.sin(t * Math.PI) * 0.22 + (isIronHoop ? 0.04 : 0);

      const mesh = new THREE.Mesh(
        isIronHoop ? ironShardGeo : oakStaveGeo,
        isIronHoop ? ironHoopMat : oakToneMats[i % oakToneMats.length]
      );
      if (!isIronHoop) {
        mesh.scale.set(
          0.75 + (i % 4) * 0.16,
          0.72 + ((i * 3) % 5) * 0.15,
          0.85 + (i % 3) * 0.18
        );
      } else {
        mesh.scale.set(0.95 + (i % 3) * 0.2, 1, 1);
      }

      const homePos = new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
      const homeRot = new THREE.Euler(0, ang, 0);
      mesh.position.copy(homePos);
      mesh.rotation.copy(homeRot);
      shardGroup.add(mesh);

      shards.push({
        mesh,
        homePos,
        homeRot,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    // Pooled 3D Oak Wood Splinter & Sea-Spray Smash Burst Particles (Clicks 1–4)
    const burstGroup = new THREE.Group();
    scene.add(burstGroup);
    const chipGeo = tracker.trackGeo(new THREE.BoxGeometry(0.13, 0.05, 0.05));
    const sprayDropGeo = tracker.trackGeo(new THREE.IcosahedronGeometry(0.085, 0));
    const sprayDropMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xbae6fd, gradientMap: toonGradient })
    );
    const burstChips: BurstChipRig[] = [];
    for (let i = 0; i < 28; i++) {
      const isWater = i % 2 === 0;
      const mesh = new THREE.Mesh(
        isWater ? sprayDropGeo : chipGeo,
        isWater ? sprayDropMat : oakToneMats[i % oakToneMats.length]
      );
      mesh.visible = false;
      burstGroup.add(mesh);
      burstChips.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.72,
        active: false,
      });
    }

    // 3D Ocean Whirlpool Shockwave Sphere + 4 Pooled Concentric Sea-Foam Shock Rings
    const shockSphereMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const shockSphere = new THREE.Mesh(
      tracker.trackGeo(new THREE.IcosahedronGeometry(1.15, 2)),
      shockSphereMat
    );
    shockSphere.visible = false;
    scene.add(shockSphere);

    const shockRingGeo = tracker.trackGeo(
      new THREE.TorusGeometry(1.0, 0.075, 10, 48)
    );
    shockRingGeo.rotateX(Math.PI / 2);
    const shockRings: ShockRingRig[] = [];
    for (let i = 0; i < 5; i++) {
      const mat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xe0f7ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(shockRingGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      shockRings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.9,
        maxScale: 7.2,
        riseSpeed: 0.6,
        active: false,
      });
    }

    const spawnShockRing = (opts: {
      y: number;
      colorHex: number;
      maxScale: number;
      maxLife: number;
      riseSpeed?: number;
    }) => {
      const slot =
        shockRings.find((r) => !r.active) ?? shockRings[0];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = opts.maxLife;
      slot.maxScale = opts.maxScale;
      slot.riseSpeed = opts.riseSpeed ?? 0.45;
      slot.mat.color.setHex(opts.colorHex);
      slot.mat.opacity = 0.92;
      slot.mesh.position.set(0, opts.y, 0);
      slot.mesh.scale.set(0.9, 1, 0.9);
      slot.mesh.visible = true;
    };

    const spawnSmashChips = (count: number, boost = 1) => {
      if (reducedMotion) return;
      let spawned = 0;
      for (let i = 0; i < burstChips.length && spawned < count; i++) {
        const c = burstChips[i];
        if (c.active && i < burstChips.length - count) continue;
        const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.45;
        const spd = (2.6 + Math.random() * 2.8) * boost;
        c.active = true;
        c.life = 0;
        c.maxLife = 0.56 + Math.random() * 0.34;
        c.pos.set(
          Math.cos(a) * 0.72,
          barrelRoot.position.y + (Math.random() - 0.5) * 1.1,
          Math.sin(a) * 0.72
        );
        c.vel.set(
          Math.cos(a) * spd,
          (2.2 + Math.random() * 2.8) * boost,
          Math.sin(a) * spd
        );
        c.rotVel.set(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        );
        c.mesh.position.copy(c.pos);
        c.mesh.scale.setScalar(1);
        c.mesh.visible = true;
        spawned++;
      }
    };

    /* ------------------------------------------------------------------------
       9. ADAPTIVE 5–15 CREW ASCENDING GRAND LINE HELIX
          Curved Portfolio Fronts + One Piece Sea Chart Backplates + Zero Overlap!
       ------------------------------------------------------------------------ */
    const helixGroup = new THREE.Group();
    scene.add(helixGroup);

    const cardRigs: HelixCardRig[] = [];
    const rayTargets: THREE.Object3D[] = [barrelHitMesh, coreHitMesh];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const { cardW, cardH, helixR, turns, vSpan } = helixSpec;

    // Front curved portfolio geometry (faces +Z)
    const frontGeo = tracker.trackGeo(new THREE.PlaneGeometry(cardW, cardH, 12, 2));
    const fAttr = frontGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < fAttr.count; v++) {
      const vx = fAttr.getX(v);
      fAttr.setZ(v, -0.125 * (vx * vx));
    }
    frontGeo.computeVertexNormals();

    // Matching curved Sea Chart Backplate geometry (faces -Z, identical curvature!)
    const backGeo = tracker.trackGeo(new THREE.PlaneGeometry(cardW, cardH, 12, 2));
    const bAttr = backGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < bAttr.count; v++) {
      const vx = bAttr.getX(v);
      bAttr.setZ(v, 0.125 * (vx * vx));
    }
    backGeo.rotateY(Math.PI);
    backGeo.translate(0, 0, -0.036);
    backGeo.computeVertexNormals();

    // Crisp Accent Bezel sandwiched cleanly between front & back (also serves as DoubleSide raycast hit target!)
    const frameGeo = tracker.trackGeo(
      new THREE.PlaneGeometry(cardW + 0.095, cardH + 0.095, 12, 2)
    );
    const frAttr = frameGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < frAttr.count; v++) {
      const vx = frAttr.getX(v);
      frAttr.setZ(v, -0.125 * (vx * vx) - 0.018);
    }
    frameGeo.computeVertexNormals();

    activeCrew.forEach((friend, idx) => {
      const frac = nCards <= 1 ? 0.5 : idx / (nCards - 1);
      const baseAngle = (idx / nCards) * Math.PI * 2 * turns;
      const baseY = nCards <= 1 ? 0.2 : (frac - 0.5) * vSpan + 0.15;

      const g = new THREE.Group();
      g.position.set(
        Math.sin(baseAngle) * helixR,
        baseY,
        Math.cos(baseAngle) * helixR
      );
      g.lookAt(0, baseY * 0.45, 0);
      g.rotateY(Math.PI);
      helixGroup.add(g);

      const frontTex = createHighResPortfolioFrontTexture(friend, maxAniso, tracker);
      const backTex = createOnePieceCardBackTexture(friend, idx, maxAniso, tracker);

      const frontMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: frontTex,
          side: THREE.FrontSide,
          transparent: false,
          opacity: 1,
        })
      );
      const backMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: backTex,
          side: THREE.FrontSide,
          transparent: false,
          opacity: 1,
        })
      );
      const trimMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(friend.accentHex),
          side: THREE.DoubleSide,
          transparent: false,
          opacity: 1,
        })
      );

      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.renderOrder = 3;
      const backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.renderOrder = 3;
      const frameMesh = new THREE.Mesh(frameGeo, trimMat);
      frameMesh.renderOrder = 2;
      frameMesh.userData = { kind: "card", friendId: friend.id, rigIndex: idx };

      g.add(frontMesh, backMesh, frameMesh);
      rayTargets.push(frameMesh);

      cardRigs.push({
        friend,
        index: idx,
        baseAngle,
        baseY,
        group: g,
        frontMat,
        backMat,
        trimMat,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        hoverAmt: 0,
        clearFade: 0,
      });
    });

    /* ------------------------------------------------------------------------
       10. INTERACTION: RAYCAST, 5-STAGE HAKI TREASURE BREAK & ZERO-G UPDRAFT
       ------------------------------------------------------------------------ */
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2(99, 99);
    const pointerWorld = new THREE.Vector3();
    const tmpWorldPos = new THREE.Vector3();
    const tmpToCard = new THREE.Vector3();
    const tmpLookTarget = new THREE.Vector3();
    const tmpFogTarget = new THREE.Color();
    const tmpCloudTarget = new THREE.Color();

    const cFogSunLight = new THREE.Color(0x6bbce8);
    const cFogStormLight = new THREE.Color(0x1b3058);
    const cFogSunDark = new THREE.Color(0x1e0e3c);
    const cFogStormDark = new THREE.Color(0x0b061d);

    const cCloudSunLight = new THREE.Color(0xfffdf6);
    const cCloudStormLight = new THREE.Color(0x475c82);
    const cCloudSunDark = new THREE.Color(0x6b4799);
    const cCloudStormDark = new THREE.Color(0x24173d);

    const cOutlineLight = new THREE.Color(0x160d29);
    const cOutlineDark = new THREE.Color(0x07040e);

    const cHemiSkySun = new THREE.Color(0xdbeeff);
    const cHemiSkyStorm = new THREE.Color(0x6b88b8);
    const cHemiSkyDark = new THREE.Color(0x7c5bc4);
    const cHemiGndLight = new THREE.Color(0x0e5e7d);
    const cHemiGndDark = new THREE.Color(0x1a0e38);
    const tmpColorA = new THREE.Color();
    const tmpColorB = new THREE.Color();

    let cachedRect = renderer.domElement.getBoundingClientRect();
    let lastRaycastMs = 0;
    let autoReassembleTid: number | null = null;

    let helixRotY = 0.38;
    let helixSpinVel = 0.12;
    let isDragging = false;
    let dragDist = 0;
    let lastX = 0;
    let lastY = 0;
    let shatteredNow = false;
    let shatterElapsed = 0;
    let hoveredCardIdNow: string | null = null;
    let dawnVal = seaStateRef.current === "sunlit" ? 1 : 0;
    let darkVal = isDarkRef.current ? 1 : 0;
    let funnelSurge = 0;

    const triggerTreasureBreak = () => {
      shatteredNow = true;
      shatterElapsed = 0;
      intactBarrel.visible = false;
      shardGroup.visible = true;
      coreGroup.visible = true;
      coreGroup.scale.setScalar(0.01);
      funnelSurge = 1.0;

      // 3 Concentric Ocean Whirlpool Foam Shockwave Rings!
      spawnShockRing({ y: -2.75, colorHex: 0x7dd3fc, maxScale: 9.2, maxLife: 1.05, riseSpeed: 0.25 });
      spawnShockRing({ y: -0.6, colorHex: 0xfde047, maxScale: 7.4, maxLife: 0.85, riseSpeed: 0.9 });
      spawnShockRing({ y: 0.5, colorHex: 0xffffff, maxScale: 5.8, maxLife: 0.72, riseSpeed: 1.35 });
      spawnSmashChips(24, 1.35);

      if (!reducedMotion) {
        // 90ms Kuro-Koma B&W Sakuga Impact Cut + ドン!! stamp!
        setImpactCut(true);
        setDonFlash(true);
        timersRef.current.push(
          window.setTimeout(() => setImpactCut(false), 90),
          window.setTimeout(() => setDonFlash(false), 620)
        );

        // Expanding 3D Ocean Whirlpool Shockwave Sphere!
        shockSphere.visible = true;
        shockSphere.scale.setScalar(0.85);
        shockSphereMat.opacity = 0.9;
        shockSphereMat.color.setHex(isDarkRef.current ? 0xc084fc : 0x7dd3fc);
        gsap.killTweensOf(shockSphere.scale);
        gsap.killTweensOf(shockSphereMat);
        gsap.to(shockSphere.scale, {
          x: 6.8,
          y: 6.8,
          z: 6.8,
          duration: 0.78,
          ease: "power3.out",
        });
        gsap.to(shockSphereMat, {
          opacity: 0,
          duration: 0.78,
          ease: "power2.out",
          onComplete: () => {
            shockSphere.visible = false;
          },
        });

        // GSAP Camera FOV Impact Punch (43 -> 54 -> 43) + Micro-Shake!
        camRig.shake = 0.32;
        gsap
          .timeline()
          .to(camRig, { fov: 54, duration: 0.11, ease: "power2.out" })
          .to(camRig, { fov: 43, duration: 0.65, ease: "power3.out" });
      }

      gsap.to(coreGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.72,
        ease: "elastic.out(1, 0.46)",
      });

      shards.forEach((s) => {
        s.mesh.position.copy(s.homePos);
        s.mesh.rotation.copy(s.homeRot);
        const dir = s.homePos.clone().normalize();
        const speed = 3.8 + Math.random() * 4.8;
        s.vel.copy(dir).multiplyScalar(speed);
        s.vel.y += 0.9 + Math.random() * 2.6;
        s.rotVel.set(
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11
        );
      });

      if (sfxRef.current) barrelOathAudio.playGrandLineClimax();
      if (autoReassembleTid !== null) window.clearTimeout(autoReassembleTid);
      autoReassembleTid = window.setTimeout(() => {
        autoReassembleTid = null;
        reassembleBarrel();
      }, 3800);
      timersRef.current.push(autoReassembleTid);
    };

    const reassembleBarrel = () => {
      if (autoReassembleTid !== null) {
        window.clearTimeout(autoReassembleTid);
        autoReassembleTid = null;
      }
      if (!shatteredNow) return;
      shatteredNow = false;
      setCrackStage(0);
      crackGroups.forEach((cg) => {
        cg.visible = false;
      });
      funnelSurge = 0.55;
      spawnShockRing({ y: -0.2, colorHex: 0x38bdf8, maxScale: 4.8, maxLife: 0.65, riseSpeed: 0.5 });

      const tl = gsap.timeline({
        onComplete: () => {
          shardGroup.visible = false;
          coreGroup.visible = false;
          intactBarrel.visible = true;
          gsap.fromTo(
            intactBarrel.scale,
            { x: 1.16, y: 0.84, z: 1.16 },
            { x: 1, y: 1, z: 1, duration: 0.48, ease: "elastic.out(1, 0.44)" }
          );
        },
      });
      tl.to(coreGroup.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.28 }, 0);
      shards.forEach((s, i) => {
        tl.to(
          s.mesh.position,
          {
            x: s.homePos.x,
            y: s.homePos.y,
            z: s.homePos.z,
            duration: 0.66,
            ease: "power3.inOut",
          },
          (i % 12) * 0.014
        );
        tl.to(
          s.mesh.rotation,
          {
            x: s.homeRot.x,
            y: s.homeRot.y,
            z: s.homeRot.z,
            duration: 0.66,
            ease: "power3.inOut",
          },
          (i % 12) * 0.014
        );
      });
      if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.18);
    };

    const hitBarrel = () => {
      if (shatteredNow) {
        reassembleBarrel();
        return;
      }
      const next = Math.min(5, crackRef.current + 1);
      setCrackStage(next);

      if (next < 5) {
        for (let i = 0; i < crackGroups.length; i++) {
          crackGroups[i].visible = i < next;
        }
        funnelSurge = Math.max(funnelSurge, 0.35 + next * 0.09);
        camRig.shake = 0.09 + next * 0.03;
        spawnSmashChips(10 + next * 3, 0.85 + next * 0.12);
        spawnShockRing({
          y: 0.05,
          colorHex: next >= 3 ? 0xfbbf24 : 0xbae6fd,
          maxScale: 3.4 + next * 0.45,
          maxLife: 0.55,
          riseSpeed: 0.8,
        });
        if (sfxRef.current) barrelOathAudio.playBarrelStomp(0.86 + next * 0.11);

        gsap.killTweensOf(intactBarrel.scale);
        gsap
          .timeline()
          .to(intactBarrel.scale, {
            x: 1.18,
            y: 0.81,
            z: 1.18,
            duration: 0.075,
            ease: "power2.out",
          })
          .to(intactBarrel.scale, {
            x: 1,
            y: 1,
            z: 1,
            duration: 0.46,
            ease: "elastic.out(1, 0.42)",
          });
      } else {
        triggerTreasureBreak();
      }
    };

    const focusCard = (friendId: string | null) => {
      gsap.killTweensOf(camRig);
      if (!friendId) {
        gsap.to(camRig, {
          panX: 0,
          targetY: 0.15,
          dist: helixSpec.baseCamDist,
          duration: 0.72,
          ease: "power3.out",
        });
        return;
      }
      const rig = cardRigs.find((r) => r.friend.id === friendId);
      if (!rig) return;
      const desiredRot = -rig.baseAngle;
      let delta = (desiredRot - helixRotY) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;

      const tweenObj = { r: helixRotY };
      gsap.to(tweenObj, {
        r: helixRotY + delta,
        duration: 0.82,
        ease: "power3.out",
        onUpdate: () => {
          helixRotY = tweenObj.r;
        },
      });
      gsap.to(camRig, {
        panX: host.clientWidth >= 1024 ? 1.55 : 0,
        targetY: zeroGRef.current ? 0.3 : rig.baseY,
        dist: helixSpec.baseCamDist - 0.9,
        duration: 0.82,
        ease: "power3.out",
      });
    };

    const toggleZeroG = (next: boolean) => {
      funnelSurge = 0.65;
      if (next) {
        spawnShockRing({
          y: -2.4,
          colorHex: 0x7dd3fc,
          maxScale: 8.6,
          maxLife: 0.95,
          riseSpeed: 1.5,
        });
        cardRigs.forEach((rig) => {
          rig.vel.set(
            (Math.random() - 0.5) * 1.4,
            0.55 + Math.random() * 1.1,
            (Math.random() - 0.5) * 1.3
          );
          rig.rotVel.set(
            (Math.random() - 0.5) * 0.36,
            (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 0.26
          );
        });
      } else {
        cardRigs.forEach((rig) => {
          rig.vel.set(0, 0, 0);
          rig.rotVel.set(0, 0, 0);
        });
      }
    };

    if (zeroGRef.current) {
      toggleZeroG(true);
    }

    actionsRef.current = {
      focusCard,
      hitBarrel,
      reassembleBarrel,
      toggleZeroG,
      triggerStormFlash: () => {
        if (!reducedMotion) storm.triggerLightning();
      },
    };

    const domEl = renderer.domElement;
    domEl.style.touchAction = "pan-y";

    const updateNDC = (e: PointerEvent) => {
      pointerNDC.x =
        ((e.clientX - cachedRect.left) / Math.max(1, cachedRect.width)) * 2 - 1;
      pointerNDC.y =
        -((e.clientY - cachedRect.top) / Math.max(1, cachedRect.height)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      cachedRect = domEl.getBoundingClientRect();
      isDragging = true;
      dragDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      helixSpinVel = 0;
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNDC(e);
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDist += Math.hypot(dx, dy);
        helixRotY += dx * 0.0082;
        helixSpinVel = dx * 0.14;
        camRig.pitch = THREE.MathUtils.clamp(
          camRig.pitch + dy * 0.004,
          -0.22,
          0.44
        );
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }

      const nowMs = performance.now();
      if (nowMs - lastRaycastMs < 32) return;
      lastRaycastMs = nowMs;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(rayTargets, false);
      const pickHit = () => {
        const top = hits[0]?.object;
        if (!top) return undefined;
        // If a front-center sightline-parted card is faded out directly over the Oak Barrel, click through to the barrel!
        if (top.userData.kind === "card") {
          const rigIdx = Number(top.userData.rigIndex);
          const rig = cardRigs[rigIdx];
          if (rig && rig.clearFade > 0.45) {
            const barrelBehind = hits.find((h) => h.object.userData.kind === "barrel");
            if (barrelBehind) return barrelBehind.object;
          }
        }
        return top;
      };
      const first = pickHit();
      if (first?.userData.kind === "card") {
        const fid = String(first.userData.friendId);
        if (hoveredCardIdNow !== fid) {
          hoveredCardIdNow = fid;
          setHoveredId(fid);
          setHoveredBarrel(false);
          domEl.style.cursor = "pointer";
        }
      } else if (first?.userData.kind === "barrel") {
        if (hoveredCardIdNow !== null) {
          hoveredCardIdNow = null;
          setHoveredId(null);
        }
        setHoveredBarrel(true);
        domEl.style.cursor = "pointer";
      } else {
        if (hoveredCardIdNow !== null) {
          hoveredCardIdNow = null;
          setHoveredId(null);
        }
        setHoveredBarrel(false);
        domEl.style.cursor = "grab";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (dragDist < 8) {
        updateNDC(e);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(rayTargets, false);
        let first = hits[0]?.object;
        if (first?.userData.kind === "card") {
          const rigIdx = Number(first.userData.rigIndex);
          const rig = cardRigs[rigIdx];
          if (rig && rig.clearFade > 0.45) {
            const barrelBehind = hits.find((h) => h.object.userData.kind === "barrel");
            if (barrelBehind) first = barrelBehind.object;
          }
        }
        if (first?.userData.kind === "barrel") {
          hitBarrel();
        } else if (first?.userData.kind === "card") {
          const fid = String(first.userData.friendId);
          setSelectedId(fid);
          focusCard(fid);
          if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.1);
        } else if (zeroGRef.current) {
          // Clicking empty ocean/sky in Zero-G Adrift fires a 3D Ocean Updraft Wave Pulse!
          funnelSurge = 0.9;
          spawnShockRing({
            y: -2.6,
            colorHex: 0xbae6fd,
            maxScale: 9.4,
            maxLife: 1.0,
            riseSpeed: 2.1,
          });
          spawnShockRing({
            y: -1.4,
            colorHex: 0xfde047,
            maxScale: 6.8,
            maxLife: 0.78,
            riseSpeed: 2.4,
          });
          cardRigs.forEach((rig) => {
            tmpToCard.copy(rig.group.position).normalize();
            rig.vel.addScaledVector(tmpToCard, 1.15);
            rig.vel.y += 1.45 + Math.random() * 0.55;
          });
          if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.36);
        }
      }
    };

    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("pointercancel", onPointerUp);

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const onContextRestored = () => {
      contextLost = false;
      if (inView && !document.hidden && !rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(1, host.clientWidth);
      const nh = Math.max(1, host.clientHeight);
      helixSpec = getAdaptiveHelixSpec(nCards, nw);
      if (!selectedRef.current) {
        camRig.dist = helixSpec.baseCamDist;
      }
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      cachedRect = domEl.getBoundingClientRect();
    });
    resizeObserver.observe(host);

    let rafId = 0;
    let inView = true;
    let lastNow = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      if (!inView || document.hidden || contextLost) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (Math.abs(camera.fov - camRig.fov) > 0.05) {
        camera.fov = camRig.fov;
        camera.updateProjectionMatrix();
      }

      // Smoothly transition Sunlit Sea <-> Storm Squall & Light <-> Dark
      const targetDawn = seaStateRef.current === "sunlit" ? 1 : 0;
      const targetDark = isDarkRef.current ? 1 : 0;
      const lerpAmt = 1 - Math.exp(-3.4 * dt);
      dawnVal += (targetDawn - dawnVal) * lerpAmt;
      darkVal += (targetDark - darkVal) * lerpAmt;
      funnelSurge *= Math.exp(-3.2 * dt);

      // Update Storm rain, mist, lightning & golden dawn sparks
      const flash = storm.update(elapsed, dt, dawnVal, darkVal, reducedMotion);

      // Update Sky Dome, Sunbeams & Soaring Seagulls
      sky.uniforms.uFlash.value = flash;
      sky.update(elapsed, dt, dawnVal, darkVal, reducedMotion);

      // Sync atmospheric Fog with Sky & Ocean seamlessly
      tmpColorA.lerpColors(cFogStormLight, cFogSunLight, dawnVal);
      tmpColorB.lerpColors(cFogStormDark, cFogSunDark, dawnVal);
      tmpFogTarget.lerpColors(tmpColorA, tmpColorB, darkVal);
      fog.color.copy(tmpFogTarget);
      fog.density = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.0195, 0.013, dawnVal),
        THREE.MathUtils.lerp(0.0215, 0.015, dawnVal),
        darkVal
      );

      // Update Cel-Shaded Ocean Maelstrom
      ocean.uniforms.uTime.value = elapsed;
      ocean.uniforms.uAmp.value =
        THREE.MathUtils.lerp(1.12, 0.64, dawnVal) + funnelSurge * 0.35;
      ocean.uniforms.uDawn.value = dawnVal;
      ocean.uniforms.uDark.value = darkVal;
      ocean.uniforms.uFlash.value = flash;
      ocean.uniforms.uFogColor.value.copy(fog.color);
      ocean.uniforms.uFogDensity.value = fog.density;

      // Update Lighting Rig
      tmpColorA.lerpColors(cHemiSkyStorm, cHemiSkySun, dawnVal);
      hemiLight.color.lerpColors(tmpColorA, cHemiSkyDark, darkVal * 0.85);
      hemiLight.groundColor.lerpColors(cHemiGndLight, cHemiGndDark, darkVal);
      hemiLight.intensity = THREE.MathUtils.lerp(0.92, 1.24, dawnVal) + flash * 0.65;
      sunLight.intensity = THREE.MathUtils.lerp(0.95, 1.75, dawnVal) * (1 - darkVal * 0.25) + flash * 0.9;
      vortexBounceLight.color.setHex(darkVal > 0.5 ? 0x818cf8 : 0x38bdf8);
      vortexBounceLight.intensity = 3.2 + funnelSurge * 3.5 + Math.sin(elapsed * 4.2) * 0.45;
      treasureLight.intensity = shatteredNow
        ? 4.6 + Math.sin(elapsed * 6.0) * 0.7
        : 0.4 + crackRef.current * 0.75;

      inkOutlineMat.color.lerpColors(cOutlineLight, cOutlineDark, darkVal);

      // Update Swirling Knock-Up Stream Water Funnel
      funnelUniforms.uTime.value = reducedMotion ? 0 : elapsed;
      funnelUniforms.uDawn.value = dawnVal;
      funnelUniforms.uDark.value = darkVal;
      funnelUniforms.uFlash.value = flash;
      funnelUniforms.uSurge.value = funnelSurge;

      // Drift Puffy 3D Sky Island Cumulonimbus Clouds & Tint to Sea State
      tmpColorA.lerpColors(cCloudStormLight, cCloudSunLight, dawnVal);
      tmpColorB.lerpColors(cCloudStormDark, cCloudSunDark, dawnVal);
      tmpCloudTarget.lerpColors(tmpColorA, tmpColorB, darkVal);
      cloudMat.color.copy(tmpCloudTarget);
      if (!reducedMotion) {
        skyCloudsGroup.rotation.y += 0.014 * dt;
      }

      // Dark Mode Special Detail: 3 Eerie Circling 3D Sea King Silhouettes!
      seaKingsGroup.visible = darkVal > 0.08;
      if (seaKingsGroup.visible) {
        seaKings.forEach((sk) => {
          const headAngle =
            sk.phase + (reducedMotion ? 0 : elapsed * sk.speed);
          const dirSign = sk.speed >= 0 ? 1 : -1;
          const headY =
            sk.baseY + Math.sin(elapsed * 2.2 + sk.phase) * 0.28;
          sk.head.position.set(
            Math.cos(headAngle) * sk.orbitR,
            headY,
            Math.sin(headAngle) * sk.orbitR
          );
          // Point head tangent along circular swim path
          const aheadA = headAngle + dirSign * 0.12;
          tmpLookTarget.set(
            Math.cos(aheadA) * sk.orbitR,
            headY,
            Math.sin(aheadA) * sk.orbitR
          );
          sk.head.lookAt(tmpLookTarget);

          for (let s = 0; s < sk.segments.length; s++) {
            const seg = sk.segments[s];
            const segAngle = headAngle - dirSign * (s + 1) * 0.095;
            const waveBob = Math.sin(elapsed * 2.8 + sk.phase - s * 0.72) * 0.34;
            const radWiggle = Math.cos(elapsed * 2.4 - s * 0.65) * 0.22;
            const sr = sk.orbitR + radWiggle;
            seg.position.set(
              Math.cos(segAngle) * sr,
              sk.baseY - 0.06 + waveBob,
              Math.sin(segAngle) * sr
            );
            seg.rotation.y = -segAngle;
          }
        });
      }

      // Buoyant Weathered Oak Barrel Bobbing Upright in the Knock-Up Stream Eye (clamped pointer tilt!)
      if (!reducedMotion) {
        const waveIntensity = THREE.MathUtils.lerp(1.25, 0.85, dawnVal);
        const safePtrX = Math.abs(pointerNDC.x) <= 1 ? pointerNDC.x : 0;
        const safePtrY = Math.abs(pointerNDC.y) <= 1 ? pointerNDC.y : 0;
        barrelRoot.position.y =
          Math.sin(elapsed * 1.9) * 0.19 * waveIntensity + funnelSurge * 0.22;
        barrelRoot.rotation.y += (shatteredNow ? 0.72 : 0.34) * dt;
        barrelRoot.rotation.x = THREE.MathUtils.lerp(
          barrelRoot.rotation.x,
          safePtrY * 0.14 + Math.cos(elapsed * 1.4) * 0.06 * waveIntensity,
          1 - Math.exp(-5 * dt)
        );
        barrelRoot.rotation.z = THREE.MathUtils.lerp(
          barrelRoot.rotation.z,
          -safePtrX * 0.12 + Math.sin(elapsed * 1.6) * 0.08 * waveIntensity,
          1 - Math.exp(-5 * dt)
        );
      }

      // Animate Treasure Break Shards & Spinning Golden Straw Hat + Eternal Log Pose!
      if (shatteredNow) {
        shatterElapsed += dt;
        const slowMo = shatterElapsed < 0.36 ? 1 : 0.24;
        shards.forEach((s) => {
          s.mesh.position.addScaledVector(s.vel, dt * slowMo);
          s.vel.multiplyScalar(Math.exp(-1.05 * dt));
          s.mesh.rotation.x += s.rotVel.x * dt * slowMo;
          s.mesh.rotation.y += s.rotVel.y * dt * slowMo;
          s.mesh.rotation.z += s.rotVel.z * dt * slowMo;
        });
        coreGroup.rotation.y += 1.75 * dt;
        gimbalOuter.rotation.x += 1.4 * dt;
        gimbalInner.rotation.z -= 1.85 * dt;
        needleGroup.rotation.y = -coreGroup.rotation.y + Math.sin(elapsed * 4) * 0.08;
        coreHalo.rotation.x += 1.3 * dt;
        starOrbitGroup.rotation.y -= 2.4 * dt;
        starMeshes.forEach((st, idx) => {
          const twinkle = 0.72 + Math.sin(elapsed * 7.5 + idx * 1.4) * 0.42;
          st.scale.setScalar(twinkle);
        });
      }

      // Update Wood Splinter & Sea-Spray Smash Chips
      for (let i = 0; i < burstChips.length; i++) {
        const c = burstChips[i];
        if (!c.active) continue;
        c.life += dt;
        if (c.life >= c.maxLife) {
          c.active = false;
          c.mesh.visible = false;
          continue;
        }
        c.vel.y -= 11.5 * dt;
        c.pos.addScaledVector(c.vel, dt);
        c.mesh.position.copy(c.pos);
        c.mesh.rotation.x += c.rotVel.x * dt;
        c.mesh.rotation.y += c.rotVel.y * dt;
        c.mesh.rotation.z += c.rotVel.z * dt;
        const rem = 1 - c.life / c.maxLife;
        c.mesh.scale.setScalar(Math.max(0.05, rem * 1.1));
      }

      // Update Expanding 3D Sea-Foam Shockwave Rings
      for (let i = 0; i < shockRings.length; i++) {
        const sr = shockRings[i];
        if (!sr.active) continue;
        sr.life += dt;
        const p = sr.life / sr.maxLife;
        if (p >= 1) {
          sr.active = false;
          sr.mesh.visible = false;
          continue;
        }
        const easeOut = 1 - Math.pow(1 - p, 3);
        const sc = THREE.MathUtils.lerp(0.9, sr.maxScale, easeOut);
        sr.mesh.scale.set(sc, Math.max(0.08, 1 - p * 0.7), sc);
        sr.mesh.position.y += sr.riseSpeed * dt;
        sr.mat.opacity = (1 - p) * 0.9;
      }

      // Helix Rotation
      if (!isDragging && !selectedRef.current && !reducedMotion) {
        helixRotY += (0.125 + helixSpinVel) * dt;
        helixSpinVel *= Math.exp(-3.4 * dt);
      } else if (!isDragging) {
        helixSpinVel *= Math.exp(-6 * dt);
      }
      helixGroup.rotation.y = helixRotY;

      pointerWorld.set(pointerNDC.x * 5.2, pointerNDC.y * 3.2, 2.2);

      // Update 5–15 Ascending Grand Line Helix Cards + Knock-Up Zero-G Adrift + Sightline Parting
      cardRigs.forEach((rig) => {
        const isHov = rig.friend.id === hoveredCardIdNow;
        const isSel = rig.friend.id === selectedRef.current;
        rig.hoverAmt +=
          ((isHov || isSel ? 1 : 0) - rig.hoverAmt) * (1 - Math.exp(-10 * dt));

        if (zeroGRef.current && !reducedMotion) {
          if (isSel) {
            rig.vel.multiplyScalar(Math.exp(-8 * dt));
            const targetLocalX = Math.sin(-helixRotY) * 4.15;
            const targetLocalZ = Math.cos(-helixRotY) * 4.15;
            rig.group.position.x = THREE.MathUtils.lerp(
              rig.group.position.x,
              targetLocalX,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.position.y = THREE.MathUtils.lerp(
              rig.group.position.y,
              0.3,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.position.z = THREE.MathUtils.lerp(
              rig.group.position.z,
              targetLocalZ,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.lookAt(camera.position);
          } else if (isHov) {
            rig.vel.multiplyScalar(Math.exp(-6.5 * dt));
            rig.group.lookAt(camera.position);
          } else {
            // Gentle buoyant Knock-Up Stream sea-wind swirl
            rig.vel.y += Math.sin(elapsed * 1.4 + rig.index) * 0.25 * dt;
            rig.group.position.addScaledVector(rig.vel, dt);
            rig.group.rotation.x += rig.rotVel.x * dt;
            rig.group.rotation.y += rig.rotVel.y * dt;
            rig.group.rotation.z += rig.rotVel.z * dt;
          }

          // Keep Zero-G cards safely buoyant above the ocean surface & around the geyser
          const radialXZ = Math.hypot(rig.group.position.x, rig.group.position.z);
          if (radialXZ > helixR + 1.35) {
            rig.vel.x -= rig.group.position.x * 0.36 * dt;
            rig.vel.z -= rig.group.position.z * 0.36 * dt;
          } else if (radialXZ < 2.75 && radialXZ > 0.01) {
            rig.vel.x += (rig.group.position.x / radialXZ) * 1.45 * dt;
            rig.vel.z += (rig.group.position.z / radialXZ) * 1.45 * dt;
          }
          if (rig.group.position.y < -1.45) {
            rig.vel.y += 2.2 * dt;
          } else if (rig.group.position.y > 3.55) {
            rig.vel.y -= 1.8 * dt;
          }

          if (!isHov && !isSel) {
            tmpToCard.copy(rig.group.position).sub(pointerWorld);
            const pd = tmpToCard.length();
            if (pd < 2.25 && pd > 0.01) {
              rig.vel.addScaledVector(tmpToCard.divideScalar(pd), 1.55 * dt);
            }
          }
          rig.vel.multiplyScalar(Math.exp(-0.28 * dt));
          rig.vel.clampLength(0, 2.6);
        } else {
          const bob = reducedMotion
            ? 0
            : Math.sin(elapsed * 1.45 + rig.index * 0.95) * 0.095;
          // During Treasure Break, smoothly part the helix ring outward so the Golden Straw Hat Core shines unobstructed!
          const shatterSpread = shatteredNow ? 1.35 : 0;
          const rNow = helixR + shatterSpread + rig.hoverAmt * 0.38;
          const tx = Math.sin(rig.baseAngle) * rNow;
          const tz = Math.cos(rig.baseAngle) * rNow;
          rig.group.position.x = THREE.MathUtils.lerp(
            rig.group.position.x,
            tx,
            1 - Math.exp(-7 * dt)
          );
          rig.group.position.y = THREE.MathUtils.lerp(
            rig.group.position.y,
            rig.baseY + bob + rig.hoverAmt * 0.16,
            1 - Math.exp(-7 * dt)
          );
          rig.group.position.z = THREE.MathUtils.lerp(
            rig.group.position.z,
            tz,
            1 - Math.exp(-7 * dt)
          );
          rig.group.lookAt(0, rig.baseY * 0.45, 0);
          rig.group.rotateY(Math.PI);
        }

        // AUTOMATIC FRONT-CENTER BARREL SIGHTLINE PARTING!
        // Any unselected card sweeping directly in front of the center Oak Barrel or Treasure Core softly fades out!
        rig.group.getWorldPosition(tmpWorldPos);
        const blocksBarrelCenter =
          !isSel &&
          !isHov &&
          tmpWorldPos.z > 1.8 &&
          Math.abs(tmpWorldPos.x - camRig.panX) < (shatteredNow ? 2.7 : 2.15) &&
          Math.abs(tmpWorldPos.y) < (shatteredNow ? 2.2 : 1.85);
        rig.clearFade +=
          ((blocksBarrelCenter ? 1 : 0) - rig.clearFade) * (1 - Math.exp(-9 * dt));
        const op = THREE.MathUtils.lerp(1, shatteredNow ? 0.16 : 0.22, rig.clearFade);
        const needTrans = op < 0.985;
        if (rig.frontMat.transparent !== needTrans) {
          rig.frontMat.transparent = needTrans;
          rig.backMat.transparent = needTrans;
          rig.trimMat.transparent = needTrans;
        }
        rig.frontMat.opacity = op;
        rig.backMat.opacity = op;
        rig.trimMat.opacity = op;

        rig.group.scale.setScalar(1 + rig.hoverAmt * 0.12);
      });

      // Camera positioning with vertical elevation glide (camRig.targetY) & impact micro-shake
      camRig.shake *= Math.exp(-9 * dt);
      const sx = camRig.shake > 0.004 ? (Math.random() - 0.5) * camRig.shake : 0;
      const sy = camRig.shake > 0.004 ? (Math.random() - 0.5) * camRig.shake : 0;

      camera.position.set(
        camRig.panX + sx,
        camRig.targetY + Math.sin(camRig.pitch) * camRig.dist + sy,
        Math.cos(camRig.pitch) * camRig.dist
      );
      camera.lookAt(camRig.panX, camRig.targetY, 0);

      renderer.render(scene, camera);
    };

    const resumeIfReady = () => {
      if (inView && !document.hidden && !contextLost && !rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        resumeIfReady();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) {
          resumeIfReady();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    rafId = requestAnimationFrame(animate);

    return () => {
      actionsRef.current = null;
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointercancel", onPointerUp);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);
      gsap.killTweensOf(camRig);
      gsap.killTweensOf(intactBarrel.scale);
      gsap.killTweensOf(coreGroup.scale);
      gsap.killTweensOf(shockSphere.scale);
      gsap.killTweensOf(shockSphereMat);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      if (domEl.parentNode === host) host.removeChild(domEl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crewKey]);

  const integrityPct = Math.max(0, 100 - crackStage * 20);
  const isStorm = seaState === "storm";

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Grand Line Knock-Up Stream Sea Helix and Oak Pirate Barrel"
      className={`relative h-[calc(100svh-124px)] min-h-[580px] max-h-[840px] w-full overflow-hidden rounded-[26px] border-[3px] border-border-ink shadow-[8px_9px_0_var(--color-shadow-cel)] ${
        impactCut ? "invert contrast-150" : ""
      } ${
        isDark
          ? "bg-[#0D0720] text-white"
          : isStorm
            ? "bg-[#15284A] text-white"
            : "bg-[#1972A4] text-white"
      }`}
    >
      {/* Top & Bottom Contrast Vignettes (Pure Linear Gradients — Zero backdrop-blur!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,10,24,0.68) 0%, rgba(8,10,24,0.22) 60%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24"
        style={{
          background:
            "linear-gradient(0deg, rgba(6,10,24,0.82) 0%, rgba(6,10,24,0.3) 62%, transparent 100%)",
        }}
      />

      {/* Full-Bleed One Piece Grand Line WebGL Canvas */}
      {webglReady ? (
        <div ref={canvasHostRef} className="h-full w-full select-none" />
      ) : (
        <div className="flex h-full items-center justify-center p-8 text-center font-mono text-sm text-white">
          WebGL unavailable — pick any nakama below to inspect their portfolio.
        </div>
      )}

      {/* ANIME CLIMAX TREASURE BREAK STAMP (ドン!!) */}
      {donFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <span
            className="select-none font-display text-7xl font-black tracking-tighter text-[#FDE047] sm:text-8xl"
            style={{
              textShadow:
                "5px 6px 0 #140924, -3px -3px 0 #140924, 3px -3px 0 #140924, -3px 3px 0 #140924",
              transform: "rotate(-6deg)",
            }}
          >
            ドン!!
          </span>
        </div>
      )}

      {/* TOP 6G-STYLE ONE PIECE HUD + LIVE BARREL INTEGRITY METER */}
      <div className="pointer-events-none absolute top-4 right-4 left-4 z-20 flex flex-wrap items-start justify-between gap-2.5">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="inline-flex w-fit items-center gap-2 rounded-2xl border border-white/22 bg-[#0B0718]/88 px-3 py-1 font-mono text-[10.5px] font-extrabold tracking-widest text-white uppercase">
            <span className="h-2 w-2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]" />
            <span>03 · GRAND LINE KNOCK-UP STREAM HELIX</span>
          </div>

          {/* Live Oak Barrel Integrity Bar */}
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-[#0B0718]/88 px-3 py-1">
            <div className="h-2.5 w-24 overflow-hidden rounded-full border border-white/25 bg-[#140B24]">
              <div
                className="h-full transition-[width,background-color] duration-200"
                style={{
                  width: `${integrityPct}%`,
                  backgroundColor:
                    integrityPct === 0
                      ? "#FDE047"
                      : integrityPct <= 40
                        ? "#F97316"
                        : "#38BDF8",
                }}
              />
            </div>
            <span className="font-mono text-[10px] font-extrabold tracking-wide text-white/95">
              {crackStage >= 5
                ? "ドン!! TREASURE BREAK · STRAW HAT CORE EXPOSED"
                : `INTEGRITY ${integrityPct}% · CLICK OAK BARREL`}
            </span>
          </div>
        </div>

        {/* One Piece Tactile Control Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleZeroG}
            className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 font-mono text-[11px] font-extrabold transition ${
              zeroG
                ? "border-border-ink bg-punch text-white shadow-[3px_3px_0_var(--color-shadow-cel)]"
                : "border-border-ink bg-surface/96 text-ink hover:bg-surface-alt"
            }`}
          >
            <Orbit className="h-3.5 w-3.5" />
            Zero-G Adrift: {zeroG ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={handleToggleSeaState}
            className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 font-mono text-[11px] font-extrabold transition ${
              isStorm
                ? "border-border-ink bg-[#1E1B4B] text-[#FDE047] shadow-[3px_3px_0_var(--color-shadow-cel)]"
                : "border-border-ink bg-[#FEF3C7] text-[#78350F] shadow-[3px_3px_0_var(--color-shadow-cel)]"
            }`}
          >
            {isStorm ? (
              <>
                <CloudLightning className="h-3.5 w-3.5" />
                Storm Squall
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5" />
                Sunlit Sea
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              crackStage >= 5
                ? actionsRef.current?.reassembleBarrel()
                : actionsRef.current?.hitBarrel()
            }
            className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface/96 px-3 py-1.5 font-mono text-[11px] font-extrabold text-ink hover:bg-surface-alt"
          >
            {crackStage >= 5 ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                Reassemble
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                Haki Smash ({crackStage}/5)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSfxEnabled((s) => !s)}
            aria-label={sfxEnabled ? "Mute SFX" : "Enable SFX"}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-2 border-border-ink bg-surface/96 text-ink"
          >
            {sfxEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 opacity-60" />
            )}
          </button>
        </div>
      </div>

      {/* FLOATING NON-BLOCKING HOVER PILL */}
      {(hoveredFriend || hoveredBarrel) && !selectedFriend && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-20 -translate-x-1/2">
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-border-ink bg-surface/96 px-3.5 py-1 font-mono text-[11px] font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)]">
            {hoveredFriend ? (
              <>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: hoveredFriend.accentHex }}
                />
                <span>
                  Inspect {hoveredFriend.name} · {hoveredFriend.domainLabel}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>
                  {crackStage >= 5
                    ? "Click Straw Hat Core to Reassemble Oak Barrel"
                    : crackStage >= 4
                      ? "1 MORE HAKI SMASH FOR TREASURE BREAK (ドン!!)!!"
                      : `Click Oak Barrel for Haki Smash (${crackStage}/5)`}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* RIGHT-SIDE FLOATING GSAP INSPECTOR SHEET */}
      {selectedFriend && (
        <aside
          ref={inspectorRef}
          className="absolute top-20 right-4 bottom-16 z-30 flex w-[calc(100%-2rem)] max-w-[380px] flex-col justify-between overflow-hidden rounded-[22px] border-[2.5px] border-border-ink bg-surface/98 p-4 text-ink shadow-[8px_10px_0_var(--color-shadow-cel)]"
        >
          <div className="space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                style={{ backgroundColor: selectedFriend.accentHex }}
              >
                {selectedFriend.crewRole} · {selectedFriend.discipline}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepSelected(-1)}
                  aria-label="Previous nakama"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepSelected(1)}
                  aria-label="Next nakama"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectFriend(null)}
                  aria-label="Close inspector"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <a
              href={selectedFriend.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="group block h-40 w-full overflow-hidden rounded-2xl border-2 border-border-ink"
            >
              <PortfolioSitePreview
                friend={selectedFriend}
                compact
                className="transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </a>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                  {selectedFriend.name}
                </h3>
                <span className="font-mono text-xs font-bold text-muted">
                  {selectedFriend.handle}
                </span>
              </div>
              <p className="mt-1.5 font-display text-sm leading-snug font-bold text-ink">
                &ldquo;{selectedFriend.oathLine}&rdquo;
              </p>
              <p className="mt-1 text-xs text-muted">
                {selectedFriend.dream} · {selectedFriend.collabNote}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {selectedFriend.stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-lg border border-border-subtle bg-surface-alt px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-ink"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-border-subtle pt-3">
            <a
              href={selectedFriend.portfolioUrl}
              target="_blank"
              rel="noreferrer"
              className="rubber-pill inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-border-ink bg-accent px-4 py-2.5 font-display text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
            >
              Visit {selectedFriend.domainLabel}
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href={selectedFriend.githubUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${selectedFriend.name} GitHub`}
              className="grid h-10 w-10 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt text-ink"
            >
              <Github className="h-4 w-4" />
            </a>
          </div>
        </aside>
      )}

      {/* BOTTOM SINGLE-ROW HORIZONTALLY SCROLLABLE 5–15 CREW INDEX BAR */}
      <div className="pointer-events-none absolute right-4 bottom-3.5 left-4 z-20 flex flex-nowrap items-center justify-between gap-4">
        <div
          className="pointer-events-auto flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pr-2 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Grand Line crew roster"
        >
          {crew.map((friend, i) => {
            const active = selectedId === friend.id;
            const numLabel = String(i + 1).padStart(2, "0");
            return (
              <button
                key={friend.id}
                ref={(el) => {
                  pillRefs.current[friend.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectFriend(active ? null : friend.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-[10.5px] font-extrabold whitespace-nowrap transition ${
                  active
                    ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    : "border-border-subtle bg-surface/94 text-ink hover:border-border-ink"
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: friend.accentHex }}
                />
                <span>
                  {numLabel} {friend.firstName}
                </span>
              </button>
            );
          })}
        </div>

        <span className="hidden shrink-0 font-mono text-[10px] font-extrabold tracking-wider text-white/90 uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] lg:inline">
          {zeroG
            ? "CLICK SEA/SKY FOR UPDRAFT PULSE · HOVER TO STABILIZE"
            : isDark
              ? `NEW WORLD NIGHT · ${crew.length} NAKAMA ON THE KNOCK-UP STREAM`
              : `DRAG HELIX · ${crew.length} NAKAMA ON THE KNOCK-UP STREAM`}
        </span>
      </div>
    </div>
  );
}
