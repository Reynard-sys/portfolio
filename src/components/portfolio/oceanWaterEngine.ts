/**
 * Real-time WebGL2 Ocean Water Engine for the Voyage Sea Chart.
 *
 * Inspired by the water optics, 2D wave-equation ripple solver, dual-layer
 * refracted caustics, twinkling glints, daytime sun shafts, and moonlit night
 * reflections of https://catherineemd-pond.vercel.app/ — re-engineered for an
 * endless, scroll-synced open ocean (no pond rim, rocks, flowers, koi, or ducks).
 */

import {
  getPerfTier,
  setSessionPerfTier,
  subscribePerfTier,
  type PerfTier,
} from "@/lib/perfProfile";

export interface OceanIslandAnchor {
  /** Screen-space X inside the stage (CSS px) */
  x: number;
  /** Screen-space Y inside the stage (CSS px) */
  y: number;
  /** Shallow turquoise shoal radius (CSS px) */
  radius: number;
  /** Active / docked emphasis (0..1) */
  emphasis: number;
}

/**
 * Underwater shadow species rendered inside Pass 2 (physically refracted by
 * ripples & dappled by live sunlight/moonlight caustics!):
 *   0 = Calm Belt Horned Sea Serpent (Lord of the Coast style)
 *   1 = Noah Horned Leviathan Sea King (swept bull horns + barbels)
 *   2 = Calm Belt Multi-Finned Crested Titan Sea King
 *   3 = Pelagic Manta Ray
 *   4 = Open-Ocean Reef Shark
 *   5 = Sea Turtle
 */
export type AbyssalShadowSpecies = 0 | 1 | 2 | 3 | 4 | 5;

export interface OceanAbyssalShadow {
  /** Screen-space X inside stage (CSS px) */
  x: number;
  /** Screen-space Y inside stage (CSS px) */
  y: number;
  /** Heading in radians (0 = +X right, PI/2 = +Y down) */
  angle: number;
  /** Animation phase for body/wing undulation */
  phase: number;
  /** Species ID (0..2 = One Piece Sea Kings, 3..5 = normal marine animals) */
  species: AbyssalShadowSpecies;
  /** Scale multiplier (1.0 = canonical size for species) */
  scale: number;
  /** Depth submergence (0.20 = eerie visible shadow, 0.85 = nearly dissolved in abyss) */
  depth: number;
}

export interface OceanFrameParams {
  dt: number;
  time: number;
  /** Vertical scroll position of the sea chart camera in world CSS px */
  camY: number;
  /** Change in camY since previous frame (world CSS px) */
  deltaCamY: number;
  /** Dark / night theme toggle (smoothly crossfaded internally) */
  isDark: boolean;
  /** Pointer position in stage CSS px */
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  /** Thousand Sunny waterline position in stage CSS px (for night lantern glow & wake) */
  shipX: number;
  shipY: number;
  shipSpeedNorm: number;
  /** Visible islands in stage CSS px for shallow turquoise shoals & soft shadows */
  islands: OceanIslandAnchor[];
  /** Submerged One Piece Sea King & marine animal shadows (max 6 visible) */
  shadows?: OceanAbyssalShadow[];
  /** Respect prefers-reduced-motion */
  reducedMotion: boolean;
}

interface CompiledProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
  posLoc: number;
}

interface RenderTarget {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

const FULL_VS = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

/**
 * Pass 1: 2D Wave-Equation Ripple Simulation (Ping-Pong FBO)
 * R = current wave height, G = previous wave height.
 * Supports both true floating-point RTs (u_encoded == 0) and 8-bit fallback
 * (u_encoded == 1, centered at 0.5 with +/- 2.0 range).
 * Advects the wave field by u_scrollUvY so wakes & ripples stay locked to
 * world coordinates while scrolling the sea chart.
 */
const SIM_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_state;
uniform vec2 u_texel;
uniform float u_damp;
uniform float u_aspect;
uniform float u_scrollUvY;
uniform float u_encoded;
uniform vec4 u_drops[24];
uniform int u_dropCount;

float decodeH(float v) {
  return mix(v, (v - 0.5) * 4.0, u_encoded);
}
float encodeH(float h) {
  return mix(h, clamp(h * 0.25 + 0.5, 0.0, 1.0), u_encoded);
}

vec2 sampleState(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec2(0.0);
  }
  vec4 raw = texture(u_state, uv);
  return vec2(decodeH(raw.r), decodeH(raw.g));
}

