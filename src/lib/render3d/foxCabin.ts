import * as THREE from "three";
import { DECK, PAINT, detail, sides } from "./foxLines";
import { Fittings, V, facing, patch } from "./goingMerry";

const { PI, sin, cos, abs, sign } = Math;
const { lerp } = THREE.MathUtils;

/* ============================================================================
   CAPTAIN'S STERN CABIN, HELM & LANTERNS
   Sits on the quarterdeck (y = DECK.aft = 1.95), x = -3.55..-1.95.
   Clears the fox-tail collar (stay clear of x < -3.75) and the balustrade.
   ============================================================================ */

const X_AFT = -3.55;
const X_FORE = -1.95;
const X_MID = (X_AFT + X_FORE) * 0.5; // -2.75
const CABIN_LEN = X_FORE - X_AFT; // 1.60
const Z_WALL = 0.94; // outer plane of crimson planking
const Y_DECK = DECK.aft; // 1.95
const Y_SINK = Y_DECK - 0.1; // 1.85 (walls & posts sink 0.10 below deck)

// Subtle painted-wood crimson tints (kept off PAINT.gold / PAINT.cream so they stay wood)
const CRIMSON_PLANK = [PAINT.crimson, 0xc31c31, 0xa81628] as const;
const CRIMSON_SHINGLE = [PAINT.crimson, 0xc51d32, 0xad1629] as const;
const CRIMSON_RIB = 0x941223;
const GLASS_WINDOW = 0xfff1c4;
const GLASS_LANTERN = 0xffc04a;

// Roof envelope: overhanging all round, staying strictly forward of x = -3.75
const ROOF_X0 = -3.7;
const ROOF_X1 = -1.78;
const ROOF_HALF_W = 1.1;

type Path = (t: number) => THREE.Vector3;

function line(f: Fittings, path: Path, color: number, radius: number, n = 20) {
  const count = detail(n, 6);
  f.curve(
    Array.from({ length: count + 1 }, (_, i) => path(i / count)),
    color,
    radius,
    count,
  );
}

/** Exact 6-sided frustum (stays hexagonal at every detail tier). */
function hexPrism(
  target: Fittings,
  cx: number,
  y0: number,
  y1: number,
  cz: number,
  r0: number,
  r1: number,
  color: number,
) {
  const h = y1 - y0;
  target.add(
    new THREE.CylinderGeometry(r1, r0, h, 6).translate(cx, (y0 + y1) * 0.5, cz),
    color,
  );
}

/** Six straight horizontal bars joining the corners of a hexagon. */
function hexRing(
  f: Fittings,
  cx: number,
  y: number,
  cz: number,
  r: number,
  tubeR: number,
  color: number,
) {
  for (let i = 0; i < 6; i++) {
    const a0 = (i * PI) / 3;
    const a1 = ((i + 1) * PI) / 3;
    const p0 = V(cx + r * sin(a0), y, cz + r * cos(a0));
    const p1 = V(cx + r * sin(a1), y, cz + r * cos(a1));
    // Slight extension past each vertex so bars meet solidly at corners
    const dir = p1.clone().sub(p0).normalize();
    f.rod(
      p0.clone().addScaledVector(dir, -tubeR * 0.5),
      p1.clone().addScaledVector(dir, tubeR * 0.5),
      color,
      tubeR,
      tubeR,
      6,
    );
  }
}

/* ----------------------------------------------------------------------------
   ROOF SURFACE PARAMETRICS
   u: 0 (aft, x = -3.70) .. 1 (fore, x = -1.78)
   v: 0 (port, w = -1)   .. 1 (starboard, w = +1)
   Barrel vault with subtle kitsune-shrine upswept eaves & corners.
   ---------------------------------------------------------------------------- */

function roofOuter(u: number, v: number): THREE.Vector3 {
  const w = 2 * v - 1;
  const aw = abs(w);
  const eu = 2 * u - 1;
  const aeu = abs(eu);

  const arch = Math.max(0, 1 - w * w) ** 0.78;
  const eaveBell = Math.max(0, (aw - 0.65) / 0.35);
  const bellLift = 0.032 * eaveBell * eaveBell;
  const corner = aw ** 2.6 * aeu ** 2.6;

  // Keep aft corners strictly clear of x = -3.75; allow gentle fore flare
  const xFlare = eu > 0 ? 0.02 * corner : 0;
  const x = lerp(ROOF_X0, ROOF_X1, u) + xFlare;
  const y = 2.98 + 0.75 * arch + bellLift + 0.095 * corner;
  const z = ROOF_HALF_W * w + 0.045 * sign(w) * corner;
  return V(x, y, z);
}

function roofInner(u: number, v: number): THREE.Vector3 {
  const w = 2 * v - 1;
  const aw = abs(w);
  const p = roofOuter(u, v);
  p.y -= lerp(0.11, 0.082, aw * aw);
  return p;
}

function roofNormal(u: number, v: number): THREE.Vector3 {
  const du = 0.01;
  const dv = 0.01;
  const pu = roofOuter(Math.min(1, u + du), v).sub(roofOuter(Math.max(0, u - du), v));
  const pv = roofOuter(u, Math.min(1, v + dv)).sub(roofOuter(u, Math.max(0, v - dv)));
  const n = pv.cross(pu).normalize();
  return n.y < 0 ? n.negate() : n;
}

function roofOffset(u: number, v: number, dist: number): THREE.Vector3 {
  return roofOuter(u, v).addScaledVector(roofNormal(u, v), dist);
}

/** Approximate roof inner height at a given (x, z) inside the cabin span. */
function roofInnerYAt(x: number, z: number): number {
  const u = THREE.MathUtils.clamp((x - ROOF_X0) / (ROOF_X1 - ROOF_X0), 0, 1);
  const w = THREE.MathUtils.clamp(z / ROOF_HALF_W, -1, 1);
  return roofInner(u, (w + 1) * 0.5).y;
}

/* ----------------------------------------------------------------------------
   WALLS, VERTICAL PLANK SEAMS, CORNER POSTS, PLINTH & TOP PLATE
   ---------------------------------------------------------------------------- */

