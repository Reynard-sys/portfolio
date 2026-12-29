import type { Pen } from "../cel";
import { cel, path, poly, rnd, smooth, stamp, type Cel } from "./shotArt";
import type { Run } from "./run";
import { world, type Platform } from "./world";

// Damped pendulum & chain-reaction state kept outside Run; resets on every camera cut.
type Pend = { a: number; v: number; frame: number };
type Dip = { y: number; v: number };
type Span = {
  x: number;
  y1: number;
  y2: number;
  kind: "platform" | "ring" | "pinned";
  platKey?: string;
  side: -1 | 1;
  moving?: boolean;
};

const platKey = (p: Platform) =>
  `${Math.round(p.x)}:${Math.round(p.w)}:${p.motion ? Math.round(p.motion.base) : p.style === "lift" || p.kind === "lift" ? "lift" : Math.round(p.y)}`;

const spansByX = new Map<number, Span[]>();
const addSpan = (s: Span) => {
  const k = Math.round(s.x);
  const list = spansByX.get(k);
  if (list) list.push(s);
  else spansByX.set(k, [s]);
};

const hungPlatKeys = new Set<string>();
const hungPlatChains = new Map<string, { key: string; side: -1 | 1 }[]>();
const addPlatChain = (pk: string, chainKey: string, side: -1 | 1) => {
  hungPlatKeys.add(pk);
  const list = hungPlatChains.get(pk);
  if (list) list.push({ key: chainKey, side });
  else hungPlatChains.set(pk, [{ key: chainKey, side }]);
};

const ringSpanByKey = new Map<string, Span>();
const signXs = new Set<number>();

// Index static world chain supports once so fade segments and platform landings share state.
for (const s of world.supports) {
  if (s.kind !== "chain") continue;
  const plat = world.platforms.find(
    (p) => !p.motion && !p.motionX && Math.abs(s.y2 - (p.y + 4)) <= 6 && s.x >= p.x - 4 && s.x <= p.x + p.w + 4,
  );
  if (plat) {
    const pk = platKey(plat);
    const side: -1 | 1 = s.x < plat.x + plat.w / 2 ? -1 : 1;
    addSpan({ x: s.x, y1: s.y1, y2: s.y2, kind: "platform", platKey: pk, side });
    addPlatChain(pk, `P:${Math.round(s.x)}:${Math.round(s.y1)}`, side);
    continue;
  }
  const ring = world.hazards.find(
    (h) => h.type === "ring" && Math.abs(s.x - h.x) <= 2 && Math.abs(s.y2 - (h.y - 18)) <= 6,
  );
  if (ring) {
    const span: Span = { x: s.x, y1: s.y1, y2: s.y2, kind: "ring", side: 1 };
    addSpan(span);
    ringSpanByKey.set(`${Math.round(ring.x)}:${Math.round(ring.y)}`, span);
    continue;
  }
  addSpan({ x: s.x, y1: s.y1, y2: s.y2, kind: "pinned", side: 1 });
}

for (const p of world.platforms) {
  if (p.motion) {
    const pk = platKey(p);
    const top = p.motion.base - 240;
    for (const [cx, side] of [
      [p.x + 20, -1],
      [p.x + p.w - 20, 1],
    ] as const) {
      addSpan({ x: cx, y1: top, y2: p.motion.base + p.motion.range + 40, kind: "platform", platKey: pk, side, moving: true });
      addPlatChain(pk, `P:${Math.round(cx)}:${Math.round(top)}`, side);
    }
  } else if (p.style === "lift" || p.kind === "lift") {
    const pk = platKey(p);
    for (const [cx, side] of [
      [p.x + 44, -1],
      [p.x + p.w - 44, 1],
    ] as const) {
      addSpan({ x: cx, y1: -1e6, y2: 1e6, kind: "platform", platKey: pk, side, moving: true });
      addPlatChain(pk, `L:${Math.round(cx)}`, side);
    }
  }
}