void main() {
  // Shift lookup by camera scroll so ripples stay anchored to the ocean world
  vec2 prevUv = v_uv - vec2(0.0, u_scrollUvY);
  vec2 s = sampleState(prevUv);

  float n =
    sampleState(prevUv + vec2(u_texel.x, 0.0)).x +
    sampleState(prevUv - vec2(u_texel.x, 0.0)).x +
    sampleState(prevUv + vec2(0.0, u_texel.y)).x +
    sampleState(prevUv - vec2(0.0, u_texel.y)).x;

  float h = (n * 0.5 - s.y) * u_damp;

  for (int i = 0; i < 24; i++) {
    if (i >= u_dropCount) break;
    vec2 d = v_uv - u_drops[i].xy;
    d.x *= u_aspect;
    float r = max(u_drops[i].z, 0.002);
    h += u_drops[i].w * exp(-dot(d, d) / (r * r));
  }

  // Open-ocean soft edge absorption so waves vanish smoothly past the viewport
  vec2 edge = smoothstep(vec2(0.0), vec2(0.028), v_uv) *
              smoothstep(vec2(0.0), vec2(0.028), 1.0 - v_uv);
  float edgeMask = edge.x * edge.y;
  h *= mix(0.80, 1.0, edgeMask);
  h = clamp(h, -2.2, 2.2);

  outColor = vec4(encodeH(h), encodeH(s.x), 0.0, 1.0);
}`;

/**
 * Pass 2: Seamless Painterly Underwater Ocean Bed + Island Turquoise Shoals +
 * Submerged Nautical Chart Grid & Compass Rose.
 * Rendered to sceneRT so Pass 3 physically refracts it through the ripples & swells!
 */
const BED_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_res;
uniform float u_camY;
uniform float u_time;
uniform float u_night;
uniform float u_quality;
uniform vec4 u_islands[6]; // xy = stage px, z = shoal radius px, w = emphasis
uniform int u_islandCount;
uniform vec2 u_ship;
uniform vec4 u_shadowPos[6];  // xy = stage px, z = heading rad, w = swim phase
uniform vec4 u_shadowMeta[6]; // x = species (0..5), y = scale, z = depth (0..1), w = active
uniform int u_shadowCount;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  int octaves = u_quality > 1.5 ? 4 : (u_quality > 0.5 ? 3 : 2);
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  // Keep luminance & contrast identical across 4/3/2 octaves
  float norm = u_quality > 1.5 ? 1.0 : (u_quality > 0.5 ? 1.0714 : 1.25);
  return v * norm;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

/**
 * Evaluates anatomically distinct underwater silhouettes in creature local space
 * (+x forward toward snout/head, +y starboard).
 * Returns vec2(silhouetteMask, eerieNightEyeGlint).
 */
vec2 evalAbyssalShadow(vec2 lp, float species, float phase, float soft) {
  float mask = 0.0;
  float eye = 0.0;

  // -----------------------------------------------------------------------
  // SPECIES 0: LORD OF THE COAST / CALM BELT HORNED SEA SERPENT
  // Colossal sinuous eel-dragon with flared head frills & long whip tail
  // -----------------------------------------------------------------------
  if (species < 0.5) {
    if (lp.x > -245.0 && lp.x < 95.0 && abs(lp.y) < 110.0) {
      float u = clamp((lp.x + 235.0) / 315.0, 0.0, 1.0); // 0 = tail tip, 1 = snout
      float sway = sin(lp.x * 0.030 - phase) * (24.0 * pow(1.0 - u * 0.82, 1.35));
      float dy = lp.y - sway;
      // Sleek muscular dragon-eel torso + bulbous reptilian jaw
      float torsoW = 15.5 * pow(smoothstep(0.0, 0.42, u), 0.8) * smoothstep(1.0, 0.90, u)
                   + 8.5 * exp(-pow((u - 0.91) * 15.0, 2.0));
      float body = smoothstep(soft, -3.0, abs(dy) - torsoW);

      // Swept-back Lord-of-the-Coast ear-frills / head fins behind the skull
      vec2 fh = vec2(lp.x - 42.0, abs(dy) - 11.0);
      float frill = smoothstep(soft * 0.85, -2.0, sdSegment(fh, vec2(12.0, 0.0), vec2(-24.0, 26.0)) - 6.0);
      // Secondary mid-body ribbon fins
      vec2 fm = vec2(lp.x + 36.0, abs(dy) - 12.0);
      float midFin = smoothstep(soft * 0.9, -2.0, sdSegment(fm, vec2(16.0, 0.0), vec2(-22.0, 22.0)) - 4.5);
      // Subtle serrated dorsal crest along upper spine
      float crest = (0.55 + 0.45 * sin(lp.x * 0.20)) * smoothstep(soft * 0.8, 0.0, abs(dy - torsoW * 0.85)) * smoothstep(0.12, 0.80, u) * 0.45;

      mask = max(max(body, max(frill * 0.88, midFin * 0.72)), crest);
      mask *= smoothstep(-242.0, -212.0, lp.x) * smoothstep(92.0, 76.0, lp.x);

      // Subtle eerie distant Sea King eyes near brow (night mode only)
      vec2 ep = vec2(lp.x - 62.0, abs(dy) - 8.2);
      eye = exp(-dot(ep, ep) / 7.5);
    }
  }
  // -----------------------------------------------------------------------
  // SPECIES 1: NOAH / FISH-MAN ISLAND HORNED LEVIATHAN SEA KING
  // Massive heavy skull with swept twin curved horns, barbels & giant pectorals
  // -----------------------------------------------------------------------
  else if (species < 1.5) {
    if (lp.x > -210.0 && lp.x < 105.0 && abs(lp.y) < 125.0) {
      float u = clamp((lp.x + 195.0) / 285.0, 0.0, 1.0);
      float sway = sin(lp.x * 0.024 - phase * 0.85) * (19.0 * pow(1.0 - u * 0.86, 1.5));
      float dy = lp.y - sway;

      // Broad massive ancient leviathan head & tapering powerhouse body
      float bodyW = 30.0 * pow(smoothstep(0.0, 0.65, u), 0.78) * smoothstep(1.0, 0.88, u)
                  + 6.5 * exp(-pow((u - 0.88) * 11.0, 2.0));
      float body = smoothstep(soft, -4.0, abs(dy) - bodyW);

      // Iconic giant curved swept bull-horns jutting out from the skull!
      vec2 hp = vec2(lp.x - 48.0, abs(dy));
      float horn1 = sdSegment(hp, vec2(4.0, 24.0), vec2(-18.0, 56.0));
      float horn2 = sdSegment(hp, vec2(-18.0, 56.0), vec2(6.0, 74.0));
      float horns = smoothstep(soft * 0.82, -1.8, min(horn1, horn2) - 5.2);

      // Long eerie catfish-like barbels trailing off the snout
      vec2 bp = vec2(lp.x - 72.0, abs(dy) - 12.0);
      float barbWave = sin(lp.x * 0.08 - phase * 1.4) * 4.5;
      float barbels = smoothstep(soft * 0.72, -1.0, sdSegment(bp, vec2(8.0, 0.0), vec2(-42.0, 28.0 + barbWave)) - 2.3);

      // Colossal swept pectoral fins
      vec2 pf = vec2(lp.x - 6.0, abs(dy) - 24.0);
      float pecFin = smoothstep(soft, -2.5, sdSegment(pf, vec2(12.0, 0.0), vec2(-34.0, 48.0)) - 11.5);

      // Wide powerful tail flukes
      vec2 tf = vec2(lp.x + 190.0, abs(dy));
      float tailFluke = smoothstep(soft * 0.9, -2.5, sdSegment(tf, vec2(14.0, 0.0), vec2(-16.0, 42.0)) - 9.0);

      mask = max(max(body, max(horns * 0.94, barbels * 0.78)), max(pecFin * 0.86, tailFluke * 0.92));
      mask *= smoothstep(-208.0, -182.0, lp.x) * smoothstep(102.0, 82.0, lp.x);

      vec2 ep = vec2(lp.x - 64.0, abs(dy) - 13.5);
      eye = exp(-dot(ep, ep) / 9.5);
    }
  }
  // -----------------------------------------------------------------------
  // SPECIES 2: CALM BELT MULTI-FINNED CRESTED TITAN SEA KING
  // Ancient colossal deep-sea dragon with 3 pairs of wing-like fins & fan tail
  // -----------------------------------------------------------------------
  else if (species < 2.5) {
    if (lp.x > -230.0 && lp.x < 95.0 && abs(lp.y) < 120.0) {
      float u = clamp((lp.x + 215.0) / 300.0, 0.0, 1.0);
      float sway = sin(lp.x * 0.027 - phase * 0.95) * (21.0 * pow(1.0 - u * 0.84, 1.4));
      float dy = lp.y - sway;

      float bodyW = 22.0 * pow(smoothstep(0.0, 0.56, u), 0.75) * smoothstep(1.0, 0.87, u)
                  + 7.0 * exp(-pow((u - 0.88) * 12.0, 2.0));
      float body = smoothstep(soft, -3.5, abs(dy) - bodyW);

      // Three pairs of sweeping prehistoric paddle-fins along its length
      vec2 f1 = vec2(lp.x - 24.0, abs(dy) - 18.0);
      vec2 f2 = vec2(lp.x + 48.0, abs(dy) - 16.0);
      vec2 f3 = vec2(lp.x + 116.0, abs(dy) - 12.0);
      float fin1 = smoothstep(soft * 0.9, -2.5, sdSegment(f1, vec2(12.0, 0.0), vec2(-28.0, 48.0)) - 9.5);
      float fin2 = smoothstep(soft * 0.9, -2.5, sdSegment(f2, vec2(10.0, 0.0), vec2(-26.0, 38.0)) - 8.0);
      float fin3 = smoothstep(soft * 0.9, -2.0, sdSegment(f3, vec2(8.0, 0.0), vec2(-22.0, 28.0)) - 6.5);

      // Crown ridge horns on head
      vec2 cr = vec2(lp.x - 56.0, abs(dy) - 10.0);
      float crown = smoothstep(soft * 0.78, -1.5, sdSegment(cr, vec2(8.0, 0.0), vec2(-18.0, 24.0)) - 4.2);

      // Broad fan-shaped caudal tail
      vec2 tf = vec2(lp.x + 206.0, abs(dy));
      float fan = smoothstep(soft * 0.9, -2.5, sdSegment(tf, vec2(18.0, 0.0), vec2(-18.0, 30.0)) - 10.0);

      mask = max(max(body, max(fin1 * 0.88, max(fin2 * 0.82, fin3 * 0.74))), max(crown * 0.86, fan * 0.88));
      mask *= smoothstep(-226.0, -198.0, lp.x) * smoothstep(92.0, 74.0, lp.x);

      vec2 ep = vec2(lp.x - 62.0, abs(dy) - 10.5);
      eye = exp(-dot(ep, ep) / 8.0);
    }
  }
  // -----------------------------------------------------------------------
  // SPECIES 3: PELAGIC MANTA RAY (Natural open-ocean scale contrast!)
  // Graceful undulating diamond wings, cephalic lobes & thin whip tail
  // -----------------------------------------------------------------------
  else if (species < 3.5) {
    if (lp.x > -95.0 && lp.x < 48.0 && abs(lp.y) < 72.0) {
      float ay = abs(lp.y);
      float wingFlap = sin(phase - ay * 0.045) * 4.2 * smoothstep(10.0, 56.0, ay);
      vec2 wp = vec2(lp.x - wingFlap * 0.45, ay);
      // Swept diamond wing profile: leading edge curves back smoothly to pointed tips
      float leadX = 24.0 - ay * 0.56 - (ay * ay) * 0.0038;
      float trailX = -22.0 + ay * 0.14 - (ay * ay) * 0.0042;
      float wingX = max(wp.x - leadX, trailX - wp.x);
      float wingTip = ay - 56.0;
      float wings = smoothstep(soft * 0.75, -2.2, max(wingX, wingTip));

      // Iconic forward cephalic head horns
      float lobe = smoothstep(soft * 0.65, -1.2, sdSegment(vec2(lp.x - 21.0, ay - 9.0), vec2(0.0, 0.0), vec2(13.0, -2.5)) - 2.8);

      // Thin graceful trailing whip tail
      float tailWave = sin(lp.x * 0.07 - phase) * 3.5 * smoothstep(-18.0, -82.0, lp.x);
      float tail = smoothstep(soft * 0.65, -0.8, abs(lp.y - tailWave) - 1.6) * smoothstep(-16.0, -26.0, lp.x) * smoothstep(-90.0, -76.0, lp.x);

      mask = max(max(wings, lobe * 0.85), tail * 0.72);
    }
  }
  // -----------------------------------------------------------------------
  // SPECIES 4: OPEN-OCEAN REEF SHARK (Natural agile pelagic hunter)
  // Sleek torpedo body, swept crescent pectorals & sweeping crescent tail
  // -----------------------------------------------------------------------
  else if (species < 4.5) {
    if (lp.x > -76.0 && lp.x < 56.0 && abs(lp.y) < 48.0) {
      float u = clamp((lp.x + 62.0) / 112.0, 0.0, 1.0);
      float sway = sin(lp.x * 0.062 - phase) * (9.5 * pow(1.0 - u * 0.85, 1.6));
      float dy = lp.y - sway;

      // Pointed torpedo body
      float bodyW = 10.2 * pow(smoothstep(0.0, 0.58, u), 0.75) * smoothstep(1.0, 0.74, u);
      float body = smoothstep(soft * 0.70, -2.0, abs(dy) - bodyW);

      // Swept crescent pectoral fins
      vec2 pf = vec2(lp.x - 10.0, abs(dy) - 6.0);
      float pec = smoothstep(soft * 0.68, -1.6, sdSegment(pf, vec2(6.0, 0.0), vec2(-14.0, 26.0)) - 4.2);

      // Small pelvic fins
      vec2 pv = vec2(lp.x + 22.0, abs(dy) - 4.0);
      float pelv = smoothstep(soft * 0.65, -1.2, sdSegment(pv, vec2(3.0, 0.0), vec2(-8.0, 11.0)) - 2.4);

      // Crescent caudal tail fin
      vec2 cf = vec2(lp.x + 56.0, abs(dy));
      float caud = smoothstep(soft * 0.68, -1.5, sdSegment(cf, vec2(6.0, 0.0), vec2(-10.0, 18.0)) - 3.6);

      mask = max(max(body, pec * 0.90), max(pelv * 0.76, caud * 0.88));
      mask *= smoothstep(-74.0, -64.0, lp.x) * smoothstep(54.0, 44.0, lp.x);
    }
  }
  // -----------------------------------------------------------------------
  // SPECIES 5: SEA TURTLE (Peaceful graceful reef swimmer)
  // Smooth oval carapace + slow rowing front flippers & small rear flippers
  // -----------------------------------------------------------------------
  else {
    if (lp.x > -42.0 && lp.x < 42.0 && abs(lp.y) < 42.0) {
      float ay = abs(lp.y);
      // Oval shell
      float shell = smoothstep(soft * 0.65, -2.0, length(lp / vec2(19.0, 14.5)) - 1.0);
      // Small rounded head
      float head = smoothstep(soft * 0.60, -1.5, length((lp - vec2(22.0, 0.0)) / vec2(7.5, 5.2)) - 1.0);
      // Slow rowing front flippers
      float row = sin(phase) * 7.5;
      float frontFlip = smoothstep(soft * 0.65, -1.6, sdSegment(vec2(lp.x - 8.0, ay - 10.0), vec2(2.0, 0.0), vec2(-5.0 + row, 21.0)) - 4.0);
      // Small tucked hind flippers
      float rearFlip = smoothstep(soft * 0.60, -1.2, sdSegment(vec2(lp.x + 16.0, ay - 6.0), vec2(2.0, 0.0), vec2(-9.0, 9.0)) - 2.8);

      mask = max(max(shell, head * 0.88), max(frontFlip * 0.86, rearFlip * 0.78));
    }
  }

  return vec2(clamp(mask, 0.0, 1.0), clamp(eye, 0.0, 1.0));
}

void main() {
  // Stage CSS coordinates (0,0 top-left)
  vec2 px = vec2(v_uv.x, 1.0 - v_uv.y) * u_res;
  // Scroll-locked ocean world coordinates
  vec2 wp = vec2(px.x - u_res.x * 0.5, px.y + u_camY);

  // Domain-warped painterly seabed & underwater current ribbons
  vec2 q = wp * 0.0022;
  vec2 drift = vec2(u_time * 0.022, -u_time * 0.015);
  float warp1 = fbm(q + drift);
  float warp2 = fbm(q * 1.45 + vec2(warp1 * 1.8, -warp1 * 1.3) - drift * 0.7);
  float detail = u_quality > 0.5
    ? fbm(wp * 0.0068 + vec2(warp2 * 2.2) + vec2(u_time * 0.018, u_time * 0.011))
    : warp2;

  // Broad pelagic depth bands (deeper toward left/right edges, brighter sunlit sea corridor)
  float xEdge = abs(v_uv.x - 0.5) * 2.0;
  float deepTrough = smoothstep(0.12, 1.05, xEdge * 0.62 + (1.0 - warp2) * 0.55);

  // Rolling open-ocean directional swell bands (gives unmistakable sea/ocean scale!)
  float swellWave1 = 0.5 + 0.5 * sin(wp.y * 0.011 + wp.x * 0.0055 + warp1 * 3.8 - u_time * 0.42);
  float swellWave2 = 0.5 + 0.5 * sin(wp.y * 0.019 - wp.x * 0.009 + warp2 * 3.2 - u_time * 0.58 + 1.4);
  float currentBand = swellWave1 * 0.62 + swellWave2 * 0.38;
  float fineRippleTex = u_quality > 1.5
    ? fbm(wp * 0.018 + vec2(detail * 1.4, -u_time * 0.035))
    : (u_quality > 0.5
        ? noise(wp * 0.018 + vec2(detail * 1.4, -u_time * 0.035))
        : 0.5 * (warp1 + currentBand));

  // Day ocean palette: rich sunlit tropical Grand Line ocean
  // Luminous & crystal-clear like Catherine's water, deepened into open marine cerulean & turquoise
  vec3 dayDeep     = vec3(0.048, 0.305, 0.525); // pelagic open-ocean sapphire-cerulean
  vec3 dayMid      = vec3(0.115, 0.495, 0.695); // vibrant sunlit marine cerulean
  vec3 dayBright   = vec3(0.245, 0.695, 0.815); // translucent sunlit aquamarine swell
  vec3 dayShoal    = vec3(0.415, 0.835, 0.885); // clear shallow turquoise reef around islands

  vec3 dayCol = mix(dayMid, dayDeep, deepTrough * 0.78);
  dayCol = mix(dayCol, dayBright, smoothstep(0.32, 0.82, warp2 * 0.58 + detail * 0.42) * 0.66);
  // Painterly sunlit swell depth modulation
  dayCol += vec3(0.025, 0.088, 0.112) * (currentBand * 0.62 + fineRippleTex * 0.38 - 0.35);
  // Subtle sunlit top-left sky radiance
  float sunGradient = smoothstep(1.32, 0.0, length(vec2(v_uv.x * 0.92, (1.0 - v_uv.y) * 1.15)));
  dayCol = mix(dayCol, dayCol + vec3(0.045, 0.095, 0.085), sunGradient * 0.48);

  // Night ocean palette: jewel-like moonlit midnight teal-indigo (channels ref-pond-night.png!)
  vec3 nightDeep   = vec3(0.020, 0.072, 0.155); // abyssal midnight navy
  vec3 nightMid    = vec3(0.045, 0.165, 0.285); // moonlit pelagic teal-blue
  vec3 nightBright = vec3(0.085, 0.275, 0.415); // illuminated moonlit swells
  vec3 nightShoal  = vec3(0.125, 0.355, 0.495); // glowing turquoise island reef at night

  vec3 nightCol = mix(nightMid, nightDeep, deepTrough * 0.80);
  nightCol = mix(nightCol, nightBright, smoothstep(0.32, 0.82, warp2 * 0.62 + detail * 0.44) * 0.60);
  nightCol += vec3(0.012, 0.040, 0.062) * (currentBand * 0.58 + fineRippleTex * 0.42 - 0.3);

  vec3 col = mix(dayCol, nightCol, u_night);
  vec3 shoalCol = mix(dayShoal, nightShoal, u_night);

  // Shallow luminous turquoise shoals + soft underwater depth shadows around islands
  float shoalMask = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= u_islandCount) break;
    vec4 isl = u_islands[i];
    // Elliptical perspective footprint matching the islands' waterline
    vec2 d = (px - isl.xy) / vec2(isl.z, isl.z * 0.56);
    float dist = length(d);
    // Organic reef wobble using fbm detail
    float wobbled = dist + (detail - 0.5) * 0.32;
    float shallowRing = exp(-wobbled * wobbled * 1.15) * (0.68 + isl.w * 0.18);
    shoalMask = max(shoalMask, shallowRing);

    // Subtle deep seabed shadow directly beneath the island cliff base
    float coreShadow = exp(-dot(d * 1.45, d * 1.45));
    col *= 1.0 - coreShadow * mix(0.24, 0.35, u_night);
  }
  col = mix(col, shoalCol, clamp(shoalMask * 0.72, 0.0, 0.78));

  // Soft underwater hull shadow beneath Thousand Sunny (refracts when ripples pass!)
  vec2 sd = (px - (u_ship + vec2(10.0, 14.0))) / vec2(66.0, 26.0);
  float shipShadow = exp(-dot(sd, sd) * 1.35);
  col *= 1.0 - shipShadow * mix(0.26, 0.36, u_night);

  // Faint sunken cartographic lat/lon lines (physically refracted by ripples in Pass 3!)
  vec2 gridCoord = wp / 84.0;
  vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / max(fwidth(gridCoord), vec2(0.001));
  float gridLine = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);
  // Crisp thin underwater chart grid, very restrained so water remains the hero
  vec3 chartTint = mix(vec3(0.74, 0.94, 1.0), vec3(0.36, 0.68, 0.92), u_night);
  col = mix(col, chartTint, gridLine * mix(0.085, 0.075, u_night));

  // Faint submerged compass rose watermark in center of the stage
  vec2 cc = (px - u_res * 0.5) / min(u_res.x, u_res.y);
  float cr = length(cc);
  float ring1 = smoothstep(0.0045, 0.0, abs(cr - 0.34));
  float ring2 = smoothstep(0.0032, 0.0, abs(cr - 0.24));
  float ang = atan(cc.y, cc.x);
  float starShape = abs(cos(ang * 2.0)) * 0.34 + 0.03;
  float starEdge = smoothstep(0.012, 0.0, abs(cr - starShape)) * step(cr, 0.36);
  float compass = clamp(ring1 * 0.55 + ring2 * 0.4 + starEdge * 0.45, 0.0, 1.0);
  col = mix(col, chartTint, compass * mix(0.055, 0.06, u_night));

  // =========================================================================
  // DEEP ABYSSAL ONE PIECE SEA KING & MARINE ANIMAL SHADOWS
  // Rendered inside Pass 2 so ripples & caustics physically refract over them!
  // =========================================================================
  for (int i = 0; i < 6; i++) {
    if (i >= u_shadowCount) break;
    vec4 sp = u_shadowPos[i];
    vec4 sm = u_shadowMeta[i];
    if (sm.w < 0.5) continue;

    float depth = clamp(sm.z, 0.15, 0.95);
    float sc = max(sm.y, 0.25);
    vec2 d = px - sp.xy;
    // Fast bounding-box early out before trig/SDF evaluation
    float maxReach = (sm.x < 2.5 ? 275.0 : 120.0) * sc;
    if (abs(d.x) > maxReach || abs(d.y) > maxReach) continue;

    float cs = cos(-sp.z);
    float sn = sin(-sp.z);
    vec2 lp = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) / sc;

    // Deeper creatures have softer, more diffused pelagic silhouette edges!
    float soft = mix(3.0, 11.0, depth);
    vec2 res = evalAbyssalShadow(lp, sm.x, sp.w, soft);
    float sil = res.x;
    float eye = res.y;

    if (sil > 0.004) {
      // Deep oceanic absorption shadow color (rich pelagic abyssal indigo-teal, never flat black)
      vec3 dayShadowCol   = mix(vec3(0.012, 0.105, 0.235), vec3(0.028, 0.185, 0.345), depth);
      vec3 nightShadowCol = mix(vec3(0.002, 0.009, 0.028), vec3(0.008, 0.032, 0.082), depth);
      vec3 shadowCol = mix(dayShadowCol, nightShadowCol, u_night);

      // Clear eerie readability when shallower, fading mysteriously into the abyss when deep
      float vis = (1.0 - smoothstep(0.14, 0.88, depth)) * mix(0.76, 0.84, u_night);
      col = mix(col, shadowCol, sil * vis);

      // Haunting faint Sea King eye glint ONLY at night when emerging closer to surface!
      if (sm.x < 2.5 && u_night > 0.25 && eye > 0.02 && depth < 0.50) {
        float eyeFade = smoothstep(0.50, 0.22, depth) * smoothstep(0.25, 0.85, u_night);
        col += vec3(1.0, 0.76, 0.36) * eye * eyeFade * 0.38;
      }
    }
  }

  // Store shallow shoal factor in alpha so Pass 3 can brighten caustics over reefs!
  outColor = vec4(col, clamp(shoalMask, 0.0, 1.0));
}`;

