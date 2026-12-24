/**
 * Real-paper kinematic bend solver & non-repeating flip variation engine
 * for the Captain's Open Logbook.
 *
 * Models a flexible inextensible paper sheet as an articulated N-strip
 * kinematic chain. Each frame computes:
 *   1. Exact world & relative bend angles per strip (peel-up -> S-wave ->
 *      aerodynamic bow -> spine-to-tip rolling touchdown -> air-cushion settle)
 *   2. Normal-based paper diffuse shadow & overhead specular highlight sheen
 *   3. Exact 2D cross-section integration for cast shadows onto underlying pages
 *   4. Conical corner-peel attitude (pitch/yaw) and perspective origin
 *   5. Companion under-sheet draft lift / flipbook vellum riffle
 *
 * Pure TypeScript (no DOM/React dependencies) so every invariant is unit-tested.
 */

export type FlipDirection = "next" | "prev";

export type FlipPersonalityId =
  | "crisp-flick"
  | "corner-peel-bottom"
  | "corner-peel-top"
  | "breeze-flutter"
  | "heavy-arc"
  | "riffle-sweep";

export type FlipTriggerSource =
  | "corner-bottom"
  | "corner-top"
  | "tab"
  | "button"
  | "drag";

export type CompanionSheetMode = "none" | "draft-lift" | "lead-vellum";

export interface PaperFlipProfile {
  id: FlipPersonalityId;
  durationMs: number;
  stripCount: number;
  /** Outward upward curl (deg) during early corner/edge lift (0..0.42). */
  peelCurlDeg: number;
  /** Spine-to-tip phase lag fraction (0.14..0.30). Higher = deeper bend & longer roll-flat. */
  phaseLag: number;
  /** Additional mid-arc aerodynamic bow amplitude (deg) pushing outer edge behind spine. */
  airBowDeg: number;
  /** Mid-flight traveling paper flutter ripple amplitude (deg). */
  flutterAmpDeg: number;
  /** Number of flutter wave cycles across the turn. */
  flutterFreq: number;
  /** Tiny air-cushion lift (deg) right as outer margin settles onto the opposite stack. */
  settleBounceDeg: number;
  /** Conical corner-peel outer-edge drape (deg, positive lifts bottom outer corner, negative top). Spine strips stay 0. */
  conicalDrapeDeg: number;
  /** Camera perspective distance in px. */
  perspectivePx: number;
  /** Vertical perspective origin percentage (18 = top corner focus, 82 = bottom corner focus). */
  perspectiveOriginY: number;
  /** Overhead desk lamp incidence angle in degrees (used for highlight crest). */
  lightAngleDeg: number;
  /** Easing exponent shaping spine acceleration (higher = snappier mid-sweep). */
  easePower: number;
  /** Shifts inflection point earlier (< 0.5 = snappy flick) or later (> 0.5 = lofted). */
  inflectionBias: number;
  /** Behavior of secondary parchment sheet during this flip. */
  companionMode: CompanionSheetMode;
  /** Peak angle (deg) for draft-lift under-sheet, or speed multiplier for lead-vellum. */
  companionIntensity: number;
  /** Seed jitter (0..1) for audio timbre variation. */
  timbreSeed: number;
}

export interface StripKinematics {
  worldAngleDeg: number;
  /** Signed CSS rotateY angle relative to the parent strip (or spine for strip 0). */
  deltaAngleDeg: number;
  /** Subtle per-strip conical corner-peel skewY (exact 0 on spine strips so spine stays 100% glued). */
  skewYDeg: number;
  /** Composite-only opacity (0..0.48) for front dark shading overlay. */
  frontShadeOpacity: number;
  /** Composite-only opacity (0..0.36) for front specular crest sheen overlay. */
  frontSheenOpacity: number;
  /** Composite-only opacity (0..0.48) for back dark shading overlay. */
  backShadeOpacity: number;
  /** Composite-only opacity (0..0.34) for back specular crest sheen overlay. */
  backSheenOpacity: number;
}

export interface CompanionSheetFrame {
  visible: boolean;
  mode: CompanionSheetMode;
  /** Signed CSS rotateY deltas for the 4-strip companion sheet. */
  deltaAnglesDeg: number[];
  /** Overall opacity (0..0.88). */
  opacity: number;
  /** Subtle sheen opacity on the companion sheet. */
  sheenOpacity: number;
  /** Subtle shade opacity on the companion sheet. */
  shadeOpacity: number;
}

