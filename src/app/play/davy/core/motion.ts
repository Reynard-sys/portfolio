import type { CelName } from "./cels";
import type { Pirate } from "./costumes";

// 200 units from sole to crown. Feet are targets on the floor, wrists relative to the shoulders.
// Positive pitch tips the chest forward. The head can lead or resist the turn.
function key(pitch = 0, drop = 0, nearX = -26, nearY = 29, farX = 44, farY = 3, tilt = 0, spread = 29) {
  return {
    pitch,
    drop,
    nearX,
    nearY,
    farX,
    farY,
    tilt,
    back: -spread,
    front: spread,
    liftBack: 0,
    liftFront: 0,
    blade: -2.52,
    fist: 1,
    shift: 0,
    twist: 0,
    rollFront: 0,
    rollBack: 0,
    fall: 0,
  };
}
export type Joints = ReturnType<typeof key>;
export type Action = Exclude<CelName, `idle${number}` | `run${number}`> | "idle" | "run";
export function action(name: CelName): Action {
  return name.startsWith("idle") ? "idle" : name.startsWith("run") ? "run" : (name as Action);
}
const keys = {
  idle: key(),
  run: key(0.34, 3),
  windup: key(-0.2, 4, -54, 3, 38, 16, 0.19, 32),
  coil: key(-0.12, 17, -51, -23, 39, 8, 0.24, 38),
  strike: { ...key(0.35, 8, 62, 0, -12, 32, -0.23, 40), blade: 0.04 },
  follow: { ...key(0.29, 12, 49, 23, 3, 37, -0.2, 38), blade: 0.4 },
  reach: key(0.2, 6, 53, -15, 43, 10, -0.26, 33),
  ram: key(0.47, 19, 21, 13, 36, -5, -0.32, 39),
  crouch: key(0.26, 21, -13, 29, 43, 14, -0.1, 38),
  brace: key(-0.14, 13, 23, -8, 31, -13, 0.19, 37),
  guard: { ...key(-0.08, 9, 29, -10, 53, -13, 0.16, 36), blade: -1.28 },
  hurt: key(-0.32, 6, -39, 4, 32, 21, -0.13, 31),
  down: key(0, 0, -27, 26, 35, 23, -0.08, 17),
  win: { ...key(-0.09, -2, -52, -41, 56, -46, -0.07, 29), blade: -0.87 },
} satisfies Record<Action, Joints>;
// Resting wrists, weight distribution and upper-body lean identify the fighter in silhouette.
const stances: Record<Pirate, number[]> = {
  luffy: [5, 14, 49, -7, 34, 32, 0.11],
  zoro: [-24, 34, 42, 10, 38, 25, 0.05],
  nami: [-17, 35, 41, -8, 22, 29, -0.06],
  sanji: [-13, 42, 23, 36, 20, 27, -0.085],
  robin: [23, 12, 34, -7, 20, 22, -0.055],
  jinbe: [8, 18, 63, 4, 42, 41, 0.05],
  usopp: [-32, 25, 47, 6, 33, 23, -0.09],
  chopper: [-21, 23, 35, 0, 18, 19, 0.04],
  franky: [-6, 23, 56, 4, 37, 34, 0.05],
  brook: [-29, 37, 43, -13, 19, 27, -0.075],
  makino: [-14, 33, 27, 24, 15, 18, 0.01],
  zeff: [5, 14, 32, 9, 29, 30, 0.03],
  crocus: [-24, 41, 35, 33, 31, 30, -0.04],
  iceburg: [-12, 39, 18, 38, 23, 18, 0.02],
  rayleigh: [-23, 38, 49, 3, 31, 29, 0.09],
  morgan: [-32, 27, 53, -4, 37, 34, 0.07],
  lucci: [-24, 42, 28, 41, 22, 24, 0],
  akainu: [-30, 40, 41, 31, 34, 33, 0.035],
  reynard: [-21, 37, 45, -5, 29, 31, 0.055],
};
// Timing, stance and action accents are drawn in local space. The feet stay in
// stage space as the pelvis shifts over them. A low, heavy fighter has a slower
// breath, shorter stride, smaller recovery arc and a longer settle.
type Style = readonly [
  tempo: number,
  sway: number,
  stride: number,
  heel: number,
  lean: number,
  swing: number,
  load: number,
  reach: number,
  strikeHeight: number,
  flourish: number,
];
const style: Record<Pirate, Style> = {
  luffy: [4.9, 5, 40, 32, 0.36, 1.02, 10, 85, -4, 1.1],
  zoro: [3.5, 3.1, 39, 27, 0.32, 0.73, 9, 58, -9, 0.62],
  nami: [4.3, 4.8, 37, 31, 0.26, 0.86, 6, 54, -14, 1],
  sanji: [3.8, 4, 43, 38, 0.23, 0.64, 8, 47, 12, 0.72],
  robin: [3, 3.5, 37, 29, 0.22, 0.67, 5, 51, -15, 0.55],
  jinbe: [2.95, 2.4, 29, 17, 0.22, 0.77, 11, 68, -8, 0.54],
  usopp: [5.15, 5.7, 39, 35, 0.41, 1.07, 11, 58, -12, 1.2],
  chopper: [6, 3.5, 24, 21, 0.31, 0.67, 6, 43, -6, 1.3],
  franky: [3.85, 3.5, 33, 23, 0.29, 0.87, 10, 73, -7, 1],
  brook: [4.42, 5, 43, 42, 0.3, 1, 8, 61, -3, 1.25],
  makino: [3.67, 3.2, 34, 26, 0.23, 0.71, 5, 49, -9, 0.81],
  zeff: [3.3, 3, 32, 24, 0.29, 0.82, 8, 52, 12, 0.69],
  crocus: [2.8, 2.5, 31, 20, 0.24, 0.72, 7, 55, 4, 0.58],
  iceburg: [3.26, 2.8, 36, 28, 0.21, 0.69, 7, 57, 0, 0.52],
  rayleigh: [3.6, 3.6, 39, 31, 0.28, 0.78, 8, 60, -6, 0.68],
  morgan: [3.45, 3.4, 34, 23, 0.32, 0.85, 11, 64, 6, 0.8],
  lucci: [3.7, 2.6, 42, 35, 0.44, 0.94, 9, 67, -12, 0.47],
  akainu: [2.78, 2.2, 34, 20, 0.27, 0.72, 12, 70, -4, 0.49],
  reynard: [4.16, 4, 39, 30, 0.32, 0.93, 9, 62, -8, 0.93],
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function ease(x: number) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}
const arc = (u: number) => 16 * u * u * (1 - u) * (1 - u);
const kick = (id: Pirate) => id === "sanji" || id === "zeff";

