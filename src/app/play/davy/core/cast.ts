import { Pen } from "./stage";
import { cels, props, type CelName, type PropName } from "./cels";

export type { CelName, PropName };
export const castNames = [
  "ruby", "miso", "flick", "tali", "chomp", "encore", "boulder", "pepper",
  "rivet", "hex", "claw", "fuse", "polly", "diva", "volt", "goldjaw",
] as const;

type Sheet = HTMLImageElement | ImageBitmap;
/** Kept decoded. A plain image may be thrown out of memory and decoded again mid-fight. */
async function ready(src: string): Promise<Sheet> {
  const img = await picture(src);
  return typeof createImageBitmap === "function" ? createImageBitmap(img).catch(() => img) : img;
}

type Pose = { face?: number; sx?: number; sy?: number; turn?: number; tone?: string };

/** Loads the drawn pirates and puts them on the canvas by their feet. */
export class Cast {
  private sheets = new Map<number, Sheet>();
  private tones = new Map<string, HTMLCanvasElement>();
  private extras = new Map<string, Sheet>();

  async load(ids: readonly number[]) {
    await Promise.all([...new Set(ids)].map(async (id) => {
      if (!this.sheets.has(id)) this.sheets.set(id, await ready(`/arcade/davy/cast/${castNames[id]}.webp`));
    }));
  }
  async loadArt(names: readonly string[]) {
    await Promise.all(names.map(async (name) => {
      if (!this.extras.has(name)) this.extras.set(name, await ready(`/arcade/davy/${name}.webp`));
    }));
  }
  /** Hand every picture to the graphics card before the fight, so none of them arrives in the middle of it. */
  warm(c: Pen, ids: readonly number[]) {
    for (const sheet of [...ids.map((id) => this.sheets.get(id)), ...this.extras.values()]) if (sheet) c.drawImage(sheet, 0, 0, 2, 2);
  }
  art(name: string) {
    return this.extras.get(name);
  }
  /** Loop through named drawings at a steady rate. */
  static loop(names: readonly CelName[], t: number, fps: number): CelName {
    return names[Math.floor(Math.max(0, t) * fps) % names.length];
  }
  /**
   * Feet land on (x, y). `height` is how tall this pirate stands at rest, in world units,
   * so a crouch or a raised sword never changes the size of the body.
   * `tone` paints the whole drawing one flat colour, for hit flashes and after-images.
   */
  draw(c: Pen, id: number, name: CelName, x: number, y: number, height: number, pose: Pose = {}) {
    const sheet = this.sheets.get(id),
      set = cels[castNames[id]],
      cel = set?.frames[name];
    if (!sheet || !cel) return;
    const [sx, sy, w, h, ax, ay] = cel,
      k = height / set.stand;
    c.save();
    c.translate(x, y);
    if (pose.turn) c.rotate(pose.turn);
    c.scale((pose.face ?? 1) * (pose.sx ?? 1) * k, (pose.sy ?? 1) * k);
    if (pose.tone) c.drawImage(this.toned(id, name, sheet, pose.tone, sx, sy, w, h), -ax, -ay, w, h);
    else c.drawImage(sheet, sx, sy, w, h, -ax, -ay, w, h);
    c.restore();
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
  /** One drawing at a time. Painting the whole sheet on the first hit froze the fight for a third of a second. */
  private toned(id: number, name: CelName, sheet: Sheet, color: string, sx: number, sy: number, w: number, h: number) {
    const key = id + name + color;
    let made = this.tones.get(key);
    if (!made) {
      made = document.createElement("canvas");
      made.width = Math.ceil(w);
      made.height = Math.ceil(h);
      const c = made.getContext("2d")!;
      c.drawImage(sheet, sx, sy, w, h, 0, 0, w, h);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = color;
      c.fillRect(0, 0, made.width, made.height);
      this.tones.set(key, made);
    }
    return made;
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
      img.onload = () => img.decode().then(() => resolve(img), () => resolve(img));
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