export interface PaperLeafFrame {
  progress: number;
  strips: StripKinematics[];
  rootAttitude: {
    pitchXDeg: number;
    yawZDeg: number;
    liftZPx: number;
  };
  shadows: {
    /** Horizontal scale (0..1) of shadow cast on the departing page underneath. */
    departingScaleX: number;
    departingOpacity: number;
    /** Horizontal scale (0..1) of shadow cast on the arriving page as leaf approaches. */
    arrivingScaleX: number;
    arrivingOpacity: number;
    /** Extra spine-gutter darkening (0..1) as the sheet arches sharply. */
    gutterOpacity: number;
  };
  companion: CompanionSheetFrame;
}

export interface MobileLeafFrame {
  progress: number;
  strips: StripKinematics[];
  rootOpacity: number;
  rootPitchXDeg: number;
  rootYawZDeg: number;
  underShadowScaleX: number;
  underShadowOpacity: number;
}

export interface DragHandoffPlan {
  commit: boolean;
  fromProgress: number;
  toProgress: number;
  durationMs: number;
}

export const DEFAULT_STRIP_COUNT = 16;
export const MOBILE_STRIP_COUNT = 10;
export const COMPANION_STRIP_COUNT = 5;

const ARCHETYPES: Record<FlipPersonalityId, Omit<PaperFlipProfile, "timbreSeed">> = {
  "crisp-flick": {
    id: "crisp-flick",
    durationMs: 620,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 35,
    phaseLag: 0.25,
    airBowDeg: 24,
    flutterAmpDeg: 6.5,
    flutterFreq: 2.35,
    settleBounceDeg: 5.6,
    conicalDrapeDeg: 0.9,
    perspectivePx: 1850,
    perspectiveOriginY: 60,
    lightAngleDeg: 42,
    easePower: 2.55,
    inflectionBias: 0.42,
    companionMode: "draft-lift",
    companionIntensity: 16,
  },
  "corner-peel-bottom": {
    id: "corner-peel-bottom",
    durationMs: 765,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 40,
    phaseLag: 0.23,
    airBowDeg: 18,
    flutterAmpDeg: 3.8,
    flutterFreq: 1.7,
    settleBounceDeg: 3.8,
    conicalDrapeDeg: 2.6,
    perspectivePx: 1580,
    perspectiveOriginY: 82,
    lightAngleDeg: 36,
    easePower: 2.15,
    inflectionBias: 0.48,
    companionMode: "draft-lift",
    companionIntensity: 12,
  },
  "corner-peel-top": {
    id: "corner-peel-top",
    durationMs: 750,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 37,
    phaseLag: 0.22,
    airBowDeg: 18,
    flutterAmpDeg: 4.2,
    flutterFreq: 1.85,
    settleBounceDeg: 3.6,
    conicalDrapeDeg: -2.6,
    perspectivePx: 1600,
    perspectiveOriginY: 18,
    lightAngleDeg: 48,
    easePower: 2.1,
    inflectionBias: 0.49,
    companionMode: "none",
    companionIntensity: 0,
  },
  "breeze-flutter": {
    id: "breeze-flutter",
    durationMs: 855,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 28,
    phaseLag: 0.3,
    airBowDeg: 31,
    flutterAmpDeg: 10.2,
    flutterFreq: 2.8,
    settleBounceDeg: 6.6,
    conicalDrapeDeg: -1.2,
    perspectivePx: 1750,
    perspectiveOriginY: 50,
    lightAngleDeg: 40,
    easePower: 1.86,
    inflectionBias: 0.53,
    companionMode: "draft-lift",
    companionIntensity: 23,
  },
  "heavy-arc": {
    id: "heavy-arc",
    durationMs: 710,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 20,
    phaseLag: 0.17,
    airBowDeg: 14,
    flutterAmpDeg: 2.0,
    flutterFreq: 1.3,
    settleBounceDeg: 2.4,
    conicalDrapeDeg: 0.4,
    perspectivePx: 2100,
    perspectiveOriginY: 50,
    lightAngleDeg: 34,
    easePower: 2.6,
    inflectionBias: 0.45,
    companionMode: "none",
    companionIntensity: 0,
  },
  "riffle-sweep": {
    id: "riffle-sweep",
    durationMs: 785,
    stripCount: DEFAULT_STRIP_COUNT,
    peelCurlDeg: 34,
    phaseLag: 0.26,
    airBowDeg: 23,
    flutterAmpDeg: 6.6,
    flutterFreq: 2.25,
    settleBounceDeg: 5.0,
    conicalDrapeDeg: 1.5,
    perspectivePx: 1720,
    perspectiveOriginY: 66,
    lightAngleDeg: 44,
    easePower: 2.35,
    inflectionBias: 0.44,
    companionMode: "lead-vellum",
    companionIntensity: 1.44,
  },
};