function buildWallsAndFraming(f: Fittings) {
  // 1. Solid structural inner core (dark crimson) — provides real recessed seam
  //    backing and guarantees zero light leaks or cracks from any angle.
  const coreTop = 3.22;
  const coreH = coreTop - Y_SINK;
  f.box(
    V(X_MID, Y_SINK + coreH * 0.5, 0),
    PAINT.crimsonDark,
    CABIN_LEN - 0.03, // -3.535..-1.965 (recessed 0.015 behind planks)
    coreH,
    (Z_WALL - 0.015) * 2, // ±0.925 (recessed 0.015 behind planks)
  );

  // 2. Flank vertical crimson boarding (port & starboard)
  const flankPlanks = 14;
  const plankSpanX = CABIN_LEN - 0.14; // between corner posts
  const pitchX = plankSpanX / flankPlanks;
  const wallTop = 3.19; // sinks cleanly into roof underside (y_inner ≈ 3.17)
  const wallH = wallTop - Y_SINK;
  const wallCy = Y_SINK + wallH * 0.5;

  for (const s of sides) {
    for (let i = 0; i < flankPlanks; i++) {
      const px = X_AFT + 0.07 + (i + 0.5) * pitchX;
      f.box(
        V(px, wallCy, s * (Z_WALL - 0.015)),
        CRIMSON_PLANK[i % CRIMSON_PLANK.length],
        pitchX - 0.012, // 0.012 crisp recessed seam between boards
        wallH,
        0.03,
      );
    }
  }

  // 3. Aft & Fore vertical crimson boarding
  const endPlanks = 16;
  const plankSpanZ = (Z_WALL - 0.07) * 2;
  const pitchZ = plankSpanZ / endPlanks;
  const doorHalfW = 0.255;
  const doorArchY = 2.55;

  for (let i = 0; i < endPlanks; i++) {
    const pz = -(Z_WALL - 0.07) + (i + 0.5) * pitchZ;
    const col = CRIMSON_PLANK[(i + 1) % CRIMSON_PLANK.length];

    // Aft wall (continuous boarding)
    f.box(
      V(X_AFT + 0.015, wallCy, pz),
      col,
      0.03,
      wallH,
      pitchZ - 0.012,
    );

    // Fore wall (cut cleanly around arched doorway opening to prevent z-fighting)
    if (abs(pz) > doorHalfW - 0.01) {
      f.box(
        V(X_FORE - 0.015, wallCy, pz),
        col,
        0.03,
        wallH,
        pitchZ - 0.012,
      );
    } else {
      // Short upper board above the semicircular door arch
      const archTopAtZ =
        doorArchY + Math.sqrt(Math.max(0, doorHalfW * doorHalfW - pz * pz));
      const y0 = archTopAtZ - 0.015;
      const h = wallTop - y0;
      if (h > 0.02) {
        f.box(V(X_FORE - 0.015, y0 + h * 0.5, pz), col, 0.03, h, pitchZ - 0.012);
      }
    }
  }

  // 4. Four thick cream corner posts with base/cap collars & gold trim rings
  const postTop = 3.2; // sinks ~0.04 into roof underside, stays ~0.05 below outer roof
  const postH = postTop - Y_SINK;
  const postCy = Y_SINK + postH * 0.5;

  for (const x of [X_AFT, X_FORE]) {
    const dx = x === X_FORE ? 1 : -1;
    for (const s of sides) {
      // Main square timber post
      f.box(V(x, postCy, s * Z_WALL), PAINT.cream, 0.13, postH, 0.13);
      // Rounded outer corner bead for chunky storybook softness
      f.rod(
        V(x + dx * 0.048, Y_SINK, s * (Z_WALL + 0.048)),
        V(x + dx * 0.048, postTop, s * (Z_WALL + 0.048)),
        PAINT.cream,
        0.024,
        0.024,
        8,
      );
      // Stepped base plinth collar (sunk below deck)
      f.box(V(x, Y_DECK + 0.03, s * Z_WALL), PAINT.cream, 0.165, 0.28, 0.165);
      // Gold band right above plinth collar
      f.box(V(x, Y_DECK + 0.185, s * Z_WALL), PAINT.gold, 0.15, 0.026, 0.15);
      // Capital collar under eaves
      f.box(V(x, 2.97, s * Z_WALL), PAINT.cream, 0.162, 0.11, 0.162);
      f.box(V(x, 2.905, s * Z_WALL), PAINT.gold, 0.148, 0.024, 0.148);
    }
  }

  // 5. Cream Plinth (baseboard) all round — sunk 0.10 into deck, interrupted at front door
  const plinthTop = Y_DECK + 0.145; // 2.095
  const plinthH = plinthTop - Y_SINK;
  const plinthCy = Y_SINK + plinthH * 0.5;

  // Flank plinths + rounded upper moulding
  for (const s of sides) {
    f.box(
      V(X_MID, plinthCy, s * (Z_WALL + 0.01)),
      PAINT.cream,
      CABIN_LEN + 0.04,
      plinthH,
      0.085,
    );
    f.rod(
      V(X_AFT - 0.02, plinthTop, s * (Z_WALL + 0.045)),
      V(X_FORE + 0.02, plinthTop, s * (Z_WALL + 0.045)),
      PAINT.cream,
      0.022,
      0.022,
      8,
    );
  }
  // Aft plinth + rounded lip
  f.box(
    V(X_AFT - 0.01, plinthCy, 0),
    PAINT.cream,
    0.085,
    plinthH,
    Z_WALL * 2 + 0.04,
  );
  f.rod(
    V(X_AFT - 0.045, plinthTop, -Z_WALL - 0.02),
    V(X_AFT - 0.045, plinthTop, Z_WALL + 0.02),
    PAINT.cream,
    0.022,
    0.022,
    8,
  );
  // Fore plinth (left and right of front doorway)
  for (const s of sides) {
    const zInner = 0.295;
    const zOuter = Z_WALL + 0.02;
    const w = zOuter - zInner;
    const zc = s * (zInner + w * 0.5);
    f.box(V(X_FORE + 0.01, plinthCy, zc), PAINT.cream, 0.085, plinthH, w);
    f.rod(
      V(X_FORE + 0.045, plinthTop, s * zInner),
      V(X_FORE + 0.045, plinthTop, s * zOuter),
      PAINT.cream,
      0.022,
      0.022,
      8,
    );
  }

  // 6. Cream Top Plate / Cornice all round (sealing cleanly up to the roof soffit)
  const plateBot = 2.915;
  const plateTop = 3.165; // sinks cleanly into flank roof underside
  const plateH = plateTop - plateBot;
  const plateCy = plateBot + plateH * 0.5;

  for (const s of sides) {
    // Upper frieze board tucked behind eaves
    f.box(
      V(X_MID, plateCy, s * (Z_WALL + 0.008)),
      PAINT.cream,
      CABIN_LEN + 0.04,
      plateH,
      0.075,
    );
    // Chunky lower cornice lip + gold fillet
    f.rod(
      V(X_AFT - 0.02, plateBot + 0.018, s * (Z_WALL + 0.044)),
      V(X_FORE + 0.02, plateBot + 0.018, s * (Z_WALL + 0.044)),
      PAINT.cream,
      0.026,
      0.026,
      8,
    );
    f.rod(
      V(X_AFT + 0.05, plateBot - 0.008, s * (Z_WALL + 0.032)),
      V(X_FORE - 0.05, plateBot - 0.008, s * (Z_WALL + 0.032)),
      PAINT.gold,
      0.013,
      0.013,
      6,
    );
  }

  // Fore & Aft horizontal tie beams (bottom of gables)
  for (const [x, dx] of [
    [X_AFT, -1],
    [X_FORE, 1],
  ] as const) {
    f.box(
      V(x + dx * 0.01, 2.975, 0),
      PAINT.cream,
      0.085,
      0.125,
      Z_WALL * 2 + 0.04,
    );
    f.rod(
      V(x + dx * 0.048, 2.925, -Z_WALL - 0.02),
      V(x + dx * 0.048, 2.925, Z_WALL + 0.02),
      PAINT.cream,
      0.026,
      0.026,
      8,
    );
    f.rod(
      V(x + dx * 0.036, 2.902, -Z_WALL + 0.05),
      V(x + dx * 0.036, 2.902, Z_WALL - 0.05),
      PAINT.gold,
      0.013,
      0.013,
      6,
    );
  }
}