// One step is four stride units. During support the sole travels back at
// exactly the floor speed. During flight match both end velocities with a
// cubic, fold the heel early, and lead the landing with the knee.
export function stepDistance(id: Pirate, height: number) {
  return ((style[id][2] * 2 * height) / 200) * (id === "chopper" ? 0.84 : 1);
}
function foot(p: Joints, front: boolean, step: number, length: number, heel: number) {
  const u = step % 1;
  const swing = step >= 1;
  const x = length * (1 - 2 * u + (swing ? 4 * ease(u) - 2 : 0));
  const lift = swing ? heel * arc(u) * (1.42 - 0.93 * u) : 0;
  const roll = swing ? arc(u) * (1.52 - 2.19 * u) : 0;
  if (front) {
    p.front = x;
    p.liftFront = lift;
    p.rollFront = roll;
  } else {
    p.back = x;
    p.liftBack = lift;
    p.rollBack = roll;
  }
}

function gait(p: Joints, id: Pirate, stride: number) {
  const [, sway, length, heel, lean, swing] = style[id];
  const step = (((stride / 4) % 2) + 2) % 2;
  const phase = step * Math.PI;
  const drive = Math.cos(phase - 0.18);
  const passing = Math.sin(phase);
  const spring = Math.sin(phase * 2 - 0.38);
  foot(p, true, step, length, heel);
  foot(p, false, (step + 1) % 2, length, id === "zeff" ? heel * 0.48 : heel);
  p.drop = 3.8 + spring * (2 + sway * 0.68) + (id === "zeff" ? 2.4 * passing : 0);
  p.shift = -2.2 * Math.cos(phase * 2 - 0.55);
  p.pitch = lean + 0.041 * Math.sin(phase * 2 - 0.9) + 0.023 * drive;
  p.tilt = -lean * 0.83 - 0.037 * spring + 0.037 * Math.sin(phase * 2 - 1.6);
  p.twist = drive * 4;
  p.nearX = -7 + 42 * swing * drive;
  p.farX = 15 - 41 * swing * drive;
  p.nearY = 23 - 22 * swing * drive + 8 * passing - 5 * spring;
  p.farY = 23 + 21 * swing * drive - 8 * passing - 5 * spring;
  p.blade = -2.77 - 0.25 * Math.cos(phase - 0.53);
  if (id === "sanji") {
    p.nearX = -16 + drive * 4;
    p.nearY = 39 + 3 * passing;
  }
  if (id === "brook") {
    p.farY -= 10;
    p.nearY -= 7;
  }
  if (id === "chopper") {
    p.nearY *= 0.73;
    p.farY *= 0.73;
  }
  if (id === "jinbe" || id === "franky") {
    p.nearX -= 9;
    p.farX += 13;
  }
}

