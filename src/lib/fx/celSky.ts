/** Shared GLSL for hand-inked clouds. Distances are in the caller's units; `px` is one pixel. */
export const CEL_CLOUDS = `
float h11(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float on(float d){ return clamp(d / px + .5, 0., 1.); }
// The curl a brush leaves inside a cloud: one turn of a spiral, thinning out at both ends.
float curl(vec2 l, float hand, float size, float ink){
  l.x *= hand;
  float rad = length(l), an = atan(l.y, l.x) / 6.2832 + .5;
  float turn = rad * 1.75 - an;
  float d = abs(fract(turn) - .5) / 1.75 * size;
  float w = ink * (1. - smoothstep(.42, .70, rad)) * smoothstep(.02, .16, rad);
  return clamp((w - d) / px + .5, 0., 1.) * step(.0004, w);
}
// Paints a cloud given its silhouette distance (negative inside), a copy lit from above, and the nearest puff.
vec3 inkCloud(vec3 under, float d, float lit, vec2 local, float size, float seed, vec3 fill, vec3 shade, vec3 line, float ink){
  vec3 c = mix(fill, shade, on(lit));
  c = mix(c, line, curl(local, seed > .5 ? 1. : -1., size, ink * .62) * step(.35, h11(seed * 57.)));
  c = mix(c, line, on(d + ink));
  return mix(under, c, on(-d));
}`;

export const DAWN_FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uTime;
uniform float uRing;   // radius of the gap in the clouds, half-min units
uniform float uOpen;   // 1 once the page may be seen through the gap
uniform float uBurst;  // brightness of the sun behind the moon
uniform float uTurn;
#define LAYERS 5
float px;
${CEL_CLOUDS}
const vec3 INK = vec3(.106, .067, .212);
// One collar of puffs around the centre. Returns silhouette distance, lit copy, local puff coordinates.
void collar(vec2 p, float R, float n, float seed, out float d, out float lit, out vec2 local, out float size, out float id){
  float r = length(p), a = atan(p.y, p.x) / 6.2832 + uTurn * (seed - .5) + seed;
  float step1 = 6.2832 / n;
  float base = max(R, .02);
  d = R - r; lit = d; local = vec2(9.); size = .1; id = 0.;
  float best = 9.;
  vec2 away = vec2(-.022, .05) * (1. + seed);
  for (float k = -1.; k <= 1.; k++) {
    float i = floor(a * n) + k;
    float w = mod(i, n) + seed * 31.;
    float h = h11(w), g = h11(w + 9.7);
    float ang = ((i + .5 + (h - .5) * .5) / n - uTurn * (seed - .5) - seed) * 6.2832;
    float q = (base * step1 * .46 + .07) * (.82 + g * .5) * (1. + .035 * sin(uTime * 5. + w * 2.));
    vec2 c = vec2(cos(ang), sin(ang)) * (R + q * (.34 + h * .3));
    float e = length(p - c) - q;
    if (e < best) { best = e; local = (p - c) / q; size = q; id = h; }
    d = min(d, e);
    lit = min(lit, length(p - c - away * (.4 + q * 2.)) - q * .97);
  }
}
void main(){
  vec2 p = (gl_FragCoord.xy * 2. - uRes) / min(uRes.x, uRes.y);
  px = 2. / min(uRes.x, uRes.y);
  float r = length(p), a = atan(p.y, p.x);

  // Flat bands of dawn, dissolving into each other through a manga screen.
  mat2 tilt = mat2(.866, .5, -.5, .866);
  vec2 g = tilt * p * 19.;
  float dotr = length(fract(g) - .5);
  float reach = 1. + uBurst * .35;
  vec3 c = vec3(.988, .984, .973);
  c = mix(c, vec3(1., .953, .78), on((r - .62 * reach) * 1.) );
  float t1 = smoothstep(.62, .98, r / reach);
  c = mix(c, vec3(.78, .937, 1.), clamp((t1 * .78 - dotr) * 19. / 19. / px / 19. + .5, 0., 1.));
  float t2 = smoothstep(1.0, 1.75, r / reach);
  c = mix(c, vec3(.49, .827, .988), clamp((t2 * .78 - dotr) / px / 19. + .5, 0., 1.));
  // Rays swell from the middle, wide and narrow in turn.
  float spin = a + uTime * .22;
  float ray = max(sin(spin * 9.) - .12, sin(spin * 9. + 2.7) - .86) * r / 9.;
  vec3 beam = mix(vec3(1.), vec3(.996, .953, .78), step(.5, fract(spin * 9. / 6.2832 * .5)));
  c = mix(c, beam, on(ray) * smoothstep(.2, .55, r) * .82);

  float alpha = 1.;
  if (uOpen > .5) alpha = 0.;
  c *= alpha;

  float d, lit, size, id; vec2 local;
  float ink = .0125;
  for (int j = 0; j < LAYERS; j++) {
    float k = float(j);
    float R = uRing + k * (.17 + k * .075) + max(uRing, 0.) * k * .08;
    if (r < R - .34) continue;
    collar(p, R, 8. + mod(k * 3., 5.), .31 + k * .17, d, lit, local, size, id);
    bool front = mod(k, 2.) > .5;
    vec3 fill = j == 0 ? vec3(.769, .710, .992) : front ? vec3(.933, .910, 1.) : vec3(1.);
    vec3 shade = j == 0 ? vec3(.627, .553, .933) : front ? vec3(.769, .710, .992) : vec3(.847, .800, .973);
    c = inkCloud(c, d, lit, local, size, id, fill, shade, INK, ink * (1. + k * .16));
    alpha = max(alpha, on(-d));
  }
  o = vec4(c, alpha);
}`;