/* ----------------------------------------------------------------------------
   FRONT PANELLED DOUBLE DOOR (BOW SIDE, x = X_FORE = -1.95)
   Round-topped cream frame, raised teak panels, gold knobs & strap hinges.
   ---------------------------------------------------------------------------- */

function buildDoor(f: Fittings) {
  const halfW = 0.255; // opening half-width
  const jambTop = 2.55; // spring line of semicircular arch (apex = 2.805)
  const archR = halfW;

  // Threshold step sunk into quarterdeck
  f.box(V(X_FORE + 0.045, Y_DECK + 0.005, 0), PAINT.teakDark, 0.16, 0.13, 0.72);
  f.box(V(X_FORE + 0.055, Y_DECK + 0.068, 0), PAINT.teakLight, 0.15, 0.028, 0.68);
  f.rod(
    V(X_FORE + 0.125, Y_DECK + 0.065, -0.34),
    V(X_FORE + 0.125, Y_DECK + 0.065, 0.34),
    PAINT.gold,
    0.012,
    0.012,
    6,
  );

  // Solid dark backing inside doorway (recessed cleanly behind door leaves)
  f.box(
    V(X_FORE - 0.02, (Y_DECK + jambTop) * 0.5, 0),
    PAINT.teakDark,
    0.04,
    jambTop - Y_DECK + 0.04,
    halfW * 2 + 0.04,
  );

  // Two recessed teak door leaves (left & right of z = 0)
  const leafFaceX = X_FORE + 0.032; // proud of dark backing (+0.032), recessed behind frame (+0.068)
  for (const s of sides) {
    const leafW = halfW - 0.012;
    const zc = s * (halfW * 0.5 + 0.004);
    // Main vertical leaf body (x: X_FORE .. leafFaceX)
    f.box(
      V(leafFaceX - 0.016, (Y_DECK + 0.07 + jambTop) * 0.5, zc),
      PAINT.teak,
      0.032,
      jambTop - (Y_DECK + 0.07) + 0.01,
      leafW,
    );
    // Lower raised bevelled panel
    f.box(V(leafFaceX + 0.004, 2.19, zc), PAINT.teakDark, 0.014, 0.22, leafW - 0.055);
    f.box(V(leafFaceX + 0.013, 2.19, zc), PAINT.teakLight, 0.012, 0.18, leafW - 0.085);
    // Upper raised panel
    f.box(V(leafFaceX + 0.004, 2.42, zc), PAINT.teakDark, 0.014, 0.16, leafW - 0.055);
    f.box(V(leafFaceX + 0.013, 2.42, zc), PAINT.teakLight, 0.012, 0.125, leafW - 0.085);

    // Gold doorknob with escutcheon plate
    const knobZ = s * 0.055;
    const knobY = 2.31;
    f.box(V(leafFaceX + 0.006, knobY, knobZ), PAINT.gold, 0.014, 0.07, 0.032);
    f.rod(
      V(leafFaceX + 0.005, knobY, knobZ),
      V(leafFaceX + 0.038, knobY, knobZ),
      PAINT.gold,
      0.011,
      0.009,
      8,
    );
    f.ball(V(leafFaceX + 0.044, knobY, knobZ), PAINT.gold, 0.022, 0.022, 0.022, 10);

    // Decorative iron/gold strap hinges near outer jambs
    for (const hy of [2.14, 2.46]) {
      f.box(V(leafFaceX + 0.007, hy, s * (halfW - 0.048)), PAINT.iron, 0.014, 0.026, 0.085);
      f.ball(V(leafFaceX + 0.015, hy, s * (halfW - 0.022)), PAINT.gold, 0.011, 0.011, 0.011, 6);
    }
  }

  // Horizontal transom bar separating rectangular leaves from arched fanlight
  f.box(V(leafFaceX + 0.006, jambTop, 0), PAINT.teakDark, 0.036, 0.028, halfW * 2 + 0.01);

  // Semicircular upper tympanum (strictly above jambTop, zero overlap with leaves)
  const fanSegs = detail(16, 10);
  f.add(
    facing(
      patch(fanSegs, 1, (u, v) => {
        const a = u * PI;
        const r = v * (archR + 0.006);
        return V(leafFaceX - 0.004, jambTop + r * sin(a), r * cos(a));
      }),
      () => V(1, 0, 0),
    ),
    PAINT.teak,
  );
  // Radial sunburst ribs & center boss inside the semicircular fanlight
  for (let i = 1; i <= 5; i++) {
    const a = (i * PI) / 6;
    f.rod(
      V(leafFaceX + 0.004, jambTop + 0.015, 0),
      V(leafFaceX + 0.004, jambTop + (archR - 0.008) * sin(a), (archR - 0.008) * cos(a)),
      PAINT.gold,
      0.009,
      0.008,
      6,
    );
  }
  f.ball(V(leafFaceX + 0.008, jambTop + 0.018, 0), PAINT.gold, 0.024, 0.028, 0.038, 8);

  // Center astragal seam bar running between the two rectangular door leaves
  f.box(
    V(leafFaceX + 0.008, (Y_DECK + 0.07 + jambTop) * 0.5, 0),
    PAINT.teakDark,
    0.018,
    jambTop - (Y_DECK + 0.07),
    0.018,
  );

  // Fat cream jambs (sunk 0.035 into wall, protruding to X_FORE + 0.068)
  const frameOutX = X_FORE + 0.068;
  const frameInX = X_FORE - 0.035;
  const frameDepth = frameOutX - frameInX;
  const frameCx = (frameOutX + frameInX) * 0.5;

  for (const s of sides) {
    const jz = s * (halfW + 0.032);
    f.box(
      V(frameCx, (Y_SINK + jambTop) * 0.5, jz),
      PAINT.cream,
      frameDepth,
      jambTop - Y_SINK + 0.02,
      0.068,
    );
    // Small base plinth block on each jamb
    f.box(V(frameCx + 0.008, Y_DECK + 0.1, jz), PAINT.cream, frameDepth + 0.016, 0.14, 0.082);
    // Impost capital at spring line of arch
    f.box(V(frameCx + 0.008, jambTop, jz), PAINT.cream, frameDepth + 0.016, 0.048, 0.088);
    f.box(V(frameCx + 0.014, jambTop - 0.026, jz), PAINT.gold, frameDepth + 0.01, 0.016, 0.082);
  }

  // Round-topped chunky cream arch frame (swept solid band + rounded outer bead)
  const archRIn = halfW;
  const archROut = halfW + 0.068;
  const archSegs = detail(20, 12);

  // Front face of arch
  f.add(
    facing(
      patch(archSegs, 1, (u, v) => {
        const a = u * PI;
        const r = lerp(archRIn, archROut, v);
        return V(frameOutX, jambTop + r * sin(a), r * cos(a));
      }),
      () => V(1, 0, 0),
    ),
    PAINT.cream,
  );
  // Inner soffit of arch (visible looking into doorway)
  f.add(
    facing(
      patch(archSegs, 1, (u, v) => {
        const a = u * PI;
        return V(lerp(frameInX, frameOutX, v), jambTop + archRIn * sin(a), archRIn * cos(a));
      }),
      (p) => V(0, jambTop - p.y, -p.z),
    ),
    PAINT.cream,
  );
  // Outer rim of arch
  f.add(
    facing(
      patch(archSegs, 1, (u, v) => {
        const a = u * PI;
        return V(lerp(frameInX, frameOutX, v), jambTop + archROut * sin(a), archROut * cos(a));
      }),
      (p) => V(0, p.y - jambTop, p.z),
    ),
    PAINT.cream,
  );
  // Chunky rounded cream outer bead & gold keystone at apex
  line(
    f,
    (t) => {
      const a = t * PI;
      return V(frameOutX - 0.006, jambTop + archROut * sin(a), archROut * cos(a));
    },
    PAINT.cream,
    0.022,
    20,
  );
  f.box(V(frameOutX + 0.004, jambTop + archR + 0.036, 0), PAINT.gold, 0.042, 0.088, 0.068);
  f.ball(V(frameOutX + 0.024, jambTop + archR + 0.036, 0), PAINT.gold, 0.018, 0.024, 0.018, 8);
}

