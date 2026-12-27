import { Pen } from "./stage";
import { props, type CelName, type PropName } from "./cels";
import { drawArm } from "./limbArt";
import { project, type Anchors, type Point } from "./anatomy";
import { castNames } from "./costumes";
import { action, Motion, target, stepDistance } from "./motion";
import { fighter, type Arms } from "./fighter";

export type { CelName, PropName };

type Sheet = HTMLImageElement | ImageBitmap;
/** Kept decoded. A plain image may be thrown out of memory and decoded again mid-fight. */
async function ready(src: string): Promise<Sheet> {
  const img = await picture(src);
  return typeof createImageBitmap === "function" ? createImageBitmap(img).catch(() => img) : img;
}

type Pose = {
  anchors?: Anchors;
  rope?: { x: number; pull: number };
  face?: number;
  sx?: number;
  sy?: number;
  turn?: number;
  tone?: string;
  arms?: Arms;
  stride?: number;
  sword?: boolean;
  time?: number;
};

/** Loads the drawn pirates and puts them on the canvas by their feet. */
export class Cast {
  private sheets = new Map<number, Sheet>();
  private mask?: HTMLCanvasElement;
  private clocks = new WeakMap<Pen, { now: number; poses: Map<number, Motion> }>();
  frame(c: Pen, now: number) {
    const clock = this.clocks.get(c);
    if (!clock || now < clock.now) this.clocks.set(c, { now, poses: new Map() });
    else clock.now = now;
  }
  private extras = new Map<string, Sheet>();

