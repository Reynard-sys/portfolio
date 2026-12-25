import { DAWN_FRAG } from "./celSky";
import { createGlStage } from "./glStage";
import { burst, drumRing, forkBolt, INK, loadHands, random, rubberArm, seedInk, strike, type Bolt } from "./ink";
import { animateLayer } from "./pageSnapshot";
import { beat, clamp, lerp, outBack, outCubic, smooth, spring } from "./timing";
import type { Cinema, CinemaLayers } from "./themeCinema";
import { getCanvasDpr, isLowEndDevice } from "@/lib/perfProfile";

const GRAB = 270; // four fists close on the page
const SNAP = 790; // it is crushed and gone
const CUT = 850;
const DAWN = 910;
const CLOSE = 1430; // clouds swallow the sky
const OPEN = 1560; // and part on the new page
const END = 2120;

/** How the grabbed page is deformed, as one function so the arms never lose the corners. */
function rubber(t: number) {
  const k = beat(t, GRAB, SNAP);
  const tug = Math.sin(beat(k, 0, 0.2) * Math.PI);
  const crush = smooth(k, 0.13, 0.55);
  const strain = smooth(k, 0.55, 0.8);
  const gone = beat(k, 0.86, 1) ** 2;
  const wobble = Math.sin(k * 34) * Math.exp(-k * 2.2) * 0.075 * beat(k, 0.08, 0.3);
  const base = lerp(1 + tug * 0.03, 0.52, crush);
  return {
    sx: base * (1 + wobble + strain * 0.62) * (1 - gone),
    sy: base * (1 - wobble - strain * 0.3) * (1 - gone * 0.98),
    angle: (Math.sin(k * 15) * 7 * crush * (1 - strain) - strain * 5) * (Math.PI / 180),
    pinch: 0.03 * tug + 0.17 * crush + strain * 0.08,
    ripple: Math.exp(-k * 2) * crush * 0.05,
    phase: k * 24,
  };
}

const SIDE = 9;
/** The page outline in units of half its size, starting top-left and going clockwise. */
function outline(shape: ReturnType<typeof rubber>) {
  const points: [number, number][] = [];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < SIDE; i++) {
      const u = i / SIDE;
      const inset =
        1 - shape.pinch * Math.sin(u * Math.PI) ** 0.85 * 2 - shape.ripple * Math.sin(u * Math.PI * 3 + shape.phase + side) * Math.sin(u * Math.PI) * 2;
      const along = u * 2 - 1;
      points.push(
        side === 0 ? [along, -inset] : side === 1 ? [inset, along] : side === 2 ? [-along, inset] : [-inset, -along]
      );
    }
  }
  return points;
}

export function rehearseDawn() {
  loadHands();
  const stage = createGlStage(document.createElement("canvas"), { frag: DAWN_FRAG });
  stage?.resize(32, 32);
  stage?.draw({});
  stage?.destroy();
}