/* ----------------------------------------------------------------------------
   MULLIONED WINDOWS (FRONT x2, PORT x2, STARBOARD x2, AFT x1)
   Fat cream frames, protruding sills, tiny gold details, glowing glass 0.03 in.
   ---------------------------------------------------------------------------- */

interface WindowSpec {
  /** Center on the exterior wall plane. */
  center: THREE.Vector3;
  /** Outward unit normal of the wall (+X, -X, +Z, or -Z). */
  normal: THREE.Vector3;
  /** Horizontal unit vector along the wall. */
  right: THREE.Vector3;
  /** Outer width of the cream frame (excluding sill overhang). */
  width: number;
  /** Outer height of the cream frame (excluding sill & lintel). */
  height: number;
  cols: number;
  rows: number;
}

function buildWindow(f: Fittings, glass: Fittings, spec: WindowSpec) {
  const { center, normal, right, width, height, cols, rows } = spec;
  const up = V(0, 1, 0);

  // Place an axis-aligned box in the window's local (right, up, normal) frame.
  const placeBox = (
    target: Fittings,
    color: number,
    uOff: number,
    vOff: number,
    dIn: number,
    dOut: number,
    w: number,
    h: number,
  ) => {
    const depth = dOut - dIn;
    const dMid = (dIn + dOut) * 0.5;
    const pos = center
      .clone()
      .addScaledVector(right, uOff)
      .addScaledVector(up, vOff)
      .addScaledVector(normal, dMid);
    const sx = abs(right.x) * w + abs(normal.x) * depth;
    const sz = abs(right.z) * w + abs(normal.z) * depth;
    target.box(pos, color, sx, h, sz);
  };

  const pt = (uOff: number, vOff: number, dOff: number) =>
    center
      .clone()
      .addScaledVector(right, uOff)
      .addScaledVector(up, vOff)
      .addScaledVector(normal, dOff);

  const bar = 0.052; // fat cream outer frame thickness
  const innerW = width - bar * 2;
  const innerH = height - bar * 2;
  const frameOut = 0.058;
  const frameIn = -0.038; // sinks 0.038 into wall

  // 1. Glowing glass pane (0xfff1c4), outer face at +0.024 -> set 0.034 inside frame!
  placeBox(glass, GLASS_WINDOW, 0, 0, -0.012, 0.024, innerW + 0.02, innerH + 0.02);

  // 2. Fat cream outer frame (top, bottom, left, right)
  placeBox(f, PAINT.cream, 0, height * 0.5 - bar * 0.5, frameIn, frameOut, width, bar);
  placeBox(f, PAINT.cream, 0, -height * 0.5 + bar * 0.5, frameIn, frameOut, width, bar);
  placeBox(f, PAINT.cream, -width * 0.5 + bar * 0.5, 0, frameIn, frameOut, bar, innerH + 0.01);
  placeBox(f, PAINT.cream, width * 0.5 - bar * 0.5, 0, frameIn, frameOut, bar, innerH + 0.01);

  // 3. Recessed cream mullions dividing panes (split per column so intersections never z-fight)
  const mullionOut = 0.044; // recessed 0.014 behind outer frame face, proud of glass by 0.020
  const mBar = 0.026;
  for (let c = 1; c < cols; c++) {
    const u = -innerW * 0.5 + (innerW * c) / cols;
    placeBox(f, PAINT.cream, u, 0, 0.012, mullionOut, mBar, innerH + 0.02);
  }
  const colW = innerW / cols;
  for (let r = 1; r < rows; r++) {
    const v = -innerH * 0.5 + (innerH * r) / rows;
    for (let c = 0; c < cols; c++) {
      const uLeft = -innerW * 0.5 + c * colW + (c === 0 ? -0.01 : mBar * 0.5);
      const uRight = -innerW * 0.5 + (c + 1) * colW - (c === cols - 1 ? -0.01 : mBar * 0.5);
      placeBox(f, PAINT.cream, (uLeft + uRight) * 0.5, v, 0.012, mullionOut, uRight - uLeft, mBar);
    }
  }

  // 4. Chunky protruding cream sill + rounded front lip + tiny gold corbels
  const sillW = width + 0.088;
  const sillH = 0.056;
  const sillY = -height * 0.5 - sillH * 0.36;
  placeBox(f, PAINT.cream, 0, sillY, frameIn, 0.086, sillW, sillH);
  f.rod(
    pt(-sillW * 0.5, sillY, 0.086),
    pt(sillW * 0.5, sillY, 0.086),
    PAINT.cream,
    0.024,
    0.024,
    8,
  );
  // Two tiny gold corbel brackets supporting the sill
  for (const s of sides) {
    const cu = s * (width * 0.36);
    placeBox(f, PAINT.gold, cu, sillY - 0.044, -0.02, 0.064, 0.036, 0.042);
    f.ball(pt(cu, sillY - 0.058, 0.056), PAINT.gold, 0.017, 0.017, 0.017, 6);
  }

  // 5. Cream top lintel cap + tiny gold corner rosettes & crown stud
  const lintelW = width + 0.072;
  const lintelH = 0.048;
  const lintelY = height * 0.5 + lintelH * 0.34;
  placeBox(f, PAINT.cream, 0, lintelY, frameIn, 0.076, lintelW, lintelH);
  f.rod(
    pt(-lintelW * 0.5, lintelY + 0.01, 0.074),
    pt(lintelW * 0.5, lintelY + 0.01, 0.074),
    PAINT.cream,
    0.016,
    0.016,
    6,
  );

  // Tiny gold studs at top corners & center crown of lintel
  for (const s of sides) {
    f.ball(
      pt(s * (width * 0.5 - bar * 0.5), height * 0.5 - bar * 0.5, frameOut + 0.004),
      PAINT.gold,
      0.017,
      0.017,
      0.017,
      6,
    );
  }
  placeBox(f, PAINT.gold, 0, lintelY + 0.002, 0.06, 0.088, 0.065, 0.036);
}