for (const sg of world.signs) {
  signXs.add(Math.round(sg.x));
  addSpan({ x: sg.x, y1: sg.y - 380, y2: sg.y - 10, kind: "pinned", side: 1 });
}

const pendulums = new Map<string, Pend>();
const platDips = new Map<string, Dip>();

let epoch = 0;
let frameId = 0;
let lastRun: Run | null = null;
let lastTime = -1;
let lastFloor = -1;
let lastVeil = 0;
let lastCamX = 0;
let lastCamY = 0;
let lastHeroX = 0;
let lastHeroY = 0;

// Hero frame snapshot read by hanging elements drawn this frame.
let hx = 0;
let hy = 0;
let feetY = 0;
let vx = 0;
let vy = 0;
let dashing = false;
let striking = false;
let strikeStart = false;
let strikeDir = 1;
let strikeAim = 0;
let landed = false;
let landVy = 0;
let curT = 0;
let curDt = 1 / 60;
let curReduce = false;
let prevOn: Platform | undefined;
let prevVy = 0;
let prevSwing = 0;
let prevLandedAt = -1e9;

export function resetSway() {
  pendulums.clear();
  platDips.clear();
  prevOn = undefined;
  prevVy = 0;
  prevSwing = 0;
  prevLandedAt = -1e9;
  epoch++;
}

export function swayEpoch() {
  return epoch;
}

export function heroJustLanded() {
  return landed;
}

function checkTransformCut(c: Pen) {
  if (!c.getTransform) return;
  const m = c.getTransform();
  if (Math.abs(m.a) < 0.01 || Math.abs(m.d) < 0.01) return;
  const cx = -m.e / m.a;
  const cy = -m.f / m.d;
  if (lastRun && Math.hypot(cx - lastCamX, cy - lastCamY) > 220) {
    resetSway();
    lastCamX = cx;
    lastCamY = cy;
  }
}

