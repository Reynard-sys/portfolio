export type CameraTarget = {
  player: { x: number; y: number };
  vx: number;
  vy: number;
  face: number;
  lookDirection?: number;
  campaign?: unknown;
  ground?: unknown;
  dash: number;
  wallSlide: number;
  diveActive: boolean;
  width: number;
  worldHeight: number;
  arenaState?: "idle" | "locked" | "cleared";
  activeArena?: { x: number; y: number; w: number; h: number; floorY: number };
  activeBossConfig?: { scale: number };
  chief?: { x: number; y: number; hp: number };
};

export type CamState = {
  x: number;
  y: number;
  lookX: number;
  lookY: number;
  anchorY: number;
  arenaBlend: number;
  fallTime: number;
  climbTime: number;
  init: boolean;
  wasGround: boolean;
  landSquash: number;
  lastFace: number;
  faceHold: number;
  lastTime: number;
};

export type CamView = {
  camX: number;
  camY: number;
  zoom: number;
  viewW: number;
  viewH: number;
  dt: number;
};

/**
 * Vertical airborne deadzone around the grounded anchor:
 * - Full normal jump is ~133px and max Rubber pogo is ~110px, so DEAD_UP = 152px
 *   keeps the camera rock-steady with ZERO up/down oscillation during jumps and pogo chains.
 * - DEAD_DOWN = 76px tracks drops smoothly before the player gets near the bottom edge.
 */
export const CAM_DEAD_UP = 152;
export const CAM_DEAD_DOWN = 76;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const damp = (cur: number, target: number, lambda: number, dt: number) =>
  dt <= 0 ? cur : cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export const createCamState = (): CamState => ({
  x: 0,
  y: 0,
  lookX: 0,
  lookY: 0,
  anchorY: 0,
  arenaBlend: 0,
  fallTime: 0,
  climbTime: 0,
  init: false,
  wasGround: false,
  landSquash: 0,
  lastFace: 1,
  faceHold: 0,
  lastTime: 0,
});