function ready(p: Joints, id: Pirate, beat: number) {
  const [nx, ny, fx, fy, back, front, pitch] = stances[id];
  const [, sway, , , , , , , , flourish] = style[id];
  // Two unequal breaths per weight transfer. The guard rises just after the
  // chest. A longer gesture breaks up repeated loops during a long wait.
  const weight = Math.sin(beat * 0.5 - 0.42);
  const breath = Math.sin(beat) + 0.19 * Math.sin(2 * beat + 0.65);
  const guard = Math.sin(beat - 0.84);
  const accent = ((1 + Math.cos(beat * 0.25 - 2)) * 0.5) ** 12;
  const lift = accent * flourish;
  p.shift = sway * weight;
  p.drop = (breath * 2.6 + 0.9 * weight) * flourish;
  p.pitch = pitch + 0.022 * guard + 0.028 * weight * flourish;
  p.tilt = -pitch * 0.83 - 0.022 * weight + 0.036 * Math.sin(beat - 1.35) * flourish;
  p.twist = 2.4 * weight * flourish;
  p.nearX = nx - (2.2 * guard + weight) * flourish;
  p.nearY = ny + (2.8 * guard + 0.85 * weight) * flourish;
  p.farX = fx + (2 * breath - 1.5 * weight) * flourish;
  p.farY = fy + (3.4 * Math.sin(beat - 0.5) - 1.4 * weight) * flourish;
  p.back = -back;
  p.front = front;
  p.blade = -2.43 + 0.07 * guard;
  switch (id) {
    case "luffy":
      p.nearY -= 17 * lift;
      p.nearX += 10 * lift;
      p.drop += 4 * lift;
      break;
    case "zoro":
      p.blade += 0.45 * lift;
      p.nearY -= 16 * lift;
      p.tilt += 0.1 * lift;
      break;
    case "nami":
      p.farY -= 8 * lift;
      p.shift -= 4 * lift;
      p.tilt -= 0.12 * lift;
      break;
    case "sanji":
      p.tilt -= 0.12 * lift;
      p.farY -= 18 * lift;
      p.farX += 7 * lift;
      break;
    case "robin":
      p.nearY -= 18 * lift;
      p.farY += 12 * lift;
      p.tilt += 0.12 * lift;
      break;
    case "jinbe":
      p.nearX += 20 * lift;
      p.farY -= 24 * lift;
      p.drop += 6 * lift;
      break;
    case "usopp":
      p.farY -= 14 * lift;
      p.nearY -= 9 * lift;
      p.pitch -= 0.085 * lift;
      break;
    case "chopper":
      p.nearY -= 8 * lift;
      p.farY -= 5 * lift;
      p.tilt += 0.11 * lift;
      break;
    case "franky":
      p.nearX -= 16 * lift;
      p.nearY -= 9 * lift;
      p.farX += 9 * lift;
      p.pitch -= 0.08 * lift;
      break;
    case "brook":
      p.tilt -= 0.12 * lift;
      p.farX += 13 * lift;
      p.blade += 0.26 * lift;
      break;
    case "makino":
      p.nearX += 16 * lift;
      p.nearY -= 18 * lift;
      p.tilt += 0.09 * lift;
      break;
    case "zeff":
      p.shift += 5 * lift;
      p.pitch += 0.08 * lift;
      p.farY -= 15 * lift;
      break;
    case "crocus":
      p.tilt += 0.18 * lift;
      p.farX += 16 * lift;
      p.farY -= 12 * lift;
      break;
    case "iceburg":
      p.nearX += 26 * lift;
      p.nearY -= 27 * lift;
      p.tilt += 0.15 * lift;
      break;
    case "rayleigh":
      p.blade += 0.38 * lift;
      p.farX += 12 * lift;
      p.pitch -= 0.09 * lift;
      break;
    case "morgan":
      p.nearY -= 24 * lift;
      p.nearX -= 12 * lift;
      p.drop += 4 * lift;
      break;
    case "lucci":
      p.nearX -= 15 * lift;
      p.tilt += 0.21 * lift;
      p.pitch += 0.075 * lift;
      break;
    case "akainu":
      p.pitch -= 0.12 * lift;
      p.farY -= 32 * lift;
      p.farX += 13 * lift;
      break;
    case "reynard":
      p.nearY -= 14 * lift;
      p.blade += 0.47 * lift;
      p.tilt += 0.09 * lift;
      break;
  }
}

