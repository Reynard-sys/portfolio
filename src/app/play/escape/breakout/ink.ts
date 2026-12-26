import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import type { Biome } from "./world";

/**
 * What makes a drawing belong to the room it stands in. Everybody on the walking plane wears the same dark line the
 * platforms wear and takes a share of the room's colour. The scenery behind has neither line nor hard edge.
 */
type Tone = readonly [number, number, number];
export type Room = { id: string; ink: Tone; amb: Tone; haze: Tone };
/** World units of ink outside the drawing's own line. */
export const EDGE = 1.5;
/** How much of the room's haze lies over someone at arm's length. */
export const MIST = 0.07;

const rgb = (h: string): Tone => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as Tone;
const rooms = new Map<Biome, Room>();
export function roomOf(biome: Biome): Room {
  let r = rooms.get(biome);
  if (!r) {
    const th = BIOME_THEME[biome], deep = rgb(th.deep), haze = rgb(th.mid), top = Math.max(...haze);
    rooms.set(biome, (r = {
      id: biome,
      ink: deep.map((v) => v * 0.55) as unknown as Tone,
      amb: haze.map((v) => 0.78 + 0.2 * (v / top)) as unknown as Tone,
      haze,
    }));
  }
  return r;
}

let room: Room | undefined;
/** Set once a frame. A story painting has no room, only the ink. */
export const enterRoom = (biome?: Biome) => void (room = biome && roomOf(biome));

const css = (t: Tone, a = 1) => `rgba(${t.map((v) => Math.round(v * 255)).join()},${a})`;
let sheet: HTMLCanvasElement | null = null, shade: HTMLCanvasElement | null = null;
const around = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)]);

/**
 * Paints a figure made of any number of pieces, then inks round the whole of it and tones it, so no seam shows.
 * `box` is where it can reach, in the pen's own units. `share` is how much of the room it takes.
 */
/** Finished figures by drawing, room and size. A pose that comes round again costs one copy. Oldest first. */
const done = new Map<string, HTMLCanvasElement>();
const KEPT = 140;

export function asOne(c: Pen, box: readonly [number, number, number, number], share: number, paint: (g: Pen) => void, line = EDGE, key = "") {
  if (typeof document === "undefined" || !c.getTransform) return paint(c);
  const m = c.getTransform(), d = Math.min(4, key ? Math.ceil(Math.hypot(m.a, m.b) * 4 - 0.01) / 4 : Math.hypot(m.a, m.b)), [x0, y0, x1, y1] = box;
  const w = Math.ceil((x1 - x0) * d), h = Math.ceil((y1 - y0) * d);
  if (!(w > 0 && h > 0) || w > 2400 || h > 2400) return paint(c);
  const id = key && `${key}|${d}|${room ? room.id : ""}`, ready = id && done.get(id);
  if (ready) {
    done.delete(id);
    done.set(id, ready);
    return void c.drawImage(ready, x0, y0, w / d, h / d);
  }
  sheet ??= document.createElement("canvas");
  shade ??= document.createElement("canvas");
  for (const s of [sheet, shade]) if (s.width < w || s.height < h) (s.width = Math.max(s.width, w)), (s.height = Math.max(s.height, h));
  const g = sheet.getContext("2d"), q = shade.getContext("2d");
  if (!g || !q) return paint(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  // A little past the edge too: the outline is laid at part-pixel offsets and would pick up what the last, larger figure left there
  g.clearRect(0, 0, w + 4, h + 4);
  g.save();
  g.imageSmoothingQuality = "high";
  g.setTransform(d, 0, 0, d, -x0 * d, -y0 * d);
  paint(g);
  g.restore();
  if (room && share) {
    // Laid over the figure and nothing else. Multiply would flood the empty pixels, so the tone goes on as a veil
    g.globalCompositeOperation = "source-atop";
    const [r0, g0, b0] = room.amb, dark = 1 - Math.min(r0, g0, b0);
    g.fillStyle = css(room.amb.map((v) => (dark ? (v - 1 + dark) / dark : 0) * v * 0.5) as unknown as Tone, dark * share * 0.8);
    g.fillRect(0, 0, w, h);
    g.fillStyle = css(room.haze, MIST * share);
    g.fillRect(0, 0, w, h);
  }
  q.globalCompositeOperation = "source-over";
  q.clearRect(0, 0, w + 4, h + 4);
  const r = line * d;
  for (const [ax, ay] of around) q.drawImage(sheet, 0, 0, w, h, ax * r, ay * r, w, h);
  q.globalCompositeOperation = "source-in";
  q.fillStyle = room ? css(room.ink) : "#07050c";
  q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = "source-over";
  q.drawImage(sheet, 0, 0, w, h, 0, 0, w, h);
  if (id && w * h < 700_000) {
    const own = document.createElement("canvas");
    own.width = w;
    own.height = h;
    own.getContext("2d")?.drawImage(shade, 0, 0, w, h, 0, 0, w, h);
    done.set(id, own);
    if (done.size > KEPT) done.delete(done.keys().next().value!);
  }
  c.drawImage(shade, 0, 0, w, h, x0, y0, w / d, h / d);
}