export const ALL_PERSONALITY_IDS: readonly FlipPersonalityId[] = [
  "crisp-flick",
  "corner-peel-bottom",
  "corner-peel-top",
  "breeze-flutter",
  "heavy-arc",
  "riffle-sweep",
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Asymmetric smooth S-curve with tunable power and inflection bias.
 * Exact 0 at t=0, exact 1 at t=1, smooth C1 derivative everywhere.
 */
function asymmetricEase(t: number, power: number, bias: number): number {
  const x = clamp(t, 0, 1);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const b = clamp(bias, 0.25, 0.75);
  if (x < b) {
    const u = x / b;
    return b * Math.pow(u, power);
  }
  const u = (1 - x) / (1 - b);
  return 1 - (1 - b) * Math.pow(u, power);
}

/**
 * Deterministic PRNG helper (Mulberry32) so tests can verify variation decks
 * deterministically while production uses Math.random().
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Anti-repeat variation deck.
 * Ensures every flip picks a different paper personality than the previous flip,
 * rotates through all 6 personalities before repeating, respects subtle trigger
 * affinity (e.g. clicking a bottom corner leans slightly toward corner-peel or
 * crisp-flick), and applies natural micro-jitter so no two turns are identical.
 */
export class FlipVariationDeck {
  private remaining: FlipPersonalityId[] = [];
  private lastId: FlipPersonalityId | null = null;
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.refill();
  }

  private refill(): void {
    const pool = [...ALL_PERSONALITY_IDS];
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    // Avoid immediate repeat across deck refill boundary
    if (this.lastId && pool[0] === this.lastId && pool.length > 1) {
      const swapIdx = 1 + Math.floor(this.rng() * (pool.length - 1));
      const tmp = pool[0];
      pool[0] = pool[swapIdx];
      pool[swapIdx] = tmp;
    }
    this.remaining = pool;
  }

  next(trigger: FlipTriggerSource = "button"): PaperFlipProfile {
    if (this.remaining.length === 0) {
      this.refill();
    }

    let pickIndex = 0;

    // Contextual affinity (only when not repeating the immediate previous flip)
    if (trigger === "corner-bottom") {
      const preferred: FlipPersonalityId[] = [
        "corner-peel-bottom",
        "crisp-flick",
        "riffle-sweep",
      ];
      const match = this.remaining.findIndex(
        (id) => preferred.includes(id) && id !== this.lastId
      );
      if (match !== -1 && this.rng() < 0.62) {
        pickIndex = match;
      }
    } else if (trigger === "corner-top") {
      const preferred: FlipPersonalityId[] = [
        "corner-peel-top",
        "breeze-flutter",
      ];
      const match = this.remaining.findIndex(
        (id) => preferred.includes(id) && id !== this.lastId
      );
      if (match !== -1 && this.rng() < 0.62) {
        pickIndex = match;
      }
    } else if (trigger === "drag") {
      const preferred: FlipPersonalityId[] = [
        "corner-peel-bottom",
        "crisp-flick",
        "breeze-flutter",
      ];
      const match = this.remaining.findIndex(
        (id) => preferred.includes(id) && id !== this.lastId
      );
      if (match !== -1) {
        pickIndex = match;
      }
    }

    // Hard guarantee: never pick the exact same personality twice in a row
    if (this.remaining[pickIndex] === this.lastId && this.remaining.length > 1) {
      pickIndex = (pickIndex + 1) % this.remaining.length;
    }

    const [chosenId] = this.remaining.splice(pickIndex, 1);
    this.lastId = chosenId;

    return this.jitterProfile(ARCHETYPES[chosenId]);
  }

  /**
   * Adds subtle organic hand-turn imperfections to every single flip so even
   * returning to the same archetype feels freshly turned by hand.
   */
  private jitterProfile(
    base: Omit<PaperFlipProfile, "timbreSeed">
  ): PaperFlipProfile {
    const jitter = (pct: number) => 1 + (this.rng() * 2 - 1) * pct;
    const offset = (amt: number) => (this.rng() * 2 - 1) * amt;

    return {
      ...base,
      durationMs: Math.round(base.durationMs * jitter(0.065)),
      peelCurlDeg: base.peelCurlDeg * jitter(0.12),
      phaseLag: clamp(base.phaseLag * jitter(0.1), 0.13, 0.31),
      airBowDeg: base.airBowDeg * jitter(0.14),
      flutterAmpDeg: base.flutterAmpDeg * jitter(0.18),
      flutterFreq: base.flutterFreq * jitter(0.08),
      settleBounceDeg: base.settleBounceDeg * jitter(0.16),
      conicalDrapeDeg: base.conicalDrapeDeg * jitter(0.15) + offset(0.3),
      perspectiveOriginY: clamp(base.perspectiveOriginY + offset(5), 14, 86),
      lightAngleDeg: clamp(base.lightAngleDeg + offset(5), 24, 62),
      timbreSeed: this.rng(),
    };
  }
}