/**
 * Pass 3: Final Ocean Surface Composite
 * - Refracts the underwater scene through live ripples + open-ocean directional swells
 * - Renders Catherine's exact dual-layer animated water caustics in world space
 * - Adds subtle open-sea swell crest shimmer & delicate sunlit foam filaments
 * - Computes Blinn-Phong speculars + slope lighting + twinkling cross-star glints
 * - Handles full Moonlit Night Ocean: broken moonlight reflection column,
 *   silver moonlight speculars, twinkling micro-glitter, and Thousand Sunny's
 *   warm golden lantern light dancing on the surrounding ripples!
 */
const OUT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_scene;
uniform sampler2D u_h;
uniform vec2 u_htexel;
uniform vec2 u_res;
uniform float u_camY;
uniform float u_time;
uniform float u_refr;
uniform float u_shine;
uniform float u_caus;
uniform float u_causSize;
uniform float u_glint;
uniform float u_curLight;
uniform float u_curSize;
uniform float u_curOn;
uniform float u_night;
uniform float u_encoded;
uniform vec2 u_cur;
uniform vec2 u_ship;
uniform float u_shipSpeed;
uniform float u_reduced;
uniform float u_quality;

float decodeH(float v) {
  return mix(v, (v - 0.5) * 4.0, u_encoded);
}