function buildAllWindows(f: Fittings, glass: Fittings) {
  // Front wall (bow side): one window either side of the double door
  for (const s of sides) {
    buildWindow(f, glass, {
      center: V(X_FORE, 2.5, s * 0.6),
      normal: V(1, 0, 0),
      right: V(0, 0, 1),
      width: 0.36,
      height: 0.44,
      cols: 2,
      rows: 2,
    });
  }

  // Port & Starboard flanks: two mullioned windows each
  for (const s of sides) {
    for (const wx of [-3.11, -2.39]) {
      buildWindow(f, glass, {
        center: V(wx, 2.51, s * Z_WALL),
        normal: V(0, 0, s),
        right: V(1, 0, 0),
        width: 0.48,
        height: 0.48,
        cols: 2,
        rows: 2,
      });
    }
  }

  // Aft wall: one wide mullioned window (3x2 panes)
  buildWindow(f, glass, {
    center: V(X_AFT, 2.51, 0),
    normal: V(-1, 0, 0),
    right: V(0, 0, 1),
    width: 0.94,
    height: 0.48,
    cols: 3,
    rows: 2,
  });
}

/* ----------------------------------------------------------------------------
   BARREL ROOF, SHINGLE COURSES, GOLD EDGE MOULDING, GABLES & PAW-PRINT CREST
   ---------------------------------------------------------------------------- */

function buildRoofAndGables(f: Fittings) {
  const colsU = detail(20, 10);
  const rowsV = detail(24, 12);

  // 1. Base outer shell (crimsonDark underlayment — shows cleanly in deep seams)
  f.add(
    facing(patch(colsU, rowsV, roofOuter), (p) => V(0, 1.0, p.z * 0.85)),
    PAINT.crimsonDark,
  );

  // 2. Closed underside soffit (warm dark teak/crimson wood ceiling under eaves)
  f.add(
    facing(patch(colsU, rowsV, roofInner), (p) => V(0, -1.0, -p.z * 0.85)),
    PAINT.crimsonDark,
  );

  // 3. Closed solid fascia edges on all 4 sides (no paper-thin open shell!)
  // Port & Starboard eave edges (v = 0 and v = 1)
  for (const [vEdge, s] of [
    [0, -1],
    [1, 1],
  ] as const) {
    f.add(
      facing(
        patch(colsU, 1, (u, t) => roofInner(u, vEdge).lerp(roofOuter(u, vEdge), t)),
        () => V(0, 0, s),
      ),
      PAINT.crimson,
    );
  }
  // Aft & Fore gable verge edges (u = 0 and u = 1)
  for (const [uEdge, dir] of [
    [0, -1],
    [1, 1],
  ] as const) {
    f.add(
      facing(
        patch(rowsV, 1, (v, t) => roofInner(uEdge, v).lerp(roofOuter(uEdge, v), t)),
        () => V(dir, 0, 0),
      ),
      PAINT.crimson,
    );
  }

  // 4. Stepped overlapping shingle courses (6 courses per slope, port & starboard)
  const courses = 6;
  const courseU = detail(16, 8);
  for (const s of sides) {
    for (let k = 0; k < courses; k++) {
      // w0 is eave-side edge of this course, w1 is ridge-side edge
      const a0 = 1 - k / courses;
      const a1 = 1 - (k + 1) / courses;
      const v0 = (s * a0 + 1) * 0.5;
      const v1 = (s * a1 + 1) * 0.5;
      const tint = CRIMSON_SHINGLE[k % CRIMSON_SHINGLE.length];

      // Sloped shingle face: proud +0.028 at lower edge, +0.013 at upper edge
      f.add(
        facing(
          patch(courseU, 1, (u, t) => roofOffset(u, lerp(v0, v1, t), lerp(0.028, 0.013, t))),
          (p) => V(0, 1.0, p.z * 0.85),
        ),
        tint,
      );
      // Closed stepped bottom lip of each shingle course (real thickness)
      f.add(
        facing(
          patch(courseU, 1, (u, t) => roofOffset(u, v0, lerp(0.004, 0.028, t))),
          () => V(0, -0.35, s),
        ),
        PAINT.crimsonDark,
      );
    }
  }

  // 5. Raised crosswise ribs/batten courses sweeping port-to-starboard across barrel
  const ribCount = 11;
  for (let i = 1; i <= ribCount; i++) {
    const u = i / (ribCount + 1);
    line(
      f,
      (t) => roofOffset(u, t, 0.024),
      CRIMSON_RIB,
      0.016,
      16,
    );
  }

  // 6. Chunky crimson & gold ridge beam with upturned shrine finials
  line(
    f,
    (t) => roofOffset(t, 0.5, 0.032),
    PAINT.crimsonDark,
    0.044,
    18,
  );
  line(
    f,
    (t) => roofOffset(t, 0.5, 0.064),
    PAINT.gold,
    0.024,
    18,
  );
  // Upturned shrine ridge end finials (staying strictly forward of x = -3.75)
  for (const [uEnd, dir] of [
    [0, -1],
    [1, 1],
  ] as const) {
    const base = roofOffset(uEnd, 0.5, 0.055);
    const tip = base.clone().add(V(dir * 0.012, 0.078, 0));
    f.rod(base.clone().add(V(-dir * 0.04, -0.02, 0)), tip, PAINT.gold, 0.032, 0.016, 8);
    f.ball(tip, PAINT.gold, 0.026, 0.026, 0.026, 8);
  }

  // 7. Rolled gold edge moulding wrapping all 4 edges + gold corner ornaments
  const edgeR = 0.034;
  // Port & Starboard eave gold mouldings
  for (const vEdge of [0, 1]) {
    line(
      f,
      (t) => roofInner(t, vEdge).lerp(roofOuter(t, vEdge), 0.55),
      PAINT.gold,
      edgeR,
      20,
    );
  }
  // Aft & Fore gable verge gold mouldings
  for (const uEdge of [0, 1]) {
    line(
      f,
      (t) => roofInner(uEdge, t).lerp(roofOuter(uEdge, t), 0.55),
      PAINT.gold,
      edgeR,
      22,
    );
  }
  // Four upswept gold corner finials (note: aft x = -3.70, radius 0.045 -> -3.745, clear of -3.75!)
  for (const uEnd of [0, 1]) {
    for (const vEnd of [0, 1]) {
      const c = roofInner(uEnd, vEnd).lerp(roofOuter(uEnd, vEnd), 0.65);
      f.ball(c, PAINT.gold, 0.044, 0.048, 0.044, 10);
    }
  }

  // 8. Cream-boarded gable ends (Fore at X_FORE = -1.95, Aft at X_AFT = -3.55)
  const gableSegs = detail(20, 10);
  const gableBoards = 14;
  const gableSpanZ = (Z_WALL - 0.04) * 2;
  const gablePitch = gableSpanZ / gableBoards;
  const gableY0 = 2.98;

  for (const [gx, dir] of [
    [X_AFT, -1],
    [X_FORE, 1],
  ] as const) {
    const uGable = (gx - ROOF_X0) / (ROOF_X1 - ROOF_X0);

    // Solid dark lunette backing recessed behind cream boards (seam shadows + zero leaks)
    f.add(
      facing(
        patch(gableSegs, 1, (t, v) => {
          const z = lerp(-Z_WALL + 0.02, Z_WALL - 0.02, t);
          const yTop = roofInnerYAt(gx, z) + 0.045;
          return V(gx - dir * 0.018, lerp(gableY0, yTop, v), z);
        }),
        () => V(dir, 0, 0),
      ),
      PAINT.teakDark,
    );

    // Individual vertical cream gable boards with crisp seams
    for (let i = 0; i < gableBoards; i++) {
      const bz = -(Z_WALL - 0.04) + (i + 0.5) * gablePitch;
      const bw = gablePitch - 0.011;
      const zOuter = abs(bz) + bw * 0.5;
      // Extend 0.042 into roof thickness at board's outer edge (sunk in, never pokes through)
      const yTop = roofInnerYAt(gx, zOuter) + 0.042;
      const h = yTop - gableY0;
      if (h > 0.02) {
        f.box(
          V(gx - dir * 0.002, gableY0 + h * 0.5, bz),
          PAINT.cream,
          0.028,
          h,
          bw,
        );
      }
    }

    // Curved cream gable arch trim tucked cleanly against the roof underside
    line(
      f,
      (t) => {
        const w = lerp(-0.85, 0.85, t);
        const p = roofInner(uGable, (w + 1) * 0.5);
        return V(gx + dir * 0.014, p.y - 0.005, p.z);
      },
      PAINT.cream,
      0.032,
      18,
    );
  }

  // 9. Small gold paw-print crest in relief on the front gable (x = X_FORE, z = 0, y ≈ 3.33)
  buildPawCrest(f, X_FORE + 0.012, 3.33);
}

