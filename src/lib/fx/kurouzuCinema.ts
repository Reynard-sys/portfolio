import { createGlStage } from "./glStage";
import { buildShards, KUROUZU_FRAG, KUROUZU_VERT, SHARD_ATTRIBUTES } from "./kurouzu";
import { burst, seedInk } from "./ink";
import { animateLayer, type Piece } from "./pageSnapshot";
import { beat, clamp, lerp, outCubic, smooth, spring } from "./timing";
import type { Cinema, CinemaLayers } from "./themeCinema";

/** Milliseconds on the shared clock. */
const GRAB = 230; // the page is caught and comes loose
const SEALED = 850;
const CRACK = 1040;
const BREAK = 1190;
const END = 1860;

const LEAN = 50; // cards start straining toward the hole while it opens

/** Each card strains on its spot, then is dragged round the drain, stretched along the pull, and swallowed. */
function swallow(piece: Piece, reach: number, index: number) {
  const steps = 28;
  const rho = Math.hypot(piece.x, piece.y);
  const theta = Math.atan2(piece.y, piece.x);
  const far = clamp(rho / reach);
  const lead = GRAB - LEAN + far * 55 + (index % 4) * 12;
  const flight = 500 + far * 60;
  const lean = index % 2 ? 1 : 0.6;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const at = (i / steps) * (lead + flight);
    const strain = Math.min(1, at / lead) ** 2;
    const k = Math.max(0, at - lead) / flight;
    const pull = 0.045 * strain + 0.955 * k ** 1.65;
    const orbit = pull * 2.1 + k ** 5 * 2.6;
    const radius = rho * (1 - pull) * (1 + Math.sin(k * Math.PI) * 0.1);
    const angle = theta + orbit;
    const size = Math.max(0, 1 - k ** 1.7) * (1 + 0.05 * Math.sin(Math.min(1, k * 5) * Math.PI));
    const stretch = 1 + Math.sin(k * Math.PI) * 0.62;
    const toward = (angle * 180) / Math.PI;
    const own = (orbit * 0.62 * lean * 180) / Math.PI + (Math.sin(k * 9) * 3 + Math.sin(i * 2.3) * 0.7 * strain) * (1 - k);
    frames.push({
      offset: i / steps,
      transform:
        `translate(${(Math.cos(angle) * radius - piece.x).toFixed(1)}px,${(Math.sin(angle) * radius - piece.y).toFixed(1)}px) ` +
        `rotate(${toward.toFixed(2)}deg) scale(${(size * stretch).toFixed(4)},${(size / stretch).toFixed(4)}) ` +
        `rotate(${(own - toward).toFixed(2)}deg)`,
    });
  }
  return animateLayer(`old(${piece.name})`, frames, { duration: lead + flight, delay: LEAN - GRAB, easing: "linear" });
}

const program = (reach: number) => ({
  vert: KUROUZU_VERT,
  frag: KUROUZU_FRAG,
  mesh: { data: buildShards(reach), attributes: SHARD_ATTRIBUTES },
});

export function rehearseKurouzu() {
  const stage = createGlStage(document.createElement("canvas"), program(2));
  stage?.resize(32, 32);
  stage?.draw({ uReach: 1, uCrack: -1 });
  stage?.destroy();
}