// Catherine's iconic tiling underwater caustic web (tuned crispness for sunlit sea)
float caustic(vec2 p, float t) {
  vec2 i = p;
  int iters = u_quality > 1.5 ? 5 : (u_quality > 0.5 ? 4 : 3);
  // Scale initial accumulator with iters so c / iters keeps exact 0.2 baseline across tiers
  float c = float(iters) * 0.2;
  float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    if (n >= iters) break;
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(
      p.x / (sin(i.x + tt) / inten),
      p.y / (cos(i.y + tt) / inten)
    ));
  }
  c /= float(iters);
  c = 1.17 - pow(c, 1.4);
  float expPow = u_quality > 1.5 ? 8.6 : (u_quality > 0.5 ? 8.0 : 7.2);
  return pow(abs(c), expPow);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

// Layered open-ocean directional swells (returns vec3(gradX, gradY, height))
vec3 oceanSwell(vec2 wp, float t) {
  vec2 g = vec2(0.0);
  float h = 0.0;

  // Wave 1: broad diagonal trade-wind swell
  vec2 k1 = vec2(0.0125, 0.024);
  float p1 = dot(wp, k1) - t * 1.15;
  float s1 = sin(p1);
  float c1 = cos(p1);
  h += s1 * 0.36;
  g += k1 * c1 * 0.36;

  // Wave 2: cross-swell
  vec2 k2 = vec2(-0.017, 0.020);
  float p2 = dot(wp, k2) - t * 1.42 + 1.3;
  float s2 = sin(p2);
  float c2 = cos(p2);
  h += s2 * 0.26;
  g += k2 * c2 * 0.26;

  if (u_quality > 0.5) {
    // Wave 3: medium choppy ocean wavelets
    vec2 k3 = vec2(0.032, -0.028);
    float p3 = dot(wp, k3) + t * 1.95 + 2.7;
    float s3 = sin(p3);
    float c3 = cos(p3);
    h += s3 * 0.14;
    g += k3 * c3 * 0.14;

    // Wave 4: fine sunlit wind ripples
    vec2 k4 = vec2(-0.044, -0.038);
    float p4 = dot(wp, k4) - t * 2.45 + 0.8;
    float s4 = sin(p4);
    float c4 = cos(p4);
    h += s4 * 0.08;
    g += k4 * c4 * 0.08;
  } else {
    h *= 1.14;
    g *= 1.12;
  }

  // Scale gradients into heightfield-compatible slope space (negate Y because wp.y grows downward while UV.y grows upward)
  return vec3(vec2(g.x, -g.y) * 1.65, h * 0.18);
}

