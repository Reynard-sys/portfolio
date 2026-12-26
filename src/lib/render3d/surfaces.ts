import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { getDetailTexture, type DetailKind } from "./noiseTextures";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   PHYSICALLY BASED SURFACES
   Each preset layers procedural grain on MeshStandardMaterial. The grain is
   projected from object space, so any primitive gets believable detail with no
   UV work and no texture downloads.
   ============================================================================ */

export type SurfaceKind =
  | "wood"
  | "paintedWood"
  | "lacquer"
  | "iron"
  | "brass"
  | "gold"
  | "cloth"
  | "rope"
  | "straw"
  | "skin"
  | "leather"
  | "rock"
  | "cloud"
  | "turf"
  | "water";

interface Preset {
  detail: DetailKind;
  roughness: number;
  metalness: number;
  /** Tiles per world unit. */
  scale: number;
  /** Bump depth in world units. */
  bump: number;
  tint: number;
  rough: number;
  env: number;
}

const PRESETS: Record<SurfaceKind, Preset> = {
  wood: { detail: "wood", roughness: 0.68, metalness: 0, scale: 0.7, bump: 0.03, tint: 0.75, rough: 0.35, env: 0.8 },
  paintedWood: { detail: "wood", roughness: 0.5, metalness: 0, scale: 0.7, bump: 0.016, tint: 0.2, rough: 0.3, env: 0.8 },
  lacquer: { detail: "wood", roughness: 0.3, metalness: 0, scale: 0.6, bump: 0.008, tint: 0.24, rough: 0.2, env: 1 },
  iron: { detail: "metal", roughness: 0.52, metalness: 0.85, scale: 1.1, bump: 0.014, tint: 0.4, rough: 0.5, env: 1.1 },
  brass: { detail: "metal", roughness: 0.3, metalness: 1, scale: 0.9, bump: 0.006, tint: 0.35, rough: 0.4, env: 1.25 },
  gold: { detail: "metal", roughness: 0.24, metalness: 1, scale: 0.8, bump: 0.004, tint: 0.2, rough: 0.3, env: 1.35 },
  cloth: { detail: "cloth", roughness: 0.92, metalness: 0, scale: 0.5, bump: 0.02, tint: 0.3, rough: 0.1, env: 0.6 },
  rope: { detail: "rope", roughness: 0.95, metalness: 0, scale: 2.2, bump: 0.03, tint: 0.9, rough: 0.1, env: 0.5 },
  straw: { detail: "rope", roughness: 0.82, metalness: 0, scale: 2.6, bump: 0.02, tint: 0.7, rough: 0.1, env: 0.7 },
  skin: { detail: "soft", roughness: 0.58, metalness: 0, scale: 1.4, bump: 0.004, tint: 0.12, rough: 0.2, env: 0.6 },
  leather: { detail: "soft", roughness: 0.46, metalness: 0, scale: 2.4, bump: 0.014, tint: 0.4, rough: 0.4, env: 0.9 },
  rock: { detail: "stone", roughness: 0.96, metalness: 0, scale: 0.09, bump: 0.55, tint: 0.9, rough: 0.15, env: 0.5 },
  cloud: { detail: "soft", roughness: 1, metalness: 0, scale: 0.12, bump: 0.5, tint: 0.12, rough: 0, env: 0.9 },
  turf: { detail: "soft", roughness: 0.98, metalness: 0, scale: 1.8, bump: 0.05, tint: 1.1, rough: 0, env: 0.4 },
  water: { detail: "soft", roughness: 0.08, metalness: 0, scale: 0.8, bump: 0.01, tint: 0, rough: 0, env: 1.5 },
};

export interface SurfaceOptions extends THREE.MeshStandardMaterialParameters {
  /** Axis the grain runs along in object space. */
  grain?: "x" | "y" | "z";
  detailScale?: number;
  detailBump?: number;
  /** Takes the sheen off cloth, so printed ink stays black in full sun. */
  matte?: boolean;
}

const GRAIN_SWIZZLE = { x: "yxz", y: "xyz", z: "xzy" } as const;