  async load(ids: readonly number[]) {
    await Promise.all(
      [...new Set(ids)].map(async (id) => {
        if (!this.sheets.has(id)) {
          const file = castNames[id] + ".webp";
          this.sheets.set(id, await ready("/arcade/davy/cast/" + file));
        }
      }),
    );
  }
  async loadArt(names: readonly string[]) {
    await Promise.all(
      names.map(async (name) => {
        if (!this.extras.has(name)) this.extras.set(name, await ready(`/arcade/davy/${name}.webp`));
      }),
    );
  }
  /** Hand every picture to the graphics card before the fight, so none of them arrives in the middle of it. */
  warm(c: Pen, ids: readonly number[]) {
    for (const sheet of [...ids.map((id) => this.sheets.get(id)), ...this.extras.values()])
      if (sheet) c.drawImage(sheet, 0, 0, 2, 2);
  }
  art(name: string) {
    return this.extras.get(name);
  }
  /** Units of the eight-drawing cycle for a distance travelled on stage. */
  stride(id: number, height: number, distance: number) {
    return (4 * distance) / stepDistance(castNames[id], height);
  }
  /** Loop through named drawings at a steady rate. */
  static loop(names: readonly CelName[], t: number, fps: number): CelName {
    return names[Math.floor(Math.max(0, t) * fps) % names.length];
  }
  /**
   * Feet land on (x, y). `height` is how tall this pirate stands at rest, in world units,
   * so a crouch or a raised sword never changes the size of the body.
   * `tone` paints the whole drawing one flat colour, for hit flashes.
   */
  draw(c: Pen, id: number, name: CelName, x: number, y: number, height: number, pose: Pose = {}) {
    const sheet = this.sheets.get(id);
    if (!sheet) return;
    const clock = this.clocks.get(c);
    const now = pose.time ?? clock?.now ?? 0;
    const act = action(name),
      stride = pose.stride ?? (act === "run" ? Number(name.slice(-1)) : 0);
    const offset = id * 0.413;
    let motion = clock?.poses.get(id);
    if (clock && !motion) {
      motion = new Motion();
      clock.poses.set(id, motion);
    }
    let joints = motion
      ? motion.sample(castNames[id], act, now, stride, offset)
      : target(castNames[id], act, now + offset, stride);
    if (pose.rope) {
      const q = pose.rope.pull;
      const x = pose.rope.x / (castNames[id] === "chopper" ? 0.84 : 1);
      joints = {
        ...joints,
        shift: 0,
        twist: 0,
        rollFront: 0,
        rollBack: 0,
        pitch: 0,
        tilt: -0.12,
        drop: 0,
        nearX: x,
        farX: x,
        nearY: -12 + q * 27,
        farY: -12 - q * 27,
        front: x * 0.76,
        back: x * 0.52,
        liftBack: 22 + 15 * q,
        liftFront: 22 - 15 * q,
      };
    }
    const draw = (pen: Pen) =>
      fighter(
        pen,
        sheet,
        id,
        joints,
        act,
        now,
        pose.arms ?? "both",
        pose.sword ?? (!clock && ["zoro", "reynard", "brook", "rayleigh"].includes(castNames[id])),
        motion?.flutter ?? 0,
      );
    c.save();
    c.translate(x, y);
    if (pose.turn) c.rotate(pose.turn);
    const k = height / 200;
    const sx = (pose.face ?? 1) * (pose.sx ?? 1) * k,
      sy = (pose.sy ?? 1) * k;
    if (pose.anchors) project(pose.anchors, castNames[id], joints, x, y, sx, sy, pose.turn ?? 0);
    c.scale(sx, sy);
    c.imageSmoothingQuality = "medium";
    if (pose.tone) {
      if (!this.mask) {
        this.mask = document.createElement("canvas");
        this.mask.width = 720;
        this.mask.height = 560;
      }
      const mask = this.mask.getContext("2d")!;
      mask.clearRect(0, 0, 720, 560);
      mask.save();
      mask.translate(360, 480);
      mask.scale(2, 2);
      draw(mask);
      mask.restore();
      mask.save();
      mask.globalCompositeOperation = "source-in";
      mask.fillStyle = pose.tone;
      mask.fillRect(0, 0, 720, 560);
      mask.restore();
      c.drawImage(this.mask, -180, -240, 360, 280);
    } else draw(c);
    c.restore();
  }
  /** A hand that has to stay exactly on a rope, a lance or the other player's grip. */
  limb(c: Pen, id: number, shoulder: Point, elbow: Point, hand: Point, width: number, clasp = false) {
    const name = castNames[id];
    const r = width * (clasp ? 0.43 : name === "franky" || name === "jinbe" ? 0.49 : 0.36);
    drawArm(c, name, false, shoulder, elbow, hand, r, 1, clasp);
  }
  /** Whole sheet of loose objects. `size` is the longer side in world units; anchored at its centre. */
  prop(c: Pen, name: PropName, x: number, y: number, size: number, pose: Omit<Pose, "tone"> = {}) {
    const at = props[name],
      sheet = at && this.extras.get(at[0]);
    if (!sheet) return;
    const [, sx, sy, w, h] = at,
      k = size / Math.max(w, h);
    c.save();
    c.translate(x, y);
    if (pose.turn) c.rotate(pose.turn);
    c.scale((pose.face ?? 1) * (pose.sx ?? 1) * k, (pose.sy ?? 1) * k);
    c.drawImage(sheet, sx, sy, w, h, -w / 2, -h / 2, w, h);
    c.restore();
  }
}
/** One set of pictures for the fight and its lesson. */
export const cast = new Cast();
const loaded = new Map<string, Promise<HTMLImageElement>>();
export function picture(src: string) {
  let wait = loaded.get(src);
  if (!wait) {
    wait = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () =>
        img.decode().then(
          () => resolve(img),
          () => resolve(img),
        );
      img.onerror = () => {
        loaded.delete(src);
        reject(new Error("Could not load " + src));
      };
      img.src = src;
    });
    loaded.set(src, wait);
  }
  return wait;
}
export const idleLoop = ["idle0", "idle1", "idle2", "idle3"] as const;
export const runLoop = ["run0", "run1", "run2", "run3", "run4", "run5", "run6", "run7"] as const;
