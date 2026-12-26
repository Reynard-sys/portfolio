import * as THREE from "three";

/** Uniforms shared by every material in the scene. */
export const shared = {
  time: { value: 0 },
  /** 0 by day, 1 in the Eclipse theme. */
  night: { value: 0 },
  /** Drawing buffer size, for outlines with a constant width in pixels. */
  view: { value: new THREE.Vector2(1280, 720) },
  /** Pixel ratio times the outline scale of the quality tier. */
  ink: { value: 1 },
};
export const INK = 0x1b1430;

let ramp: THREE.DataTexture | undefined;
/** Three flat bands: shade, half light, light. */
export function toonRamp() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([132, 206, 255].flatMap((v) => [v, v, v, 255])), 3, 1);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}

export type ToonMaterial = THREE.MeshToonMaterial & {
  /** `amount` 0 to 1 mixes the whole surface towards `color`: hit flashes, frost, burning. */
  tintUniforms: { amount: { value: number }; color: { value: THREE.Color } };
};
/** Flat cel paint. Takes vertex colours, casts and receives the sun's shadow. */
export function toon(options: THREE.MeshToonMaterialParameters = {}): ToonMaterial {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...options }) as ToonMaterial;
  m.tintUniforms = { amount: { value: 0 }, color: { value: new THREE.Color(0xffffff) } };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTint = m.tintUniforms.amount;
    s.uniforms.uTintColor = m.tintUniforms.color;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTint; uniform vec3 uTintColor;")
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight, uTintColor, uTint);\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => "king-toon";
  return m;
}

/**
 * Average the normals of vertices that share a position into a `smoothNormal` attribute, so an
 * inflated shell around hard-edged geometry has no cracks at the corners.
 */
export function smoothNormals(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const sums = new Map<string, THREE.Vector3>();
  const key = (i: number) =>
    Math.round(p.getX(i) * 200) + "," + Math.round(p.getY(i) * 200) + "," + Math.round(p.getZ(i) * 200);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(n, i);
    const k = key(i);
    const s = sums.get(k);
    if (s) s.add(v);
    else sums.set(k, v.clone());
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) sums.get(key(i))!.clone().normalize().toArray(out, i * 3);
  g.setAttribute("smoothNormal", new THREE.BufferAttribute(out, 3));
  return g;
}

/** Give a whole geometry one vertex colour, so parts can be merged into one draw call. */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color);
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

export type Quality = "high" | "medium" | "low";
