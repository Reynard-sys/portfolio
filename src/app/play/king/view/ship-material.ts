import * as THREE from "three";
import { INK, shared, toon } from "./toon";

/**
 * Every moving part of a ship is bent in the vertex shader, so one instanced draw covers all ships
 * of a kind.
 *
 * rig.x  > 0 sailcloth that fills with wind, < 0 the swaying neck of a sea serpent
 * rig.y  > 0 distance along a flag, < 0 the lower jaw of a sea serpent
 * rig.z  0..1 heats up and swells with the wind-up, 1.2 swells but stays dark (the bore of a gun),
 *        2 always glows (lanterns, fuses, magma)
 * rig.w  ink line weight
 * spin   (1, x) turns with the yards around a mast at x, (2, x) turns with the guns
 * iA     wind-up, wind in the sails, phase, how far the hull has snapped
 * iB     yard angle, gun angle
 */
const deform = `
attribute vec4 rig; attribute vec2 spin; attribute vec3 smoothNormal;
attribute vec4 iA; attribute vec2 iB;
uniform float time;
vec3 swing(vec3 v) {
  if (spin.x < .5) return v;
  float a = spin.x < 1.5 ? iB.x : iB.y, c = cos(a), s = sin(a);
  return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z);
}
vec3 bend(vec3 p) {
  vec3 pivot = vec3(spin.y, 0., 0.);
  if (rig.z > 0. && rig.z < 1.5) p += smoothNormal * rig.z * iA.x * (.17 + .05 * sin(time * 26.));
  if (rig.x > 0.) p.x += rig.x * (iA.y * .75 - .2 + .07 * sin(time * 3.1 + iA.z + p.y));
  if (spin.x > .5) p = swing(p - pivot) + pivot;
  if (rig.y > 0.) {
    float w = time * 7.5 + iA.z - rig.y * 5.;
    p.z += sin(w) * .24 * min(1., rig.y * 1.6); p.y += cos(w * .8) * .07 * rig.y;
  }
  if (rig.x < 0.) {
    float k = -rig.x;
    p.z += sin(time * 1.9 + iA.z - k * 2.2) * .55 * k;
    p.x += (sin(time * 1.3 + iA.z) * .22 - iA.x * 1.25) * k;
    p.y += iA.x * .7 * k;
  }
  if (rig.y < 0.) { float j = -rig.y * (.22 + iA.x); p.y -= j * 1.25; p.x -= j * .45; }
  if (iA.w > 0.) {
    float side = p.x < 0. ? -1. : 1., a = side * iA.w * .62, c = cos(a), s = sin(a);
    p = vec3(c * p.x - s * p.y + side * iA.w * .55, s * p.x + c * p.y, p.z);
  }
  return p;
}`;

export function shipBody(map: THREE.Texture) {
  const m = toon({ map });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.uniforms.time = shared.time;
    s.uniforms.uDark = shared.night;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + deform + "\nattribute vec4 iT; varying vec4 vHit; varying float vHeat;")
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = swing(normal);")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = bend(position); vHit = iT; vHeat = rig.z > 1.5 ? 2. : rig.z > 1.1 ? 0. : rig.z * iA.x;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float time, uDark; varying vec4 vHit; varying float vHeat;")
      .replace(
        "outgoingLight = mix(outgoingLight, uTintColor, uTint);",
        `// Ships keep some of their own paint after dark, or they sink into the sea
         outgoingLight = mix(outgoingLight, diffuseColor.rgb, uDark * .5);
         if (vHeat > 1.5) outgoingLight = diffuseColor.rgb;
         else if (vHeat > .04) {
           vec3 hot = mix(vec3(.9, .05, .03), vec3(1., .62, .08), step(.55, vHeat + .12 * sin(time * 26.)));
           outgoingLight = mix(outgoingLight, hot, min(1., vHeat * 1.9));
         }
         outgoingLight = mix(outgoingLight, vHit.rgb, vHit.a);`,
      );
  };
  m.customProgramCacheKey = () => "king-ship";
  return m;
}

const place = `vec4 at = instanceMatrix * vec4(bend(position), 1.);
  vec4 c = projectionMatrix * modelViewMatrix * at;
  vec2 d = (projectionMatrix * modelViewMatrix * vec4(mat3(instanceMatrix) * swing(smoothNormal), 0.)).xy;
  d.x *= view.x / view.y; d = length(d) > 1e-5 ? normalize(d) : vec2(0.);`;

export function shipInk(pixels: number) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...shared, px: { value: pixels }, color: { value: new THREE.Color(INK) } },
    vertexShader: `${deform}
      uniform vec2 view; uniform float px, ink;
      void main() { ${place}
        c.xy += d * px * ink * rig.w * 2. / view * c.w;
        // Fittings without a line of their own must not peek out behind the paint.
        if (rig.w < .01) c = vec4(2., 2., 2., 1.);
        // Judged a little further away, or the far side of a thin wall would flicker through its near side.
        vec4 eye = modelViewMatrix * at, far = projectionMatrix * vec4(eye.xyz * (1. + .3 / length(eye.xyz)), 1.);
        if (rig.w >= .01) c.z = far.z / far.w * c.w;
        gl_Position = c; }`,
    fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * The part of a ship behind a cliff. Drawn after the scenery and before any ship, as a two-tone
 * hatched silhouette: no blending, so overlapping sails cannot add up.
 */
export function shipGhost(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    uniforms: { ...shared, color: { value: new THREE.Color(color) } },
    vertexShader: `${deform}
      uniform vec2 view; varying float vY;
      void main() { ${place} c.xy += d * 2. / view * c.w;
        vY = (modelMatrix * at).y; gl_Position = c; }`,
    fragmentShader: `uniform vec3 color; uniform float ink; varying float vY;
      void main() {
        // The hull below the waterline is always "behind" the sea.
        if (vY < .9) discard;
        gl_FragColor = vec4(mod(gl_FragCoord.x + gl_FragCoord.y, 9. * ink) > 5. * ink ? vec3(.006, .011, .038) : color, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** Dark armour a little larger than the hull, split by purple cracks. */
export function shipShell() {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, grow: { value: 0 } },
    vertexShader: `${deform}
      uniform float grow; varying vec3 vP; varying vec3 vN;
      void main() {
        vec3 p = bend(position) + swing(smoothNormal) * grow * .3;
        vP = position; vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * swing(smoothNormal));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform float time, grow; varying vec3 vP; varying vec3 vN;
      float h(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
      float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
        return mix(mix(mix(h(i), h(i + o.yxx), f.x), mix(h(i + o.xyx), h(i + o.yyx), f.x), f.y),
          mix(mix(h(i + o.xxy), h(i + o.yxy), f.x), mix(h(i + o.xyy), h(i + o.yyy), f.x), f.y), f.z); }
      void main() {
        float beat = floor(time * 14.);
        float vein = abs(n(vP * .95 + beat * 3.1) + .35 * n(vP * 2.6 + beat) - .675);
        float rim = 1. - abs(vN.z);
        vec3 c = vec3(.012, .008, .03);
        if (rim > .62) c = vec3(.10, .03, .22);
        if (vein < .032 * grow) c = vec3(.42, .07, .86);
        if (vein < .011 * grow) c = vec3(.95, .72, 1.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function shipDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = shared.time;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + deform)
      .replace("#include <begin_vertex>", "vec3 transformed = bend(position);");
  };
  m.customProgramCacheKey = () => "king-ship-depth";
  return m;
}