function buildPawCrest(f: Fittings, faceX: number, cy: number) {
  // Subtle crimson medallion backing sunk into the cream gable for contrast
  f.rod(
    V(faceX - 0.02, cy, 0),
    V(faceX + 0.014, cy, 0),
    PAINT.crimson,
    0.185,
    0.18,
    detail(24, 14),
  );
  // Gold crest border ring
  f.add(
    new THREE.TorusGeometry(0.188, 0.018, 6, detail(24, 14))
      .rotateY(PI * 0.5)
      .translate(faceX + 0.015, cy, 0),
    PAINT.gold,
  );
  // Small gold crown stud at top of crest ring
  f.ball(V(faceX + 0.02, cy + 0.195, 0), PAINT.gold, 0.022, 0.026, 0.022, 8);

  // Fox paw-print in proud gold relief (sunk into the medallion)
  const pawX = faceX + 0.016;
  // Main central trilobe pad
  f.ball(V(pawX, cy - 0.035, 0), PAINT.gold, 0.026, 0.052, 0.056, 10);
  for (const s of sides) {
    f.ball(V(pawX, cy - 0.062, s * 0.044), PAINT.gold, 0.024, 0.04, 0.038, 8);
  }
  // Four arched toe beans
  const toes: readonly [number, number, number][] = [
    [-0.095, 0.032, 0.35],
    [-0.036, 0.078, 0.12],
    [0.036, 0.078, -0.12],
    [0.095, 0.032, -0.35],
  ];
  for (const [tz, ty, tilt] of toes) {
    f.add(
      new THREE.SphereGeometry(1, 8, 6)
        .scale(0.024, 0.038, 0.026)
        .rotateX(tilt)
        .translate(pawX, cy + ty, tz),
      PAINT.gold,
    );
  }
}

/* ----------------------------------------------------------------------------
   HELM: SPOKED SHIP'S WHEEL (8 HANDLES, GOLD HUB) ON TURNED PEDESTAL
   Stands on the quarterdeck at x ≈ -1.72, facing the bow (+X).
   ---------------------------------------------------------------------------- */