const FRAG_PARS = /* glsl */ `
  uniform sampler2D uDetailTex;
  uniform vec4 uDetail;
  varying vec3 vSurfP;
  varying vec3 vSurfN;
  vec4 surfD;
  vec2 surfSlope;

  vec2 surfProject(vec3 p, vec3 a) {
    return a.y > max(a.x, a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy);
  }
  void surfSample(vec3 p, vec3 n) {
    vec3 a = abs(n);
    vec2 uvS = surfProject(p, a) * uDetail.x;
    vec2 gx = surfProject(dFdx(p), a) * uDetail.x;
    vec2 gy = surfProject(dFdy(p), a) * uDetail.x;
    surfD = textureGrad(uDetailTex, uvS, gx, gy);
    float hx = textureGrad(uDetailTex, uvS + gx, gx, gy).r;
    float hy = textureGrad(uDetailTex, uvS + gy, gx, gy).r;
    surfSlope = vec2(hx - surfD.r, hy - surfD.r) * uDetail.y;
  }
  vec3 surfBump(vec3 pos, vec3 n, float face) {
    vec3 sx = dFdx(pos);
    vec3 sy = dFdy(pos);
    vec3 r1 = cross(sy, n);
    vec3 r2 = cross(n, sx);
    float det = dot(sx, r1) * face;
    vec3 grad = sign(det) * (surfSlope.x * r1 + surfSlope.y * r2);
    vec3 bumped = abs(det) * n - grad;
    float size = dot(bumped, bumped);
    // Edge-on pixels can collapse to zero, and normalising that yields NaN
    return size > 1e-14 && size < 1e14 ? bumped * inversesqrt(size) : n;
  }
`;

const FRAG_PARS_LITE = /* glsl */ `
  uniform sampler2D uDetailTex;
  uniform vec4 uDetail;
  varying vec3 vSurfP;
  varying vec3 vSurfN;
  vec4 surfD;

  vec2 surfProject(vec3 p, vec3 a) {
    return a.y > max(a.x, a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy);
  }
  void surfSample(vec3 p, vec3 n) {
    vec3 a = abs(n);
    vec2 uvS = surfProject(p, a) * uDetail.x;
    vec2 gx = surfProject(dFdx(p), a) * uDetail.x;
    vec2 gy = surfProject(dFdy(p), a) * uDetail.x;
    surfD = textureGrad(uDetailTex, uvS, gx, gy);
  }
`;

export function createSurface(
  tracker: RenderTracker,
  kind: SurfaceKind,
  options: SurfaceOptions = {}
): THREE.MeshStandardMaterial {
  const preset = PRESETS[kind];
  const { grain = "y", detailScale, detailBump, matte = false, ...params } = options;

  const mat = new THREE.MeshStandardMaterial({
    roughness: preset.roughness,
    metalness: preset.metalness,
    envMapIntensity: preset.env,
    ...params,
  });

  const detailTex = getDetailTexture(tracker, preset.detail);
  const detail = new THREE.Vector4(
    detailScale ?? preset.scale,
    detailBump ?? preset.bump,
    preset.tint,
    preset.rough
  );
  const swizzle = GRAIN_SWIZZLE[grain];
  const lite = getDetailTier() === "low";

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailTex = { value: detailTex };
    shader.uniforms.uDetail = { value: detail };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vSurfP;\nvarying vec3 vSurfN;"
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvSurfP = position.${swizzle};\nvSurfN = normal.${swizzle};`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${lite ? FRAG_PARS_LITE : FRAG_PARS}`
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        surfSample(vSurfP, vSurfN);
        diffuseColor.rgb *= max(0.0, 1.0 + (surfD.g - 0.5) * 2.0 * uDetail.z);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (surfD.b - 0.5) * uDetail.w, 0.04, 1.0);`
      );
    if (!lite) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal = surfBump(-vViewPosition, normal, faceDirection);`
      );
    }
    if (matte) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
        material.specularColor *= 0.15;
        material.specularColorBlended *= 0.15;
        material.specularF90 *= 0.15;`
      );
    }
  };
  mat.customProgramCacheKey = () =>
    `surface:${grain}${matte ? ":matte" : ""}${lite ? ":lite" : ""}`;

  return tracker.trackMat(mat);
}

/**
 * Printed panel (posters, notes, crew cards). Mostly self-lit so the text stays
 * readable in a storm, with enough real shading to sit inside the scene.
 */
export function createPrintedSurface(
  tracker: RenderTracker,
  map: THREE.Texture,
  options: { glow?: number; gloss?: number } = {}
): THREE.MeshStandardMaterial {
  // Lit + self-lit stays under 1.0 so white paper never crosses into bloom
  const glow = options.glow ?? 0.62;
  return tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map,
      color: new THREE.Color().setScalar((1 - glow) * 0.72),
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: glow,
      roughness: 1 - (options.gloss ?? 0.35),
      metalness: 0,
      envMapIntensity: 0.35,
    })
  );
}

/** Hides the legacy cel-shading ink shells without touching their call sites. */
export function retireInkOutline<T extends THREE.Material>(mat: T): T {
  mat.visible = false;
  return mat;
}
