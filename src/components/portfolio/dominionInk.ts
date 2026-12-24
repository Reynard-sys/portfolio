import { getCanvasDpr, isLowEndDevice } from "@/lib/perfProfile";

type Brush = CanvasRenderingContext2D;
type Knot = [distance: number, lift: number, halfWidth: number];

const ink = "#100719";
const red = "#ff0838";
const clamp = (n: number) => Math.max(0, Math.min(1, n));

function noise(seed: number) {
  const n = Math.sin(seed * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

// A bolt is a solid brush silhouette. Pinch the line at the bends and flare
// it between them. A stroke down the center would turn it into white lightning.
function ribbon(path: Path2D, knots: Knot[]) {
  path.moveTo(knots[0][0], knots[0][1]);
  for (const [x, y, w] of knots) path.lineTo(x, y - w);
  for (let i = knots.length - 1; i >= 0; i--) {
    const [x, y, w] = knots[i];
    path.lineTo(x, y + w);
  }
  path.closePath();
}

const glowScale = 0.25;
export function createGlow() {
  const buffer = document.createElement("canvas");
  buffer.width = Math.ceil(innerWidth * glowScale);
  buffer.height = Math.ceil(innerHeight * glowScale);
  return buffer.getContext("2d");
}

// Blur only the light on a small backing canvas. The final ink and its hot
// outline stay sharp at the display resolution, including at intersecting forks.
function bloom(ctx: Brush, glow: Brush, path: Path2D, weight: number, heat: number) {
  const { canvas } = glow;
  const { a, e, f } = ctx.getTransform();
  const scale = glowScale;
  glow.clearRect(0, 0, canvas.width, canvas.height);
  glow.save();
  glow.scale(scale, scale);
  glow.translate(e / a, f / a);
  glow.lineWidth = weight * (15 + heat * 16);
  glow.lineJoin = "round";
  const light = glow.createRadialGradient(0, 0, 0, 0, 0, Math.min(innerWidth, innerHeight) * 0.36);
  light.addColorStop(0, heat > 0.2 ? "#fff9cd" : "#ff5427");
  light.addColorStop(0.43, heat > 0.2 ? "#ff772e" : red);
  light.addColorStop(1, red);
  glow.strokeStyle = light;
  if (!isLowEndDevice()) {
    glow.filter = `blur(${Math.max(1, weight * 4.8)}px)`;
  }

  glow.stroke(path);
  glow.restore();
  ctx.save();
  ctx.globalAlpha = Math.min(0.88, weight * 2);
  ctx.drawImage(canvas, -e / a, -f / a, canvas.width / scale, canvas.height / scale);
  ctx.restore();
}

function paintInk(
  ctx: Brush,
  path: Path2D,
  weight: number,
  heat = 0,
  fill: string | CanvasGradient = ink,
  glow?: Brush | null,
) {
  if (weight <= 0) return;
  ctx.save();
  ctx.lineJoin = "round";
  if (glow) {
    bloom(ctx, glow, path, weight, heat);
  } else if (!isLowEndDevice()) {
    ctx.shadowColor = red;
    ctx.shadowBlur = 13 * weight;
  }
  ctx.strokeStyle = red;
  ctx.lineWidth = 4 * weight;
  ctx.stroke(path);
  if (heat > 0) {
    ctx.strokeStyle = "#ff9561";
    ctx.lineWidth = 6 * heat * weight;
    ctx.stroke(path);
    ctx.strokeStyle = "#fff4d8";
    ctx.lineWidth = 3.5 * heat * weight;
    ctx.stroke(path);
  }
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.restore();
}

// Distance along the recent pointer path, sideways kick, brush pressure.
// prettier-ignore
const lash: Knot[] = [
  [0,0,0],[.08,-.01,.55],[.22,-.045,1],[.31,-.04,.54],[.35,.018,.38],
  [.48,.055,.84],[.61,.053,.58],[.68,-.012,.26],[.81,-.04,.57],[1,.015,0],
];
// prettier-ignore
const echo: Knot[] = [
  [.17,.012,0],[.29,.09,.27],[.46,.113,.16],[.51,.154,.29],[.76,.18,0],
];

// The field sits behind cards. Keep just the last swipe on a small foreground
// canvas so following the pointer doesn't repaint the full Egghead scene.
export function createTrail(ctx: Brush) {
  const size = 480;
  const life = 175;
  const points: { x: number; y: number; time: number; distance: number }[] = [];
  const canvas = ctx.canvas;
  const clear = () => {
    if (points.length) ctx.clearRect(0, 0, size, size);
    points.length = 0;
  };
  const move = (x: number, y: number) => {
    const time = performance.now();
    const prev = points[points.length - 1];
    const step = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
    if (prev && time - prev.time < life && step < 1) return;
    if (prev && (time - prev.time >= life || step > size)) clear();
    points.push({ x, y, time, distance: points.length ? prev.distance + step : 0 });
  };
  const paint = (now: number) => {
    if (!points.length) return false;
    const head = points[points.length - 1];
    const age = Math.max(0, now - head.time) / life;
    if (age >= 1) {
      clear();
      return false;
    }
    const ratio = getCanvasDpr(1.5);
    if (canvas.width !== Math.round(size * ratio)) {
      canvas.width = canvas.height = Math.round(size * ratio);
      canvas.style.width = canvas.style.height = size + "px";
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    ctx.clearRect(0, 0, size, size);
    // Retain one sample outside the window to interpolate the retreating tip.
    while (points.length > 2 && (points[1].time <= now - life || head.distance - points[1].distance >= 200)) {
      points.shift();
    }
    if (points.length < 2) return false;
    const [a, b] = points;
    const cutoff = clamp((now - life - a.time) / Math.max(1, b.time - a.time));
    const length = Math.min(200, head.distance - a.distance - cutoff * (b.distance - a.distance));
    if (length < 5) return false;
    canvas.style.transform = `translate3d(${head.x - size / 2}px,${head.y - size / 2}px,0)`;
    const strength = Math.min(1, Math.sqrt(length / 145)) * (1 - age ** 2);
    const cel = Math.floor(now / 80);
    const side = cel % 2 ? 1 : -1;
    const path = new Path2D();
    // Bend the ink along the actual swipe, including turns between frames.
    for (const drawing of length > 62 ? [lash, echo] : [lash]) {
      let i = points.length - 1;
      const edge = drawing.map(([u, lift, w], j) => {
        const distance = head.distance - u * length;
        while (i > 1 && points[i - 1].distance > distance) i--;
        const end = points[i], start = points[i - 1];
        const span = end.distance - start.distance;
        const dx = (end.x - start.x) / span, dy = (end.y - start.y) / span;
        const along = distance - start.distance;
        const offset = side * length * lift * (0.75 + 0.5 * noise(cel + j));
        const x = size / 2 + start.x - head.x + dx * along - dy * offset;
        const y = size / 2 + start.y - head.y + dy * along + dx * offset;
        const r = w * strength * 5;
        return { x, y, nx: -dy * r, ny: dx * r };
      });
      path.moveTo(edge[0].x, edge[0].y);
      for (const p of edge) path.lineTo(p.x + p.nx, p.y + p.ny);
      for (const p of edge.reverse()) path.lineTo(p.x - p.nx, p.y - p.ny);
      path.closePath();
    }
    paintInk(ctx, path, strength, 0.42);
    return true;
  };
  return { move, paint, clear };
}

// Long runs separated by one or two abrupt changes of direction. Coordinates
// are fractions of the strike's length. The last column controls brush pressure.
// prettier-ignore
const strokes: Knot[][] = [
  [[0,0,0],[.13,-.015,.34],[.23,-.052,.47],[.32,-.052,.38],[.35,-.043,.48],
    [.55,.042,.72],[.61,.055,.61],[.78,.035,1.24],[1,-.026,0]],
  [[0,0,0],[.11,.035,.25],[.27,.046,.72],[.30,.041,.42],[.37,-.027,.54],
    [.48,-.029,.84],[.52,-.042,.6],[.69,-.114,1.27],[.87,-.103,.71],[1,-.06,0]],
  [[0,0,0],[.10,-.031,.4],[.18,-.03,.32],[.21,-.006,.54],[.24,.041,.38],
    [.28,.054,.54],[.52,.054,.99],[.57,.039,.6],[.8,-.073,1.3],[1,-.088,0]],
  [[0,0,0],[.16,.017,.29],[.22,.012,.52],[.26,-.041,.42],[.33,-.048,.77],
    [.38,-.057,.4],[.43,-.02,.56],[.44,.019,.5],[.49,.034,.31],[.63,.016,0]],
];

// Angle, reach, weight and drawing. Asymmetric spacing keeps the main forks
// distinct at the portrait, with a few much shorter, hooked return strokes.
// prettier-ignore
const strikes = [
  [-178,1.14,.94,0],[-164,.75,.53,3],[-149,1.19,1.35,1],[-122,.87,.69,2],
  [-101,.66,.46,3],[-82,1.05,1.26,0],[-62,.67,.56,1],[-32,1.1,.89,2],
  [-6,.84,.7,1],[12,.57,.52,3],[32,1.06,1.4,0],[62,.93,.68,1],
  [98,1.12,.97,2],[124,.69,.47,3],[145,1.14,1.12,0],[167,.61,.45,2],
];

function discharge(progress: number, reach: number, scale: number) {
  const path = new Path2D();
  const cel = Math.floor(progress * 14);
  for (const [degrees, length, mass, index] of strikes) {
    const id = degrees + cel * 43;
    const delay = index === 3 ? 0.07 : 0.018 * index;
    const attack = 1 - (1 - clamp((progress - delay) * 5)) ** 3;
    const decay = clamp((progress - 0.39 - 0.14 * noise(degrees)) / 0.47);
    if (!attack || decay === 1) continue;
    const angle = degrees + 5 * (noise(id) - 0.5) + 6 * decay;
    // The thickest strokes carry the second beat as the smaller ones snap off.
    if (decay > 0.45 + 0.44 * mass) continue;
    const span = reach * length * attack;
    const width = scale * mass * (1 - decay) ** 1.5 * (14 + 6 * noise(id + 1)) * Math.min(1, attack * 2);
    const gap =
      scale * ((5 + 95 * clamp((progress - 0.14) * 3) + 640 * decay ** 2) * (0.45 + noise(degrees)));
    const bolt = new Path2D();
    const knots: Knot[] = strokes[index].map(([x, y, w], i) => [
      x * span,
      (y + (i ? 0.031 * (noise(id + i) - 0.5) : 0)) * span,
      w * width * (0.73 + 0.54 * noise(i + id * 3)),
    ]);
    ribbon(bolt, knots);
    // A narrower current peels off at an elbow, then hooks back alongside it.
    if (index !== 3 && progress < 0.52 + 0.24 * noise(degrees)) {
      const [x, y] = knots[2 + (cel % 2)];
      const s = (index === 1 ? 1 : -1) * span;
      ribbon(bolt, [
        [x, y, 0],
        [x + 0.055 * span, y + 0.068 * s, width * 0.24],
        [x + 0.087 * span, y + 0.077 * s, width * 0.18],
        [x + 0.15 * span, y + 0.071 * s, width * 0.15],
        [x + 0.164 * span, y + 0.083 * s, width * 0.14],
        [x + 0.18 * span, y + 0.121 * s, width * 0.12],
        [x + 0.23 * span, y + 0.146 * s, 0],
      ]);
    }
    if (mass > 0.8) {
      const [x, y] = knots[5];
      ribbon(bolt, [
        [x, y, 0],
        [x + 0.038 * span, y - 0.033 * span, width * 0.18],
        [x + 0.13 * span, y - 0.059 * span, 0],
      ]);
      ribbon(bolt, [
        [x + 0.04 * span, y - 0.049 * span, 0],
        [x + 0.07 * span, y - 0.061 * span, width * 0.07],
        [x + 0.12 * span, y - 0.069 * span, 0],
      ]);
    }
    path.addPath(bolt, new DOMMatrix().rotate(angle).translate(gap, 0));
  }
  return path;
}

// Broken, wind-swept crescents expand along the ground plane.
function pressure(ctx: Brush, radius: number, force: number) {
  ctx.save();
  ctx.rotate(-0.08);
  ctx.scale(1, 0.48);
  ctx.fillStyle = "#fff8ec";
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    const r = radius * (0.88 + 0.13 * noise(i));
    const w = Math.min(r * 0.14, force * (22 + 39 * noise(i + 2)));
    ctx.beginPath();
    ctx.arc(0, 0, r, a, a + 0.56);
    for (let j = 22; j >= 0; j--) {
      const theta = a + 0.025 * j;
      const d = r - w * Math.sin(j * 0.14) * (0.2 + 0.86 * noise(j + i) ** 3);
      ctx.lineTo(Math.cos(theta) * d, Math.sin(theta) * d);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Return the shock front's distance so the cards react on the same frame. */
export function drawSurge(ctx: Brush, t: number, reach: number, card: boolean, glow?: Brush | null) {
  const scale = Math.min(1.35, Math.max(0.55, Math.min(innerWidth, innerHeight) / 800)) * (card ? 0.55 : 1);
  const charge = clamp(t / 0.16);
  const f = clamp((t - 0.16) / 0.84);
  const heat = 1 - clamp((f - 0.24) / 0.4);
  const energy = charge * (1 - clamp((f - 0.35) / 0.63)) ** 2;
  const radius = reach * (1 - (1 - clamp(f * 2.1)) ** 2);
  if (!card) {
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    light.addColorStop(0, f ? "#fff5b8" : "#ff1e32");
    light.addColorStop(0.09, f ? "#ff7932" : "#a30b24");
    light.addColorStop(0.26, "#d40720");
    light.addColorStop(0.56, "#420413");
    light.addColorStop(1, "#100612");
    ctx.globalAlpha = energy * (f ? 0.86 : 0.55);
    ctx.fillStyle = light;
    ctx.fillRect(-reach, -reach, 2 * reach, 2 * reach);
    ctx.globalAlpha = 1;
  }
  if (!f) {
    const glint = new Path2D();
    const r = (220 - 150 * charge) * scale;
    ribbon(glint, [
      [-r, 0, 0],
      [-12, 0, 2],
      [0, 0, 6 * charge],
      [12, 0, 2],
      [r, 0, 0],
    ]);
    paintInk(ctx, glint, charge, 1, "#fff6de");
    return 0;
  }
  if (f < 0.44) pressure(ctx, radius, scale * (1 - f / 0.44));
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * (200 + 470 * heat));
  core.addColorStop(0, heat ? "#ff6740" : ink);
  core.addColorStop(0.35, heat ? "#9b1027" : ink);
  core.addColorStop(1, ink);
  paintInk(ctx, discharge(f, reach, scale), scale * (1 - clamp((f - 0.52) / 0.47)), heat, core, glow);
  return radius;
}