function buildHelm(f: Fittings) {
  const pedX = -1.73;
  const wheelX = -1.65; // mounted cleanly on forward face, stays aft of DECK.aftX (-1.55)
  const hubY = 2.55;
  const pedSegs = detail(16, 10);

  // 1. Turned pedestal sunk 0.06 into quarterdeck (y = 1.89..2.65)
  const base = (y: number) => V(pedX, y, 0);
  // Broad foot plinth & brass foot ring
  f.rod(base(Y_DECK - 0.06), base(Y_DECK + 0.045), PAINT.teakDark, 0.135, 0.125, pedSegs);
  f.rod(base(Y_DECK + 0.04), base(Y_DECK + 0.085), PAINT.teak, 0.118, 0.092, pedSegs);
  f.rod(base(Y_DECK + 0.08), base(Y_DECK + 0.105), PAINT.gold, 0.096, 0.096, pedSegs);
  // Turned baluster shaft (lower swell, waist, upper collar)
  f.rod(base(Y_DECK + 0.1), base(Y_DECK + 0.25), PAINT.teak, 0.072, 0.096, pedSegs);
  f.rod(base(Y_DECK + 0.24), base(Y_DECK + 0.42), PAINT.teak, 0.096, 0.062, pedSegs);
  f.rod(base(Y_DECK + 0.34), base(Y_DECK + 0.37), PAINT.gold, 0.088, 0.088, pedSegs);
  f.rod(base(Y_DECK + 0.41), base(Y_DECK + 0.51), PAINT.teak, 0.064, 0.084, pedSegs);
  // Axle housing drum & domed gold cap
  f.rod(base(Y_DECK + 0.5), base(hubY + 0.085), PAINT.teakDark, 0.086, 0.082, pedSegs);
  f.rod(base(hubY + 0.078), base(hubY + 0.102), PAINT.gold, 0.09, 0.076, pedSegs);
  f.ball(base(hubY + 0.105), PAINT.gold, 0.056, 0.036, 0.056, 10);

  // 2. Horizontal steering shaft & turned gold hub
  f.rod(V(pedX - 0.075, hubY, 0), V(wheelX + 0.055, hubY, 0), PAINT.gold, 0.044, 0.044, 12);
  // Rear axle end-cap
  f.ball(V(pedX - 0.078, hubY, 0), PAINT.gold, 0.036, 0.046, 0.046, 10);
  // Central wheel hub (chunky gold boss)
  f.rod(V(wheelX - 0.036, hubY, 0), V(wheelX + 0.038, hubY, 0), PAINT.gold, 0.078, 0.074, 16);
  f.ball(V(wheelX + 0.042, hubY, 0), PAINT.gold, 0.042, 0.058, 0.058, 12);

  // 3. Ship's wheel rim (YZ plane, facing bow +X)
  const rimR = 0.265;
  const rimSegs = detail(30, 18);
  // Main teak wheel rim
  f.add(
    new THREE.TorusGeometry(rimR, 0.03, 8, rimSegs)
      .rotateY(PI * 0.5)
      .translate(wheelX, hubY, 0),
    PAINT.teak,
  );
  // Inner & outer gold brass accent rings
  f.add(
    new THREE.TorusGeometry(rimR - 0.028, 0.011, 6, rimSegs)
      .rotateY(PI * 0.5)
      .translate(wheelX, hubY, 0),
    PAINT.gold,
  );
  f.add(
    new THREE.TorusGeometry(rimR + 0.028, 0.01, 6, rimSegs)
      .rotateY(PI * 0.5)
      .translate(wheelX, hubY, 0),
    PAINT.gold,
  );

  // 4. Eight turned spokes & handles with gold ferrules and pommel tips
  const wheelPt = (a: number, r: number) => V(wheelX, hubY + r * sin(a), r * cos(a));
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    // Inner spoke (sunk into hub and into rim)
    f.rod(wheelPt(a, 0.04), wheelPt(a, rimR), PAINT.teak, 0.017, 0.014, 8);
    // Gold ferrule at hub & rim
    f.rod(wheelPt(a, 0.068), wheelPt(a, 0.095), PAINT.gold, 0.022, 0.02, 8);
    f.rod(wheelPt(a, rimR + 0.018), wheelPt(a, rimR + 0.045), PAINT.gold, 0.021, 0.019, 8);
    // Turned wooden grip handle extending outside rim
    f.rod(wheelPt(a, rimR + 0.038), wheelPt(a, rimR + 0.092), PAINT.teakLight, 0.015, 0.022, 8);
    f.rod(wheelPt(a, rimR + 0.088), wheelPt(a, rimR + 0.125), PAINT.teakLight, 0.022, 0.014, 8);
    // Gold pommel tip
    f.ball(wheelPt(a, rimR + 0.128), PAINT.gold, 0.02, 0.02, 0.02, 8);
  }
}

/* ----------------------------------------------------------------------------
   LANTERNS:
   1) Large ornate six-sided gold & iron lantern on turned post from roof ridge
      (x = -3.10, glass center y = 4.35).
   2) Two smaller six-sided lanterns on curved gold brackets at front corners.
   Frames physically join base plate, bars, cap and finial around the glass.
   ---------------------------------------------------------------------------- */

export interface HexLanternSpec {
  cx: number;
  glassCenterY: number;
  cz: number;
  glassH: number;
  rBot: number;
  rTop: number;
  /** True for hanging bracket lantern (adds bottom drop finial & top hanging loop). */
  hanging: boolean;
}