export function createDawn(layers: CinemaLayers): Cinema | null {
  const pen = layers.ink.getContext("2d");
  const { moon, nika, letters } = layers;
  const stage = createGlStage(layers.stage, { frag: DAWN_FRAG });
  if (!pen || !stage || !moon || !nika) return null;
  loadHands();
  const low = isLowEndDevice();
  let w = 0;
  let h = 0;
  const resize = (nw: number, nh: number) => {
    w = nw;
    h = nh;
    const ratio = getCanvasDpr(1.5);
    layers.ink.width = Math.round(w * ratio);
    layers.ink.height = Math.round(h * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    stage.resize(w, h);
  };
  resize(window.innerWidth, window.innerHeight);

  let bolts: Bolt[][] = [];
  let boltStep = -1;
  let held = -1;
  /** Fresh lightning on threes; between redraws it burns from the root outward. */
  const storm = (t: number, count: number, make: (i: number) => Bolt[]) => {
    const step = Math.floor(t / 92);
    if (step !== boltStep) {
      boltStep = step;
      seedInk(step * 37 + 11);
      bolts = Array.from({ length: low ? Math.ceil(count * 0.6) : count }, (_, i) => make(i));
    }
    const k = (t % 92) / 92;
    for (const bolt of bolts) strike(pen, bolt, k < 0.5 ? 0 : (k - 0.5) * 1.5, Math.min(1, 0.45 + k * 1.6));
  };

  return {
    grabAt: GRAB,
    stateAt: CUT,
    commitAt: SNAP + 20,
    end: END,
    namesOld: false,
    backdrop: "#7dd3fc",
    resize,
    onSnapshot(pieces) {
      const crush = SNAP - GRAB;
      const steps = 30;
      const frames: Keyframe[] = [];
      for (let i = 0; i <= steps; i++) {
        const shape = rubber(GRAB + (crush * i) / steps);
        const clip = outline(shape)
          .map(([x, y]) => `${(50 + x * 50).toFixed(2)}% ${(50 + y * 50).toFixed(2)}%`)
          .join(",");
        frames.push({
          offset: i / steps,
          transform: `rotate(${shape.angle.toFixed(4)}rad) scale(${shape.sx.toFixed(4)},${shape.sy.toFixed(4)})`,
          clipPath: `polygon(${clip})`,
        });
      }
      animateLayer("old(root)", frames, { duration: crush, easing: "linear" });
      animateLayer("old(root)", { visibility: ["visible", "hidden"] }, { duration: 1, delay: crush });
      // The sky is behind the page until the page is gone, then in front of the new one.
      animateLayer("group(theme-stage)", { zIndex: ["-1", "-1"] }, { duration: crush, fill: "backwards" });
      animateLayer("new(root)", { opacity: [0, 0] }, { duration: CLOSE - GRAB, fill: "backwards" });

      const reach = Math.hypot(w, h) / 2;
      const bounce = (from: number, ring: number) =>
        Array.from({ length: 19 }, (_, i) => {
          const k = i / 18;
          const s = lerp(from, 1, spring(k * 1.75, ring, 4.6));
          const q = 1 + (s - 1) * -0.45;
          return { offset: k, transform: `scale(${(i === 18 ? 1 : s).toFixed(4)},${(i === 18 ? 1 : s * q).toFixed(4)})` };
        });
      animateLayer("new(root)", bounce(1.09, 7), { duration: END - OPEN, delay: OPEN - GRAB, fill: "both" });
      pieces.forEach((piece) => {
        const far = Math.hypot(piece.x, piece.y) / reach;
        animateLayer(`new(${piece.name})`, { opacity: [0, 0] }, { duration: OPEN - GRAB + far * 90, fill: "backwards" });
        animateLayer(`new(${piece.name})`, bounce(0.35, 8.5), {
          duration: END - OPEN - 150,
          delay: OPEN - GRAB + far * 130,
          fill: "both",
        });
      });
    },
    frame(t, dt, snapped) {
      stage.pace(dt);
      const cx = w / 2;
      const cy = h / 2;
      const small = Math.min(w, h);
      const corner = Math.hypot(w, h) / small;
      const behind = snapped || t >= SNAP;
      layers.stage.style.visibility = behind ? "visible" : "hidden";
      if (behind) {
        const breathe = corner * 0.66 + 0.1 * Math.exp(-Math.max(0, t - DAWN) / 90) * (t > DAWN ? 1 : 0);
        const ring =
          t < CLOSE - 90
            ? lerp(corner * 1.5, breathe, outCubic(beat(t, GRAB, SNAP)))
            : t < OPEN
              ? lerp(corner * 0.66, -0.36, smooth(t, CLOSE - 90, OPEN))
              : lerp(-0.36, corner * 1.28, beat(t, OPEN, END - 60) ** 1.35);
        stage.draw({
          uTime: t / 1000,
          uRing: ring,
          uOpen: t >= OPEN ? 1 : 0,
          uBurst: Math.exp(-Math.max(0, t - DAWN) / 160),
          uTurn: t / 9000,
        });
      }

      const cutting = t >= SNAP && t < DAWN;
      const cut = cutting ? (t < CUT ? 1 : 2) : 0;
      if (!cut || cut !== held) pen.clearRect(0, 0, w, h);
      const drums = [DAWN, DAWN + 190, DAWN + 300];
      if (cut && cut !== held) {
        seedInk(cut * 19);
        pen.fillStyle = cut === 1 ? "#fffef9" : "#0b0716";
        pen.fillRect(0, 0, w, h);
        burst(pen, w, h, low ? 34 : 56, small * 0.26, cut === 1 ? "#0b0716" : "#ffffff", cut === 1 ? 1.25 : 0.8);
        burst(pen, w, h, 9, small * 0.3, cut === 1 ? "#2f7bff" : "#38bdf8", 1);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + random();
          strike(pen, forkBolt(cx + Math.cos(a) * small * 0.2, cy + Math.sin(a) * small * 0.2, cx + Math.cos(a) * small * 1.3, cy + Math.sin(a) * small * 1.3, 15, 3));
        }
      }
      held = cut;

      if (t < SNAP) {
        const shape = snapped ? rubber(t) : { ...rubber(GRAB), pinch: 0, ripple: 0 };
        const cos = Math.cos(shape.angle);
        const sin = Math.sin(shape.angle);
        const place = (x: number, y: number): [number, number] => {
          const px = x * shape.sx * cx;
          const py = y * shape.sy * cy;
          return [cx + px * cos - py * sin, cy + px * sin + py * cos];
        };
        if (snapped && shape.sx > 0.02) {
          pen.beginPath();
          outline(shape).forEach(([x, y]) => pen.lineTo(...place(x, y)));
          pen.closePath();
          pen.lineJoin = "round";
          for (const [color, width] of [
            [INK, 13],
            ["#38bdf8", 6],
            ["#ffffff", 2],
          ] as const) {
            pen.strokeStyle = color;
            pen.lineWidth = width;
            pen.stroke();
          }
          storm(t, 5, (i) => {
            const a = ((i + random() * 0.8) / 5) * Math.PI * 2;
            const far = Math.max(cx, cy) * 1.5;
            const [bx, by] = place(Math.cos(a) * 0.95, Math.sin(a) * 0.95);
            return forkBolt(cx + Math.cos(a) * far, cy + Math.sin(a) * far, bx, by, 9 + random() * 11, 3);
          });
        }
        const reach = outBack(beat(t, 20, 215), 1.1);
        const thick = clamp(small * 0.05, 20, 46);
        const gripped = t > 222;
        for (let i = 0; i < 4; i++) {
          const x = i % 2 ? 1 : -1;
          const y = i < 2 ? -1 : 1;
          const [gx, gy] = place(x * (gripped ? 0.985 : 0.94), y * (gripped ? 0.975 : 0.92));
          const calm = snapped ? 1 - beat(t, GRAB, GRAB + 130) * 0.55 : 1;
          const size = clamp(small * 0.27, 92, 250) * (snapped ? lerp(1, 0.68, smooth(t, GRAB + 60, SNAP - 160)) : 1);
          // The knuckles sit on the corner, so the wrist stops short of it.
          const span = Math.hypot(gx - cx, gy - cy) || 1;
          const hold = Math.max(0.12, 1 - (size * 1.12) / span) * reach;
          rubberArm(pen, cx, cy, lerp(cx, gx, hold), lerp(cy, gy, hold), {
            thick: thick * (1 - 0.22 * Math.sin(reach * Math.PI * 0.5)),
            wave: small * 0.055 * (1.25 - Math.min(1, reach) * 0.55) * calm * (i % 2 ? 1 : -1),
            phase: t * 0.036 + i * 1.9,
            grip: gripped ? "fist" : "open",
            size,
          });
          // Contact flash as each fist closes.
          const clap = beat(t, 222, 330);
          if (clap > 0 && clap < 1) {
            pen.beginPath();
            for (let j = 0; j < 7; j++) {
              const a = (j / 7) * Math.PI * 2 + i;
              const from = small * (0.09 + clap * 0.05);
              const to = from + small * 0.07 * (1 - clap);
              pen.moveTo(gx + Math.cos(a) * from, gy + Math.sin(a) * from);
              pen.lineTo(gx + Math.cos(a) * to, gy + Math.sin(a) * to);
            }
            pen.lineCap = "round";
            pen.strokeStyle = INK;
            pen.lineWidth = 11 * (1 - clap);
            pen.stroke();
            pen.strokeStyle = "#fbbf24";
            pen.lineWidth = 5.5 * (1 - clap);
            pen.stroke();
          }
        }
      } else if (!cut) {
        // Drums of Liberation: every beat rings out across the sky.
        drums.forEach((at, i) => {
          const k = beat(t, at, at + 420);
          if (k > 0 && k < 1)
            drumRing(pen, cx, cy, small * (0.34 + outCubic(k) * 0.72), (1 - k) * 24 * (1 - beat(t, CLOSE - 80, CLOSE - 10)), ["#38bdf8", "#6d28d9", "#fbbf24"][i], t * 0.012 + i * 2);
        });
        if (t < CLOSE)
          storm(t, 6, (i) => {
            const a = ((i + random() * 0.7) / 6) * Math.PI * 2;
            const from = small * 0.35;
            const to = small * (0.85 + random() * 0.55);
            return forkBolt(cx + Math.cos(a) * from, cy + Math.sin(a) * from, cx + Math.cos(a) * to, cy + Math.sin(a) * to, 8 + random() * 11, 3);
          });
        else if (t > OPEN && t < END - 170) {
          const gap = small * 0.5 * lerp(-0.36, corner * 1.28, beat(t, OPEN, END - 60) ** 1.35);
          if (gap > 0)
            storm(t, 5, (i) => {
              const a = ((i + random()) / 5) * Math.PI * 2;
              const spread = 0.3 + random() * 0.35;
              const r1 = gap + small * 0.05;
              return forkBolt(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a + spread) * r1 * 1.18, cy + Math.sin(a + spread) * r1 * 1.18, 7 + random() * 8, 2);
            });
        }
      }

      // The moon rises behind the fists, swells on the crush and ducks into the clouds.
      let pulse = 0;
      for (const at of drums) if (t >= at) pulse += Math.exp(-(t - at) / 75);
      const rise = spring(beat(t, 0, 300) * 1.5, 6.5, 4.6);
      const leave = beat(t, CLOSE - 70, CLOSE + 70);
      const size =
        cut === 1 ? 1.34 : cut === 2 ? 1.16 : (t < SNAP ? lerp(0.5, 0.42, smooth(t, GRAB, SNAP - 120)) * rise : 1 + pulse * 0.085) * (1 - leave * leave * (1.7 * leave - 0.7));
      moon.style.transform = `translate3d(0,${(leave ** 2 * small * -0.1).toFixed(1)}px,0) scale(${Math.max(0, size).toFixed(4)})`;
      const jump = outBack(beat(t, 130, 330), 2.2);
      const squash = pulse * 0.12 - Math.sin(beat(t, 130, 330) * Math.PI) * 0.12;
      nika.style.transform =
        t < 130
          ? "scale(0)"
          : `translate3d(0,${((1 - jump) * 46 - pulse * 3.5).toFixed(2)}%,0) rotate(${(cutting ? -5 : Math.sin(t / 95) * 2.4 * (t > DAWN ? 1 : 0)).toFixed(2)}deg) scale(${(1 + squash).toFixed(3)},${(1 - squash).toFixed(3)})`;

      const shout = DAWN - 40;
      const visible = t >= shout && t < CLOSE + 60;
      layers.word.style.visibility = visible ? "visible" : "hidden";
      if (visible) {
        const out = beat(t, CLOSE - 90, CLOSE + 40) ** 2;
        for (let i = 0; i < letters.length; i++) {
          const k = spring((t - shout - i * 12) / 200, 7.5, 4.6);
          // Laughing: the word bounces with the drums.
          const laugh = Math.sin(t / 47 - i * 0.62) * 5.5 * (1 - out);
          letters[i].style.transform = `translate3d(0,${(laugh + out * -70 + (1 - Math.min(1, k)) * 60).toFixed(1)}px,0) rotate(${(Math.sin(i * 2.4 + Math.floor(t / 84)) * 4).toFixed(1)}deg) scale(${Math.max(0, k * (1 - out)).toFixed(3)})`;
        }
      }
      const kick = t < SNAP ? (t > 222 && t < 300 ? 5 : 0) : Math.exp(-(t - SNAP) / 90) * 13;
      layers.host.style.transform = kick > 0.4 ? `translate3d(${(Math.sin(t * 0.9) * kick).toFixed(1)}px,${(Math.cos(t * 1.3) * kick).toFixed(1)}px,0)` : "";
    },
    destroy: stage.destroy,
  };
}