/** Advance shared hero/platform state once per frame; returns the camera-cut epoch. */
export function stepSway(g: Run, t: number, elapsed: number, reduce: boolean) {
  const cut =
    g !== lastRun ||
    g.cameraCut ||
    g.time < lastTime ||
    g.zone.floor !== lastFloor ||
    (g.veil > 0.92 && lastVeil <= 0.92) ||
    Math.hypot(g.camX - lastCamX, g.camY - lastCamY) > 180 ||
    Math.hypot(g.x - lastHeroX, g.y - lastHeroY) > 180;

  if (cut) resetSway();

  lastRun = g;
  lastTime = g.time;
  lastFloor = g.zone.floor;
  lastVeil = g.veil;
  lastCamX = g.camX;
  lastCamY = g.camY;
  lastHeroX = g.x;
  lastHeroY = g.y;

  const dt = Math.min(0.05, Math.max(0, elapsed));
  curT = t;
  curDt = dt;
  curReduce = reduce;
  frameId++;

  hx = g.x;
  hy = g.y - 32;
  feetY = g.y;
  vx = g.vx;
  vy = g.vy;
  dashing = g.dash > 0;
  striking = g.swing > 0;
  strikeStart = g.swing > prevSwing + 0.02;
  strikeDir = g.strike || g.face || 1;
  strikeAim = g.aim;
  landed = !cut && ((g.landedAt !== prevLandedAt && g.landedAt > 0) || (g.onGround && prevVy > 150 && !prevOn && !!g.on));
  landVy = prevVy;

  if (reduce) {
    for (const p of pendulums.values()) p.a = p.v = 0;
    for (const d of platDips.values()) d.y = d.v = 0;
  } else {
    // Landing on or jumping off a chain-hung platform dips and shudders its chains.
    const onKey = g.on ? platKey(g.on) : undefined;
    const prevKey = prevOn ? platKey(prevOn) : undefined;
    if (!cut && onKey && hungPlatKeys.has(onKey)) {
      let dip = platDips.get(onKey);
      if (!dip) {
        dip = { y: 0, v: 0 };
        platDips.set(onKey, dip);
      }
      if (onKey !== prevKey || (g.landedAt !== prevLandedAt && g.landedAt > 0)) {
        const imp = Math.max(0.65, Math.min(1.25, (prevVy || 460) / 520));
        dip.v += 118 * imp;
        for (const ch of hungPlatChains.get(onKey) ?? []) {
          const pend = pendulums.get(ch.key) ?? { a: 0, v: 0, frame: frameId - 1 };
          pend.v += ch.side * 64 * imp;
          pendulums.set(ch.key, pend);
        }
      } else if (Math.abs(vx) > 90) {
        // Subtle lateral pull as the hero runs across a chain-hung deck.
        for (const ch of hungPlatChains.get(onKey) ?? []) {
          const pend = pendulums.get(ch.key);
          if (pend) pend.v += -vx * 0.025 * dt;
        }
      }
    } else if (!cut && prevKey && hungPlatKeys.has(prevKey) && !g.on && g.vy < -120) {
      const dip = platDips.get(prevKey);
      if (dip) dip.v -= 28;
    }

    // Step platform chain dip springs (peaks ~2.5-3 px, settles in ~0.4 s).
    const steps = dt > 0.02 ? 2 : 1;
    const sdt = dt / steps;
    for (const [k, d] of platDips) {
      for (let i = 0; i < steps; i++) {
        d.v += (-260 * d.y - 20 * d.v) * sdt;
        d.y += d.v * sdt;
      }
      if (d.y > 3.2) {
        d.y = 3.2;
        if (d.v > 0) d.v = 0;
      } else if (d.y < -1.4) {
        d.y = -1.4;
      }
      if (Math.abs(d.y) < 0.01 && Math.abs(d.v) < 0.05) platDips.delete(k);
    }

    // Prune pendulums that have not been drawn for a while.
    if ((frameId & 63) === 0 && pendulums.size > 48) {
      for (const [k, p] of pendulums) {
        if (frameId - p.frame > 180) pendulums.delete(k);
      }
    }
  }

  prevOn = g.on;
  prevVy = g.vy;
  prevSwing = g.swing;
  prevLandedAt = g.landedAt;
  return epoch;
}

/** Visual dip in px for a chain-hung platform (0 when at rest). */
export function platformDip(p: Platform) {
  return platDips.get(platKey(p))?.y ?? 0;
}

