import { CEL_CLOUDS } from "./celSky";

/** The intro's sky: sun, screen-toned bands of blue, and cumulus rushing past at four depths. */
export const SKY_ROAD_FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;  // distance flown, in screen heights
uniform float uReveal;  // 0 paper .. 1 the sky fills the frame
uniform vec2 uHit;      // where the sky opens from
uniform float uSun;
uniform float uNight;
uniform float uCut;     // everything left of this is already the page
float px;
${CEL_CLOUDS}
vec3 pick(vec3 day, vec3 night){ return mix(day, night, uNight); }
void bank(vec2 p, float cell, float rise, float seed, out float d, out float lit, out vec2 local, out float size, out float id){
  float x = p.x / cell;
  d = p.y; lit = p.y - cell * .5; local = vec2(9.); size = .1; id = 0.;
  float best = 9.;
  for (float k = -1.; k <= 1.; k++) {
    float i = floor(x) + k;
    float h = h11(i + seed * 17.), g = h11(i * 1.7 + seed * 41.);
    float swell = rise * (.35 + .65 * h11(floor(i / 3.) + seed * 7.));
    float q = cell * (.56 + g * .34);
    vec2 c = vec2((i + .5 + (h - .5) * .3) * cell, swell * (.25 + .75 * h) + .006 * sin(uTime * 2.2 + i * 2.));
    float e = max(length(p - c) - q, -9.);
    e = min(e, max(abs(p.x - c.x) - q, p.y - c.y));
    if (e < best) { best = e; local = (p - c) / q; size = q; id = h; }
    d = min(d, e);
    lit = min(lit, length(p - c - vec2(-cell * .10, cell * .17)) - q * .94);
  }
}
void main(){
  px = 1. / uRes.y;
  vec2 p = gl_FragCoord.xy / uRes.y;
  if (p.x < uCut) { o = vec4(0.); return; }
  float wide = uRes.x / uRes.y;
  vec2 sun = vec2(wide * .5, .39);
  vec2 q = p - sun;
  float r = length(q), a = atan(q.y, q.x);
  mat2 tilt = mat2(.866, .5, -.5, .866);
  float dots = length(fract(tilt * p * 46.) - .5);

  // Loading: plain paper, faint rays, screentone gathering at the corners.
  vec3 paper = vec3(0.);
  if (uReveal < 1.) {
    paper = pick(vec3(.988, .984, .973), vec3(.031, .020, .055));
    float idle = sin((a + uTime * .12) * 10.) * r / 10.;
    paper = mix(paper, pick(vec3(.965, .949, 1.), vec3(.055, .035, .098)), on(idle) * smoothstep(.12, .4, r));
    float corner = smoothstep(.55, 1.25, length(q * vec2(1. / max(wide, .8), 1.)) * 1.5) * .42;
    paper = mix(paper, pick(vec3(.867, .831, .973), vec3(.149, .094, .259)), clamp((corner - dots) / px / 46. + .5, 0., 1.));
    if (uReveal <= 0.) { o = vec4(paper, 1.); return; }
  }

  // Three flat blues, each dissolving into the next through dots.
  vec3 c = pick(vec3(.80, .957, 1.), vec3(.42, .27, .78));
  float up = p.y + .035 * sin(p.x * 3. + 1.);
  float t1 = smoothstep(.36, .60, up) * .78, t2 = smoothstep(.66, 1.02, up) * .78;
  c = mix(c, pick(vec3(.42, .85, 1.), vec3(.24, .15, .53)), clamp((t1 - dots) / px / 46. + .5, 0., 1.));
  c = mix(c, pick(vec3(.13, .69, .96), vec3(.11, .065, .29)), clamp((t2 - dots) / px / 46. + .5, 0., 1.));

  float spin = a + uTime * .07;
  float ray = max(sin(spin * 11.) - .25, sin(spin * 11. + 2.6) - .87) * r / 11.;
  c = mix(c, mix(c, pick(vec3(1.), vec3(.66, .5, 1.)), .52), on(ray) * smoothstep(.16, .34, r));
  float disc = .155 + uSun * .05 + .004 * sin(uTime * 6.);
  c = mix(c, pick(vec3(1., .93, .62), vec3(.55, .40, .92)), on(disc * 1.42 - r));
  c = mix(c, pick(vec3(1., .985, .90), vec3(.99, .96, .84)), on(disc - r));

  if (uNight > .5) {
    vec2 g = p * 15.; vec2 id2 = floor(g); float s = h11(id2.x * 7.1 + id2.y * 131.);
    vec2 f = abs(fract(g) - .5 - (vec2(s, fract(s * 13.)) - .5) * .5);
    float tw = step(.80, s) * (.6 + .4 * sin(uTime * 5. + s * 90.)) * smoothstep(.5, .6, p.y);
    c = mix(c, vec3(1., .97, .85), clamp((.09 * tw - (f.x + f.y + 5. * f.x * f.y)) / px / 15. + .5, 0., 1.) * step(.01, tw));
  }

  vec3 ink = pick(vec3(.106, .067, .212), vec3(.031, .020, .055));
  float d, lit, size, id; vec2 local;
  for (int j = 0; j < 4; j++) {
    float k = float(j);
    float base = .40 - k * .078 - k * k * .012;
    // Each nearer bank is solid below its baseline. Leave the antialiased
    // edge intact and skip the banks it completely covers.
    float nextBase = base - .09 - .024 * k;
    if (j < 3 && p.y < nextBase - px) continue;
    float fit = clamp(wide * .8, .56, 1.); // tall screens get smaller, rounder clouds
    float cell = (.15 + k * .075) * fit;
    float rise = (.17 - k * .025) * mix(1., fit, .7);
    // Highest possible puff, including vertical drift and its full radius.
    if (p.y > base + rise + .006 + cell * .90 + px) continue;
    vec2 at = vec2(p.x + uScroll * (.10 + k * k * .13 + k * .08) + uTime * .012 * (k + 1.) + k * 3.7, p.y - base);
    bank(at, cell, rise, k + 1., d, lit, local, size, id);
    if (d >= px) continue;
    vec3 fill = j == 0 ? pick(vec3(.72, .93, 1.), vec3(.30, .19, .60)) : j == 1 ? pick(vec3(.87, .97, 1.), vec3(.38, .25, .70)) : j == 2 ? pick(vec3(1.), vec3(.50, .36, .82)) : pick(vec3(1.), vec3(.60, .46, .90));
    vec3 shade = j == 0 ? pick(vec3(.60, .87, .99), vec3(.24, .15, .50)) : j == 1 ? pick(vec3(.73, .90, .995), vec3(.30, .19, .59)) : pick(vec3(.855, .85, .985), vec3(.38, .25, .70));
    vec3 line = j < 2 ? mix(shade, ink, .16 + k * .16) : ink;
    c = inkCloud(c, d, lit, local, size, id, fill, shade, line, .0026 + k * .0012);
  }

  if (uReveal >= 1.) { o = vec4(c, 1.); return; }

  // The sky punches through the paper in a ragged ring.
  float open = uReveal * (length(vec2(wide, 1.)) * 1.12);
  vec2 v = p - uHit;
  float va = atan(v.y, v.x);
  float edge = open * (1. + .035 * sin(va * 9. + uTime * 9.) + .025 * sin(va * 17.)) - length(v);
  vec3 ring = mix(pick(vec3(1., .81, .19), vec3(.96, .62, .04)), ink, on(.012 - edge));
  c = mix(c, ring, on(.03 - edge) * step(uReveal, .999));
  c = mix(paper, c, on(edge) * step(.0001, uReveal));
  o = vec4(c, 1.);
}`;