export function target(id: Pirate, act: Action, t: number, stride: number) {
  const p = { ...keys[act] };
  const [tempo, , , , , , load, reach, height, flourish] = style[id];
  const beat = t * tempo,
    breath = Math.sin(beat),
    drift = Math.sin(beat - 0.72);
  if (act === "idle") {
    ready(p, id, beat);
    return p;
  }
  if (act === "run") {
    gait(p, id, stride);
    return p;
  }
  if (act === "down") {
    p.fall = 1;
    return p;
  }
  const kicking = kick(id);
  // Keep the supporting foot at the fighter's normal stance through the load,
  // release and recovery. The front foot steps out during the windup.
  const [, , , , back, front] = stances[id];
  p.back = -back;
  p.front = front;
  switch (act) {
    case "windup":
      p.shift = -load * 0.57;
      p.blade = -2.04;
      p.twist = -2;
      p.liftFront = 3;
      p.rollFront = -0.1;
      p.nearY = id === "morgan" ? -15 : 4;
      break;
    case "coil":
      p.shift = -load;
      p.blade = -1.47;
      p.twist = -5;
      p.front += 5;
      p.nearY = id === "morgan" ? -36 : -21;
      p.drop = 9 + load * 0.69;
      if (kicking) {
        p.pitch = -0.18;
        p.front = 24;
        p.liftFront = 30;
        p.rollFront = 0.58;
        p.nearY = 15;
        p.nearX = -33;
      }
      break;
    case "strike":
      p.shift = load * 1.08;
      p.twist = 6;
      p.front += 6;
      p.nearX = reach;
      p.nearY = height;
      p.fist = id === "luffy" ? 1.58 : id === "franky" ? 1.29 : 1.14;
      p.pitch = id === "lucci" ? 0.43 : id === "jinbe" ? 0.21 : 0.32;
      p.tilt = -p.pitch * 0.8;
      if (kicking) {
        p.pitch = -0.32;
        p.tilt = 0.38;
        p.shift = 3;
        p.twist = -2;
        p.front = id === "zeff" ? 81 : 90;
        p.liftFront = id === "zeff" ? 72 : 87;
        p.rollFront = -0.86;
        p.nearX = -35;
        p.nearY = 22;
        p.farX = 20;
      }
      break;
    case "follow":
      p.shift = load * 0.84;
      p.twist = 4;
      p.front += 6;
      p.nearX = reach * 0.74;
      p.nearY = height + 25;
      if (kicking) {
        p.pitch = -0.16;
        p.tilt = 0.18;
        p.front = 48;
        p.liftFront = 42;
        p.rollFront = 0.24;
        p.nearX = -27;
        p.nearY = 30;
      }
      break;
    case "ram":
      p.shift = load;
      p.twist = 4;
      break;
    case "guard":
    case "brace":
      p.shift = -4;
      p.nearY += drift * 2;
      p.farY += breath * 1.8;
      break;
    case "hurt":
      p.shift = -load * 0.86;
      p.nearX -= 3 * drift;
      break;
    case "win":
      p.tilt += drift * 0.067;
      p.drop = breath * 3 * flourish;
      p.shift = drift * 3;
      p.farY -= breath * 6;
      p.nearY += drift * 5;
      if (["sanji", "robin", "makino", "iceburg", "lucci", "crocus"].includes(id)) {
        p.nearX = -15;
        p.nearY = 37;
        p.farX = 39;
        p.farY = -19 + 3 * drift;
      } else if (["rayleigh", "zoro", "reynard", "brook"].includes(id)) {
        p.farX = 28;
        p.farY = 29;
        p.nearX = -36;
        p.blade = -1.6 + 0.09 * drift;
      }
      break;
  }
  p.drop += breath * 1.2 * flourish;
  p.tilt += drift * 0.021;
  if (id === "chopper") {
    if (act !== "strike") p.nearX *= 0.72;
    p.nearY *= 0.74;
    p.farX *= 0.74;
    p.farY *= 0.74;
    p.drop *= 0.61;
  }
  return p;
}