/**
 * Returns a deterministic clean profile for interactive drag preview before release.
 */
export function createDragPreviewProfile(pointerRatioY = 0.72): PaperFlipProfile {
  const y = clamp(pointerRatioY, 0.08, 0.92);
  // Map vertical grab position (0 = top, 0.5 = mid, 1 = bottom) to conical peel focal point
  const verticalBias = (y - 0.5) * 2; // -1 (top) .. +1 (bottom)
  return {
    ...ARCHETYPES["corner-peel-bottom"],
    id: verticalBias >= 0 ? "corner-peel-bottom" : "corner-peel-top",
    peelCurlDeg: 34,
    phaseLag: 0.22,
    airBowDeg: 16,
    flutterAmpDeg: 1.5,
    settleBounceDeg: 3.6,
    conicalDrapeDeg: verticalBias * 2.5,
    perspectivePx: 1620,
    perspectiveOriginY: clamp(50 + verticalBias * 32, 16, 84),
    companionMode: "none",
    companionIntensity: 0,
    timbreSeed: 0.5,
  };
}

/**
 * Computes normal-based paper shading and specular sheen opacities for a strip
 * at world angle thetaDeg in [0, 180].
 * Guaranteed exact 0 at theta = 0 and theta = 180 so start/end handoff to static
 * pages has zero brightness jump.
 */
function computeStripLighting(
  thetaDeg: number,
  localBendDeg: number,
  stripFraction: number,
  lightAngleDeg: number
): {
  frontShadeOpacity: number;
  frontSheenOpacity: number;
  backShadeOpacity: number;
  backSheenOpacity: number;
} {
  const clamped = clamp(thetaDeg, 0, 180);
  if (clamped <= 0 || clamped >= 180) {
    return {
      frontShadeOpacity: 0,
      frontSheenOpacity: 0,
      backShadeOpacity: 0,
      backSheenOpacity: 0,
    };
  }
  const rad = (clamped * Math.PI) / 180;
  // Exact 0 at 0 deg and 180 deg, smooth 1 at 90 deg
  const edgeFade = Math.sin(rad);
  const bendBoost = clamp(Math.abs(localBendDeg) / 14, 0, 1);

  if (clamped <= 90) {
    const frontNorm = clamped / 90; // 0 (flat) -> 1 (vertical)
    // Specular highlight rides along the crest facing the overhead lamp
    const distFromLamp = (clamped - lightAngleDeg) / 26;
    const lampPeak = Math.exp(-(distFromLamp * distFromLamp));
    const frontSheenOpacity = clamp(
      edgeFade * (0.24 * lampPeak + 0.08 * bendBoost * Math.sin(frontNorm * Math.PI)),
      0,
      0.34
    );

    // Grazing shadow deepens toward 90 deg, plus subtle spine ambient occlusion
    const spineAo = (1 - stripFraction) * 0.1 * Math.sin(frontNorm * Math.PI);
    const frontShadeOpacity = clamp(
      Math.pow(frontNorm, 1.55) * 0.34 * edgeFade + spineAo,
      0,
      0.44
    );

    return {
      frontShadeOpacity,
      frontSheenOpacity,
      backShadeOpacity: 0,
      backSheenOpacity: 0,
    };
  }

  // Back side visible: theta in (90, 180]
  const backNorm = (180 - clamped) / 90; // 1 (vertical) -> 0 (flat landed)
  // Back starts darker right past vertical, then lightens cleanly to 0 at 180 deg
  const backShadeOpacity = clamp(
    Math.pow(backNorm, 1.25) * 0.42 * edgeFade,
    0,
    0.46
  );

  // Warm rim highlight around 132..158 deg as arriving page meets overhead light
  const backLampAngle = 180 - lightAngleDeg * 0.85;
  const distFromBackLamp = (clamped - backLampAngle) / 24;
  const backLampPeak = Math.exp(-(distFromBackLamp * distFromBackLamp));
  const backSheenOpacity = clamp(
    edgeFade * (0.22 * backLampPeak + 0.07 * bendBoost * backNorm),
    0,
    0.32
  );

  return {
    frontShadeOpacity: 0,
    frontSheenOpacity: 0,
    backShadeOpacity,
    backSheenOpacity,
  };
}