export const updateCamera = (
  g: CameraTarget,
  cam: CamState,
  w: number,
  h: number,
  reduce: boolean,
  fixedDt?: number,
): CamView => {
  let dt: number;
  if (fixedDt !== undefined) {
    dt = clamp(fixedDt, 0, 0.05);
  } else {
    const now = performance.now();
    const rawDt = cam.lastTime > 0 ? (now - cam.lastTime) / 1000 : 1 / 60;
    dt = clamp(rawDt, 1 / 120, 0.05);
    cam.lastTime = now;
  }

  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  // Keep both corners visible throughout a duel, including the initial tell.
  const normal = Math.min(safeH / 540, safeW / 660);
  // Fit both walls even in the timed route. Compact duelists get a
  // closer lens, while tall keepers leave room for weapons above the head.
  const scale = g.activeBossConfig?.scale ?? 1.7;
  const duelHeight = 485 + (scale - 1.2) * 87;
  const arenaZoom = g.activeArena
    ? Math.min(safeH / duelHeight, safeW / (g.activeArena.w + 32))
    : normal;
  const framing = cam.init ? cam.arenaBlend : g.arenaState === "locked" ? 1 : 0;
  const zoom = normal + (arenaZoom - normal) * framing;
  const viewW = safeW / zoom;
  const viewH = safeH / zoom;

  const p = g.player;
  const grounded = Boolean(g.ground);
  const faceSign = g.face < 0 ? -1 : 1;
  const baseLookY = -viewH * 0.08;
  const maxLookX = reduce ? 0 : Math.min(60, viewW * 0.065);

  const computeTarget = () => {
    const followX =
      viewW >= g.width
        ? (g.width - viewW) * 0.5
        : clamp(p.x + cam.lookX - viewW * 0.5, 0, Math.max(0, g.width - viewW));
    // In portrait, leave room below the feet for both rows of touch controls.
    const margin = Math.max(0, viewH * 0.5 - 400);
    const followY = clamp(cam.anchorY + cam.lookY - viewH * 0.5,
      -margin, Math.max(-margin, g.worldHeight + margin - viewH));

    let targetX = followX;
    let targetY = followY;

    if (g.activeArena && cam.arenaBlend > 0.0001) {
      const arena = g.activeArena;
      // On tall screens frame the fight, not the traversal shaft below it.
      const footRoom = Math.max(86, Math.min(132, viewH * .19));
      const arenaCamY = arena.floorY - Math.min(viewH - footRoom, viewH * 0.5 + 186);
      const focusX = p.x * 0.65 + (g.chief?.x ?? p.x) * 0.35;
      const arenaCamX =
        viewW >= arena.w
          ? arena.x + (arena.w - viewW) * 0.5
          : clamp(focusX - viewW * 0.5, arena.x, arena.x + arena.w - viewW);

      targetX = followX + (arenaCamX - followX) * cam.arenaBlend;
      targetY = followY + (arenaCamY - followY) * cam.arenaBlend;
    }

    return { targetX, targetY };
  };

  if (!cam.init) {
    cam.lastFace = faceSign;
    cam.faceHold = 0;
    cam.lookX = cam.lastFace * maxLookX;
    cam.anchorY = p.y;
    cam.lookY = baseLookY;
    cam.fallTime = cam.climbTime = 0;
    cam.arenaBlend = g.arenaState === "locked" && g.activeArena ? 1 : 0;
    cam.wasGround = grounded;
    cam.landSquash = 0;
    const { targetX, targetY } = computeTarget();
    cam.x = targetX;
    cam.y = targetY;
    cam.init = true;
    return { camX: cam.x, camY: cam.y, zoom, viewW, viewH, dt };
  }

  if (dt <= 0) {
    if (viewW >= g.width || viewH >= g.worldHeight) {
      const { targetX, targetY } = computeTarget();
      if (viewW >= g.width) cam.x = targetX;
      if (viewH >= g.worldHeight) cam.y = targetY;
    } else {
      cam.x = clamp(cam.x, 0, Math.max(0, g.width - viewW));
      cam.y = clamp(cam.y, 0, Math.max(0, g.worldHeight - viewH));
    }
    return { camX: cam.x, camY: cam.y, zoom, viewW, viewH, dt: 0 };
  }

  // Horizontal lookahead with 0.18s turnaround hysteresis so mid-air pogo taps never whip the camera.
  if (g.face !== 0) {
    if (faceSign !== cam.lastFace) {
      cam.faceHold += dt;
      if (cam.faceHold >= 0.18) {
        cam.lastFace = faceSign;
        cam.faceHold = 0;
      }
    } else {
      cam.faceHold = 0;
    }
  }
  // A kick alternates facing every half-second. Let the shaft stay framed
  // between contacts instead of swinging the camera toward each wall.
  cam.climbTime = grounded ? 0 : g.wallSlide ? 0.58 : Math.max(0, cam.climbTime - dt);
  const climbing = cam.climbTime > 0;
  const desiredLookX = climbing ? 0 : cam.lastFace * maxLookX;
  cam.lookX = damp(cam.lookX, desiredLookX, 3.2, dt);

  // Hollow Knight / Celeste-style vertical deadzone:
  // Stay locked while jumping or pogoing inside [-CAM_DEAD_UP, +CAM_DEAD_DOWN];
  // push the deadzone edge continuously when climbing or falling past it (smoothed by cam.y).
  if (grounded) {
    cam.anchorY = damp(cam.anchorY, p.y, 5.5, dt);
    cam.fallTime = 0;
  } else {
    const headroom = climbing ? 42 : g.campaign ? 172 : CAM_DEAD_UP;
    if (p.y < cam.anchorY - headroom) {
      cam.anchorY = p.y + headroom;
    } else if (p.y > cam.anchorY + CAM_DEAD_DOWN) {
      cam.anchorY = p.y - CAM_DEAD_DOWN;
    }
    if (g.vy > 480 && g.wallSlide === 0) {
      cam.fallTime += dt;
    } else {
      cam.fallTime = 0;
    }
  }

  // Only peek downward during a sustained long shaft fall (>0.38s) or intentional dive slam —
  // NEVER whip up/down on normal jumps, double jumps, or pogo bounces.
  const longFallPeek = !reduce && (g.diveActive || cam.fallTime > 0.38);
  const survey = (g.lookDirection ?? 0) * Math.min(148, viewH * 0.24);
  const desiredLookY = longFallPeek ? viewH * 0.1 : baseLookY + survey;
  cam.lookY = damp(cam.lookY, desiredLookY, longFallPeek ? 4.5 : 4.0, dt);

  // Boss arena camera lock blend.
  const arenaLocked = g.arenaState === "locked" && Boolean(g.activeArena);
  cam.arenaBlend = damp(cam.arenaBlend, arenaLocked ? 1 : 0, 4.5, dt);

  const { targetX, targetY } = computeTarget();
  const dead = g.campaign && !climbing && cam.arenaBlend < 0.01 ? 16 : 0;
  cam.x = damp(cam.x, clamp(cam.x, targetX - dead, targetX + dead), climbing ? 3.6 : 16, dt);
  cam.y = damp(cam.y, targetY, 12, dt);

  if (!cam.wasGround && grounded) {
    cam.landSquash = 1;
  } else {
    cam.landSquash = Math.max(0, cam.landSquash - dt / 0.11);
  }
  cam.wasGround = grounded;

  return {
    camX: cam.x,
    camY: cam.y,
    zoom,
    viewW,
    viewH,
    dt,
  };
};
