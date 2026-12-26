/* ============================================================================
   NAKAMA RING
   Where every friend's sail hangs as the crew circles the mast. The front one
   docks on the card, its neighbours climb outward on both sides, and whoever is
   left passes behind the mainsail. No three.js, so it also works without WebGL.
   ============================================================================ */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Slot {
  /** Centre, in CSS pixels. */
  x: number;
  y: number;
  /** Size relative to the front sail. */
  scale: number;
  /** Degrees. Positive turns the sail toward the middle from the left. */
  yaw: number;
}

export interface RingView {
  width: number;
  height: number;
  /** Size of the front sail, which every other one is scaled from. */
  w: number;
  h: number;
  /** Front slot, then the right-hand slots in order. The left side mirrors them. */
  slots: Slot[];
  /** Hidden behind the mainsail. */
  behind: Slot;
  /** Whether the outer sails are large enough to carry a name. */
  named: boolean;
  /** Top of the yard and foot of the mainsail, for the scene. */
  sail: {
    x: number;
    top: number;
    bottom: number;
    maxWidth: number;
    /** Words end here, so nothing busy should fly above it. */
    clear: number;
  };
}

export interface Pose extends Slot {
  opacity: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Space over a sail for its yard, its ring and the end of the line it hangs from. */
const RIGGING = 40;

/** `frame` is where the front sail docks, `panel` the card around it, `title` the heading. */
export function layoutRing(width: number, height: number, frame: Box, panel: Box, title: Box, count = 9): RingView {
  const w = Math.round(frame.width);
  const h = Math.round(frame.height);
  const front: Slot = { x: frame.left + frame.width / 2, y: frame.top + frame.height / 2, scale: 1, yaw: 0 };
  const short = height < 440;
  const cx = panel.left + panel.width / 2;
  const slot = (x: number, y: number, sailW: number, yaw: number): Slot => ({ x, y, scale: sailW / w, yaw });
  const slots = [front];
  const words = title.top + title.height;
  const tall = h / w;

  if (width >= 1200) {
    // Two columns a side, clear of the voyage dock, which opens to full width at 111.25rem
    const dock = width >= 1780 ? 226 : 78;
    const inner = panel.left + panel.width + 22;
    const outer = Math.min(width - dock, cx + 860);
    const gap = 18;
    if (count <= 3) {
      // One friend a side has the whole wing, level with the card and under the heading
      const size = Math.min((outer - inner) * 0.82, 320, ((height - words - RIGGING - 90) / tall) * 0.94);
      const x = inner + (outer - inner) * 0.46;
      const y = Math.max(panel.top + panel.height * 0.24, words + RIGGING + (size * tall) / 2);
      slots.push(slot(x, y, size, -12));
    } else {
      const stack = (size: number) => ({
        rise: size * 1.12 + 22,
        low: Math.min(panel.top + panel.height / 2 - size * 0.12, height - size * 0.66 - 44),
      });
      // The left-hand sails hang under the heading, so on a short window they all get smaller
      let size = Math.min((outer - inner - gap) / 2, 236);
      const top = () => stack(size).low - stack(size).rise * 1.12 - (size * tall) / 2 - RIGGING;
      while (size > 120 && top() < words) size -= 4;
      const { rise, low } = stack(size);
      const x1 = inner + size / 2;
      const x2 = x1 + size + gap;
      slots.push(
        slot(x1, low, size, -10),
        slot(x2, low - rise * 0.12, size, -20),
        slot(x2, low - rise * 1.12, size, -20),
        slot(x1, low - rise, size, -10)
      );
    }
  } else if (width >= 960 && !short) {
    const inner = panel.left + panel.width + 20;
    const size = Math.min(width - 20 - inner, 200);
    const low = Math.max(panel.top + panel.height / 2, words + RIGGING + (size * tall) / 2);
    slots.push(slot(inner + size / 2, low, size, -14), slot(inner + size / 2, low - size * 1.2, size * 0.94, -18));
  } else if (!short) {
    // Phones: a small sail off each quarter, beside the narrow foot of the mainsail
    const size = clamp(width * 0.215, 72, 132);
    slots.push(slot(width - size * 0.6, panel.top - size * 0.62, size, -20));
  }

  // The masthead stands about half a sail's height above the yard, and stays below the words
  const under = (bottom: number) => words + (bottom - words) * 0.33;
  // Held sideways the card takes the right, so the mast stands in the open water on the left
  const x = short ? panel.left / 2 : cx;
  const bottom = short ? height - 72 : width >= 1200 ? panel.top - height * 0.075 : panel.top - 34;
  const beside = width >= 960 && !short;
  const sail = {
    x,
    // Wide screens have the words off to the side; between the two, only the yard must miss them
    top: !beside ? under(bottom) : width >= 1200 ? height * 0.15 : words + 16,
    bottom,
    maxWidth: short ? panel.left * 0.8 : width >= 1200 ? panel.width * 1.06 : Math.min(width * 0.94, 600),
    clear: beside ? 0 : words,
  };
  return {
    width,
    height,
    w,
    h,
    slots,
    behind: {
      x: sail.x,
      y: lerp(sail.top, sail.bottom, 0.45),
      scale: slots[slots.length - 1].scale * (short ? 0.4 : 0.6),
      yaw: 0,
    },
    named: width >= 960 && !short,
    sail,
  };
}

/** Places from the front, the short way round: negative is to the left. */
export function placesFrom(index: number, cursor: number, count: number): number {
  return mod(index - cursor + count / 2, count) - count / 2;
}

/** Where a sail `rel` places from the front hangs, for a crew of `count`. */
export function ringPose(rel: number, count: number, view: RingView): Pose {
  const u = Math.abs(rel);
  const side = rel < 0 ? -1 : 1;
  const { slots, behind } = view;
  const mid = view.behind.x;
  const last = Math.min(slots.length - 1, Math.max(0, Math.floor((count - 1) / 2)));

  let a: Slot;
  let b: Slot;
  let t: number;
  let opacity = 1;
  if (u <= last) {
    const i = Math.min(Math.floor(u), Math.max(0, last - 1));
    a = slots[i];
    b = slots[Math.min(i + 1, last)];
    t = u - i;
  } else {
    a = slots[last];
    b = behind;
    // Gone within half a place, or sooner when the ring closes sooner
    t = clamp((u - last) / Math.min(1, Math.max(0.5, count / 2 - last)), 0, 1);
    opacity = 1 - smooth(clamp(t * 1.7, 0, 1));
  }
  // The front dock need not sit in the middle of its card, so only offsets mirror
  const mirror = (s: Slot) => (s === slots[0] ? s.x : mid + side * (s.x - mid));
  const k = smooth(t);
  return {
    x: lerp(mirror(a), mirror(b), k),
    y: lerp(a.y, b.y, k),
    scale: lerp(a.scale, b.scale, k),
    yaw: lerp(a.yaw, b.yaw, k) * side,
    opacity,
  };
}

/** CSS transform from the top-left corner of a sail. Whole pixels at rest keep the front one sharp. */
export function ringTransform(pose: Pose, view: RingView, bob = 0): string {
  const x = pose.x - view.w / 2;
  const y = pose.y - view.h / 2 + bob;
  if (Math.abs(pose.scale - 1) < 1e-3 && Math.abs(pose.yaw) < 0.05) {
    return `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) perspective(${view.w * 3}px) rotateY(${pose.yaw.toFixed(2)}deg) scale(${pose.scale.toFixed(4)})`;
}

/** Whole place to settle on after letting go at `cursor`, moving `velocity` places a second. */
export function settle(cursor: number, velocity: number, start: number): number {
  const to = Math.round(cursor + clamp(velocity * 0.2, -2, 2));
  // A short, deliberate nudge still counts as one step
  return to === start && Math.abs(cursor - start) > 0.18 ? to + Math.sign(cursor - start) : to;
}

/** Position in the crew for a cursor that may have gone round many times. */
export function crewIndex(cursor: number, count: number): number {
  return mod(Math.round(cursor), count);
}
