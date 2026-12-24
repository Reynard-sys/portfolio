"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Compass,
  Github,
  Play,
  Sparkles,
  Square,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { NakamaFriend } from "./nakamaMockData";
import { barrelOathAudio } from "./barrelOathAudio";
import { PortfolioSitePreview } from "./PortfolioSitePreview";
import {
  ResourceTracker,
  supportsWebGL,
  fillRoundRect,
  wrapCanvasText,
  createToonGradientMap,
  createOnePieceCardBackTexture,
  createAnimeOcean,
  createGrandLineSkySystem,
  createGoingMerryShip,
  createCelOathBarrel,
  createOnePieceStompRig,
  createStormAtmosphere,
} from "./goingMerry3DKit";

/* ============================================================================
   HIGH-LEGIBILITY AMPHITHEATER BILLBOARD CARD TEXTURE (768x512)
   Engineered so Name, Role, Headline, Domain, and Tech Stack are unmistakably
   readable directly on the 3D cards even at 15 crew — BEFORE hovering/clicking!
   ============================================================================ */

function createAmphitheaterBillboardTexture(
  friend: NakamaFriend,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 768;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const isLight =
    friend.previewStyle === "ai-editorial" ||
    friend.previewStyle === "swiss-design" ||
    friend.previewStyle === "mobile-craft" ||
    friend.previewStyle === "fintech-ledger" ||
    friend.previewStyle === "creative-brutalist";

  const drawCard = (loadedImg?: HTMLImageElement) => {
    ctx.clearRect(0, 0, W, H);

    // 1. BOLD TOP IDENTITY HEADER BAND (Name + #Num + Role Pill — readable across the ocean!)
    const headH = 104;
    ctx.fillStyle = "#100A20";
    ctx.fillRect(0, 0, W, headH);
    ctx.fillStyle = friend.accentHex;
    ctx.fillRect(0, 0, W, 9);

    // Big #01 Crew Number Badge
    const numTxt = String(index + 1).padStart(2, "0");
    fillRoundRect(ctx, 22, 24, 70, 56, 12);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 30px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(numTxt, 57, 53);

    // Right Role Badge Pill
    const roleTxt = friend.crewRole.toUpperCase();
    ctx.font = "900 22px ui-monospace, monospace";
    const roleW = Math.min(240, ctx.measureText(roleTxt).width + 32);
    fillRoundRect(ctx, W - 22 - roleW, 28, roleW, 48, 24);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    ctx.strokeStyle = friend.accentSoft;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#FDE047";
    ctx.textAlign = "center";
    ctx.fillText(roleTxt, W - 22 - roleW / 2, 53);

    // Giant Bold Friend Name (clipped cleanly so it never collides with Role Pill)
    ctx.save();
    ctx.beginPath();
    ctx.rect(104, 14, W - 140 - roleW, 78);
    ctx.clip();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 40px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(friend.name, 108, 53);
    ctx.restore();

    ctx.fillStyle = "#08040F";
    ctx.fillRect(0, headH - 3, W, 3);

    // 2. HIGH-CONTRAST HERO BODY (Site Aesthetic + Huge Headline + Domain Pill!)
    const bodyY = headH;
    const bodyH = 306;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bodyY, W, bodyH);
    ctx.clip();

    if (loadedImg) {
      const scale = Math.max(W / loadedImg.width, bodyH / loadedImg.height);
      const dw = loadedImg.width * scale;
      const dh = loadedImg.height * scale;
      ctx.drawImage(loadedImg, (W - dw) / 2, bodyY, dw, dh);
      const scrim = ctx.createLinearGradient(0, bodyY, W, bodyY + bodyH);
      scrim.addColorStop(0, "rgba(10, 6, 22, 0.88)");
      scrim.addColorStop(0.65, "rgba(10, 6, 22, 0.56)");
      scrim.addColorStop(1, "rgba(10, 6, 22, 0.35)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, bodyY, W, bodyH);
    } else {
      const bg = ctx.createLinearGradient(0, bodyY, W, bodyY + bodyH);
      if (isLight) {
        bg.addColorStop(0, "#FFFDF9");
        bg.addColorStop(1, friend.accentSoft);
      } else {
        bg.addColorStop(0, "#0A1024");
        bg.addColorStop(0.55, "#111A36");
        bg.addColorStop(1, "#0B0D20");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, bodyY, W, bodyH);

      // Bold graphic right-side visual emblem representing their site style
      ctx.save();
      ctx.globalAlpha = isLight ? 0.32 : 0.42;
      ctx.fillStyle = friend.accentHex;
      ctx.beginPath();
      ctx.arc(W - 110, bodyY + bodyH * 0.52, 128, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = isLight ? 0.65 : 0.8;
      ctx.strokeStyle = isLight ? "#1B1136" : friend.accentSoft;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W - 110, bodyY + bodyH * 0.52, 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(W - 110, bodyY + bodyH * 0.52, 86, 32, 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(W - 110, bodyY + bodyH * 0.52, 34, 86, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const useLightText = Boolean(loadedImg) || !isLight;

    // Bold Discipline Pill
    ctx.font = "900 22px ui-monospace, monospace";
    const discTxt = friend.discipline.toUpperCase();
    const discW = Math.min(540, ctx.measureText(discTxt).width + 34);
    fillRoundRect(ctx, 28, bodyY + 24, discW, 42, 21);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(discTxt, 45, bodyY + 46);

    // MASSIVE Extra-Bold Headline (readable from across the deck!)
    ctx.fillStyle = useLightText ? "#FFFFFF" : "#140B29";
    ctx.font = "900 50px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "top";
    const headLines = wrapCanvasText(ctx, friend.previewHeadline, 560, 2);
    headLines.forEach((ln, idx) => {
      ctx.fillText(ln, 28, bodyY + 84 + idx * 56);
    });

    // High-Contrast Domain + Live Badge Pill
    const domY = bodyY + (headLines.length > 1 ? 216 : 168);
    ctx.font = "800 25px ui-monospace, SFMono-Regular, monospace";
    const domTxt = `${friend.domainLabel}  ↗`;
    const domW = Math.min(460, ctx.measureText(domTxt).width + 58);
    fillRoundRect(ctx, 28, domY, domW, 50, 12);
    ctx.fillStyle = useLightText ? "rgba(9, 5, 18, 0.85)" : "#140B29";
    ctx.fill();
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#4ADE80";
    ctx.beginPath();
    ctx.arc(52, domY + 25, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFBEB";
    ctx.textBaseline = "middle";
    ctx.fillText(domTxt, 70, domY + 26);

    ctx.restore();

    // 3. GIANT LEGIBLE TECH STACK BAR (bottom 102px)
    const footY = bodyY + bodyH;
    const footH = H - footY;
    ctx.fillStyle = "#130C24";
    ctx.fillRect(0, footY, W, footH);
    ctx.fillStyle = friend.accentHex;
    ctx.fillRect(0, footY, W, 5);

    let sx = 24;
    friend.stack.slice(0, 3).forEach((tech) => {
      ctx.font = "800 23px ui-monospace, monospace";
      const tw = ctx.measureText(tech).width + 32;
      if (sx + tw > W - 125) return;
      fillRoundRect(ctx, sx, footY + 24, tw, 52, 12);
      ctx.fillStyle = "rgba(255,255,255,0.13)";
      ctx.fill();
      ctx.strokeStyle = friend.accentSoft;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tech, sx + 16, footY + 51);
      sx += tw + 14;
    });

    // Kanji Stamp on Bottom Right
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 26px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(friend.mangaKanji, W - 24, footY + 51);
    ctx.textAlign = "left";

    // Crisp Bold Manga Ink Outer Frame
    ctx.strokeStyle = "#090512";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  };

  drawCard();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;

  if (friend.previewImageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawCard(img);
      tex.needsUpdate = true;
    };
    img.src = friend.previewImageUrl;
  }

  return tracker.trackTex(tex);
}

/* ============================================================================
   1. AMPHITHEATER TIER GEOMETRY (5–15 CREW · ZERO OVERLAP · ZERO MAST BLOCK)
   Every card sits between r = 4.35..6.75 — always 4.4–6.8 units IN FRONT OF
   the Going Merry main mast (mastZ = -11.2) and billowing Straw Hat sail!
   ============================================================================ */

interface PortalSlotLayout {
  angle: number; // radians; 0 = dead ahead (-Z), - = port (-X), + = starboard (+X)
  radius: number;
  baseY: number;
  tier: 0 | 1 | 2;
}

interface AmphitheaterLayout {
  slots: PortalSlotLayout[];
  cardW: number;
  cardH: number;
  tierCount: 1 | 2 | 3;
  baseDist: number;
  basePitch: number;
  lookY: number;
  lookZ: number;
}

const DEG = Math.PI / 180;

function spreadAngles(count: number, halfSpanDeg: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    out.push((-halfSpanDeg + t * halfSpanDeg * 2) * DEG);
  }
  return out;
}

/**
 * Computes zero-overlap tiered amphitheater placement for ANY crew count (5–15+).
 * Every horizontal chord satisfies `2 * r * tan(Δθ / 2) > cardW + outline + gap`,
 * and every tier clears the tier below in perspective projection from the hero camera.
 */
function computeAmphitheaterLayout(count: number): AmphitheaterLayout {
  const n = Math.max(1, count);

  // TIER 1 MODE (<= 6 crew): Large bold sweeping front-arc gallery
  if (n <= 6) {
    const cardW = 2.68;
    const cardH = 1.79;
    const radius = n === 6 ? 6.1 : n === 5 ? 5.65 : 5.1;
    const halfSpanDeg = n === 6 ? 73 : n === 5 ? 66 : Math.min(56, (n - 1) * 18);
    const angles = spreadAngles(n, halfSpanDeg);
    return {
      slots: angles.map((angle) => ({
        angle,
        radius,
        baseY: 2.95,
        tier: 0,
      })),
      cardW,
      cardH,
      tierCount: 1,
      baseDist: n === 6 ? 9.05 : 8.5,
      basePitch: 0.19,
      lookY: 2.15,
      lookZ: -1.0,
    };
  }

  // TIER 2 MODE (7–10 crew): Large Staggered 2-Tier Grand Line Amphitheater
  if (n <= 10) {
    const cardW = 2.42;
    const cardH = 1.61;
    const row0Count = Math.ceil(n / 2); // 4 or 5
    const row1Count = Math.floor(n / 2); // 3, 4, or 5

    const r0 = row0Count >= 5 ? 5.35 : 5.05;
    const r1 = 6.35;
    const y0 = 2.38;
    const y1 = 4.35;

    const span0Deg = row0Count >= 5 ? 62 : 54;
    // Stagger upper tier cleanly into the windows between Row 0 cards!
    const span1Deg =
      row1Count === 3
        ? 40
        : row1Count === 4 && row0Count === 5
          ? 50
          : row1Count === 4
            ? 62
            : 68;

    const row0Angles = spreadAngles(row0Count, span0Deg);
    const row1Angles = spreadAngles(row1Count, span1Deg);

    // Interleave crew indices across Row 0 and Row 1 so stepping sweeps naturally left-to-right
    const slots: PortalSlotLayout[] = [];
    for (let i = 0; i < n; i++) {
      const isUpper = i % 2 === 1 && Math.floor(i / 2) < row1Count;
      if (!isUpper) {
        const idx0 = Math.min(row0Count - 1, Math.floor(i / 2));
        slots.push({ angle: row0Angles[idx0], radius: r0, baseY: y0, tier: 0 });
      } else {
        const idx1 = Math.min(row1Count - 1, Math.floor(i / 2));
        slots.push({ angle: row1Angles[idx1], radius: r1, baseY: y1, tier: 1 });
      }
    }

    return {
      slots,
      cardW,
      cardH,
      tierCount: 2,
      baseDist: 9.45,
      basePitch: 0.18,
      lookY: 2.65,
      lookZ: -1.1,
    };
  }

  // TIER 3 MODE (11–15+ crew): Large Majestic 3-Tier Grand Fleet Amphitheater
  const cardW = 2.18;
  const cardH = 1.45;
  const row0Count = 5;
  const row1Count = 5;
  const row2Count = n - 10;

  const r0 = 5.35;
  const r1 = 6.35;
  const r2 = 7.35;
  const y0 = 2.12;
  const y1 = 3.86;
  const y2 = 5.6;

  const row0Angles = spreadAngles(row0Count, 60);
  const row1Angles = spreadAngles(row1Count, 66);
  const row2HalfSpan =
    row2Count <= 1
      ? 0
      : row2Count === 2
        ? 20
        : row2Count === 3
          ? 38
          : row2Count === 4
            ? 48
            : 56;
  const row2Angles = spreadAngles(row2Count, row2HalfSpan);

  const slots: PortalSlotLayout[] = [];
  for (let i = 0; i < row0Count; i++) {
    slots.push({ angle: row0Angles[i], radius: r0, baseY: y0, tier: 0 });
  }
  for (let i = 0; i < row1Count; i++) {
    slots.push({ angle: row1Angles[i], radius: r1, baseY: y1, tier: 1 });
  }
  for (let i = 0; i < row2Count; i++) {
    slots.push({ angle: row2Angles[i], radius: r2, baseY: y2, tier: 2 });
  }

  return {
    slots,
    cardW,
    cardH,
    tierCount: 3,
    baseDist: 10.45,
    basePitch: 0.17,
    lookY: 3.05,
    lookZ: -1.2,
  };
}

function normalizeAngleDelta(target: number, current: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

interface PortalRig {
  friend: NakamaFriend;
  index: number;
  angle: number;
  baseRadius: number;
  baseY: number;
  tier: 0 | 1 | 2;
  group: THREE.Group;
  trimMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  beamCurve: THREE.QuadraticBezierCurve3;
  hoverAmount: number;
}

interface StompDispatch {
  friendId: string;
  colorHex: string;
  side: "left" | "right";
  loud: boolean;
  pitchIdx: number;
  isClimax: boolean;
}

/* ============================================================================
   2. MAIN EXPORTED COMPONENT: Barrel3DWebGL
   ============================================================================ */

export function Barrel3DWebGL({
  crew,
  isDark,
  embedded = false,
  stageBadge,
}: {
  crew: NakamaFriend[];
  isDark: boolean;
  embedded?: boolean;
  stageBadge?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const hudCardRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hasMountedPillSyncRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const kuroKomaTimerRef = useRef<number | null>(null);
  const shoutTimerRef = useRef<number | null>(null);
  const stompCounterRef = useRef(0);

  const [activeId, setActiveId] = useState<string>(crew[0]?.id ?? "");
  const [pledgedIds, setPledgedIds] = useState<string[]>(
    crew[0] ? [crew[0].id] : []
  );
  const [hoveredFriendId, setHoveredFriendId] = useState<string | null>(null);
  const [hoveredPillId, setHoveredPillId] = useState<string | null>(null);
  const hoveredPillIdRef = useRef<string | null>(null);
  hoveredPillIdRef.current = hoveredPillId;
  const [hoveredBarrel, setHoveredBarrel] = useState(false);
  const [ceremonyPlaying, setCeremonyPlaying] = useState(false);
  const [dawnBroken, setDawnBroken] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [userOrbited, setUserOrbited] = useState(false);
  const [kuroKomaActive, setKuroKomaActive] = useState(false);
  const [shoutStamp, setShoutStamp] = useState<{
    id: number;
    katakana: string;
    text: string;
  } | null>(null);
  const [webglStatus, setWebglStatus] = useState<"ready" | "fallback">("ready");

  const active = useMemo(
    () => crew.find((f) => f.id === activeId) ?? crew[0],
    [crew, activeId]
  );
  const crewKey = useMemo(() => crew.map((f) => f.id).join("|"), [crew]);

  // Live reactive refs read inside Three.js RAF loop (zero renderer rebuilds!)
  const isDarkRef = useRef(isDark);
  const activeIdRef = useRef(activeId);
  const pledgedSetRef = useRef<Set<string>>(new Set(pledgedIds));
  const dawnBrokenRef = useRef(dawnBroken);
  const sfxEnabledRef = useRef(sfxEnabled);
  const crewRef = useRef(crew);
  const reducedMotionRef = useRef(false);

  // Imperative bridge from React handlers into the Three.js simulation loop
  const simActionsRef = useRef<{
    focusAndStomp: (dispatch: StompDispatch) => void;
    triggerClimaxStomp: () => void;
    triggerLightning: () => void;
    resetView: () => void;
  } | null>(null);

  // Callback refs so Three.js raycast clicks invoke fresh React state logic
  const on3DSelectFriendRef = useRef<(friendId: string) => void>(() => {});
  const on3DClickBarrelRef = useRef<() => void>(() => {});
  const onImpactKuroKomaRef = useRef<(loud: boolean) => void>(() => {});

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    pledgedSetRef.current = new Set(pledgedIds);
  }, [pledgedIds]);

  useEffect(() => {
    dawnBrokenRef.current = dawnBroken;
  }, [dawnBroken]);

  useEffect(() => {
    sfxEnabledRef.current = sfxEnabled;
  }, [sfxEnabled]);

  useEffect(() => {
    crewRef.current = crew;
  }, [crew]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Optional gentle rain-on-wood ambience when SFX is enabled during Storm (always cleaned up!)
  useEffect(() => {
    barrelOathAudio.setRainAmbience(audioUnlocked && sfxEnabled && !dawnBroken);
  }, [audioUnlocked, sfxEnabled, dawnBroken]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (kuroKomaTimerRef.current !== null) {
        window.clearTimeout(kuroKomaTimerRef.current);
      }
      if (shoutTimerRef.current !== null) {
        window.clearTimeout(shoutTimerRef.current);
      }
      barrelOathAudio.setRainAmbience(false);
    };
  }, [clearTimers]);

  // Sync valid state ONLY when crew roster IDs/count actually change (5 <-> 15 nakama)
  useEffect(() => {
    const list = crewRef.current;
    setActiveId((prev) =>
      list.some((f) => f.id === prev) ? prev : (list[0]?.id ?? "")
    );
    setPledgedIds((prev) => {
      const valid = prev.filter((id) => list.some((f) => f.id === id));
      return valid.length > 0 ? valid : list[0] ? [list[0].id] : [];
    });
    setDawnBroken(false);
    setCeremonyPlaying(false);
    setUserOrbited(false);
    clearTimers();
  }, [crewKey, clearTimers]);

  const triggerKuroKoma = useCallback((loud: boolean) => {
    if (!loud || reducedMotionRef.current) return;
    if (kuroKomaTimerRef.current !== null) {
      window.clearTimeout(kuroKomaTimerRef.current);
    }
    setKuroKomaActive(true);
    kuroKomaTimerRef.current = window.setTimeout(() => {
      setKuroKomaActive(false);
      kuroKomaTimerRef.current = null;
    }, 85);
  }, []);

  useEffect(() => {
    onImpactKuroKomaRef.current = triggerKuroKoma;
  }, [triggerKuroKoma]);

  const flashShout = useCallback(
    (katakana: string, text: string, durationMs = 1500) => {
      if (shoutTimerRef.current !== null) {
        window.clearTimeout(shoutTimerRef.current);
      }
      setShoutStamp((prev) => ({ id: (prev?.id ?? 0) + 1, katakana, text }));
      shoutTimerRef.current = window.setTimeout(() => {
        setShoutStamp(null);
        shoutTimerRef.current = null;
      }, durationMs);
    },
    []
  );

  const triggerDawnClimax = useCallback(() => {
    setAudioUnlocked(true);
    setDawnBroken(true);
    setUserOrbited(false);
    flashShout("ズドン!!", "TO THE GRAND LINE!!", 2600);
    if (simActionsRef.current) {
      simActionsRef.current.triggerClimaxStomp();
    } else if (sfxEnabledRef.current) {
      barrelOathAudio.playGrandLineClimax();
    }
  }, [flashShout]);

  const selectAndStompFriend = useCallback(
    (
      friend: NakamaFriend,
      opts?: { autoClimax?: boolean; pitchIdx?: number; loud?: boolean }
    ) => {
      setAudioUnlocked(true);
      setActiveId(friend.id);
      setUserOrbited(false);

      const stepNum = stompCounterRef.current++;
      const side: "left" | "right" = stepNum % 2 === 0 ? "left" : "right";
      const katakana = opts?.loud
        ? "ズドン!!"
        : side === "left"
          ? "ドン!!"
          : "ドドン!!";
      flashShout(katakana, friend.oathShout, 1450);

      const pitchIdx =
        opts?.pitchIdx ??
        Math.max(
          0,
          crewRef.current.findIndex((c) => c.id === friend.id)
        );

      if (simActionsRef.current) {
        simActionsRef.current.focusAndStomp({
          friendId: friend.id,
          colorHex: friend.accentHex,
          side,
          loud: Boolean(opts?.loud),
          pitchIdx,
          isClimax: false,
        });
      } else if (sfxEnabledRef.current) {
        barrelOathAudio.playBarrelStomp(0.92 + (pitchIdx % 6) * 0.045);
      }

      setPledgedIds((prev) => {
        const next = prev.includes(friend.id) ? prev : [...prev, friend.id];
        if (
          opts?.autoClimax &&
          !dawnBrokenRef.current &&
          next.length >= crewRef.current.length
        ) {
          const climaxTid = window.setTimeout(() => {
            triggerDawnClimax();
          }, 420);
          timersRef.current.push(climaxTid);
        }
        return next;
      });
    },
    [flashShout, triggerDawnClimax]
  );

  const handleManualSelect = useCallback(
    (friend: NakamaFriend) => {
      clearTimers();
      setCeremonyPlaying(false);
      selectAndStompFriend(friend, { autoClimax: true });
    },
    [clearTimers, selectAndStompFriend]
  );

  const handleStepCrew = useCallback(
    (delta: 1 | -1) => {
      const list = crewRef.current;
      if (!list.length) return;
      const curIdx = list.findIndex((f) => f.id === activeIdRef.current);
      const nextIdx = (curIdx + delta + list.length) % list.length;
      const nextFriend = list[nextIdx];
      if (nextFriend) handleManualSelect(nextFriend);
    },
    [handleManualSelect]
  );

  const handleBarrelDirectClick = useCallback(() => {
    const list = crewRef.current;
    if (!list.length) return;
    const nextUnpledged = list.find((f) => !pledgedSetRef.current.has(f.id));
    if (nextUnpledged) {
      handleManualSelect(nextUnpledged);
    } else {
      handleStepCrew(1);
    }
  }, [handleManualSelect, handleStepCrew]);

  useEffect(() => {
    on3DSelectFriendRef.current = (friendId: string) => {
      const found = crewRef.current.find((f) => f.id === friendId);
      if (found) handleManualSelect(found);
    };
    on3DClickBarrelRef.current = handleBarrelDirectClick;
  }, [handleManualSelect, handleBarrelDirectClick]);

  const handleToggleCeremony = useCallback(() => {
    setAudioUnlocked(true);
    if (ceremonyPlaying) {
      clearTimers();
      setCeremonyPlaying(false);
      return;
    }

    const list = crewRef.current;
    if (!list.length) return;

    clearTimers();
    setCeremonyPlaying(true);
    setDawnBroken(false);
    setPledgedIds([]);
    setUserOrbited(false);

    // Pacing scales cleanly from 5-crew intimacy to 15-crew Grand Fleet drumbeat
    const stepMs = reducedMotionRef.current
      ? 620
      : list.length >= 11
        ? 660
        : list.length >= 7
          ? 780
          : 920;

    list.forEach((friend, stepIdx) => {
      const tid = window.setTimeout(() => {
        selectAndStompFriend(friend, {
          autoClimax: false,
          pitchIdx: stepIdx,
          loud: stepIdx === list.length - 1,
        });
      }, stepIdx * stepMs);
      timersRef.current.push(tid);
    });

    const climaxTid = window.setTimeout(() => {
      triggerDawnClimax();
      setCeremonyPlaying(false);
    }, list.length * stepMs + 240);
    timersRef.current.push(climaxTid);
  }, [ceremonyPlaying, clearTimers, selectAndStompFriend, triggerDawnClimax]);

  const handleToggleSky = useCallback(() => {
    setAudioUnlocked(true);
    clearTimers();
    setCeremonyPlaying(false);
    setDawnBroken((prev) => {
      const next = !prev;
      if (next) {
        setPledgedIds(crewRef.current.map((f) => f.id));
        flashShout("ドン!!", "GRAND LINE DAWN!!", 1900);
        if (sfxEnabledRef.current) {
          barrelOathAudio.playGrandLineClimax();
        }
      } else {
        const curr =
          crewRef.current.find((f) => f.id === activeIdRef.current) ??
          crewRef.current[0];
        setPledgedIds(curr ? [curr.id] : []);
        flashShout("ゴゴゴ!!", "REVERSE MOUNTAIN STORM!", 1450);
        simActionsRef.current?.triggerLightning();
      }
      return next;
    });
  }, [clearTimers, flashShout]);

  const handleToggleSfx = useCallback(() => {
    setAudioUnlocked(true);
    setSfxEnabled((v) => !v);
  }, []);

  const handleResetView = useCallback(() => {
    setUserOrbited(false);
    simActionsRef.current?.resetView();
  }, []);

  // Auto-scroll active bottom roster pill cleanly into center of single-row strip
  useEffect(() => {
    if (!hasMountedPillSyncRef.current) {
      hasMountedPillSyncRef.current = true;
      return;
    }
    const pillEl = pillRefs.current.get(activeId);
    if (pillEl) {
      pillEl.scrollIntoView({
        behavior: reducedMotionRef.current ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeId]);

  /* ==========================================================================
     3. THREE.JS GOING MERRY AMPHITHEATER ENGINE (SHARED CEL-SHADED 3D KIT)
     ========================================================================== */
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    if (!supportsWebGL()) {
      setWebglStatus("fallback");
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = motionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    motionQuery.addEventListener("change", handleMotionChange);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      motionQuery.removeEventListener("change", handleMotionChange);
      setWebglStatus("fallback");
      return;
    }

    setWebglStatus("ready");
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(host.clientWidth || 800, host.clientHeight || 580, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "pan-y";
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const tracker = new ResourceTracker();
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Compute exact zero-overlap layout for 5–15 crew
    const layout = computeAmphitheaterLayout(crew.length);

    // Scene & Horizon-Matched Atmospheric Fog
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x213666, 0.022);
    scene.fog = fog;

    // Camera (closer heroic framing tailored to tier count & viewport aspect)
    const getBaseFov = (w: number) => (w < 640 ? 52 : 44);
    let currentBaseFov = getBaseFov(host.clientWidth || 800);
    const camera = new THREE.PerspectiveCamera(
      currentBaseFov,
      (host.clientWidth || 800) / (host.clientHeight || 580),
      0.1,
      160
    );

    // Lighting (Hemisphere + Key Sun/Moon + Horizon Rim + Warm Deck Lantern Glow + Storm Lightning)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xdbeafe, 1.45);
    keyLight.position.set(5.5, 11.5, 7.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-4.5, 7.0, -11.0);
    scene.add(rimLight);

    const lanternLight = new THREE.PointLight(0xfbbf24, 1.6, 15, 1.6);
    lanternLight.position.set(0, 2.35, 0.5);
    scene.add(lanternLight);

    const flashLight = new THREE.DirectionalLight(0xe0f2fe, 0);
    flashLight.position.set(2, 18, -14);
    scene.add(flashLight);

    // Shared 4-Band Cel-Shading Gradient Map
    const toonGradient = createToonGradientMap(tracker);

    /* ------------------------------------------------------------------------
       A. SKY SYSTEM + CEL-SHADED ANIME OCEAN + STORM ATMOSPHERE
       ------------------------------------------------------------------------ */
    const skyRig = createGrandLineSkySystem(tracker, toonGradient);
    scene.add(skyRig.group);

    const oceanRig = createAnimeOcean(tracker, {
      y: -1.55,
      wakeRadius: 6.9,
      vortex: 0,
    });
    scene.add(oceanRig.mesh);

    const stormRig = createStormAtmosphere(tracker, { rainCount: 1100 });
    scene.add(stormRig.group);

    /* ------------------------------------------------------------------------
       B. GOING MERRY SHIP (MAST FAR AFT @ z = -11.2 -> ZERO CARD BLOCKING!)
          + CENTRAL OAK BARREL & 3D ONE PIECE STOMP RIG MOUNTED INSIDE HULL!
       ------------------------------------------------------------------------ */
    const shipRig = createGoingMerryShip(tracker, toonGradient, {
      mastZ: -12.0,
      includeSail: true,
      includeOars: true,
    });
    scene.add(shipRig.shipGroup);

    // Mount Barrel & 3D Pirate Stomp Rig directly inside shipRig.shipGroup so the
    // ENTIRE boat, oars, sail, lanterns, barrel, and stomping sandal/boot ride waves together!
    const barrelRig = createCelOathBarrel(
      tracker,
      toonGradient,
      shipRig.inkOutlineMat,
      crew
    );
    shipRig.shipGroup.add(barrelRig.group);

    const stompRig = createOnePieceStompRig(
      tracker,
      toonGradient,
      shipRig.inkOutlineMat,
      barrelRig.height
    );
    shipRig.shipGroup.add(stompRig.group);

    /* ------------------------------------------------------------------------
       C. UNOBSTRUCTED 1/2/3-TIER FLOATING PORTFOLIO AMPHITHEATER + TETHERS
       ------------------------------------------------------------------------ */
    const portalsGroup = new THREE.Group();
    scene.add(portalsGroup);

    const portalRigs: PortalRig[] = [];
    const raycastTargets: THREE.Object3D[] = [barrelRig.hitMesh];

    const { cardW, cardH } = layout;
    const slabGeo = tracker.trackGeo(new THREE.BoxGeometry(cardW, cardH, 0.14));
    const slabOutlineGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.1, cardH + 0.1, 0.22)
    );
    const trimFrameGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.055, cardH + 0.055, 0.095)
    );
    const screenGeo = tracker.trackGeo(
      new THREE.PlaneGeometry(cardW - 0.1, cardH - 0.1)
    );
    const auraGeo = tracker.trackGeo(
      new THREE.PlaneGeometry(cardW + 0.34, cardH + 0.34)
    );

    // Reusable soft radial aura texture for active card rim bloom
    const auraCanvas = document.createElement("canvas");
    auraCanvas.width = 128;
    auraCanvas.height = 128;
    const aCtx = auraCanvas.getContext("2d")!;
    const aGrad = aCtx.createRadialGradient(64, 64, 34, 64, 64, 64);
    aGrad.addColorStop(0, "rgba(255,255,255,0.95)");
    aGrad.addColorStop(0.55, "rgba(255,255,255,0.45)");
    aGrad.addColorStop(1, "rgba(255,255,255,0)");
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(0, 0, 128, 128);
    const auraTex = tracker.trackTex(new THREE.CanvasTexture(auraCanvas));
    auraTex.needsUpdate = true;

    const slabMatShared = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x161026, gradientMap: toonGradient })
    );
    const cardInkOutlineMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x090512,
        side: THREE.BackSide,
      })
    );

    crew.forEach((friend, index) => {
      const slot = layout.slots[index] ?? {
        angle: 0,
        radius: 5.2,
        baseY: 2.95,
        tier: 0 as const,
      };
      const px = Math.sin(slot.angle) * slot.radius;
      const pz = -Math.cos(slot.angle) * slot.radius;

      const pGroup = new THREE.Group();
      pGroup.position.set(px, slot.baseY, pz);
      pGroup.lookAt(0, slot.baseY - 0.14, 0);
      portalsGroup.add(pGroup);

      // Cel-shaded backing slab + crisp manga ink outline shell
      pGroup.add(new THREE.Mesh(slabGeo, slabMatShared));
      pGroup.add(new THREE.Mesh(slabOutlineGeo, cardInkOutlineMat));

      // Bright glowing accent trim frame (unlit so it pops through storm rain!)
      const trimMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: new THREE.Color(friend.accentHex) })
      );
      const trimMesh = new THREE.Mesh(trimFrameGeo, trimMat);
      trimMesh.position.z = 0.028;
      pGroup.add(trimMesh);

      // Additive active/hover glow halo frame behind the card
      const auraMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: auraTex,
          color: new THREE.Color(friend.accentHex),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.position.z = -0.11;
      pGroup.add(auraMesh);

      // Ultra-Legible 768x512 Amphitheater Billboard Card Texture (readable BEFORE hover/click!)
      const frontTex = createAmphitheaterBillboardTexture(
        friend,
        index,
        maxAnisotropy,
        tracker
      );
      const frontMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ map: frontTex })
      );
      const screenFront = new THREE.Mesh(screenGeo, frontMat);
      screenFront.position.z = 0.078;
      screenFront.userData = { kind: "portal", friendId: friend.id };
      pGroup.add(screenFront);

      // Authentic One Piece Grand Line Sea Chart Backplate
      const backTex = createOnePieceCardBackTexture(
        friend,
        index,
        maxAnisotropy,
        tracker
      );
      const backMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ map: backTex })
      );
      const screenBack = new THREE.Mesh(screenGeo, backMat);
      screenBack.position.z = -0.078;
      screenBack.rotation.y = Math.PI;
      screenBack.userData = { kind: "portal", friendId: friend.id };
      pGroup.add(screenBack);

      raycastTargets.push(screenFront, screenBack);

      // Glowing 3D Energy Tether Arc shooting from its exact Barrel Gem -> Portal!
      const gemAnchor =
        barrelRig.gems[index]?.worldAnchor.clone() ??
        new THREE.Vector3(0, barrelRig.height + 0.08, 0);
      const endTarget = new THREE.Vector3(
        Math.sin(slot.angle) * (slot.radius - 0.56),
        slot.baseY - cardH * 0.42 + 0.14,
        -Math.cos(slot.angle) * (slot.radius - 0.56)
      );
      const midCtrl = new THREE.Vector3(
        (gemAnchor.x + endTarget.x) * 0.5,
        Math.max(gemAnchor.y, endTarget.y) + 0.72 + slot.tier * 0.22,
        (gemAnchor.z + endTarget.z) * 0.5
      );
      const beamCurve = new THREE.QuadraticBezierCurve3(
        gemAnchor,
        midCtrl,
        endTarget
      );
      const beamGeo = tracker.trackGeo(
        new THREE.TubeGeometry(beamCurve, 22, 0.036, 7, false)
      );
      const beamMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(friend.accentHex),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.visible = false;
      portalsGroup.add(beamMesh);

      portalRigs.push({
        friend,
        index,
        angle: slot.angle,
        baseRadius: slot.radius,
        baseY: slot.baseY,
        tier: slot.tier,
        group: pGroup,
        trimMat,
        auraMat,
        beamMesh,
        beamMat,
        beamCurve,
        hoverAmount: 0,
      });
    });

    // Traveling Luminous Haki Pulse Orb zipping along the active card's energy tether!
    const tetherPulseMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const tetherPulseOrb = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.11, 10, 10)),
      tetherPulseMat
    );
    tetherPulseOrb.visible = false;
    portalsGroup.add(tetherPulseOrb);

    /* ------------------------------------------------------------------------
       D. CAMERA ORBIT STATE + STOMP IMPACT BRIDGE (GSAP FOV PUNCH + KURO-KOMA!)
       ------------------------------------------------------------------------ */
    const getResponsiveDist = (w: number) =>
      layout.baseDist * (w < 640 ? 1.14 : 1.0);
    let baseDist = getResponsiveDist(host.clientWidth || 800);
    const basePitch = layout.basePitch;
    const lookTarget = new THREE.Vector3(0, layout.lookY, layout.lookZ);

    let camYaw = 0;
    let camPitch = basePitch;
    let camDist = baseDist;
    let targetYaw = 0;
    let targetPitch = basePitch;
    let targetDist = baseDist;
    let yawVel = 0;
    let pitchVel = 0;
    let autoOrbit = true;
    let camShake = 0;

    let dawnProgress = dawnBrokenRef.current ? 1 : 0;
    let darkProgress = isDarkRef.current ? 1 : 0;

    const fireImpactCameraPunch = (loud: boolean) => {
      if (reducedMotionRef.current) return;
      camShake = Math.max(camShake, loud ? 0.44 : 0.22);
      gsap.killTweensOf(camera);
      gsap
        .timeline()
        .to(camera, {
          fov: currentBaseFov - (loud ? 3.8 : 1.9),
          duration: 0.065,
          ease: "power3.out",
          onUpdate: () => camera.updateProjectionMatrix(),
        })
        .to(camera, {
          fov: currentBaseFov,
          duration: loud ? 0.44 : 0.28,
          ease: "elastic.out(1, 0.45)",
          onUpdate: () => camera.updateProjectionMatrix(),
        });
    };

    const dispatchStompRig = (d: StompDispatch) => {
      stompRig.triggerStomp({
        side: d.side,
        colorHex: d.colorHex,
        loud: d.loud,
        crimson: d.isClimax,
        onImpact: () => {
          barrelRig.triggerSquash(d.loud);
          fireImpactCameraPunch(d.loud);
          onImpactKuroKomaRef.current(d.loud || d.isClimax);
          if (d.loud || d.isClimax) {
            stormRig.triggerLightning();
          }
          if (sfxEnabledRef.current) {
            if (d.isClimax) {
              barrelOathAudio.playGrandLineClimax();
            } else {
              barrelOathAudio.playBarrelStomp(0.92 + (d.pitchIdx % 6) * 0.045);
            }
          }
        },
      });
    };

    simActionsRef.current = {
      focusAndStomp: (d) => {
        const rig = portalRigs.find((r) => r.friend.id === d.friendId);
        if (rig) {
          autoOrbit = true;
          targetYaw = THREE.MathUtils.clamp(rig.angle * 0.56, -0.68, 0.68);
          targetPitch =
            rig.tier === 2
              ? Math.max(0.14, basePitch - 0.035)
              : rig.tier === 0 && layout.tierCount >= 2
                ? basePitch + 0.03
                : basePitch;
          targetDist = baseDist - 0.42;
        }
        dispatchStompRig(d);
      },
      triggerClimaxStomp: () => {
        autoOrbit = true;
        targetYaw = 0;
        targetPitch = basePitch;
        targetDist = baseDist + 0.25;
        dispatchStompRig({
          friendId: activeIdRef.current,
          colorHex: "#FBBF24",
          side: stompCounterRef.current++ % 2 === 0 ? "left" : "right",
          loud: true,
          pitchIdx: 0,
          isClimax: true,
        });
      },
      triggerLightning: () => {
        stormRig.triggerLightning();
      },
      resetView: () => {
        autoOrbit = true;
        targetYaw = 0;
        targetPitch = basePitch;
        targetDist = baseDist;
      },
    };

    /* ------------------------------------------------------------------------
       E. POINTER ORBIT + HOVER & CLICK RAYCASTING (100% INTERRUPTIBLE!)
       ------------------------------------------------------------------------ */
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let cachedRect = renderer.domElement.getBoundingClientRect();

    let isDragging = false;
    let movedEnoughForDrag = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastHoverTs = 0;
    let currentHoveredPortalId: string | null = null;
    let currentHoveredBarrel = false;

    const updatePointerNDC = (clientX: number, clientY: number) => {
      const rect = cachedRect;
      pointerNDC.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNDC.y =
        -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const performHoverPick = (clientX: number, clientY: number) => {
      const now = performance.now();
      if (now - lastHoverTs < 32) return;
      lastHoverTs = now;

      cachedRect = renderer.domElement.getBoundingClientRect();
      updatePointerNDC(clientX, clientY);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);

      let nextPortal: string | null = null;
      let nextBarrel = false;
      if (hits.length > 0) {
        const data = hits[0].object.userData as {
          kind?: string;
          friendId?: string;
        };
        if (data.kind === "portal" && data.friendId) {
          nextPortal = data.friendId;
        } else if (data.kind === "barrel") {
          nextBarrel = true;
        }
      }

      if (nextPortal !== currentHoveredPortalId) {
        currentHoveredPortalId = nextPortal;
        setHoveredFriendId(nextPortal);
      }
      if (nextBarrel !== currentHoveredBarrel) {
        currentHoveredBarrel = nextBarrel;
        setHoveredBarrel(nextBarrel);
      }

      renderer.domElement.style.cursor = isDragging
        ? "grabbing"
        : nextPortal || nextBarrel
          ? "pointer"
          : "grab";
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      cachedRect = renderer.domElement.getBoundingClientRect();
      isDragging = true;
      movedEnoughForDrag = false;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      renderer.domElement.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) {
        if (e.pointerType === "mouse") {
          performHoverPick(e.clientX, e.clientY);
        }
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) {
        if (!movedEnoughForDrag) {
          movedEnoughForDrag = true;
          autoOrbit = false;
          setUserOrbited(true);
        }
        const sens = 0.0062;
        camYaw = THREE.MathUtils.clamp(camYaw + dx * sens, -1.05, 1.05);
        camPitch = THREE.MathUtils.clamp(camPitch + dy * sens * 0.65, 0.1, 0.58);
        yawVel = dx * sens * 14;
        pitchVel = dy * sens * 9;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (!movedEnoughForDrag) {
        cachedRect = renderer.domElement.getBoundingClientRect();
        updatePointerNDC(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        if (hits.length > 0) {
          const data = hits[0].object.userData as {
            kind?: string;
            friendId?: string;
          };
          if (data.kind === "portal" && data.friendId) {
            on3DSelectFriendRef.current(data.friendId);
          } else if (data.kind === "barrel") {
            on3DClickBarrelRef.current();
          }
        }
      }

      renderer.domElement.style.cursor =
        currentHoveredPortalId || currentHoveredBarrel ? "pointer" : "grab";
    };

    const onPointerLeave = () => {
      if (!isDragging) {
        currentHoveredPortalId = null;
        currentHoveredBarrel = false;
        setHoveredFriendId(null);
        setHoveredBarrel(false);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglStatus("fallback");
    };
    const onContextRestored = () => {
      setWebglStatus("ready");
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("pointercancel", onPointerUp);
    domEl.addEventListener("pointerleave", onPointerLeave);
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    /* ------------------------------------------------------------------------
       F. RESIZE OBSERVER + INTERSECTION OBSERVER + ANIMATION LOOP
       ------------------------------------------------------------------------ */
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      currentBaseFov = getBaseFov(w);
      baseDist = getResponsiveDist(w);
      if (autoOrbit) {
        targetDist = baseDist;
      }
      camera.fov = currentBaseFov;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      cachedRect = renderer.domElement.getBoundingClientRect();
    });
    resizeObserver.observe(host);

    let isVisible = true;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    // Pre-allocated scratch colors (zero GC churn inside RAF)
    const cStormFogLight = new THREE.Color(0x213666);
    const cStormFogDark = new THREE.Color(0x1b0e36);
    const cDawnFogLight = new THREE.Color(0xf6c878);
    const cDawnFogDark = new THREE.Color(0x361452);

    const cKeyStorm = new THREE.Color(0xdbeafe);
    const cKeyDawnLight = new THREE.Color(0xfff3c4);
    const cKeyDawnDark = new THREE.Color(0xfbbf24);

    const cRimStorm = new THREE.Color(0x38bdf8);
    const cRimDawnLight = new THREE.Color(0xf59e0b);
    const cRimDawnDark = new THREE.Color(0xc084fc);

    const cHemiStorm = new THREE.Color(0x93c5fd);
    const cHemiDawnLight = new THREE.Color(0xffe7a8);
    const cHemiDawnDark = new THREE.Color(0xb983ff);

    const cGold = new THREE.Color(0xfbbf24);
    const cWhite = new THREE.Color(0xffffff);
    const tmpCol = new THREE.Color();
    const tmpCol2 = new THREE.Color();
    const pulsePos = new THREE.Vector3();

    const animate = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);

      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const reduced = reducedMotionRef.current;
      elapsed += reduced ? dt * 0.16 : dt;

      // 1. Smooth Storm <-> Grand Line Dawn & Light <-> Dark Mode Transitions
      const targetDawn = dawnBrokenRef.current ? 1 : 0;
      const targetDark = isDarkRef.current ? 1 : 0;
      const morphRate = reduced ? 1 : 1 - Math.exp(-2.4 * dt);
      dawnProgress += (targetDawn - dawnProgress) * morphRate;
      darkProgress += (targetDark - darkProgress) * (1 - Math.exp(-6.5 * dt));

      // 2. Storm Atmosphere (1,100 rain streaks, sea mist, branching lightning, dawn embers)
      const stormFlash = stormRig.update(
        elapsed,
        dt,
        dawnProgress,
        darkProgress,
        reduced
      );
      flashLight.intensity = stormFlash * 4.5;

      // 3. Horizon-Matched Fog & Cel Lighting
      tmpCol.lerpColors(cStormFogLight, cStormFogDark, darkProgress);
      tmpCol2.lerpColors(cDawnFogLight, cDawnFogDark, darkProgress);
      fog.color.lerpColors(tmpCol, tmpCol2, dawnProgress);
      fog.density = THREE.MathUtils.lerp(0.022, 0.012, dawnProgress);

      tmpCol.lerpColors(cKeyDawnLight, cKeyDawnDark, darkProgress);
      keyLight.color.lerpColors(cKeyStorm, tmpCol, dawnProgress);
      keyLight.intensity = THREE.MathUtils.lerp(
        1.35 - darkProgress * 0.14,
        1.9,
        dawnProgress
      );

      tmpCol.lerpColors(cRimDawnLight, cRimDawnDark, darkProgress);
      rimLight.color.lerpColors(cRimStorm, tmpCol, dawnProgress);
      rimLight.intensity = THREE.MathUtils.lerp(0.95, 1.58, dawnProgress);

      tmpCol.lerpColors(cHemiDawnLight, cHemiDawnDark, darkProgress);
      hemiLight.color.lerpColors(cHemiStorm, tmpCol, dawnProgress);
      hemiLight.intensity = THREE.MathUtils.lerp(0.88, 1.18, dawnProgress);

      lanternLight.intensity = THREE.MathUtils.lerp(
        1.85 + darkProgress * 0.5,
        1.05,
        dawnProgress
      );

      // 4. Grand Line Sky Dome + Red Line Cliffs + Sunbeams + Seagulls
      skyRig.uniforms.uFlash.value = stormFlash;
      skyRig.update(elapsed, dt, dawnProgress, darkProgress, reduced);

      // 5. Cel-Shaded Gerstner Anime Ocean (CPU-synced with Ship Heave/Roll!)
      const oceanAmp = THREE.MathUtils.lerp(0.84, 0.42, dawnProgress);
      oceanRig.uniforms.uTime.value = elapsed;
      oceanRig.uniforms.uAmp.value = oceanAmp;
      oceanRig.uniforms.uDawn.value = dawnProgress;
      oceanRig.uniforms.uDark.value = darkProgress;
      oceanRig.uniforms.uFlash.value = stormFlash;
      oceanRig.uniforms.uFogColor.value.copy(fog.color);
      oceanRig.uniforms.uFogDensity.value = fog.density;

      // 6. Whole-Boat Going Merry Rowing, Pitching, Rolling, Heaving, Sail & Spray!
      shipRig.update(
        elapsed,
        dt,
        dawnProgress,
        darkProgress,
        oceanAmp,
        reduced
      );

      // 7. Central Oak Oath Barrel + 5–15 Glowing Gems + 3D One Piece Pirate Stomp Rig!
      const activeIdNow = activeIdRef.current;
      const pledgedSetNow = pledgedSetRef.current;
      barrelRig.update(
        elapsed,
        dt,
        activeIdNow,
        pledgedSetNow,
        dawnProgress,
        reduced
      );
      stompRig.update(dt, reduced);

      // 8. Keep portfolio cards horizon-stabilized and rock-steady (tiny calm vertical breath only!)
      portalsGroup.position.y = shipRig.shipGroup.position.y * 0.12;
      portalsGroup.position.z = 0;
      portalsGroup.rotation.z = 0;
      portalsGroup.rotation.x = 0;

      let activePortalRig: PortalRig | null = null;

      for (let i = 0; i < portalRigs.length; i++) {
        const rig = portalRigs[i];
        const isActive = rig.friend.id === activeIdNow;
        const isHovered =
          rig.friend.id === currentHoveredPortalId ||
          rig.friend.id === hoveredPillIdRef.current;
        const isPledged = pledgedSetNow.has(rig.friend.id);

        if (isActive) activePortalRig = rig;

        const targetHover = isHovered ? 1 : 0;
        rig.hoverAmount +=
          (targetHover - rig.hoverAmount) * (1 - Math.exp(-12 * dt));

        // Heroic active card surge + DRAMATIC HOVER MAGNIFICATION (so you can inspect before clicking!)
        const idleBob = reduced
          ? 0
          : Math.sin(elapsed * 1.5 + rig.index * 0.85) * 0.045;
        const liftY =
          (isActive ? 0.2 : 0) + rig.hoverAmount * 0.24 + idleBob;
        const pullIn = (isActive ? 0.34 : 0) + rig.hoverAmount * 0.88;
        const rNow = rig.baseRadius - pullIn;

        const targetX = Math.sin(rig.angle) * rNow;
        const targetY = rig.baseY + liftY;
        const targetZ = -Math.cos(rig.angle) * rNow;
        const posLerp = reduced ? 1 : 1 - Math.exp(-10.5 * dt);
        rig.group.position.x += (targetX - rig.group.position.x) * posLerp;
        rig.group.position.y += (targetY - rig.group.position.y) * posLerp;
        rig.group.position.z += (targetZ - rig.group.position.z) * posLerp;
        rig.group.lookAt(0, rig.baseY - 0.14 + rig.hoverAmount * 0.1, 0);

        const targetScale =
          (isActive ? 1.07 : 1.0) + rig.hoverAmount * 0.22;
        const nextScale =
          rig.group.scale.x +
          (targetScale - rig.group.scale.x) * (1 - Math.exp(-11 * dt));
        rig.group.scale.setScalar(nextScale);

        // Luminous Trim Frame & Additive Outer Aura
        tmpCol.set(rig.friend.accentHex);
        if (dawnProgress > 0.05 && isPledged) {
          tmpCol.lerp(cGold, 0.36 * dawnProgress);
        }
        if (isActive || isHovered) {
          tmpCol.lerp(cWhite, isHovered ? 0.38 : 0.24);
        } else if (!isPledged) {
          tmpCol.multiplyScalar(0.78);
        }
        rig.trimMat.color.copy(tmpCol);

        rig.auraMat.color.copy(tmpCol);
        const targetAura = isActive
          ? 0.72 + (reduced ? 0 : Math.sin(elapsed * 4.2) * 0.12)
          : isHovered
            ? 0.48
            : isPledged && dawnProgress > 0.2
              ? 0.16 * dawnProgress
              : 0;
        rig.auraMat.opacity +=
          (targetAura - rig.auraMat.opacity) * (1 - Math.exp(-9 * dt));

        // 3D Energy Tether Arc connecting Barrel Gem -> Floating Portal
        tmpCol2.set(rig.friend.accentHex).lerp(cGold, dawnProgress * 0.65);
        rig.beamMat.color.copy(tmpCol2);
        const targetBeamOp = isActive
          ? 0.85
          : isHovered
            ? 0.42
            : isPledged
              ? 0.22 + dawnProgress * 0.18
              : 0;
        rig.beamMat.opacity +=
          (targetBeamOp - rig.beamMat.opacity) * (1 - Math.exp(-9 * dt));
        rig.beamMesh.visible = rig.beamMat.opacity > 0.015;
      }

      // Animate glowing pulse orb shooting along active card's Barrel Gem tether!
      if (activePortalRig && !reduced) {
        const pulseT = (elapsed * 1.15) % 1;
        activePortalRig.beamCurve.getPoint(pulseT, pulsePos);
        tetherPulseOrb.position.copy(pulsePos);
        tetherPulseMat.color
          .set(activePortalRig.friend.accentHex)
          .lerp(cWhite, 0.55);
        tetherPulseOrb.scale.setScalar(0.8 + Math.sin(pulseT * Math.PI) * 0.55);
        tetherPulseOrb.visible = true;
      } else {
        tetherPulseOrb.visible = false;
      }

      // 9. Smooth Interruptible Camera Orbit + Inertial Damping + Stomp Shake
      if (autoOrbit) {
        const dYaw = normalizeAngleDelta(targetYaw, camYaw);
        const camLerp = reduced ? 1 : 1 - Math.exp(-5.4 * dt);
        camYaw += dYaw * camLerp;
        camPitch += (targetPitch - camPitch) * camLerp;
        camDist += (targetDist - camDist) * camLerp;
      } else if (!isDragging) {
        camYaw = THREE.MathUtils.clamp(camYaw + yawVel * dt, -1.05, 1.05);
        camPitch = THREE.MathUtils.clamp(camPitch + pitchVel * dt, 0.1, 0.58);
        const damp = Math.exp(-6.2 * dt);
        yawVel *= damp;
        pitchVel *= damp;
      }

      let shakeX = 0;
      let shakeY = 0;
      if (camShake > 0.002 && !reduced) {
        shakeX = (Math.random() - 0.5) * camShake;
        shakeY = (Math.random() - 0.5) * camShake;
        camShake *= Math.exp(-15 * dt);
      } else {
        camShake = 0;
      }

      const horizR = Math.cos(camPitch) * camDist;
      camera.position.set(
        -Math.sin(camYaw) * horizR + shakeX,
        lookTarget.y + Math.sin(camPitch) * camDist + shakeY,
        lookTarget.z + Math.cos(camYaw) * horizR
      );
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (!rafId && isVisible && !document.hidden) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) {
          startLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden && isVisible) {
        startLoop();
      } else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    startLoop();

    return () => {
      simActionsRef.current = null;
      gsap.killTweensOf(camera);
      if (rafId) window.cancelAnimationFrame(rafId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", handleMotionChange);

      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointercancel", onPointerUp);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);

      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }
    };
    // Rebuild 3D crew amphitheater cleanly only when crew roster IDs change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crewKey]);

  const previewFriendId = hoveredFriendId ?? hoveredPillId;
  const hoveredFriend = useMemo(
    () =>
      previewFriendId
        ? crew.find((f) => f.id === previewFriendId) ?? null
        : null,
    [crew, previewFriendId]
  );
  const displayedFriend = hoveredFriend ?? active;
  const isHoverPreviewing = Boolean(
    hoveredFriend && active && hoveredFriend.id !== active.id
  );

  // Silky GSAP entrance for the live dossier card on active/hover change
  useEffect(() => {
    const el = hudCardRef.current;
    if (!el || reducedMotionRef.current) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { y: 6, opacity: 0.72 },
      { y: 0, opacity: 1, duration: 0.22, ease: "power3.out" }
    );
  }, [displayedFriend?.id]);

  if (!active) return null;

  const activeIdx = crew.findIndex((f) => f.id === active.id);
  const tierLabel =
    crew.length <= 6
      ? "1-TIER ARC"
      : crew.length <= 10
        ? "2-TIER AMPHITHEATER"
        : "3-TIER GRAND FLEET";

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="3D Going Merry Barrel Oath Amphitheater"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          handleStepCrew(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          handleStepCrew(-1);
        }
      }}
      tabIndex={0}
      className={`relative w-full overflow-hidden rounded-[24px] border-[3px] border-border-ink bg-[#0E1630] text-ink shadow-[6px_7px_0_var(--color-shadow-cel)] focus:outline-none focus-visible:ring-4 focus-visible:ring-punch/40 ${
        embedded
          ? "h-full"
          : "h-[calc(100svh-124px)] min-h-[580px] max-h-[840px] rounded-[26px] shadow-[8px_9px_0_var(--color-shadow-cel)]"
      }`}
    >
      {/* FULL-STAGE 3D WEBGL AMPHITHEATER (SINGLE VIEWPORT · ZERO BACKDROP-BLUR!) */}
      <div className="relative h-full w-full overflow-hidden">
        {webglStatus === "ready" ? (
          <div
            ref={canvasHostRef}
            className="h-full w-full select-none"
            aria-label="Interactive 3D Going Merry deck with clickable oak barrel, 3D pirate stomp, and unobstructed tiered portfolio amphitheater"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#131D3D] via-[#1C1438] to-[#0E0A1D] p-6 text-center text-white">
            <span className="op-sfx-stamp text-2xl sm:text-3xl">
              GOING MERRY DECK
            </span>
            <p className="mt-2 max-w-md text-sm text-slate-200">
              3D WebGL is unavailable on this display — pick any crew member below to inspect their oath and launch their portfolio.
            </p>
            <div className="mt-4 grid max-h-[42%] w-full max-w-3xl grid-cols-2 gap-2.5 overflow-y-auto p-1 sm:grid-cols-4">
              {crew.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleManualSelect(f)}
                  className={`cursor-pointer overflow-hidden rounded-xl border-2 text-left transition ${
                    f.id === active.id
                      ? "border-amber-400 shadow-[0_0_0_2px_rgba(251,191,36,0.45)]"
                      : "border-white/20 hover:border-white/50"
                  }`}
                >
                  <div className="h-20 w-full">
                    <PortfolioSitePreview friend={f} compact showChrome={false} />
                  </div>
                  <div className="truncate bg-[#120C1F] px-2 py-1.5 font-mono text-[10px] font-bold text-white">
                    {f.firstName} · {f.domainLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 85ms ONE PIECE KURO-KOMA B&W IMPACT FRAME CUT (ON LOUD/CLIMAX STOMPS!) */}
        {kuroKomaActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 overflow-hidden bg-white/88"
          >
            <svg
              viewBox="0 0 1200 720"
              preserveAspectRatio="none"
              className="h-full w-full"
            >
              <g transform="translate(600, 410)" fill="#090512">
                {Array.from({ length: 24 }).map((_, i) => {
                  const deg = i * 15;
                  return (
                    <polygon
                      key={i}
                      points="150,0 760,-18 760,18"
                      transform={`rotate(${deg})`}
                      opacity={i % 2 === 0 ? 0.94 : 0.72}
                    />
                  );
                })}
                <circle cx="0" cy="0" r="118" fill="none" stroke="#090512" strokeWidth="14" />
              </g>
            </svg>
          </div>
        )}

        {/* TOP HUD BAR: STATUS + CEREMONY + STORM↔DAWN + SFX + RESET VIEW */}
        <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 z-10 flex flex-wrap items-start justify-between gap-2.5 sm:top-4 sm:right-4 sm:left-4">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-white/20 bg-[#0B0718]/92 px-3 py-1.5 font-mono text-[10px] font-extrabold tracking-wider text-slate-100 sm:text-[11px]">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: dawnBroken ? "#FBBF24" : "#38BDF8",
                }}
              />
              <span>
                {stageBadge ?? `01 · GOING MERRY ${tierLabel} · DRAG TO ORBIT`}
              </span>
            </div>

            <div className="inline-flex w-fit items-center gap-2.5 rounded-full border border-white/20 bg-[#0B0718]/92 px-3 py-1 font-mono text-[10.5px] font-extrabold text-amber-300">
              <span className="tabular-nums">
                {pledgedIds.length} / {crew.length} BOOTS ON BARREL
              </span>
              <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                {crew.map((f) => {
                  const pledged = pledgedIds.includes(f.id);
                  return (
                    <span
                      key={f.id}
                      className={`h-2 rounded-full border border-black/50 transition-colors duration-300 ${
                        crew.length > 10 ? "w-2.5" : "w-3.5"
                      }`}
                      style={{
                        backgroundColor: pledged
                          ? dawnBroken
                            ? "#FBBF24"
                            : f.accentHex
                          : "rgba(255,255,255,0.2)",
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleToggleCeremony}
              className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-[2.5px] border-[#1B1136] bg-[#F59E0B] px-3 py-1.5 font-display text-xs font-extrabold text-[#1B1136] shadow-[3px_4px_0_#1B1136] transition hover:bg-[#FBBF24]"
            >
              {ceremonyPlaying ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Play Oath Ceremony
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSky}
              aria-pressed={dawnBroken}
              title={
                dawnBroken
                  ? "Switch back to Reverse Mountain Storm"
                  : "Break into Golden Grand Line Dawn"
              }
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-extrabold transition ${
                dawnBroken
                  ? "border-amber-300/80 bg-[#0B0718]/94 text-amber-300 hover:text-white"
                  : "border-sky-300/50 bg-[#0B0718]/92 text-sky-200 hover:border-amber-300 hover:text-amber-200"
              }`}
            >
              {dawnBroken ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span>Dawn</span>
                </>
              ) : (
                <>
                  <CloudRain className="h-3.5 w-3.5 text-sky-300" />
                  <span>Storm</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSfx}
              aria-pressed={sfxEnabled}
              title={sfxEnabled ? "Mute Barrel & Rain SFX" : "Enable Barrel & Rain SFX"}
              className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-[#0B0718]/92 px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-100 transition hover:border-amber-300 hover:text-amber-200"
            >
              {sfxEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">
                SFX {sfxEnabled ? "On" : "Off"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              title="Reset camera angle to center amphitheater"
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
                userOrbited
                  ? "border-sky-300/80 bg-[#0B0718]/94 text-sky-200 hover:text-white"
                  : "border-white/20 bg-[#0B0718]/86 text-slate-300 hover:border-sky-300 hover:text-white"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Reset View</span>
            </button>
          </div>
        </div>

        {/* TRANSIENT ONE PIECE KATAKANA + OATH SHOUT STAMP */}
        {shoutStamp && (
          <div
            key={shoutStamp.id}
            aria-live="polite"
            className="pointer-events-none absolute top-[74px] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center"
          >
            <span className="op-sfx-stamp animate-g5-boing inline-block -rotate-3 text-center text-2xl leading-none whitespace-nowrap sm:text-4xl">
              {shoutStamp.katakana}
            </span>
            <span className="mt-1 inline-block rounded-full border-2 border-[#1B1136] bg-[#FDE047] px-3 py-0.5 font-display text-xs font-black tracking-wide text-[#1B1136] shadow-[3px_3px_0_#1B1136] sm:text-sm">
              {shoutStamp.text}
            </span>
          </div>
        )}

        {/* BARREL HOVER CALLOUT ABOVE BOTTOM HUD (Card hovers live-preview directly in the Dossier!) */}
        {hoveredBarrel && !hoveredFriend && (
          <div className="pointer-events-none absolute bottom-[184px] left-1/2 z-10 hidden -translate-x-1/2 sm:block lg:bottom-[168px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-[#0B0718]/94 px-3.5 py-1 font-mono text-[11px] font-extrabold text-amber-200 shadow-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Click 3D Oak Barrel to Stomp &amp; Pledge Next Nakama!</span>
            </div>
          </div>
        )}

        {/* INTEGRATED SINGLE-SCREEN BOTTOM FLOATING HUD (LIVE HOVER PREVIEW DOSSIER + LAUNCH DOCK!) */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col gap-2.5 sm:right-4 sm:bottom-4 sm:left-4 lg:flex-row lg:items-end lg:justify-between">
          {/* Bottom-Left LIVE Dossier Preview Card (updates IMMEDIATELY on hovering any 3D card or crew pill!) */}
          <div
            ref={hudCardRef}
            className={`pointer-events-auto flex w-full shrink-0 items-stretch gap-3 rounded-2xl border bg-[#0B0718]/94 p-3 text-white shadow-[0_14px_36px_rgba(0,0,0,0.52)] transition-colors lg:max-w-[590px] ${
              isHoverPreviewing
                ? "border-amber-300/90 ring-2 ring-amber-300/35"
                : "border-white/22"
            }`}
          >
            {/* Live Interactive-Quality Website Thumbnail Preview (See their site BEFORE clicking!) */}
            <div className="hidden w-[166px] shrink-0 overflow-hidden rounded-xl border-2 border-white/25 bg-[#090614] sm:block">
              <PortfolioSitePreview
                friend={displayedFriend}
                compact
                showChrome
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: displayedFriend.accentHex }}
                    >
                      {displayedFriend.crewRole} · {displayedFriend.discipline}
                    </span>
                    {isHoverPreviewing ? (
                      <span className="rounded-full border border-amber-300/80 bg-amber-400/20 px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-amber-200">
                        PREVIEW · CLICK TO STOMP
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] font-semibold text-slate-300">
                        {displayedFriend.handle}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-amber-300/90">
                    {displayedFriend.mangaKanji}
                  </span>
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <h3 className="truncate font-display text-base font-extrabold tracking-tight text-white sm:text-lg">
                    {displayedFriend.name}
                  </h3>
                  <span className="shrink-0 font-mono text-[10.5px] font-bold text-amber-300">
                    {displayedFriend.domainLabel}
                  </span>
                </div>

                <p className="mt-0.5 line-clamp-1 font-display text-xs leading-snug font-bold text-amber-100/95 sm:text-[13px]">
                  &ldquo;{displayedFriend.oathLine}&rdquo;
                </p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-300/90">
                  {displayedFriend.dream} · {displayedFriend.collabNote}
                </p>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap gap-1">
                  {displayedFriend.stack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-100"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <span className="hidden truncate font-mono text-[10px] text-slate-400 sm:inline">
                  {displayedFriend.station}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom-Right Launch Dock + Single-Row Scrollable Crew Roster Strip */}
          <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-2 rounded-2xl border border-white/20 bg-[#0B0718]/92 p-3 text-white shadow-[0_12px_32px_rgba(0,0,0,0.45)] lg:max-w-[520px] lg:items-end">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 lg:justify-end">
              <a
                href={displayedFriend.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className="rubber-pill inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1B1136] bg-[#F59E0B] px-4 py-2 font-display text-xs font-extrabold text-[#1B1136] shadow-[3px_3px_0_#1B1136] transition hover:bg-[#FBBF24] lg:flex-none"
              >
                <span>Visit {displayedFriend.domainLabel}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>

              <a
                href={displayedFriend.githubUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`${displayedFriend.name} GitHub`}
                className="rubber-pill grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300 hover:text-amber-200"
              >
                <Github className="h-4 w-4" />
              </a>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepCrew(-1)}
                  aria-label="Previous nakama"
                  className="rubber-pill grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[4.2ch] text-center font-mono text-[11px] font-bold tabular-nums text-slate-200">
                  {activeIdx + 1}/{crew.length}
                </span>
                <button
                  type="button"
                  onClick={() => handleStepCrew(1)}
                  aria-label="Next nakama"
                  className="rubber-pill grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Single-Row Horizontally Scrollable Crew Pills (Hover ANY pill to preview & magnify its 3D card!) */}
            <div
              role="tablist"
              aria-label="Jump to nakama portfolio in 3D"
              className="flex w-full max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {crew.map((friend, i) => {
                const isSelected = friend.id === active.id;
                const isPledged = pledgedIds.includes(friend.id);
                return (
                  <button
                    key={friend.id}
                    ref={(el) => {
                      if (el) pillRefs.current.set(friend.id, el);
                      else pillRefs.current.delete(friend.id);
                    }}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredPillId(friend.id)}
                    onMouseLeave={() =>
                      setHoveredPillId((prev) => (prev === friend.id ? null : prev))
                    }
                    onFocus={() => setHoveredPillId(friend.id)}
                    onBlur={() =>
                      setHoveredPillId((prev) => (prev === friend.id ? null : prev))
                    }
                    onClick={() => handleManualSelect(friend)}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold whitespace-nowrap transition ${
                      isSelected
                        ? "border-amber-300 bg-white text-[#1B1136]"
                        : "border-white/20 bg-white/8 text-slate-200 hover:border-amber-300/75 hover:text-white"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: isPledged
                          ? dawnBroken
                            ? "#FBBF24"
                            : friend.accentHex
                          : "rgba(255,255,255,0.3)",
                      }}
                    />
                    <span>
                      {String(i + 1).padStart(2, "0")} {friend.firstName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