function stepPendulum(
  key: string,
  ax: number,
  ay: number,
  len: number,
  pinned: boolean,
  cap: number,
  heavy = 1,
) {
  let p = pendulums.get(key);
  if (!p) {
    p = { a: 0, v: 0, frame: frameId - 1 };
    pendulums.set(key, p);
  }
  if (p.frame === frameId) return p;
  p.frame = frameId;
  if (curReduce || curDt <= 0) {
    p.a = p.v = 0;
    return p;
  }

  const dt = curDt;
  const reachX = dashing ? 112 : 66;
  const dx = ax - hx;
  const inY = hy + 38 > ay - 18 && hy - 40 < ay + len + 52;

  // Run or dash past pushes the chain/lantern in the direction of motion.
  if (inY && Math.abs(dx) < reachX && Math.abs(vx) > 35) {
    const prox = 1 - Math.abs(dx) / reachX;
    const lev = pinned
      ? Math.sin(Math.max(0.12, Math.min(0.88, (hy - ay) / Math.max(40, len))) * Math.PI)
      : 0.32 + 0.68 * Math.max(0, Math.min(1, (hy - ay) / Math.max(40, len)));
    const mult = (dashing ? 2.5 : 1) * (pinned ? 0.42 : 0.0046) / heavy;
    p.v += vx * mult * prox * lev * dt * 60;
  }

  // Strike past delivers a crisp impulse even from a standstill.
  if (striking) {
    const up = strikeAim < 0 ? 110 : 54;
    const sInY = hy + 46 > ay - 24 && hy - up < ay + len + 56;
    if (sInY && dx * strikeDir > -26 && dx * strikeDir < 126) {
      const prox = 1 - Math.max(0, dx * strikeDir) / 136;
      const kick = (strikeStart ? 1 : 0.24 * dt * 60) * prox / heavy;
      p.v += strikeDir * (pinned ? 135 : 2.5) * kick;
    }
  }

  // Landing near a hanging chain/lantern shakes it outward.
  if (landed) {
    const dist = Math.hypot(dx, (ay + len) - feetY);
    if (dist < 210) {
      const imp = Math.max(0.35, Math.min(1.25, landVy / 680)) * (1 - dist / 210);
      const dir = Math.sign(dx) || (rnd(ax * 0.13 + ay * 0.07) > 0.5 ? 1 : -1);
      p.v += dir * (pinned ? 62 : 1.15) * imp / heavy;
    }
  }

  // Damped harmonic integration (2 substeps on slow frames for unconditional stability).
  const w0 = pinned ? 12.5 : Math.sqrt(620 / Math.max(55, len)) / Math.sqrt(heavy);
  const damp = pinned ? 6.2 : 2 * 0.18 * w0;
  const steps = dt > 0.022 ? 2 : 1;
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) {
    p.v += (-w0 * w0 * p.a - damp * p.v) * sdt;
    p.a += p.v * sdt;
  }

  if (p.a > cap) {
    p.a = cap;
    if (p.v > 0) p.v *= -0.25;
  } else if (p.a < -cap) {
    p.a = -cap;
    if (p.v < 0) p.v *= -0.25;
  }
  if (Math.abs(p.a) < 0.0004 && Math.abs(p.v) < 0.001) p.a = p.v = 0;
  return p;
}

// ---------------------------------------------------------------- forged cel links
let linkCels: { wide: [Cel | undefined, Cel | undefined]; edge: [Cel | undefined, Cel | undefined] } | null = null;

function ensureLinks() {
  if (linkCels) return linkCels;
  const ink = "#0c0916";
  const body = "#46425b";
  const shade = "#262336";
  const lit = "#847fa0";

  const makeWide = (v: number) =>
    cel(`chain-wide-${v}`, [-9, -12, 9, 12], (g) => {
      const w = v ? 0.5 : -0.4;
      const outer = path((p) =>
        smooth(p, [
          [-4.8 + w, -7.2],
          [0.2, -9.8],
          [4.9, -6.8],
          [5.1 - w, 0.2],
          [4.6, 7.1],
          [-0.2, 9.8],
          [-4.9, 6.9],
          [-5.2, -0.3],
        ]),
      );
      const inner = path((p) =>
        smooth(p, [
          [-1.9, -4.6],
          [0.1, -6.1],
          [2.0, -4.4],
          [2.1, 0.1],
          [1.9, 4.7],
          [-0.1, 6.1],
          [-2.0, 4.5],
          [-2.1, -0.1],
        ]),
      );
      // Outer dark ink silhouette with hollow center.
      g.fillStyle = ink;
      g.fill(outer);
      g.strokeStyle = ink;
      g.lineWidth = 2.4;
      g.stroke(outer);
      // Flat mid-iron body.
      g.fillStyle = body;
      g.fill(outer);
      // Lower-right shadow crescent clipped inside the outer ring.
      g.save();
      g.clip(outer);
      g.fillStyle = shade;
      g.fillRect(0.6, -10, 8, 22);
      g.fillRect(-7, 2.6, 15, 9);
      // Upper-left flat catch-light sliver.
      g.fillStyle = lit;
      g.fill(
        path((p) =>
          poly(p, [
            [-4.6, -5.8],
            [-1.4, -9.0],
            [1.4, -8.8],
            [-1.6, -6.6],
            [-3.2, -2.0],
            [-4.8, -1.8],
          ]),
        ),
      );
      g.restore();
      // Punch the center opening cleanly and ink the inner rim.
      g.save();
      g.globalCompositeOperation = "destination-out";
      g.fill(inner);
      g.restore();
      g.strokeStyle = ink;
      g.lineWidth = 1.5;
      g.stroke(inner);
    });

  const makeEdge = (v: number) =>
    cel(`chain-edge-${v}`, [-6, -10, 6, 10], (g) => {
      const bend = v ? 0.35 : -0.35;
      const bar = path((p) =>
        smooth(p, [
          [-2.3 + bend, -6.8],
          [0.1, -8.0],
          [2.3 + bend, -6.6],
          [2.4 - bend, 6.7],
          [-0.1, 8.0],
          [-2.3 - bend, 6.8],
        ]),
      );
      g.strokeStyle = ink;
      g.lineWidth = 2.6;
      g.stroke(bar);
      g.fillStyle = body;
      g.fill(bar);
      g.save();
      g.clip(bar);
      g.fillStyle = shade;
      g.fillRect(0.4, -9, 4, 18);
      g.fillStyle = lit;
      g.fillRect(-2.4, -7.2, 1.5, 9.5);
      g.restore();
    });

  linkCels = {
    wide: [makeWide(0), makeWide(1)],
    edge: [makeEdge(0), makeEdge(1)],
  };
  return linkCels;
}