/**
 * Evaluates the 4-strip companion parchment sheet (either an under-sheet lifted
 * gently by the updraft, or a translucent vellum flyleaf ruffling ahead in a
 * flipbook double-turn).
 */
function evaluateCompanionSheet(
  profile: PaperFlipProfile,
  p: number,
  sign: number
): CompanionSheetFrame {
  if (profile.companionMode === "none" || p <= 0 || p >= 1) {
    return {
      visible: false,
      mode: profile.companionMode,
      deltaAnglesDeg: new Array(COMPANION_STRIP_COUNT).fill(0),
      opacity: 0,
      sheenOpacity: 0,
      shadeOpacity: 0,
    };
  }

  if (profile.companionMode === "draft-lift") {
    // Under-sheet catches the draft after main page lifts (p in 0.12..0.68),
    // curls up gently at its outer strips, hovers, and drops softly back flat.
    const start = 0.1;
    const end = 0.7;
    if (p <= start || p >= end) {
      return {
        visible: false,
        mode: "draft-lift",
        deltaAnglesDeg: new Array(COMPANION_STRIP_COUNT).fill(0),
        opacity: 0,
        sheenOpacity: 0,
        shadeOpacity: 0,
      };
    }

    const u = (p - start) / (end - start); // 0..1
    // Asymmetric lift-and-drop: quick suction lift, soft airy fall back down
    const liftEnv = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const peak = profile.companionIntensity; // ~10..20 deg
    const deltas: number[] = [];
    let prevWorld = 0;

    for (let i = 0; i < COMPANION_STRIP_COUNT; i++) {
      const frac = (i + 1) / COMPANION_STRIP_COUNT;
      // Outer strips curl exponentially more than the spine strip
      const world = clamp(peak * liftEnv * Math.pow(frac, 1.85), 0, 38);
      deltas.push(sign * (world - prevWorld));
      prevWorld = world;
    }

    return {
      visible: liftEnv > 0.02,
      mode: "draft-lift",
      deltaAnglesDeg: deltas,
      opacity: clamp(liftEnv * 0.78, 0, 0.78),
      sheenOpacity: clamp(liftEnv * 0.22, 0, 0.24),
      shadeOpacity: clamp(liftEnv * 0.14, 0, 0.18),
    };
  }

  // "lead-vellum": A thin semi-translucent parchment flyleaf flips crisply ahead
  // of the main sheet (completing in ~72% of duration), creating a real flipbook
  // multi-page riffle feel!
  const speed = Math.max(1.25, profile.companionIntensity);
  const vp = clamp(p * speed, 0, 1);
  if (vp >= 0.995) {
    return {
      visible: false,
      mode: "lead-vellum",
      deltaAnglesDeg: new Array(COMPANION_STRIP_COUNT).fill(0),
      opacity: 0,
      sheenOpacity: 0,
      shadeOpacity: 0,
    };
  }

  const deltas: number[] = [];
  let prevWorld = 0;
  const lag = 0.22;
  for (let i = 0; i < COMPANION_STRIP_COUNT; i++) {
    const u = i / Math.max(1, COMPANION_STRIP_COUNT - 1);
    const localP = clamp((vp - lag * Math.pow(u, 1.15)) / (1 - lag), 0, 1);
    const base = 180 * asymmetricEase(localP, 2.2, 0.42);
    const curl = 22 * Math.pow(u, 1.5) * Math.pow(Math.sin(Math.PI * clamp(vp / 0.4, 0, 1)), 1.3);
    const world = clamp(base + curl, 0, 180);
    deltas.push(sign * (world - prevWorld));
    prevWorld = world;
  }

  // Soft fade in/out so the vellum sheet dissolves gracefully at landing
  const fadeIn = clamp(vp / 0.12, 0, 1);
  const fadeOut = clamp((1 - vp) / 0.16, 0, 1);
  const midSin = Math.sin(vp * Math.PI);

  return {
    visible: true,
    mode: "lead-vellum",
    deltaAnglesDeg: deltas,
    opacity: clamp(0.62 * fadeIn * fadeOut, 0, 0.68),
    sheenOpacity: clamp(0.24 * midSin, 0, 0.28),
    shadeOpacity: clamp(0.18 * midSin, 0, 0.22),
  };
}

