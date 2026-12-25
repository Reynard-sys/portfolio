/** Blackbeard's Kurouzu: the shader and the glass the darkness is made of. */

const COMMON = `
uniform vec2 uRes;
uniform sampler2D uNoise;
uniform float uTime;   // seconds, drives the boil
uniform float uSpin;   // radians
uniform float uReach;  // how far the arms have got, in half-min units
uniform float uEat;    // 0 nothing .. 1 sealed
uniform float uCore;   // radius of the singularity
uniform float uCrack;  // how far the fracture has run
uniform float uGlint;`;

export const KUROUZU_VERT = `#version 300 es
in vec2 aPos;       // rest position, half-min units
in vec2 aCentre;
in float aEdge;     // distance to the shard's edge
in vec3 aSeed;
${COMMON}
uniform float uBreak;  // seconds since the glass let go
out vec2 vP;
out float vEdge;
out float vFace;
out float vLoose;
void main(){
  float r = length(aCentre);
  float t = max(0., uBreak - r * .115 - aSeed.x * .05);
  vec2 dir = normalize(aCentre + (aSeed.yz - .5) * .3 + 1e-4);
  vec2 local = aPos - aCentre;
  // Tumble around a random axis, flattened to 2D.
  float axis = aSeed.y * 6.283;
  vec2 ax = vec2(cos(axis), sin(axis));
  float turn = t * (3.5 + aSeed.z * 6.5);
  float along = dot(local, ax);
  local += ax * along * (cos(turn) - 1.);
  float yaw = (aSeed.x - .5) * t * 7.;
  local = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * local;
  float shrink = 1. - smoothstep(.1, .52 + aSeed.z * .14, t);
  vec2 p = aCentre + dir * (t * (1.1 + aSeed.x * 1.7) + t * t * 2.6) + vec2(0., -t * t * 1.5) + local * shrink;
  vP = aPos;
  vEdge = aEdge * shrink;
  vFace = sin(turn);
  vLoose = step(1e-4, t);
  gl_Position = vec4(p * min(uRes.x, uRes.y) / uRes, 0., 1.);
}`;