void main() {
  float hl = decodeH(texture(u_h, v_uv - vec2(u_htexel.x, 0.0)).r);
  float hr = decodeH(texture(u_h, v_uv + vec2(u_htexel.x, 0.0)).r);
  float hd = decodeH(texture(u_h, v_uv - vec2(0.0, u_htexel.y)).r);
  float hu = decodeH(texture(u_h, v_uv + vec2(0.0, u_htexel.y)).r);
  float hSim = decodeH(texture(u_h, v_uv).r);

  vec2 gSim = vec2(hr - hl, hu - hd);

  vec2 px = vec2(v_uv.x, 1.0 - v_uv.y) * u_res;
  vec2 wp = vec2(px.x - u_res.x * 0.5, px.y + u_camY);

  // Subtle breathing open-ocean swells blended with live interactive ripples
  float animT = mix(u_time, 12.0, u_reduced);
  vec3 sw = oceanSwell(wp, animT * 0.85);
  vec2 gSwell = sw.xy;
  float hSwell = sw.z;

  // Combined surface slope & elevation (keep live ripples crisp & dominant over gentle swells)
  vec2 g = gSim + gSwell * 0.52;
  float h = hSim + hSwell * 0.45;

  // 1) Refract underwater bed + island shoals + chart grid through ripples & swells
  vec2 refrUv = clamp(v_uv + (gSim * 0.056 + gSwell * 0.011) * u_refr, vec2(0.001), vec2(0.999));
  vec4 sceneSample = texture(u_scene, refrUv);
  vec3 col = sceneSample.rgb;
  float shoalFactor = sceneSample.a;

  // Subtle sunlit cursor spotlight on day water
  vec2 dc = (px - u_cur) / (170.0 * u_curSize);
  float spot = exp(-dot(dc, dc)) * u_curOn * (1.0 - u_night);

  // 2) Dual-layer world-space water caustics bent dramatically by live ripples (matched to Catherine's crisp web scale!)
  vec2 wCaus = wp + (gSim * 680.0 + gSwell * 145.0) * u_refr;
  vec2 cp = wCaus / (128.0 * u_causSize) - 250.0;
  float ca = caustic(cp, animT * 0.46 + 23.0);
  float cs;
  if (u_quality > 0.5) {
    float ca2 = caustic(cp * 1.34 + 1.7, animT * 0.34 + 11.0);
    cs = clamp(ca * 0.72 + ca2 * 0.50, 0.0, 1.65);
  } else {
    // Low tier: 1 rich caustic layer + cheap phase-shifted harmonic modulation (>65% caustic ALU saved!)
    float modWave = 0.55 + 0.45 * sin(cp.x * 2.1 + animT * 0.55) * cos(cp.y * 2.1 - animT * 0.42);
    cs = clamp(ca * (0.96 + 0.34 * modWave), 0.0, 1.65);
  }

  // Crisp luminous caustic lace: slightly brighter over shallow island reefs, rich & lacy across deep sea
  float causticLift = mix(0.90, 1.26, shoalFactor);
  vec3 causticCol = mix(vec3(0.86, 0.99, 1.0), vec3(0.42, 0.76, 0.95), u_night);
  float causticNightDim = mix(1.0, 0.68, u_night);
  col += causticCol * smoothstep(0.09, 1.08, cs) * 0.68 * u_caus * causticLift * causticNightDim * (1.0 + spot * 2.2 * u_curLight);

  // 3) Subtle open-sea crest shimmer & glassy ripple lens bright/dark contrast
  float swellCrest = smoothstep(0.058, 0.145, hSwell + length(gSwell) * 0.35);
  float rippleEdge = length(gSim);
  vec3 crestFoamCol = mix(vec3(0.88, 0.98, 1.0), vec3(0.62, 0.84, 0.98), u_night);
  col += crestFoamCol * swellCrest * 0.068 * mix(1.0, 0.48, u_night);

  // 4) World-anchored twinkling 4-point cross-star water glints (Catherine's signature sparkle!)
  vec2 gpx = vec2(px.x, px.y + u_camY);
  vec2 cid = floor(gpx / 13.0);
  vec2 f = fract(gpx / 13.0) - 0.5;
  vec2 jit = vec2(hash(cid), hash(cid + 7.3)) - 0.5;
  vec2 dd = f - jit * 0.58;
  float life = fract(animT * 0.58 + hash(cid + 3.1));
  float twk = sin(life * 3.14159265);
  float where = smoothstep(0.32, 0.90, cs * 0.52 + rippleEdge * 12.0 + swellCrest * 0.55 + spot * 0.35);
  float star = exp(-dot(dd, dd) * 140.0)
             + exp(-abs(dd.x) * 62.0 - abs(dd.y) * 9.5) * 0.35
             + exp(-abs(dd.y) * 62.0 - abs(dd.x) * 9.5) * 0.35;
  float sparkleMask = step(0.82, hash(cid + 19.0 + floor(animT * 0.58 + hash(cid + 3.1))));
  float gl = star * twk * where * sparkleMask;

  col += vec3(1.0, 0.99, 0.93) * gl * 1.25 * u_glint * (1.0 - 0.55 * u_night);
  col += vec3(1.0, 0.97, 0.90) * spot * 0.14 * u_curLight;

  // 5) Silky glassy water normal lighting (tuned to Catherine's translucent liquid sweet spot)
  vec3 n = normalize(vec3(-(gSim * 8.2 + gSwell * 4.6), 1.0));
  vec3 L = normalize(vec3(-0.55, 0.60, 0.60));
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 86.0);
  float lit = dot(n, L) - dot(vec3(0.0, 0.0, 1.0), L);
  // Crisp sunlit highlight on leading edge + gentle translucent cool trough on shaded edge
  vec3 rippleShade = vec3(spec * 0.58)
                   + vec3(0.92, 0.99, 1.0) * max(lit, 0.0) * 0.36
                   + vec3(0.24, 0.52, 0.72) * min(lit, 0.0) * 0.26;
  col += rippleShade * u_shine * mix(1.0, 0.44, u_night);
  col += h * 0.095 * u_shine * mix(1.0, 0.38, u_night);

  // Subtle sunlit open-sea horizon sheen near top of viewport
  float skySheen = smoothstep(0.60, 1.0, v_uv.y);
  col += mix(vec3(0.035, 0.10, 0.13), vec3(0.015, 0.032, 0.075), u_night) * skySheen * 0.42;

  // 6) Moonlit Night Ocean Mode (smoothly mixed by u_night)
  if (u_night > 0.001) {
    vec3 nc = col;
    // Cool midnight sky reflection sheen
    nc += vec3(0.012, 0.028, 0.072) * (0.28 + v_uv.y * 0.85);

    // Shimmering broken moonlight reflection column dancing across the ocean waves
    vec2 moonPos = vec2(u_res.x * 0.78, u_res.y * 0.30);
    vec2 mq = (px + (gSim * 580.0 + gSwell * 160.0) * u_refr - moonPos) / vec2(125.0, 290.0);
    float mr = length(mq);
    float bands = pow(
      0.5 + 0.5 * sin(
        (px.y + u_camY * 0.35) * 0.085 + animT * 1.55
        + sin(wp.x * 0.025 + animT * 0.72) * 0.85
        + h * 26.0
      ),
      2.4
    );
    float moonGlow = exp(-mr * mr * 2.6) * (0.45 + 0.72 * bands) + exp(-mr * 1.05) * 0.12;
    nc += vec3(0.76, 0.87, 1.0) * moonGlow * 0.46;

    // Moonlight catches every glassy ripple crest & swell slope
    vec3 Lm = normalize(vec3(0.35, -0.48, 0.78));
    float sm = pow(max(dot(reflect(-Lm, n), vec3(0.0, 0.0, 1.0)), 0.0), 42.0);
    nc += vec3(0.74, 0.86, 1.0) * (sm * 0.62 + rippleEdge * 2.25 + swellCrest * 0.12) * u_shine * 0.80;

    // Fine moonlit sea glitter sparks winking across the water, denser near moonlight & wakes
    vec2 gc = floor(gpx / 6.0);
    vec2 gf = fract(gpx / 6.0) - 0.5;
    float r1 = hash(gc + 41.0);
    float ph = fract(animT * (0.34 + r1 * 0.56) + hash(gc + 5.0));
    float tw = pow(max(0.0, sin(ph * 6.2831853)), 10.0);
    float dens = 0.988 - min(0.055, moonGlow * 0.13 + rippleEdge * 1.7);
    float sp = tw * step(dens, hash(gc + 13.0)) * exp(-dot(gf, gf) * 26.0);
    vec3 sc = mix(vec3(0.84, 0.92, 1.0), vec3(0.95, 0.84, 1.0), hash(gc + 2.0));
    nc += sc * sp * 0.88 * u_glint;

    // Larger silver cross-star glints on night ripples
    vec2 bc = floor(gpx / 25.0);
    vec2 bf = fract(gpx / 25.0) - 0.5 - (vec2(hash(bc), hash(bc + 3.0)) - 0.5) * 0.5;
    float bt = pow(max(0.0, sin(fract(animT * 0.24 + hash(bc + 9.0)) * 6.2831853)), 6.0);
    float bstar = exp(-dot(bf, bf) * 250.0)
                + exp(-abs(bf.x) * 88.0 - abs(bf.y) * 12.0) * 0.48
                + exp(-abs(bf.y) * 88.0 - abs(bf.x) * 12.0) * 0.48;
    nc += vec3(0.90, 0.95, 1.0) * bstar * bt * step(0.952, hash(bc + 21.0)) * 0.82 * u_glint;
    nc += vec3(0.78, 0.88, 1.0) * gl * 0.52 * u_glint;

    // Thousand Sunny's warm golden lantern glow dancing on the surrounding night ripples (like ref-pond-night.png!)
    vec2 dShip = (px - u_ship) / (185.0 + u_shipSpeed * 38.0);
    float flicker = 0.93 + 0.07 * sin(animT * 3.1) + 0.04 * sin(animT * 7.4);
    float shipGlow = exp(-dot(dShip, dShip) * 0.72) * flicker;
    vec3 lanternWarm = vec3(1.0, 0.68, 0.32);
    nc = nc * (1.0 + lanternWarm * shipGlow * 1.05) + lanternWarm * shipGlow * (0.12 + rippleEdge * 3.4);

    // Subtle pointer moonlight shimmer at night
    vec2 dCur = (px - u_cur) / 120.0;
    float curNight = exp(-dot(dCur, dCur) * 0.92) * u_curOn;
    nc += vec3(0.42, 0.78, 1.0) * curNight * (0.048 + rippleEdge * 2.1);

    col = mix(col, nc, u_night);
  }

  // Gentle vignette framing so edges feel deep and editorial without dark borders
  float vig = smoothstep(1.38, 0.42, length((v_uv - 0.5) * vec2(1.15, 1.05)));
  col *= mix(0.88, 1.0, vig);

  outColor = vec4(col, 1.0);
}`;

/**
 * Pass 4: Additive Daytime Sun Glow & Diagonal Soft Light Shafts (from Catherine's SUN_FS)
 */
const SUN_FS = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 u_res;
uniform float u_sun;
uniform float u_time;

void main() {
  vec2 p = gl_FragCoord.xy / u_res;
  p.y = 1.0 - p.y; // 0,0 top-left
  float asp = u_res.x / max(u_res.y, 1.0);
  vec2 q = vec2(p.x * asp, p.y);
  float d = length(q - vec2(-0.04, -0.10));
  float glow = exp(-d * d * 2.1) * 0.52 + exp(-d * 4.8) * 0.32;
  float a = atan(q.y + 0.10, q.x + 0.04);
  float rays = 0.5 + 0.5 * sin(a * 22.0 + sin(a * 7.0 + u_time * 0.15) * 2.0 + u_time * 0.05);
  rays = pow(rays, 3.0) * exp(-d * 1.35) * 0.34;
  float k = (glow + rays) * u_sun * clamp(asp, 0.55, 1.0);
  outColor = vec4(vec3(1.0, 0.96, 0.85) * k, 0.0);
}`;