const duration: Record<Action, number> = {
  idle: 0.215,
  run: 0.113,
  windup: 0.096,
  coil: 0.103,
  strike: 0.091,
  follow: 0.156,
  reach: 0.127,
  ram: 0.114,
  guard: 0.095,
  brace: 0.126,
  crouch: 0.13,
  hurt: 0.096,
  win: 0.34,
  down: 0.21,
};
const channels = Object.keys(key()) as (keyof Joints)[];
const zero = () => Object.fromEntries(channels.map((k) => [k, 0])) as Joints;

// On a stop, finish the airborne step first. The supporting foot then
// takes a shorter adjustment step. This also handles a stop mid backpedal.
function brake(p: Joints, from: Joints, u: number) {
  const frontFirst = from.liftFront > from.liftBack || (from.liftFront === from.liftBack && from.front < from.back);
  const front = clamp((u - (frontFirst ? 0 : 0.5)) / 0.5);
  const back = clamp((u - (frontFirst ? 0.5 : 0)) / 0.5);
  const mix = (a: number, b: number, t: number) => a + (b - a) * ease(t);
  p.liftFront = mix(from.liftFront, 0, front) + arc(front) * Math.min(15, Math.abs(p.front - from.front) * 0.24);
  p.liftBack = mix(from.liftBack, 0, back) + arc(back) * Math.min(14, Math.abs(p.back - from.back) * 0.23);
  p.rollFront = mix(from.rollFront, 0, front) - arc(front) * 0.16;
  p.rollBack = mix(from.rollBack, 0, back) + arc(back) * 0.23;
  p.front = mix(from.front, p.front, front);
  p.back = mix(from.back, p.back, back);
}
// The bell has zero slope at both keys. The arc disappears into each hold.
function breakdown(p: Joints, id: Pirate, act: Action, previous: Action, u: number) {
  const bow = arc(u),
    power = style[id][9];
  const knee = kick(id);
  switch (act) {
    case "strike":
      p.nearY += bow * (knee ? -4 : id === "morgan" ? -25 : 14);
      p.farX += bow * 8;
      p.fist += bow * 0.075;
      p.drop -= bow * 3;
      p.tilt += bow * 0.08;
      if (knee) {
        p.liftFront += bow * 22;
        p.front -= bow * 10;
      }
      break;
    case "follow":
      p.drop += 3 * bow;
      p.nearY += 6 * bow;
      p.blade += 0.14 * bow;
      if (knee) {
        p.liftFront += bow * 10;
        p.front -= bow * 8;
      }
      break;
    case "coil":
      p.nearX -= bow * 6;
      p.blade -= bow * 0.15;
      break;
    case "guard":
    case "brace":
      p.nearY -= bow * 7;
      p.drop += bow * 2.5;
      break;
    case "win":
      p.drop += 12 * arc(clamp(u / 0.53)) - 4 * arc(clamp((u - 0.46) / 0.54));
      p.nearX -= 9 * bow;
      p.farX += 7 * bow;
      p.tilt += 0.14 * bow;
      break;
    case "hurt":
      p.tilt -= bow * 0.11;
      p.drop -= 4 * bow;
      break;
    case "down":
      p.drop += bow * 8;
      p.liftFront += 18 * bow;
      p.liftBack += 9 * bow;
      break;
    case "idle":
      p.drop += (previous === "run" ? 6 : 3) * bow * power;
      p.nearY += (previous === "follow" ? 12 : 5) * bow;
      if (previous === "follow" && knee) {
        p.front -= bow * 12;
        p.liftFront += bow * 4;
      }
      if (previous === "follow" || previous === "strike") p.blade -= 0.47 * bow;
      break;
  }
}