const PITCH = 12;

export function drawCurveLinks(
  c: Pen,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  totalLen: number,
  alpha: number,
  uStart = 0,
  uEnd = 1,
  dip = 0,
  seed = 0,
) {
  if (totalLen <= 2) return;
  const links = ensureLinks();
  const count = Math.max(1, Math.round(totalLen / PITCH));
  const i0 = Math.max(0, uStart > 0 ? Math.floor(uStart * count) + 1 : 0);
  const i1 = Math.min(count, uEnd < 1 ? Math.floor(uEnd * count) : count);

  let minY = -Infinity;
  let maxY = Infinity;
  if (c.getTransform && c.canvas) {
    const m = c.getTransform();
    if (Math.abs(m.d) > 0.01) {
      minY = -m.f / m.d - 44;
      maxY = (-m.f + c.canvas.height) / m.d + 44;
    }
  }

  c.save();
  c.globalAlpha *= alpha;
  for (let i = i0; i <= i1; i++) {
    const u = i / count;
    const inv = 1 - u;
    const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y1 + (dip ? dip * Math.sin(u * Math.PI * 0.85) : 0);
    if (py < minY || py > maxY) continue;
    const tx = 2 * inv * (cx - x0) + 2 * u * (x1 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * u * (y1 - cy);
    const ang = Math.atan2(ty, tx) - Math.PI / 2;
    const v = ((i + seed) & 2) ? 1 : 0;
    const k = i & 1 ? links.edge[v] : links.wide[v];
    if (!k) continue;
    if (Math.abs(ang) < 0.003) {
      c.drawImage(k.el, px + k.x, py + k.y, k.w, k.h);
    } else {
      c.save();
      c.translate(px, py);
      c.rotate(ang);
      stamp(c, k);
      c.restore();
    }
  }
  c.restore();
}

export type HangPose = {
  endX: number;
  endY: number;
  cx: number;
  cy: number;
  bodyAngle: number;
};

/** Compute the curved chain and plumb-hanging endpoint pose for a lantern or cage. */
export function swayHang(
  c: Pen,
  anchorX: number,
  anchorY: number,
  len: number,
  t: number,
  reduce: boolean,
  heavy = 1,
): HangPose {
  checkTransformCut(c);
  const key = `H:${Math.round(anchorX)}:${Math.round(anchorY)}`;
  const p = stepPendulum(key, anchorX, anchorY, len, false, heavy > 1.2 ? 0.34 : 0.44, heavy);
  const seed = rnd(anchorX * 0.031 + anchorY * 0.017);
  const idle = reduce
    ? 0
    : (Math.sin(t * (0.95 / Math.sqrt(heavy)) + seed * 6.28) * 0.014 +
        Math.sin(t * 1.9 + seed * 13) * 0.004);
  const angle = reduce ? 0 : p.a + idle;
  const endX = anchorX + Math.sin(angle) * len;
  const endY = anchorY + Math.cos(angle) * len;
  // Control point lags behind velocity and sags downward so the chain bends in a natural curve.
  const lag = reduce ? 0 : Math.max(-len * 0.28, Math.min(len * 0.28, p.v * len * 0.085));
  const cx = anchorX + (endX - anchorX) * 0.36 - lag;
  const cy = anchorY + (endY - anchorY) * 0.6;
  // Lantern or cage hangs nearly plumb from its swivel hook at the chain end.
  const bodyAngle = reduce ? 0 : Math.max(-0.12, Math.min(0.12, angle * 0.18 - p.v * 0.02));
  return { endX, endY, cx, cy, bodyAngle };
}

/** Draw a curved hanging chain from its ceiling anchor to the computed HangPose endpoint. */
export function drawHangingChain(
  c: Pen,
  anchorX: number,
  anchorY: number,
  len: number,
  pose: HangPose,
  alpha = 0.85,
) {
  const seed = Math.abs(Math.round(anchorX * 0.17 + anchorY * 0.13));
  drawCurveLinks(c, anchorX, anchorY, pose.cx, pose.cy, pose.endX, pose.endY, len, alpha, 0, 1, 0, seed);
}

/** Keep a Clawline ring attached to the end of its hanging support chain. */
export function swayRing(c: Pen, rx: number, ry: number, t: number, reduce: boolean) {
  checkTransformCut(c);
  const span = ringSpanByKey.get(`${Math.round(rx)}:${Math.round(ry)}`);
  if (!span) return { dx: 0, dy: 0, bodyAngle: 0 };
  const len = Math.max(40, span.y2 - span.y1);
  const key = `R:${Math.round(span.x)}:${Math.round(span.y1)}`;
  // Clamp small so the visual ring always stays tightly over its grapple hitbox.
  const maxAng = Math.min(0.16, 11 / len);
  const p = stepPendulum(key, span.x, span.y1, len, false, maxAng, 1.1);
  const seed = rnd(span.x * 0.023 + span.y1 * 0.011);
  const idle = reduce ? 0 : Math.sin(t * 1.4 + seed * 6.28) * Math.min(0.014, 2.5 / len);
  const angle = reduce ? 0 : p.a + idle;
  return {
    dx: Math.sin(angle) * len,
    dy: (Math.cos(angle) - 1) * len,
    bodyAngle: reduce ? 0 : Math.max(-0.1, Math.min(0.1, angle * 0.3)),
  };
}

/** Draw any world-space iron chain with reactive curve bending and platform-landing dip. */
export function drawSwayChain(c: Pen, x: number, y: number, h: number, alpha = 0.9) {
  if (h <= 2) return;
  checkTransformCut(c);
  const seed = Math.abs(Math.round(x * 0.19 + y * 0.11));

  // Very short chains (such as arena gate shackles) stay taut and crisp.
  if (h <= 34) {
    drawCurveLinks(c, x, y, x, y + h * 0.5, x, y + h, h, alpha, 0, 1, 0, seed);
    return;
  }

  const list = spansByX.get(Math.round(x));
  const span = list?.find((s) => y >= s.y1 - 4 && y + h <= s.y2 + 4);

  if (span?.kind === "ring") {
    const total = Math.max(40, span.y2 - span.y1);
    const key = `R:${Math.round(span.x)}:${Math.round(span.y1)}`;
    const maxAng = Math.min(0.16, 11 / total);
    const p = stepPendulum(key, span.x, span.y1, total, false, maxAng, 1.1);
    const sd = rnd(span.x * 0.023 + span.y1 * 0.011);
    const idle = curReduce ? 0 : Math.sin(curT * 1.4 + sd * 6.28) * Math.min(0.014, 2.5 / total);
    const angle = curReduce ? 0 : p.a + idle;
    const endX = span.x + Math.sin(angle) * total;
    const endY = span.y1 + Math.cos(angle) * total;
    const lag = curReduce ? 0 : Math.max(-14, Math.min(14, p.v * total * 0.05));
    const cx = span.x + (endX - span.x) * 0.44 - lag;
    const cy = span.y1 + (endY - span.y1) * 0.56;
    const u0 = Math.max(0, (y - span.y1) / total);
    const u1 = Math.min(1, (y + h - span.y1) / total);
    drawCurveLinks(c, span.x, span.y1, cx, cy, endX, endY, total, alpha, u0, u1, 0, seed);
    return;
  }

  if (span?.kind === "platform") {
    const moving = !!span.moving;
    const isLift = span.y1 < -1e5;
    const y0 = moving ? y : span.y1;
    const y1 = moving ? y + h : span.y2;
    const total = Math.max(36, y1 - y0);
    const key = isLift ? `L:${Math.round(span.x)}` : `P:${Math.round(span.x)}:${Math.round(span.y1)}`;
    const p = stepPendulum(key, span.x, y0, total, true, 14, 1.15);
    const dip = span.platKey ? (platDips.get(span.platKey)?.y ?? 0) : 0;
    const bow = curReduce ? 0 : p.a + span.side * dip * 1.15;
    const u0 = moving ? 0 : Math.max(0, (y - span.y1) / total);
    const u1 = moving ? 1 : Math.min(1, (y + h - span.y1) / total);
    drawCurveLinks(c, span.x, y0, span.x + bow, (y0 + y1) * 0.5, span.x, y1, total, alpha, u0, u1, curReduce ? 0 : dip, seed);
    return;
  }

  if (span?.kind === "pinned" || signXs.has(Math.round(x))) {
    const y0 = span ? span.y1 : y;
    const y1 = span ? span.y2 : y + h;
    const total = Math.max(36, y1 - y0);
    const key = `N:${Math.round(x)}:${Math.round(y0)}`;
    const p = stepPendulum(key, x, y0, total, true, 16, 1);
    const sd = rnd(x * 0.019 + y0 * 0.013);
    const idle = curReduce ? 0 : Math.sin(curT * 0.85 + sd * 6.28) * 0.9;
    const bow = curReduce ? 0 : p.a + idle;
    const u0 = Math.max(0, (y - y0) / total);
    const u1 = Math.min(1, (y + h - y0) / total);
    drawCurveLinks(c, x, y0, x + bow, (y0 + y1) * 0.5, x, y1, total, alpha, u0, u1, 0, seed);
    return;
  }

  // Free-hanging standalone chain (e.g. broken seastone chains in Ace's cell).
  const key = `F:${Math.round(x)}:${Math.round(y)}`;
  const p = stepPendulum(key, x, y, h, false, 0.32, 1.2);
  const sd = rnd(x * 0.029 + y * 0.017);
  const idle = curReduce ? 0 : Math.sin(curT * 0.8 + sd * 6.28) * 0.012;
  const angle = curReduce ? 0 : p.a + idle;
  const endX = x + Math.sin(angle) * h;
  const endY = y + Math.cos(angle) * h;
  const lag = curReduce ? 0 : Math.max(-h * 0.18, Math.min(h * 0.18, p.v * h * 0.06));
  drawCurveLinks(c, x, y, x + (endX - x) * 0.42 - lag, y + (endY - y) * 0.56, endX, endY, h, alpha, 0, 1, 0, seed);
}