const MAX_DROPS = 24;
const FRAME_SAMPLE_WINDOW = 36;
const SETTLE_SECONDS = 1.5;
const DOWNGRADE_MEDIAN_MS = 22;

interface TierConfig {
  qualityUniform: number;
  maxDpr: number;
  minDpr: number;
  bedScale: number;
  simMaxW: number;
  simMaxH: number;
  simCellDesktop: number;
  simCellMobile: number;
  simStepDt: number;
  simMaxSubsteps: number;
  simDamp: number;
  halfRateBed: boolean;
}

const TIER_CONFIG: Record<PerfTier, TierConfig> = {
  high: {
    qualityUniform: 2.0,
    maxDpr: 1.5,
    minDpr: 1.0,
    bedScale: 0.65,
    simMaxW: 384,
    simMaxH: 288,
    simCellDesktop: 3.2,
    simCellMobile: 3.8,
    simStepDt: 1 / 180,
    simMaxSubsteps: 3,
    simDamp: 0.976,
    halfRateBed: false,
  },
  medium: {
    qualityUniform: 1.0,
    maxDpr: 1.0,
    minDpr: 0.9,
    bedScale: 0.5,
    simMaxW: 256,
    simMaxH: 192,
    simCellDesktop: 4.5,
    simCellMobile: 4.8,
    simStepDt: 1 / 150,
    simMaxSubsteps: 3,
    simDamp: 0.9712,
    halfRateBed: true,
  },
  low: {
    qualityUniform: 0.0,
    maxDpr: 0.8,
    minDpr: 0.65,
    bedScale: 0.4,
    simMaxW: 192,
    simMaxH: 144,
    simCellDesktop: 6.0,
    simCellMobile: 6.2,
    simStepDt: 1 / 120,
    simMaxSubsteps: 2,
    simDamp: 0.9642,
    halfRateBed: true,
  },
};

