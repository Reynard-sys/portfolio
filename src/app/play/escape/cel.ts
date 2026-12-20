export type Pen = CanvasRenderingContext2D;
export const ink = "#09091a", paper = "#fffbe5", brass = "#ffd15b";
export const sat = (n: number) => Math.max(0, Math.min(1, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const paths = new Map<string, Path2D>();

// Cache only static linework. Joint and fabric curves change every frame.
export function cel(c: Pen, fill: string, d: string, width = 1.6, edge = ink) {
  let path = paths.get(d);
  if (!path) paths.set(d, path = new Path2D(d));
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (width) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(path);
  }
}

export function dot(c: Pen, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

export function joint(c: Pen, x: number, y: number, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
}

// A bent sleeve around the joint. Keep both ends on the rig,
// even when a strike stretches the wrist far beyond its resting length.
export function limb(c: Pen, x: number, y: number, endX: number, endY: number,
  length: number, bend: number, width: number, cloth: string) {
  const dx = endX - x, dy = endY - y;
  const span = Math.max(0.01, Math.hypot(dx, dy));
  const depth = bend * Math.sqrt(Math.max(0, length * length - span * span)) / (2 * span);
  const mx = x + dx / 2 - dy * depth, my = y + dy / 2 + dx * depth;
  function trace() {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(mix(x, mx, 0.65), mix(y, my, 0.65));
    c.quadraticCurveTo(mx, my, mix(mx, endX, 0.35), mix(my, endY, 0.35));
    c.lineTo(endX, endY);
  }
  trace();
  c.lineWidth = width + 3;
  c.strokeStyle = ink;
  c.stroke();
  c.lineWidth = width;
  c.strokeStyle = cloth;
  c.stroke();
  c.save();
  c.translate(0, width * 0.24);
  trace();
  c.lineWidth = width * 0.52;
  c.strokeStyle = "#13113554";
  c.stroke();
  c.restore();
}

export type Motion = { time: number; x: number; stride: number; gait: number; lean: number; lift: number; reach: number; angle: number; gripTime: number };
const poses = new WeakMap<object, Motion>();

// Advance by distance for footfalls, by simulation time for the torso.
// Repeated paints (including hitstop and resize) never advance a pose.
export function pose(actor: { x: number }, time: number, cycle: number, walking: boolean,
  lean: number, lift: number, reach: number, still: boolean) {
  let p = poses.get(actor);
  if (!p || time < p.time || time - p.time > 0.12) {
    p = { time, x: actor.x, stride: 0, gait: 0, lean, lift, reach, angle: 0, gripTime: -1 };
    poses.set(actor, p);
  }
  const dt = time - p.time;
  if (dt === 0) return p;
  const delta = Math.abs(actor.x - p.x);
  const ease = still ? 1 : 1 - Math.exp(-dt * 24);
  const moving = walking && !still && delta > 0.05 && delta < cycle;
  if (moving) p.stride += delta * Math.PI * 2 / cycle;
  p.gait = mix(p.gait, moving ? 1 : 0, ease);
  p.lean = mix(p.lean, lean, ease);
  p.lift = mix(p.lift, lift, ease);
  p.reach = mix(p.reach, reach, ease);
  p.x = actor.x;
  p.time = time;
  return p;
}

