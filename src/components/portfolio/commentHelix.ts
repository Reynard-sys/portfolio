/* ============================================================================
   COMMENT HELIX
   Where every note sits on its climb around the Knock-Up Stream. The page
   elements and the WebGL papers behind them both read from here, so they stay
   locked together. No three.js, so it also works without WebGL.
   World units: the sea is y = 0, the stream rises at the origin and the camera
   looks straight along -z.
   ============================================================================ */

export const NOTE_W = 2.6;
export const RADIUS = 5.2;
export const CAMERA_Z = 16;
export const EYE = 3.55;
export const NOTE_Y = 2.75;
/** Distance to the front note; one unit there is `ppu` CSS pixels. */
export const FRONT = CAMERA_Z - RADIUS;
/** Notes on each side of the front one that exist as page elements. */
export const REACH = 3;
/** Papers drawn behind and above. Older notes climb out of view past this. */
export const BELOW = 5;
export const ABOVE = 30;

export interface HelixView {
  width: number;
  height: number;
  /** Centre of the front note, in CSS pixels. */
  cx: number;
  cy: number;
  noteW: number;
  noteH: number;
  ppu: number;
  /** Radians and height between neighbours. */
  step: number;
  rise: number;
  /** Extra drop for each note newer than the front one. */
  sink: number;
}

export interface NotePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Fits the front note into `frame`, the gap the page layout leaves for it. */
export function layoutHelix(
  width: number,
  height: number,
  frame: { left: number; top: number; width: number; height: number }
): HelixView {
  const short = height < 440;
  const noteH = clamp(frame.height, 210, 384);
  const noteW = short
    ? clamp(frame.width * 0.94, 236, 360)
    : clamp(Math.min(frame.width - 64, noteH), 236, 384);
  const narrow = frame.width < 640;
  return {
    width,
    height,
    cx: frame.left + frame.width / 2,
    cy: frame.top + frame.height / 2,
    noteW: Math.round(noteW),
    noteH: Math.round(noteH),
    ppu: noteW / NOTE_W,
    // Phones pull the neighbours in so they still peek past the screen edge
    step: narrow ? 0.5 : 0.7,
    rise: narrow ? 0.28 : 0.4,
    // Beside the title and buttons there is no room, so read notes dive out of the way
    sink: short ? 3 : 0,
  };
}

/** Pose of the note `rel` places from the front. `out` is 0 inside the stream, 1 in place. */
export function poseAt(rel: number, view: HelixView, bob = 0, out = 1): NotePose {
  const theta = rel * view.step;
  // Once past the back, older notes close in on the column and ride it skyward
  const lift = clamp((rel * view.step - 2.4) / 2.2, 0, 1);
  const pull = lift * lift * (3 - 2 * lift);
  const r = lerp(RADIUS, 2.75, pull) * out;
  return {
    x: Math.sin(theta) * r,
    // The front note holds still so it can be read
    y: NOTE_Y + rel * view.rise + Math.min(0, rel) * view.sink + Math.max(0, rel * view.step - 2.4) * 0.42 + bob * Math.min(1, Math.abs(rel)),
    z: Math.cos(theta) * r,
    // Neighbours stay turned toward the reader and only swing away further round
    yaw: theta - 0.35 * Math.sin(theta),
    scale: lerp(1, 0.5, pull),
  };
}

/** Whether the written side of a note can be seen. */
export function facesReader(pose: NotePose): boolean {
  return Math.sin(pose.yaw) * -pose.x + Math.cos(pose.yaw) * (CAMERA_Z - pose.z) > 0;
}

/** Screen height of the horizon. */
export function horizonY(view: HelixView): number {
  return view.cy - (EYE - NOTE_Y) * view.ppu;
}

/** The same perspective as the WebGL camera, as a CSS transform from the top-left corner. */
export function noteTransform(pose: NotePose, view: HelixView): string {
  const { cx, noteW, noteH, ppu } = view;
  const hy = horizonY(view);
  const f = ppu * FRONT;
  const depth = CAMERA_Z - pose.z;
  const sin = Math.sin(pose.yaw) / ppu;
  const cos = Math.cos(pose.yaw) / ppu;
  const ux = (cx * sin + f * cos) / FRONT;
  const uy = (hy * sin) / FRONT;
  const uw = sin / FRONT;
  const x = (cx * depth + f * pose.x) / FRONT - (ux * noteW) / 2;
  const y = (hy * depth - f * (pose.y - EYE)) / FRONT - (uy * noteW) / 2 - noteH / 2;
  const w = depth / FRONT - (uw * noteW) / 2;
  if (Math.abs(ux - 1) < 1e-4 && Math.abs(w - 1) < 1e-4) {
    // At rest: whole pixels keep the text sharp
    return `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  const n = (v: number) => v.toFixed(6);
  return `matrix3d(${n(ux)},${n(uy)},0,${uw.toFixed(9)},0,1,0,0,0,0,1,0,${n(x)},${n(y)},0,${n(w)})`;
}

/** Finger travel that moves the helix by one note. */
export function pixelsPerNote(view: HelixView): number {
  const { x, z } = poseAt(1, view);
  return (x / (CAMERA_Z - z)) * FRONT * view.ppu;
}

/** Note to stop on after letting go at `cursor`, moving `velocity` notes a second. */
export function landingIndex(cursor: number, velocity: number, start: number, count: number): number {
  let to = Math.round(cursor + clamp(velocity * 0.24, -8, 8));
  // A short, deliberate nudge still counts as one step
  if (to === start && Math.abs(cursor - start) > 0.22) to += Math.sign(cursor - start);
  return clamp(to, 0, Math.max(0, count - 1));
}

/** Dragging past either end meets growing resistance. */
export function resist(cursor: number, count: number): number {
  const end = Math.max(0, count - 1);
  const over = cursor < 0 ? cursor : cursor > end ? cursor - end : 0;
  if (!over) return cursor;
  return cursor - over + Math.sign(over) * 0.5 * (1 - Math.exp(-Math.abs(over)));
}

/** Largest message size, in pixels, that fits a note without cutting anything off. */
export function messageSize(length: number, noteW: number, noteH: number): number {
  const width = noteW - 48;
  const height = noteH - 148;
  for (let size = 22; size > 13; size--) {
    const lines = Math.ceil((length * size * 0.53) / width + 0.6);
    if (lines * size * 1.45 <= height) return size;
  }
  return 13;
}