/**
 * Core frame evaluator for the desktop two-page open spread.
 * Computes exact bend geometry, per-strip lighting, cast shadows, and companion sheet.
 */
export function evaluatePaperLeafFrame(
  profile: PaperFlipProfile,
  rawProgress: number,
  dir: FlipDirection
): PaperLeafFrame {
  const p = clamp(rawProgress, 0, 1);
  const N = Math.max(4, profile.stripCount);
  // Forward ("next") rotates negatively around Y (right -> left); Backward ("prev") rotates positively.
  const sign = dir === "next" ? -1 : 1;

  const strips: StripKinematics[] = [];
  const worldAngles: number[] = [];

  // Early corner/edge peel envelope (0 -> peak at p=0.20 -> 0 by p=0.44)
  const peelEnv =
    p < 0.44 ? Math.pow(Math.sin((Math.PI * p) / 0.44), 1.35) : 0;

  // Mid-turn air-drag envelope (peaks near p=0.52)
  const midEnv = Math.pow(Math.sin(Math.PI * p), 1.65);

  // Flutter envelope (0 at ends, expressive mid-air)
  const flutterEnv = Math.pow(Math.sin(Math.PI * p), 2);

  // Landing air-cushion bounce envelope (final 16% of turn)
  const settleStart = 0.84;
  const settleU = p > settleStart ? (p - settleStart) / (1 - settleStart) : 0;
  // Single gentle upward puff & settle: 0 -> peak -> exact 0 at p=1
  const settleEnv =
    settleU > 0 && settleU < 1
      ? Math.sin(settleU * Math.PI) * Math.pow(1 - settleU, 0.55)
      : 0;

  const lag = clamp(profile.phaseLag, 0.1, 0.34);

  for (let i = 0; i < N; i++) {
    const u = N > 1 ? i / (N - 1) : 0;

    // Spine-to-tip phase-lagged progression: spine leads & touches down first,
    // outer strips trail smoothly and roll flat onto the opposite stack.
    const stripDelay = lag * Math.pow(u, 1.18);
    const localP = clamp((p - stripDelay) / (1 - lag), 0, 1);

    let theta = 180 * asymmetricEase(localP, profile.easePower, profile.inflectionBias);

    // 1. Early corner/edge lift: outer edge curls UP off stack before spine turns
    theta += profile.peelCurlDeg * Math.pow(u, 1.65) * peelEnv;

    // 2. Aerodynamic bow: mid-flight air resistance pulls outer strips slightly back
    theta -= profile.airBowDeg * Math.pow(u, 1.35) * midEnv;

    // 3. Traveling papery flutter ripple along outer half of the sheet
    const wave = Math.sin(
      2 * Math.PI * profile.flutterFreq * p - 2.4 * u
    );
    theta += profile.flutterAmpDeg * Math.pow(u, 1.75) * flutterEnv * wave;

    // 4. Air-cushion settle on outer margin as trapped air escapes on landing
    if (settleEnv > 0 && u > 0.35) {
      const tipWeight = Math.pow((u - 0.35) / 0.65, 1.4);
      theta -= profile.settleBounceDeg * tipWeight * settleEnv;
    }

    // Hard boundary guarantee: exact 0 at p=0, exact 180 at p=1, never clips table
    if (p <= 0) theta = 0;
    else if (p >= 1) theta = 180;
    else theta = clamp(theta, 0, 180);

    worldAngles.push(theta);
  }

  // Convert world angles into relative CSS kinematic chain deltas + per-strip lighting.
  // Spine-adjacent strips (i < 3) keep skewYDeg === 0 so the inner binding edge stays
  // 100% locked vertically inside the sewn spine; outer strips take a gentle conical drape.
  const drapeEnv = p <= 0 || p >= 1 ? 0 : Math.pow(Math.sin(Math.PI * p), 1.45);
  const outerStripSpan = Math.max(1, N - 3);
  const perOuterSkew =
    drapeEnv === 0
      ? 0
      : (sign * profile.conicalDrapeDeg * drapeEnv) / outerStripSpan;

  for (let i = 0; i < N; i++) {
    const worldAngleDeg = worldAngles[i];
    const prevWorld = i === 0 ? 0 : worldAngles[i - 1];
    const localBendDeg = worldAngleDeg - prevWorld;
    const deltaAngleDeg = localBendDeg === 0 ? 0 : sign * localBendDeg;
    const rawSkew = i < 3 ? 0 : perOuterSkew * ((i - 2) / outerStripSpan) * 1.65;
    const skewYDeg = rawSkew === 0 ? 0 : rawSkew;
    const stripFraction = (i + 0.5) / N;

    const lighting = computeStripLighting(
      worldAngleDeg,
      localBendDeg,
      stripFraction,
      profile.lightAngleDeg
    );

    strips.push({
      worldAngleDeg,
      deltaAngleDeg,
      skewYDeg,
      ...lighting,
    });
  }

  // Integrate exact 2D cross-section of the curved leaf (unit page width = 1)
  // to drive physically grounded cast shadows onto departing & arriving pages.
  let x = 0;
  let z = 0;
  let maxRightX = 0;
  let minLeftX = 0;
  let maxZ = 0;
  const segLen = 1 / N;

  for (let i = 0; i < N; i++) {
    const rad = (worldAngles[i] * Math.PI) / 180;
    x += segLen * Math.cos(rad);
    z += segLen * Math.sin(rad);
    if (x > maxRightX) maxRightX = x;
    if (x < minLeftX) minLeftX = x;
    if (z > maxZ) maxZ = z;
  }

  // Departing page shadow sits underneath the lifting leaf and shrinks toward spine
  const departFade = clamp(1 - Math.max(0, p - 0.56) / 0.26, 0, 1);
  const departStartFade = clamp(p / 0.08, 0, 1);
  const departingScaleX = clamp(maxRightX + maxZ * 0.14, 0, 1);
  const departingOpacity =
    p <= 0 || p >= 1
      ? 0
      : clamp(departStartFade * departFade * (0.14 + 0.34 * maxZ), 0, 0.44);

  // Arriving page shadow expands from spine outward as the leaf sweeps across,
  // darkening slightly just before touchdown, then vanishing seamlessly at p=1.
  const arriveExtent = Math.abs(minLeftX);
  const arriveEndFade = clamp((1 - p) / 0.14, 0, 1);
  const arrivingScaleX = clamp(arriveExtent + maxZ * 0.12, 0, 1);
  const proximityBoost = p > 0.55 ? 1 + 0.35 * Math.sin(((p - 0.55) / 0.45) * Math.PI) : 1;
  const arrivingOpacity =
    p <= 0 || p >= 1 || arriveExtent < 0.01
      ? 0
      : clamp(
          Math.pow(arriveExtent, 0.7) * arriveEndFade * 0.34 * proximityBoost,
          0,
          0.44
        );

  // Spine gutter darkens slightly while paper arches steeply through vertical
  const gutterOpacity =
    p <= 0 || p >= 1 ? 0 : clamp(Math.pow(maxZ, 1.2) * 0.52, 0, 0.52);

  // Spine stays 100% physically sewn into the center binding (zero root X/Z tilt, zero float)
  const pitchXDeg = 0;
  const yawZDeg = 0;
  const liftZPx = 0.5;

  const companion = evaluateCompanionSheet(profile, p, sign);

  return {
    progress: p,
    strips,
    rootAttitude: {
      pitchXDeg,
      yawZDeg,
      liftZPx,
    },
    shadows: {
      departingScaleX,
      departingOpacity,
      arrivingScaleX,
      arrivingOpacity,
      gutterOpacity,
    },
    companion,
  };
}