export class OceanWaterEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private quadBuf: WebGLBuffer;
  private programs: {
    sim: CompiledProgram;
    bed: CompiledProgram;
    out: CompiledProgram;
    sun: CompiledProgram;
  };
  private sceneRT: RenderTarget | null = null;
  private simA: RenderTarget | null = null;
  private simB: RenderTarget | null = null;

  private tier: PerfTier;
  private unsubscribeTier: (() => void) | null = null;
  private lastRawDpr = 1;

  private width = 1;
  private height = 1;
  private simW = 1;
  private simH = 1;
  private encodedSim = false;
  private simInternalFormat: number;
  private simType: number;
  private simFilter: number;

  // Pre-allocated uniform buffers — zero per-frame GC allocations
  private dropCount = 0;
  private dropBuf = new Float32Array(MAX_DROPS * 4);
  private islandBuf = new Float32Array(6 * 4);
  private shadowPosBuf = new Float32Array(6 * 4);
  private shadowMetaBuf = new Float32Array(6 * 4);

  // Live frame-time monitor for automatic GPU tier downgrade
  private lastRenderNow = 0;
  private settleElapsed = 0;
  private frameTimes = new Float32Array(FRAME_SAMPLE_WINDOW);
  private frameTimesScratch = new Float32Array(FRAME_SAMPLE_WINDOW);
  private frameSampleCount = 0;

  // Half-rate Pass 2 seabed state (medium/low tiers)
  private bedFrameToggle = false;
  private bedDirty = true;

  private simAccum = 0;
  private nightK = 0;
  private curOn = 0;
  private initializedNight = false;
  private disposed = false;

  static create(canvas: HTMLCanvasElement, initialDark: boolean): OceanWaterEngine | null {
    try {
      const gl = canvas.getContext("webgl2", {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: "high-performance",
      });
      if (!gl) return null;
      return new OceanWaterEngine(canvas, gl, initialDark);
    } catch {
      return null;
    }
  }

  private constructor(
    canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    initialDark: boolean
  ) {
    this.canvas = canvas;
    this.gl = gl;
    this.tier = getPerfTier();
    this.nightK = initialDark ? 1 : 0;
    this.initializedNight = true;

    const extHalfFloat = gl.getExtension("EXT_color_buffer_half_float");
    const extFloat = gl.getExtension("EXT_color_buffer_float");
    const extFloatLinear = gl.getExtension("OES_texture_float_linear");

    // Prefer RGBA16F (linear-filterable in WebGL2 core, half the memory bandwidth!)
    if (extHalfFloat || extFloat) {
      this.simInternalFormat = gl.RGBA16F;
      this.simType = gl.HALF_FLOAT;
      this.simFilter = gl.LINEAR;
      this.encodedSim = false;
    } else if (extFloat) {
      this.simInternalFormat = gl.RGBA32F;
      this.simType = gl.FLOAT;
      this.simFilter = extFloatLinear ? gl.LINEAR : gl.NEAREST;
      this.encodedSim = false;
    } else {
      this.simInternalFormat = gl.RGBA8;
      this.simType = gl.UNSIGNED_BYTE;
      this.simFilter = gl.LINEAR;
      this.encodedSim = true;
    }

    this.programs = {
      sim: this.compileProgram(FULL_VS, SIM_FS),
      bed: this.compileProgram(FULL_VS, BED_FS),
      out: this.compileProgram(FULL_VS, OUT_FS),
      sun: this.compileProgram(FULL_VS, SUN_FS),
    };

    const buf = gl.createBuffer();
    if (!buf) throw new Error("Failed to create WebGL buffer");
    this.quadBuf = buf;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    this.unsubscribeTier = subscribePerfTier((nextTier) => {
      this.applyTier(nextTier);
    });
  }

  getQualityTier(): PerfTier {
    return this.tier;
  }

  private applyTier(nextTier: PerfTier) {
    if (this.disposed || this.tier === nextTier) return;
    this.tier = nextTier;
    this.settleElapsed = 0;
    this.frameSampleCount = 0;
    this.bedDirty = true;
    if (this.sceneRT && this.width > 1 && this.height > 1) {
      this.resize(this.width, this.height, this.lastRawDpr, true);
    }
  }

  private monitorFrameTime(reducedMotion: boolean) {
    const now = performance.now();
    const prev = this.lastRenderNow;
    this.lastRenderNow = now;
    if (prev === 0 || reducedMotion || this.tier === "low") return;

    const rawMs = now - prev;
    // Ignore tab-resume / off-screen pause gaps
    if (rawMs <= 0.5 || rawMs > 120) return;

    if (this.settleElapsed < SETTLE_SECONDS) {
      this.settleElapsed += rawMs * 0.001;
      return;
    }

    this.frameTimes[this.frameSampleCount++] = rawMs;
    if (this.frameSampleCount < FRAME_SAMPLE_WINDOW) return;

    this.frameTimesScratch.set(this.frameTimes);
    this.frameTimesScratch.sort();
    const mid = FRAME_SAMPLE_WINDOW >> 1;
    const medianMs = (this.frameTimesScratch[mid - 1] + this.frameTimesScratch[mid]) * 0.5;
    this.frameSampleCount = 0;

    if (medianMs > DOWNGRADE_MEDIAN_MS) {
      const nextTier: PerfTier = this.tier === "high" ? "medium" : "low";
      this.applyTier(nextTier);
      setSessionPerfTier(nextTier);
    }
  }

  private compileShader(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Failed to create shader");
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || "Shader compile failed";
      gl.deleteShader(shader);
      throw new Error(log);
    }
    return shader;
  }

  private compileProgram(vsSrc: string, fsSrc: string): CompiledProgram {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const program = gl.createProgram();
    if (!program) throw new Error("Failed to create program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) || "Program link failed";
      gl.deleteProgram(program);
      throw new Error(log);
    }
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info) {
        uniforms[info.name.replace("[0]", "")] = gl.getUniformLocation(program, info.name);
      }
    }
    const posLoc = gl.getAttribLocation(program, "a_pos");
    return { program, uniforms, posLoc };
  }

  private createRT(
    w: number,
    h: number,
    internalFormat: number,
    type: number,
    filter: number
  ): RenderTarget | null {
    const gl = this.gl;
    const tex = gl.createTexture();
    const fb = gl.createFramebuffer();
    if (!tex || !fb) return null;

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fb);
      return null;
    }

    return { tex, fb, w, h };
  }

  private destroyRT(rt: RenderTarget | null) {
    if (!rt) return;
    this.gl.deleteTexture(rt.tex);
    this.gl.deleteFramebuffer(rt.fb);
  }

  private clearSimRT(rt: RenderTarget) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb);
    gl.viewport(0, 0, rt.w, rt.h);
    const neutral = this.encodedSim ? 0.5 : 0.0;
    gl.clearColor(neutral, neutral, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number, force = false) {
    if (this.disposed) return;
    this.lastRawDpr = dpr;
    const cfg = TIER_CONFIG[this.tier];
    const w = Math.max(1, Math.round(cssWidth));
    const h = Math.max(1, Math.round(cssHeight));
    const clampedDpr = Math.max(cfg.minDpr, Math.min(cfg.maxDpr, dpr));
    const pixelW = Math.max(1, Math.round(w * clampedDpr));
    const pixelH = Math.max(1, Math.round(h * clampedDpr));

    const bedW = Math.max(64, Math.round(pixelW * cfg.bedScale));
    const bedH = Math.max(64, Math.round(pixelH * cfg.bedScale));

    if (
      !force &&
      this.sceneRT &&
      this.width === w &&
      this.height === h &&
      this.canvas.width === pixelW &&
      this.canvas.height === pixelH &&
      this.sceneRT.w === bedW &&
      this.sceneRT.h === bedH
    ) {
      return;
    }

    this.width = w;
    this.height = h;
    this.canvas.width = pixelW;
    this.canvas.height = pixelH;

    // Tier-scaled wave simulation grid (bilinear filtering keeps ripples silky smooth)
    const cell = w < 768 ? cfg.simCellMobile : cfg.simCellDesktop;
    this.simW = Math.max(64, Math.min(cfg.simMaxW, Math.round(w / cell)));
    this.simH = Math.max(64, Math.min(cfg.simMaxH, Math.round(h / cell)));

    const gl = this.gl;
    this.destroyRT(this.sceneRT);
    this.destroyRT(this.simA);
    this.destroyRT(this.simB);

    // Pass 2 seabed/shadows renders underwater & refracted: 0.65x / 0.5x / 0.4x cuts GPU fill 2.4x–6.25x
    this.sceneRT = this.createRT(bedW, bedH, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR);
    this.bedDirty = true;

    let simA = this.createRT(
      this.simW,
      this.simH,
      this.simInternalFormat,
      this.simType,
      this.simFilter
    );
    let simB = simA
      ? this.createRT(
          this.simW,
          this.simH,
          this.simInternalFormat,
          this.simType,
          this.simFilter
        )
      : null;

    // Automatic bulletproof fallback to 8-bit encoded wave heightfield if half-float FBO failed
    if (!simA || !simB) {
      this.destroyRT(simA);
      this.destroyRT(simB);
      this.encodedSim = true;
      this.simInternalFormat = gl.RGBA8;
      this.simType = gl.UNSIGNED_BYTE;
      this.simFilter = gl.LINEAR;
      simA = this.createRT(this.simW, this.simH, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR);
      simB = this.createRT(this.simW, this.simH, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR);
    }

    this.simA = simA;
    this.simB = simB;
    if (this.simA) this.clearSimRT(this.simA);
    if (this.simB) this.clearSimRT(this.simB);
  }

  /**
   * Inject a circular Gaussian impulse into the 2D wave solver.
   * Coordinates are in stage CSS pixels (0,0 top-left).
   */
  addDrop(stageX: number, stageY: number, radiusPx: number, strength: number) {
    if (this.disposed || this.dropCount >= MAX_DROPS) return;
    if (stageX < -radiusPx * 2 || stageX > this.width + radiusPx * 2) return;
    if (stageY < -radiusPx * 2 || stageY > this.height + radiusPx * 2) return;

    const u = stageX / Math.max(1, this.width);
    const v = 1 - stageY / Math.max(1, this.height);
    const radiusNorm = radiusPx / Math.max(1, this.height);

    const idx = this.dropCount * 4;
    this.dropBuf[idx] = u;
    this.dropBuf[idx + 1] = v;
    this.dropBuf[idx + 2] = radiusNorm;
    this.dropBuf[idx + 3] = strength;
    this.dropCount++;
  }

  /**
   * Clean concentric water splash (e.g. Coup de Burst or open-sea click)
   */
  addSplash(stageX: number, stageY: number, scale = 1.0) {
    this.addDrop(stageX, stageY, 13.0 * scale, 1.28 * scale);
  }

  private bindQuad(compiled: CompiledProgram) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(compiled.posLoc);
    gl.vertexAttribPointer(compiled.posLoc, 2, gl.FLOAT, false, 0, 0);
  }

  render(params: OceanFrameParams) {
    if (this.disposed || !this.sceneRT || !this.simA || !this.simB) return;

    this.monitorFrameTime(params.reducedMotion);
    // Re-read RTs after monitorFrameTime in case a live downgrade triggered resize()
    if (!this.sceneRT || !this.simA || !this.simB) return;

    const gl = this.gl;
    const cfg = TIER_CONFIG[this.tier];
    const sceneRT = this.sceneRT;
    let simA: RenderTarget = this.simA;
    let simB: RenderTarget = this.simB;

    const {
      dt,
      time,
      camY,
      deltaCamY,
      isDark,
      pointerX,
      pointerY,
      pointerActive,
      shipX,
      shipY,
      shipSpeedNorm,
      islands,
      shadows,
      reducedMotion,
    } = params;

    // Smooth day <-> night ocean transition (just like Catherine's moon toggle!)
    let nightCrossfading = false;
    if (!this.initializedNight) {
      this.nightK = isDark ? 1 : 0;
      this.initializedNight = true;
    } else {
      const targetNight = isDark ? 1 : 0;
      const diffNight = targetNight - this.nightK;
      if (Math.abs(diffNight) >= 0.002) {
        nightCrossfading = true;
        this.nightK += diffNight * Math.min(1, dt * 3.2);
        if (Math.abs(targetNight - this.nightK) < 0.002) this.nightK = targetNight;
      } else {
        this.nightK = targetNight;
      }
    }

    this.curOn += ((pointerActive ? 1 : 0) - this.curOn) * Math.min(1, dt * 4.5);

    // ------------------------------------------------------------------
    // PASS 1: 2D Wave-Equation Ripple Simulation (fixed-step for 60/120Hz)
    // ------------------------------------------------------------------
    if (!reducedMotion) {
      const stepDt = cfg.simStepDt;
      this.simAccum = Math.min(stepDt * cfg.simMaxSubsteps, this.simAccum + dt);
      let substeps = Math.floor(this.simAccum / stepDt);
      if (substeps < 1 && (this.dropCount > 0 || Math.abs(deltaCamY) > 0.05)) {
        substeps = 1;
      }
      if (substeps > 0) {
        this.simAccum = Math.max(0, this.simAccum - substeps * stepDt);
        substeps = Math.min(cfg.simMaxSubsteps, substeps);

        gl.disable(gl.BLEND);
        gl.useProgram(this.programs.sim.program);
        this.bindQuad(this.programs.sim);
        gl.viewport(0, 0, this.simW, this.simH);

        const us = this.programs.sim.uniforms;
        gl.uniform2f(us.u_texel, 1 / this.simW, 1 / this.simH);
        gl.uniform1f(us.u_damp, cfg.simDamp);
        gl.uniform1f(us.u_aspect, this.width / Math.max(1, this.height));
        gl.uniform1f(us.u_encoded, this.encodedSim ? 1.0 : 0.0);

        const totalScrollUv = deltaCamY / Math.max(1, this.height);

        for (let s = 0; s < substeps; s++) {
          const n = s === 0 ? this.dropCount : 0;
          if (n > 0) {
            gl.uniform4fv(us.u_drops, this.dropBuf);
          }
          gl.uniform1i(us.u_dropCount, n);
          // Apply full camera scroll shift cleanly on the first substep
          gl.uniform1f(us.u_scrollUvY, s === 0 ? totalScrollUv : 0.0);

          gl.bindFramebuffer(gl.FRAMEBUFFER, simB.fb);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, simA.tex);
          gl.uniform1i(us.u_state, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          const tmp: RenderTarget = simA;
          simA = simB;
          simB = tmp;
        }
        this.simA = simA;
        this.simB = simB;
      }
    }
    this.dropCount = 0;

    // ------------------------------------------------------------------
    // PASS 2: Painterly Ocean Bed + Island Shoals + Submerged Chart Grid
    // Half-rate (30Hz) on medium/low unless scrolling fast or crossfading!
    // ------------------------------------------------------------------
    let shouldRenderBed = true;
    if (cfg.halfRateBed && !this.bedDirty && Math.abs(deltaCamY) <= 1.5 && !nightCrossfading) {
      this.bedFrameToggle = !this.bedFrameToggle;
      shouldRenderBed = this.bedFrameToggle;
    }

    if (shouldRenderBed) {
      this.bedDirty = false;
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneRT.fb);
      gl.viewport(0, 0, sceneRT.w, sceneRT.h);
      gl.useProgram(this.programs.bed.program);
      this.bindQuad(this.programs.bed);

      const ub = this.programs.bed.uniforms;
      gl.uniform2f(ub.u_res, this.width, this.height);
      gl.uniform1f(ub.u_camY, camY);
      gl.uniform1f(ub.u_time, reducedMotion ? 10.0 : time);
      gl.uniform1f(ub.u_night, this.nightK);
      gl.uniform1f(ub.u_quality, cfg.qualityUniform);
      gl.uniform2f(ub.u_ship, shipX, shipY);

      const islCount = Math.min(6, islands.length);
      for (let i = 0; i < islCount; i++) {
        const isl = islands[i];
        const base = i * 4;
        this.islandBuf[base] = isl.x;
        this.islandBuf[base + 1] = isl.y;
        this.islandBuf[base + 2] = isl.radius;
        this.islandBuf[base + 3] = isl.emphasis;
      }
      gl.uniform4fv(ub.u_islands, this.islandBuf);
      gl.uniform1i(ub.u_islandCount, islCount);

      const shList = shadows ?? [];
      const shCount = Math.min(6, shList.length);
      for (let i = 0; i < shCount; i++) {
        const sh = shList[i];
        const base = i * 4;
        this.shadowPosBuf[base] = sh.x;
        this.shadowPosBuf[base + 1] = sh.y;
        this.shadowPosBuf[base + 2] = sh.angle;
        this.shadowPosBuf[base + 3] = sh.phase;
        this.shadowMetaBuf[base] = sh.species;
        this.shadowMetaBuf[base + 1] = sh.scale;
        this.shadowMetaBuf[base + 2] = sh.depth;
        this.shadowMetaBuf[base + 3] = 1.0;
      }
      gl.uniform4fv(ub.u_shadowPos, this.shadowPosBuf);
      gl.uniform4fv(ub.u_shadowMeta, this.shadowMetaBuf);
      gl.uniform1i(ub.u_shadowCount, shCount);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // ------------------------------------------------------------------
    // PASS 3: Surface Refraction + Dual Caustics + Specular + Glints + Night Moon
    // ------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.programs.out.program);
    this.bindQuad(this.programs.out);

    const uo = this.programs.out.uniforms;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneRT.tex);
    gl.uniform1i(uo.u_scene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, simA.tex);
    gl.uniform1i(uo.u_h, 1);

    const causticScale = this.width < 640 ? 0.84 : 1.0;
    gl.uniform2f(uo.u_htexel, 1 / this.simW, 1 / this.simH);
    gl.uniform2f(uo.u_res, this.width, this.height);
    gl.uniform1f(uo.u_camY, camY);
    gl.uniform1f(uo.u_time, time * 1.30); // Catherine's causticSpeed = 1.32 feel
    gl.uniform1f(uo.u_refr, 1.64);
    gl.uniform1f(uo.u_shine, 1.32);
    gl.uniform1f(uo.u_caus, 0.68);
    gl.uniform1f(uo.u_causSize, causticScale);
    gl.uniform1f(uo.u_glint, 1.05);
    gl.uniform1f(uo.u_curLight, 0.18);
    gl.uniform1f(uo.u_curSize, 0.60);
    gl.uniform1f(uo.u_curOn, this.curOn);
    gl.uniform1f(uo.u_night, this.nightK);
    gl.uniform1f(uo.u_encoded, this.encodedSim ? 1.0 : 0.0);
    gl.uniform2f(uo.u_cur, pointerX, pointerY);
    gl.uniform2f(uo.u_ship, shipX, shipY);
    gl.uniform1f(uo.u_shipSpeed, shipSpeedNorm);
    gl.uniform1f(uo.u_reduced, reducedMotion ? 1.0 : 0.0);
    gl.uniform1f(uo.u_quality, cfg.qualityUniform);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // ------------------------------------------------------------------
    // PASS 4: Additive Daytime Sun Glow & Diagonal Light Shafts
    // ------------------------------------------------------------------
    const sunAmt = 0.22 * (1 - this.nightK);
    if (sunAmt > 0.005) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.programs.sun.program);
      this.bindQuad(this.programs.sun);
      const usun = this.programs.sun.uniforms;
      gl.uniform2f(usun.u_res, this.canvas.width, this.canvas.height);
      gl.uniform1f(usun.u_sun, sunAmt);
      gl.uniform1f(usun.u_time, reducedMotion ? 8.0 : time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }
  }

  destroy() {
    this.dispose();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeTier?.();
    this.unsubscribeTier = null;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(null);
    this.destroyRT(this.sceneRT);
    this.destroyRT(this.simA);
    this.destroyRT(this.simB);
    this.sceneRT = null;
    this.simA = null;
    this.simB = null;
    gl.deleteBuffer(this.quadBuf);
    gl.deleteProgram(this.programs.sim.program);
    gl.deleteProgram(this.programs.bed.program);
    gl.deleteProgram(this.programs.out.program);
    gl.deleteProgram(this.programs.sun.program);
  }
}