export const KUROUZU_FRAG = `#version 300 es
precision highp float;
in vec2 vP;
in float vEdge;
in float vFace;
in float vLoose;
out vec4 o;
${COMMON}
const vec3 VOID = vec3(.031, .020, .055), DUSK = vec3(.075, .043, .150), DEEP = vec3(.180, .063, .396),
  ROYAL = vec3(.298, .114, .584), VIOLET = vec3(.659, .333, .969), GOLD = vec3(.961, .620, .043), ICE = vec3(.878, .949, .996);
float px;
float on(float d){ return clamp(d / px + .5, 0., 1.); }
void main(){
  vec2 p = vP;
  px = 2. / min(uRes.x, uRes.y);
  float r = length(p), lr = log(r + .02), a = atan(p.y, p.x);

  // Log-spiral space. Everything in it drains toward the middle.
  float s = a + lr * 1.55 + uSpin;
  float u = s / 6.2832;
  float drain = uTime * .85;
  vec4 n = textureLod(uNoise, vec2(u * 2., lr * .30 + drain * .42), 0.);
  vec4 m = textureLod(uNoise, vec2(u * 4. + n.r * .34, lr * .62 + drain * .8 + n.g * .22), 0.);
  float smoke = n.r * .62 + m.g * .38;
  float blade = .5 + .5 * cos(s * 6. + (n.g - .5) * 5.2 + lr * .8);

  // Arms run out from the core while the corners close in behind them.
  float arm = smoothstep(uReach, uReach * .22, r);
  float field = blade * .74 + (smoke - .5) * 1.5 - 1.02 + arm * .74 + uEat * 2.35
    + smoothstep(.7, 2.1, r) * uEat * .8 - (1. - arm) * .42 * (1. - uEat);
  float slope = max(length(vec2(dFdx(field), dFdy(field))), 1e-4);
  float inside = clamp(field / slope + .5, 0., 1.);
  float depth = field / slope * px;   // distance in from the edge of the smoke

  // Two tones and a line, stacked in curls.
  float fold = m.g * .55 + n.a * .45 + blade * .16;
  vec3 c = VOID;
  c = mix(c, DUSK, smoothstep(.0, .02, fold - .60));
  c = mix(c, DEEP, smoothstep(.0, .016, fold - .79));
  c = mix(c, ROYAL, smoothstep(.0, .012, fold - .885) * .8);
  float vein = abs(fold - .79);
  c = mix(c, VIOLET, (1. - smoothstep(.0, .0075, vein)) * smoothstep(.42, .66, m.a));
  // The mouth stays black so lettering and light have somewhere to sit.
  c = mix(c, VOID, smoothstep(uCore * 3.4, uCore * 1.3, r) * .82);

  float rim = (1. - smoothstep(.0, .013, depth)) ;
  float lip = (1. - smoothstep(.0, .034, depth));
  c = mix(c, ROYAL, lip * (1. - uEat * .6));
  c = mix(c, VIOLET, rim);

  // Accretion: scarce sovereign gold, sheared thin by the spin.
  float ring = r - uCore * (1.55 + .22 * sin(s * 3. + uTime * 3.));
  float dash = smoothstep(.56, .6, textureLod(uNoise, vec2(u * 3. + uSpin * .12, .31), 0.).g);
  float disc = (1. - smoothstep(uCore * .035, uCore * .05, abs(ring))) * dash;
  c = mix(c, GOLD, disc);
  float ring2 = r - uCore * (2.15 + .3 * sin(s * 2. - uTime * 2.));
  float disc2 = (1. - smoothstep(uCore * .02, uCore * .035, abs(ring2))) * (1. - dash);
  c = mix(c, VIOLET, disc2);

  // The singularity: six saw blades and nothing behind them.
  float saw = fract(-(a + uSpin * 1.9) / 6.2832 * 6.);
  float core = uCore * (.86 + .42 * pow(saw, 2.2) + (n.r - .5) * .16) - r;
  float hole = on(core);
  c = mix(c, VOID * .55, hole);
  c = mix(c, VIOLET, hole * (1. - smoothstep(.0, .011 + uCore * .03, core)));
  float alpha = max(inside, max(hole, max(disc, disc2 * .9)));

  // Gura Gura: the dark is glass, and glass breaks along its edges.
  float run = smoothstep(uCrack, uCrack - .3, r + (m.r - .5) * .5);
  float jag = vEdge + (m.g - .5) * .006 * (1. - vLoose);
  float thick = mix(.0012, .0062, run * smoothstep(.0, .7, m.a) * smoothstep(2.2, .3, r)) + vLoose * .0015 + uGlint * .003;
  float line = run * (1. - smoothstep(thick, thick + px * 1.4, jag));
  float hot = run * (1. - smoothstep(thick * 2.6, thick * 2.6 + px * 1.5, jag));
  c = mix(c, VIOLET, hot * .92);
  c = mix(c, ICE, line);
  // Shards catch the light as flat planes when they turn.
  c = mix(c, c + ROYAL * .55, vLoose * step(.15, vFace) * (1. - line));
  c = mix(c, ICE, vLoose * step(.955, vFace) * .92);

  o = vec4(c, 1.) * alpha;
}`;

export const SHARD_ATTRIBUTES = [
  ["aPos", 2],
  ["aCentre", 2],
  ["aEdge", 1],
  ["aSeed", 3],
] as const;

/** Panes of struck glass: slivers at the impact, long plates toward the frame. Watertight until they move. */
export function buildShards(aspectReach: number): Float32Array {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const spokes = 13;
  const rings = [0.075, 0.2, 0.4, 0.66, 1.3].map((k) => k * aspectReach);
  const corners = rings.map((r, ring) =>
    Array.from({ length: spokes }, (_, k) => {
      const angle = ((k + (random() - 0.5) * 0.62) / spokes) * Math.PI * 2 + ring * 0.09;
      const radius = ring === rings.length - 1 ? r : r * (1 + (random() - 0.5) * 0.42);
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    })
  );
  const out: number[] = [];
  const pane = (...points: number[][]) => {
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const seeds = [random(), random(), random()];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const edge = Math.abs((b[0] - a[0]) * (a[1] - cy) - (a[0] - cx) * (b[1] - a[1])) / length;
      out.push(cx, cy, cx, cy, edge, ...seeds, a[0], a[1], cx, cy, 0, ...seeds, b[0], b[1], cx, cy, 0, ...seeds);
    }
  };
  for (let k = 0; k < spokes; k++) {
    const next = (k + 1) % spokes;
    pane([0, 0], corners[0][k], corners[0][next]);
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const [a, b, c, d] = [corners[ring][k], corners[ring + 1][k], corners[ring + 1][next], corners[ring][next]];
      const way = random();
      if (way < 0.34) {
        pane(a, b, c);
        pane(a, c, d);
      } else if (way < 0.62) {
        pane(b, c, d);
        pane(b, d, a);
      } else pane(a, b, c, d);
    }
  }
  return new Float32Array(out);
}