export function createKurouzu(layers: CinemaLayers): Cinema | null {
  let w = window.innerWidth;
  let h = window.innerHeight;
  const reachOf = () => Math.hypot(w, h) / Math.min(w, h);
  const stage = createGlStage(layers.stage, program(reachOf()));
  if (!stage) return null;
  stage.resize(w, h);
  layers.stage.style.visibility = "visible";

  const pen = layers.ink.getContext("2d");
  let inked = false;
  /**
   * The cards fly over the smoke but into the hole, so its mouth is drawn a second time
   * above them. Same blades and spiral as the shader, or the two would slide apart.
   */
  const mouth = (t: number, core: number) => {
    if (!pen) return;
    const unit = Math.min(w, h) / 2;
    const at = (angle: number, radius: number) =>
      pen.lineTo(w / 2 + Math.cos(angle) * radius * unit, h / 2 + Math.sin(angle) * radius * unit);
    pen.lineJoin = "round";
    pen.strokeStyle = "#a855f7";
    // Smoke arms reach over the cards at the grab, then are drawn back in.
    const arm = lerp(0.66, core, smooth(t, GRAB, GRAB + 330));
    if (arm > core * 1.15) {
      pen.beginPath();
      for (let i = 0; i < 6; i++) {
        const root = (i / 6) * Math.PI * 2 + spin;
        for (let j = 0; j <= 16; j++) {
          const k = j <= 8 ? j / 8 : (16 - j) / 8;
          const radius = lerp(core * 0.7, arm * (i % 2 ? 0.86 : 1), k);
          const wide = 0.34 * (1 - k) ** 0.8 * (j <= 8 ? -1 : 1);
          const angle = root + Math.log(radius + 0.02) * 1.55 + wide;
          if (j) at(angle, radius);
          else pen.moveTo(w / 2 + Math.cos(angle) * radius * unit, h / 2 + Math.sin(angle) * radius * unit);
        }
        pen.closePath();
      }
      pen.fillStyle = "#1c0d38";
      pen.fill();
      pen.lineWidth = 1.5;
      pen.stroke();
    }
    pen.beginPath();
    for (let i = 0; i < 96; i++) {
      const angle = (i / 96) * Math.PI * 2;
      const turns = ((angle - spin * 1.9) / (Math.PI * 2)) * 6;
      at(angle, core * (0.86 + 0.42 * (turns - Math.floor(turns)) ** 2.2));
    }
    pen.closePath();
    pen.fillStyle = "#04030a";
    pen.fill();
    pen.lineWidth = 2;
    pen.stroke();
  };
  /** Speed lines rush outward as the page comes loose. */
  const hit = (t: number, core: number) => {
    const on = t >= GRAB - 34 && t < SEALED;
    if (!pen || (!on && !inked)) return;
    if (on !== inked) {
      layers.ink.width = on ? w : 1;
      layers.ink.height = on ? h : 1;
    }
    inked = on;
    if (!on) return;
    pen.clearRect(0, 0, w, h);
    if (t >= GRAB - 12) mouth(t, core);
    const k = beat(t, GRAB - 34, GRAB + 116);
    if (k >= 1) return;
    const small = Math.min(w, h);
    const out = small * (0.18 + outCubic(k) * 0.55);
    seedInk(5);
    burst(pen, w, h, 38, out, "#08050e", 1.5 * (1 - k));
    burst(pen, w, h, 12, out + small * 0.08, "#a855f7", 0.95 * (1 - k));
    burst(pen, w, h, 4, out + small * 0.14, "#f59e0b", 0.65 * (1 - k));
  };

  const letters = layers.letters;
  let spin = 0;

  return {
    grabAt: GRAB,
    stateAt: SEALED + 70,
    commitAt: SEALED + 40,
    end: END,
    namesOld: true,
    backdrop: "#08050e",
    resize(nw, nh) {
      w = nw;
      h = nh;
      stage.resize(w, h);
    },
    onSnapshot(pieces) {
      const reach = Math.hypot(w, h) / 2;
      const span = SEALED - GRAB;
      pieces.forEach((piece, i) => {
        swallow(piece, reach, i);
        // The hole opens over them; once loose they fly over the smoke, until the mouth covers the last.
        animateLayer(`group(${piece.name})`, { zIndex: ["3", "3"] }, { duration: span, fill: "forwards" });
        animateLayer(`new(${piece.name})`, { opacity: [0, 0] }, { duration: span });
      });
      // What is left of the page goes down the drain behind its own cards.
      animateLayer(
        "old(root)",
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => ({
          offset: k,
          transform: `rotate(${(k ** 2 * 96).toFixed(1)}deg) scale(${(1 - k ** 1.65 * 0.94).toFixed(3)})`,
          clipPath: `circle(${lerp(76, 44, smooth(k, 0, 0.6)).toFixed(1)}%)`,
        })),
        { duration: span, easing: "linear" }
      );
      animateLayer("old(root)", { visibility: ["visible", "hidden"] }, { duration: 1, delay: span });
      // The night page waits behind the glass, then takes the shock of it breaking.
      const settle: Keyframe[] = [];
      for (let i = 0; i <= 14; i++) {
        const k = i / 14;
        const ring = Math.exp(-5.5 * k) * Math.cos(k * 17);
        settle.push({
          offset: k,
          transform: `translate(${(ring * 5 * Math.sin(k * 61)).toFixed(2)}px,${(ring * 9).toFixed(2)}px) scale(${(1 + 0.055 * Math.exp(-5 * k) * (1 - k)).toFixed(4)})`,
        });
      }
      animateLayer("new(root)", { opacity: [0, 0] }, { duration: SEALED - GRAB, fill: "backwards" });
      animateLayer("new(root)", settle, { duration: END - BREAK, delay: BREAK - GRAB, easing: "linear" });
    },
    frame(t, dt) {
      stage.pace(dt);
      const s = dt / 1000;
      const speed = lerp(3.4, 12.5, smooth(t, 0, 780)) * (1 - 0.86 * smooth(t, SEALED, CRACK));
      spin += speed * s * (t >= BREAK ? 0 : 1);
      const pop = spring(beat(t, 0, 320) * 1.6, 7, 4.2);
      const gulp = smooth(t, GRAB, SEALED);
      const beatBack = Math.exp(-((t - SEALED) ** 2) / 5200);
      const core = 0.135 * pop + 0.1 * gulp + 0.09 * beatBack;
      hit(t, core);
      stage.draw({
        uTime: t / 1000,
        uSpin: spin,
        uReach: 0.1 + outCubic(beat(t, 10, GRAB)) * 0.72 + smooth(t, GRAB, 640) * reachOf() * 1.5,
        uEat: smooth(t, GRAB - 20, SEALED) ** 1.25,
        uCore: core,
        uCrack: t < CRACK ? -1 : outCubic(beat(t, CRACK, BREAK + 10)) * (reachOf() + 0.7),
        uBreak: Math.max(0, t - BREAK) / 1000,
        uGlint: Math.exp(-((t - BREAK) ** 2) / 1600),
      });

      const slam = SEALED - 70;
      const visible = t >= slam && t < BREAK + 260;
      layers.word.style.visibility = visible ? "visible" : "hidden";
      if (visible) {
        const leave = beat(t, BREAK, BREAK + 250);
        for (let i = 0; i < letters.length; i++) {
          const k = beat(t, slam + i * 11, slam + 130 + i * 11);
          const land = spring((t - slam - 90 - i * 11) / 150, 6, 4.5);
          const side = (i / (letters.length - 1)) * 2 - 1;
          // Held on twos, like a shaking cel.
          const hold = Math.floor(t / 42) + i * 3;
          const shake = k === 1 && !leave ? 1.5 + 2.5 * smooth(t, CRACK, BREAK) : 0;
          const size = (k < 1 ? lerp(2.1, 0.86, k ** 1.4) : lerp(0.86, 1, land)) * (1 - leave ** 2);
          letters[i].style.transform =
            `translate3d(${(side * leave * 150 + Math.sin(hold * 12.9) * shake).toFixed(1)}px,` +
            `${((1 - side * side) * -14 + (leave * (i % 2 ? -110 : 120)) + Math.cos(hold * 7.7) * shake).toFixed(1)}px,0) ` +
            `rotate(${(side * 7 - 4 + leave * (i % 2 ? 70 : -80)).toFixed(1)}deg) scale(${(k ? size : 0).toFixed(3)})`;
        }
      }
      const kick = Math.exp(-Math.max(0, t - slam - 100) / 70) * (t > slam + 100 ? 11 : 0);
      layers.host.style.transform = kick > 0.3 ? `translate3d(${(Math.sin(t) * kick).toFixed(1)}px,${(Math.cos(t * 1.7) * kick).toFixed(1)}px,0)` : "";
    },
    destroy: stage.destroy,
  };
}
