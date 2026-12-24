/* Geometry for the full-screen bounty board. The wall is one flat sheet laid out
   at reading size; a camera decides how much of it the screen shows. */

export interface Camera {
  /** Point of the wall under the middle of the viewing area */
  x: number;
  y: number;
  z: number;
}

export interface WallLayout {
  cols: number;
  rows: number;
  pitchX: number;
  pitchY: number;
  /** Top-left corner of each poster, in reading order */
  cells: Array<{ x: number; y: number }>;
  /** Camera that shows every poster at once */
  wall: Camera;
  /** Zoom at which one poster is comfortable to read */
  nearZoom: number;
}

const GAP = 0.12;
const MAX_GAP = 0.34;
/** Large screens bring a poster a little past its size on the page. */
const NEAR_CEILING = 1.22;
/** Even a two-poster wall leaves room to step closer. */
const WALL_CEILING = 0.72;

export function layoutWall(
  count: number,
  poster: { w: number; h: number },
  view: { w: number; h: number }
): WallLayout {
  const gap = poster.w * GAP;
  const nearZoom = Math.min(NEAR_CEILING, view.h / poster.h, view.w / poster.w);

  let best = { cols: 1, rows: Math.max(1, count), z: 0 };
  for (let cols = 1; cols <= Math.max(1, count); cols++) {
    const rows = Math.max(1, Math.ceil(count / cols));
    const z = Math.min(
      view.w / (cols * poster.w + (cols - 1) * gap),
      view.h / (rows * poster.h + (rows - 1) * gap)
    );
    if (z > best.z + 1e-6) best = { cols, rows, z };
  }

  const { cols, rows } = best;
  const z = Math.min(best.z, nearZoom * WALL_CEILING);
  // Spare room goes between the posters instead of around them.
  const spread = (room: number, size: number, n: number) =>
    n < 2 ? gap : Math.min(poster.w * MAX_GAP, Math.max(gap, (room / z - n * size) / (n - 1)));
  const pitchX = poster.w + spread(view.w, poster.w, cols);
  const pitchY = poster.h + spread(view.h, poster.h, rows);

  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, count - row * cols);
    return {
      x: (i % cols) * pitchX + ((cols - inRow) * pitchX) / 2,
      y: row * pitchY,
    };
  });

  return {
    cols,
    rows,
    pitchX,
    pitchY,
    cells,
    nearZoom,
    wall: {
      x: ((cols - 1) * pitchX + poster.w) / 2,
      y: ((rows - 1) * pitchY + poster.h) / 2,
      z,
    },
  };
}

export function nearestCell(
  layout: WallLayout,
  poster: { w: number; h: number },
  x: number,
  y: number
): number {
  let best = 0;
  let bestD = Infinity;
  const cells = layout.cells;
  const halfW = poster.w / 2;
  const halfH = poster.h / 2;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const d = Math.hypot(c.x + halfW - x, c.y + halfH - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Sideways steps follow reading order, so the end of a row leads to the next. */
export function stepPoster(
  layout: WallLayout,
  from: number,
  dir: "left" | "right" | "up" | "down"
): number {
  const last = layout.cells.length - 1;
  if (dir === "left") return Math.max(0, from - 1);
  if (dir === "right") return Math.min(last, from + 1);
  const row = Math.floor(from / layout.cols) + (dir === "down" ? 1 : -1);
  if (row < 0 || row >= layout.rows) return from;
  let best = from;
  let bestD = Infinity;
  for (let i = row * layout.cols; i <= Math.min(last, (row + 1) * layout.cols - 1); i++) {
    const d = Math.abs(layout.cells[i].x - layout.cells[from].x);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Bare cork allowed past the outermost posters, in screen pixels. */
const EDGE = { x: 28, y: 18 };

/**
 * Keeps the view on the posters. Corner posters rest near the corner of the
 * screen instead of dragging half a screen of empty cork in with them.
 */
export function clampCamera(
  layout: WallLayout,
  poster: { w: number; h: number },
  view: { w: number; h: number },
  cam: Camera
): Camera {
  const axis = (at: number, size: number, seen: number, edge: number) => {
    const min = (seen / 2 - edge) / cam.z;
    const max = size - min;
    return min >= max ? size / 2 : Math.min(max, Math.max(min, at));
  };
  return {
    x: axis(cam.x, (layout.cols - 1) * layout.pitchX + poster.w, view.w, EDGE.x),
    y: axis(cam.y, (layout.rows - 1) * layout.pitchY + poster.h, view.h, EDGE.y),
    z: cam.z,
  };
}

/** Resting camera for one poster. */
export function posterCamera(
  layout: WallLayout,
  poster: { w: number; h: number },
  view: { w: number; h: number },
  index: number
): Camera {
  const c = layout.cells[index];
  return clampCamera(layout, poster, view, {
    x: c.x + poster.w / 2,
    y: c.y + poster.h / 2,
    z: layout.nearZoom,
  });
}

/**
 * Where a released drag should land. A short, clear pull (`travel`, before any
 * edge resistance) steps exactly one poster over, even when both share a view;
 * a long one goes to the poster whose resting view is closest to `at`.
 */
export function releaseTarget(
  layout: WallLayout,
  poster: { w: number; h: number },
  view: { w: number; h: number },
  from: number,
  at: { x: number; y: number },
  travel: { x: number; y: number }
): number {
  const nx = travel.x / layout.pitchX;
  const ny = travel.y / layout.pitchY;
  const reach = Math.max(Math.abs(nx), Math.abs(ny));
  if (reach < 0.16) return from;
  if (reach > 0.6) {
    const fromRest = posterCamera(layout, poster, view, from);
    let best = from;
    let bestD = Math.hypot(fromRest.x - at.x, fromRest.y - at.y);
    for (let i = 0; i < layout.cells.length; i++) {
      if (i === from) continue;
      const rest = posterCamera(layout, poster, view, i);
      const d = Math.hypot(rest.x - at.x, rest.y - at.y);
      if (d < bestD - 0.5) {
        best = i;
        bestD = d;
      }
    }
    if (best !== from) return best;
  }
  if (Math.abs(nx) >= Math.abs(ny)) return stepPoster(layout, from, nx > 0 ? "right" : "left");
  return stepPoster(layout, from, ny > 0 ? "down" : "up");
}

/**
 * Camera part-way through a move. Zoom runs geometrically and the centre follows
 * 1/zoom, which keeps one screen point still, so a poster grows in place instead
 * of swinging across the screen. Long walks at one zoom lean back mid-way.
 */
export function cameraAt(from: Camera, to: Camera, t: number, lean = 0): Camera {
  if (t >= 1) return { ...to };
  const z = from.z * Math.pow(to.z / from.z, t);
  const span = 1 / from.z - 1 / to.z;
  const zooming = Math.abs(Math.log(to.z / from.z)) > 0.05;
  const k = zooming ? (1 / from.z - 1 / z) / span : t;
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    z: zooming ? z : z * (1 - lean * Math.sin(Math.PI * t)),
  };
}