/**
 * Evaluates a single-column left-bound journal paper flip for mobile/tablet (< lg).
 * Forward ("next"): departing page peels up from the right edge and sweeps past -118 deg
 * off the left spine while revealing the arriving spread underneath.
 * Backward ("prev"): arriving page sweeps down from -118 deg onto the stack, rolling flat
 * from spine to outer edge with an air-cushion settle.
 */
export function evaluateMobileLeafFrame(
  profile: PaperFlipProfile,
  rawProgress: number,
  dir: FlipDirection,
  stripCount: number = MOBILE_STRIP_COUNT
): MobileLeafFrame {
  const p = clamp(rawProgress, 0, 1);
  // For "prev", run the peel curve in reverse so the arriving sheet lays down onto the stack
  const effectiveP = dir === "next" ? p : 1 - p;
  const N = Math.max(4, stripCount);
  const maxSweepDeg = 118;

  const strips: StripKinematics[] = [];
  const worldAngles: number[] = [];

  const peelEnv =
    effectiveP < 0.45
      ? Math.pow(Math.sin((Math.PI * effectiveP) / 0.45), 1.3)
      : 0;
  const midEnv = Math.pow(Math.sin(Math.PI * effectiveP), 1.5);
  const lag = clamp(profile.phaseLag * 0.85, 0.1, 0.26);

  for (let i = 0; i < N; i++) {
    const u = N > 1 ? i / (N - 1) : 0;
    const localP = clamp((effectiveP - lag * Math.pow(u, 1.15)) / (1 - lag), 0, 1);

    let theta =
      maxSweepDeg * asymmetricEase(localP, profile.easePower, profile.inflectionBias);
    theta += profile.peelCurlDeg * 0.72 * Math.pow(u, 1.6) * peelEnv;
    theta -= profile.airBowDeg * 0.65 * Math.pow(u, 1.35) * midEnv;

    if (effectiveP <= 0) theta = 0;
    else if (effectiveP >= 1) theta = maxSweepDeg;
    else theta = clamp(theta, 0, maxSweepDeg);

    worldAngles.push(theta);
  }

  const mobDrapeEnv =
    effectiveP <= 0 || effectiveP >= 1
      ? 0
      : Math.pow(Math.sin(Math.PI * effectiveP), 1.4);
  const mobOuterSpan = Math.max(1, N - 2);

  for (let i = 0; i < N; i++) {
    const worldAngleDeg = worldAngles[i];
    const prevWorld = i === 0 ? 0 : worldAngles[i - 1];
    const localBendDeg = worldAngleDeg - prevWorld;
    // Left-spine hinge always rotates negatively around Y to open leftwards
    const deltaAngleDeg = localBendDeg === 0 ? 0 : -localBendDeg;
    const rawSkew =
      i < 2 || mobDrapeEnv === 0
        ? 0
        : (-profile.conicalDrapeDeg * 0.45 * mobDrapeEnv * ((i - 1) / mobOuterSpan)) /
          mobOuterSpan;
    const skewYDeg = rawSkew === 0 ? 0 : rawSkew;
    const lighting = computeStripLighting(
      worldAngleDeg,
      localBendDeg,
      (i + 0.5) / N,
      profile.lightAngleDeg
    );
    strips.push({
      worldAngleDeg,
      deltaAngleDeg,
      skewYDeg,
      ...lighting,
    });
  }

  // Smooth opacity fade once the page passes ~88 deg off-screen to the left
  const rootOpacity =
    effectiveP < 0.72 ? 1 : clamp(1 - (effectiveP - 0.72) / 0.28, 0, 1);

  const underShadowScaleX = clamp(1 - effectiveP * 0.88, 0.08, 1);
  const underShadowOpacity =
    p <= 0 || p >= 1 ? 0 : clamp(Math.sin(Math.PI * effectiveP) * 0.36, 0, 0.38);

  return {
    progress: p,
    strips,
    rootOpacity,
    // Keep left bound edge glued cleanly to the book spine on mobile too
    rootPitchXDeg: 0,
    rootYawZDeg: 0,
    underShadowScaleX,
    underShadowOpacity,
  };
}

/**
 * Decides whether a released corner-drag commits to flipping the spread or
 * settles back down, computing a natural momentum-matched duration.
 */
export function evaluateDragHandoff(
  currentProgress: number,
  velocityPerSec: number,
  baseDurationMs = 640
): DragHandoffPlan {
  const p = clamp(currentProgress, 0, 1);
  // Commit if dragged past 34%, OR flicked forward with purposeful velocity (> 0.65 progress/sec)
  // unless flicked strongly backward (< -0.55)
  const commit =
    velocityPerSec < -0.55
      ? false
      : p >= 0.34 || velocityPerSec >= 0.65;

  const toProgress = commit ? 1 : 0;
  const remainingDist = Math.abs(toProgress - p);
  const speedBoost = clamp(1 + Math.abs(velocityPerSec) * 0.32, 1, 1.9);
  const durationMs = Math.round(
    clamp((baseDurationMs * remainingDist) / speedBoost, 150, 520)
  );

  return {
    commit,
    fromProgress: p,
    toProgress,
    durationMs,
  };
}