export function buildHexLantern(f: Fittings, glass: Fittings, spec: HexLanternSpec) {
  const { cx, glassCenterY, cz, glassH, rBot, rTop, hanging } = spec;
  const yBot = glassCenterY - glassH * 0.5;
  const yTop = glassCenterY + glassH * 0.5;
  const s = glassH / 0.36; // scale factor (~1.0 for roof lantern, ~0.62 for corner lanterns)

  // 1. Glowing hexagonal glass prism (0xffc04a), sunk into base & cap
  hexPrism(glass, cx, yBot - 0.015 * s, yTop + 0.015 * s, cz, rBot, rTop, GLASS_LANTERN);

  // 2. Hexagonal base plate (iron core + gold moulded tray & lower cup)
  hexPrism(f, cx, yBot - 0.045 * s, yBot + 0.008 * s, cz, rBot * 1.16, rBot * 1.24, PAINT.iron);
  hexPrism(f, cx, yBot - 0.022 * s, yBot + 0.014 * s, cz, rBot * 1.28, rBot * 1.32, PAINT.gold);
  hexPrism(f, cx, yBot - 0.095 * s, yBot - 0.038 * s, cz, rBot * 0.54, rBot * 1.12, PAINT.gold);

  if (hanging) {
    // Turned bottom drop finial for hanging corner lanterns
    f.rod(
      V(cx, yBot - 0.145 * s, cz),
      V(cx, yBot - 0.08 * s, cz),
      PAINT.gold,
      0.014 * s,
      0.045 * s,
      8,
    );
    f.ball(V(cx, yBot - 0.155 * s, cz), PAINT.gold, 0.026 * s, 0.03 * s, 0.026 * s, 8);
  }

  // 3. Six corner cage bars & horizontal framing rings holding the glass
  const barRBot = rBot * 1.1;
  const barRTop = rTop * 1.1;
  const barRad = 0.015 * s;

  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const pBot = V(cx + barRBot * sin(a), yBot - 0.015 * s, cz + barRBot * cos(a));
    const pTop = V(cx + barRTop * sin(a), yTop + 0.02 * s, cz + barRTop * cos(a));
    f.rod(pBot, pTop, PAINT.gold, barRad, barRad, 6);
    // Corner bosses joining bars to base and cap
    f.ball(V(cx + barRBot * sin(a), yBot + 0.008 * s, cz + barRBot * cos(a)), PAINT.gold, barRad * 1.45, barRad * 1.45, barRad * 1.45, 6);
    f.ball(V(cx + barRTop * sin(a), yTop - 0.006 * s, cz + barRTop * cos(a)), PAINT.gold, barRad * 1.45, barRad * 1.45, barRad * 1.45, 6);
  }
  // Upper, mid, and lower horizontal guard rings
  hexRing(f, cx, yBot + 0.014 * s, cz, barRBot * 1.02, 0.012 * s, PAINT.gold);
  hexRing(f, cx, glassCenterY, cz, (barRBot + barRTop) * 0.51, 0.01 * s, PAINT.iron);
  hexRing(f, cx, yTop - 0.012 * s, cz, barRTop * 1.02, 0.013 * s, PAINT.gold);

  // 4. Ornate 6-sided pagoda-flared iron & gold cap
  const capEaveR = rTop * 1.36;
  const capMidY = yTop + 0.16 * s;
  const capMidR = rTop * 0.64;

  // Gold eave cornice plate (seals top of glass & receives corner bars)
  hexPrism(f, cx, yTop - 0.012 * s, yTop + 0.036 * s, cz, rTop * 1.24, capEaveR, PAINT.gold);
  // Flared iron roof tier
  hexPrism(f, cx, yTop + 0.028 * s, capMidY, cz, capEaveR * 0.96, capMidR, PAINT.iron);
  // Six raised gold hip ribs + upturned eave spurs along the cap corners
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const eavePt = V(cx + capEaveR * 1.04 * sin(a), yTop + 0.032 * s, cz + capEaveR * 1.04 * cos(a));
    const topPt = V(cx + capMidR * 1.02 * sin(a), capMidY + 0.006 * s, cz + capMidR * 1.02 * cos(a));
    f.rod(eavePt, topPt, PAINT.gold, 0.013 * s, 0.01 * s, 6);
    f.ball(eavePt.clone().add(V(0, 0.01 * s, 0)), PAINT.gold, 0.018 * s, 0.018 * s, 0.018 * s, 6);
  }
  // Vented gold chimney collar & upper mini-cap
  hexPrism(f, cx, capMidY - 0.01 * s, capMidY + 0.055 * s, cz, capMidR * 0.92, capMidR * 0.72, PAINT.gold);
  hexPrism(f, cx, capMidY + 0.048 * s, capMidY + 0.115 * s, cz, capMidR * 0.88, 0.028 * s, PAINT.iron);

  // 5. Turned gold finial (joins cap cleanly; links into bracket if hanging)
  const finBaseY = capMidY + 0.105 * s;
  f.ball(V(cx, finBaseY + 0.022 * s, cz), PAINT.gold, 0.038 * s, 0.034 * s, 0.038 * s, 8);
  if (hanging) {
    // Sturdy vertical stem rising up to seat cleanly inside the bracket hook ball
    f.rod(
      V(cx, finBaseY + 0.018 * s, cz),
      V(cx, finBaseY + 0.1 * s, cz),
      PAINT.gold,
      0.019 * s,
      0.019 * s,
      8,
    );
  } else {
    // Spire finial for the grand roof lantern
    f.rod(
      V(cx, finBaseY + 0.025 * s, cz),
      V(cx, finBaseY + 0.135 * s, cz),
      PAINT.gold,
      0.022 * s,
      0.008 * s,
      8,
    );
    f.ball(V(cx, finBaseY + 0.14 * s, cz), PAINT.gold, 0.018 * s, 0.018 * s, 0.018 * s, 8);
  }
}

function buildLanterns(f: Fittings, glass: Fittings) {
  // 1. Large ornate six-sided roof lantern on turned post (x = -3.10, glass center y = 4.35)
  const lx = -3.1;
  const postSegs = detail(14, 8);

  // Saddle plinth straddling the ridge beam (sunk deeply into roof at y = 3.64)
  f.box(V(lx, 3.74, 0), PAINT.teakDark, 0.22, 0.2, 0.2);
  f.box(V(lx, 3.845, 0), PAINT.gold, 0.24, 0.032, 0.22);
  // Turned post rising from saddle into lantern base cup (y = 3.83..4.11)
  f.rod(V(lx, 3.82, 0), V(lx, 3.94, 0), PAINT.teak, 0.072, 0.056, postSegs);
  f.rod(V(lx, 3.93, 0), V(lx, 3.965, 0), PAINT.gold, 0.068, 0.068, postSegs);
  f.rod(V(lx, 3.955, 0), V(lx, 4.08, 0), PAINT.teak, 0.052, 0.074, postSegs);
  f.rod(V(lx, 4.06, 0), V(lx, 4.112, 0), PAINT.iron, 0.082, 0.095, postSegs);

  buildHexLantern(f, glass, {
    cx: lx,
    glassCenterY: 4.35,
    cz: 0,
    glassH: 0.36,
    rBot: 0.148,
    rTop: 0.188,
    hanging: false,
  });

  // 2. Two smaller corner lanterns on curved gold brackets at the front corner posts
  for (const s of sides) {
    const postZ = s * Z_WALL;
    const lanX = -1.69;
    const lanZ = s * 1.06;
    const hookY = 2.86;

    // Gold wall-mount escutcheon plate sunk into the front corner post
    f.box(V(X_FORE + 0.045, 2.69, postZ), PAINT.gold, 0.06, 0.28, 0.076);
    for (const ry of [2.58, 2.8]) {
      f.ball(V(X_FORE + 0.074, ry, postZ), PAINT.gold, 0.015, 0.015, 0.015, 6);
    }

    // Main S-curved gold bracket arm (starts inside corner post, curls to lantern hook)
    f.curve(
      [
        V(X_FORE, 2.78, postZ),
        V(X_FORE + 0.09, 2.8, s * 0.97),
        V(X_FORE + 0.19, 2.915, s * 1.03),
        V(lanX, hookY, lanZ),
      ],
      PAINT.gold,
      0.019,
      16,
    );
    // Lower graceful scroll brace from post up into the bracket arch
    f.curve(
      [
        V(X_FORE, 2.59, postZ),
        V(X_FORE + 0.105, 2.65, s * 0.985),
        V(X_FORE + 0.165, 2.78, s * 1.02),
        V(X_FORE + 0.19, 2.912, s * 1.03),
      ],
      PAINT.gold,
      0.013,
      14,
    );
    // Decorative scroll finial ball at bracket hook (spans y = 2.835..2.885)
    f.ball(V(lanX, hookY, lanZ), PAINT.gold, 0.025, 0.025, 0.025, 8);

    // Hanging hexagonal lantern (stem spans y = 2.813..2.863, seated cleanly inside hook ball!)
    buildHexLantern(f, glass, {
      cx: lanX,
      glassCenterY: 2.53,
      cz: lanZ,
      glassH: 0.22,
      rBot: 0.076,
      rTop: 0.098,
      hanging: true,
    });
  }
}

export function buildFoxCabin(f: Fittings, glass: Fittings): void {
  buildWallsAndFraming(f);
  buildDoor(f);
  buildAllWindows(f, glass);
  buildRoofAndGables(f);
  buildHelm(f);
  buildLanterns(f, glass);
}