export class Motion {
  private act?: Action;
  private previous: Action = "idle";
  private start = 0;
  private last = 0;
  private from = key();
  private current = key();
  private velocity = zero();
  private incoming = zero();
  private cloth = 0;
  private spring = 0;
  get flutter() {
    return this.cloth;
  }

  sample(id: Pirate, act: Action, now: number, stride: number, offset: number) {
    const next = target(id, act, now + offset, stride);
    const dt = now - this.last;
    const reset = !this.act || dt < 0 || dt > 0.25;
    if (reset) {
      this.act = act;
      this.start = now - 1;
      this.cloth = this.spring = 0;
      this.velocity = zero();
    } else if (this.act !== act) {
      this.start = now;
      this.previous = this.act!;
      this.act = act;
      this.from = this.current;
      this.incoming = { ...this.velocity };
    }
    const span = duration[act];
    const u = clamp((now - this.start) / span);
    if (u < 1) {
      // The center of mass moves first. Wrists follow the shoulders and the
      // tip of the weapon follows the wrist, instead of moving as one cutout.
      const drive = act === "strike" || act === "ram";
      const torso = ease(u / (drive ? 0.78 : 0.88));
      const head = ease((u - 0.09) / 0.91);
      const hand = ease((u - (drive ? 0.085 : 0.055)) / 0.895);
      const blade = ease((u - 0.13) / 0.87);
      const stop = this.previous === "run" && act === "idle";
      for (const k of channels) {
        if (stop && (k === "front" || k === "back")) continue;
        const f =
          k === "blade"
            ? blade
            : k === "tilt"
              ? head
              : k === "drop" || k === "shift" || k === "pitch" || k === "twist"
                ? torso
                : k === "nearX" || k === "nearY" || k === "fist"
                  ? hand
                  : ease(u);
        const delta = next[k] - this.from[k];
        // Carry a bounded tangent into an interruption. It dies out before
        // contact, so a quick reversal cannot fling the hand past its target.
        const limit = Math.abs(delta) * 0.62;
        const tangent = Math.min(limit, Math.max(-limit, this.incoming[k] * span));
        next[k] = this.from[k] + delta * f + tangent * u * (1 - u) ** 2;
      }
      if (stop) brake(next, this.from, u);
      breakdown(next, id, act, this.previous, u);
    }
    if (!reset && dt > 0) {
      for (const k of channels) this.velocity[k] = (next[k] - this.current[k]) / dt;
      // Damped angular response to the torso and hip impulse. Integrate the
      // spring exactly so that fast displays don't stiffen the fabric.
      const w = 16;
      const drive = (next.pitch - this.current.pitch) * 1.25 + (next.shift - this.current.shift) * 0.018;
      const x = this.cloth + drive;
      const y = (this.spring + 8 * x) / w;
      const co = Math.cos(w * dt),
        si = Math.sin(w * dt),
        fade = Math.exp(-8 * dt);
      this.cloth = fade * (x * co + y * si);
      this.spring = fade * w * (y * co - x * si) - 8 * this.cloth;
    }
    this.last = now;
    this.current = next;
    return next;
  }
}
