export type CameraTarget = {
  player: { x: number; y: number };
  vx: number;
  vy: number;
  face: number;
  ground?: unknown;
  dash: number;
  wallSlide: number;
  diveActive: boolean;
  width: number;
  worldHeight: number;
  arenaState?: "idle" | "locked" | "cleared";
  activeArena?: { x: number; y: number; w: number; h: number; floorY: number };
  chief?: { x: number; y: number; hp: number };
};

export type CamState = {
  x: number;
  y: number;
  lookX: number;
  lookY: number;
  anchorY: number;
  arenaBlend: number;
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const damp = (cur: number, target: number, lambda: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export const createCamState = (): CamState => ({
  x: 0,
  y: 0,
  lookX: 0,
  lookY: 0,
  anchorY: 0,
  arenaBlend: 0,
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
  nowMs?: number,
): CamView => {
  const now = nowMs ?? performance.now();
  const rawDt = cam.lastTime > 0 ? (now - cam.lastTime) / 1000 : 1 / 60;
  const dt = clamp(rawDt, 1 / 120, 0.05);
  cam.lastTime = now;

  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const zoom = Math.min(safeH / 540, safeW / 660);
  const viewW = safeW / zoom;
  const viewH = safeH / zoom;

  const p = g.player;
  const grounded = Boolean(g.ground);
  const faceSign = g.face < 0 ? -1 : 1;

  if (!cam.init) {
    cam.lastFace = faceSign;
    cam.faceHold = 0;
    cam.lookX = (reduce ? 0 : cam.lastFace * Math.min(110, viewW * 0.115)) * (g.dash > 0 ? 1.3 : 1);
    cam.anchorY = p.y;
    cam.lookY = -viewH * 0.06;
    cam.arenaBlend = g.arenaState === "locked" && g.activeArena ? 1 : 0;
    cam.wasGround = grounded;
    cam.landSquash = 0;
    cam.init = true;
  }

  // Horizontal lookahead with 0.10s turnaround hysteresis to avoid jitter on quick taps.
  if (g.face !== 0) {
    if (faceSign !== cam.lastFace) {
      cam.faceHold += dt;
      if (cam.faceHold >= 0.1) {
        cam.lastFace = faceSign;
        cam.faceHold = 0;
      }
    } else {
      cam.faceHold = 0;
    }
  }
  const activeFace = cam.lastFace;
  const desiredLookX =
    (reduce ? 0 : activeFace * Math.min(110, viewW * 0.115)) * (g.dash > 0 ? 1.3 : 1);
  cam.lookX = damp(cam.lookX, desiredLookX, 3.6, dt);

  // Vertical jump deadzone: anchor Y within [-68, +82] while airborne.
  const inDeadzone = p.y >= cam.anchorY - 68 && p.y <= cam.anchorY + 82;
  if (grounded || !inDeadzone) {
    cam.anchorY = damp(cam.anchorY, p.y, 8.0, dt);
  }

  let desiredLookY = -viewH * 0.06;
  if (!reduce) {
    if (g.vy > 330 || g.diveActive) {
      desiredLookY = viewH * 0.22;
    } else if (g.wallSlide !== 0 || g.vy < -210) {
      desiredLookY = -viewH * 0.17;
    }
  }
  const lambdaY = g.vy > 400 ? 11.5 : 5.8;
  cam.lookY = damp(cam.lookY, desiredLookY, lambdaY, dt);

  const followX =
    viewW >= g.width
      ? (g.width - viewW) * 0.5
      : clamp(p.x + cam.lookX - viewW * 0.5, 0, Math.max(0, g.width - viewW));
  const followY =
    viewH >= g.worldHeight
      ? (g.worldHeight - viewH) * 0.5
      : clamp(cam.anchorY + cam.lookY - viewH * 0.5, 0, Math.max(0, g.worldHeight - viewH));

  // Boss arena camera lock blend.
  const arenaLocked = g.arenaState === "locked" && Boolean(g.activeArena);
  cam.arenaBlend = damp(cam.arenaBlend, arenaLocked ? 1 : 0, 4.5, dt);

  let camX = followX;
  let camY = followY;

  if (g.activeArena && cam.arenaBlend > 0.0001) {
    const arena = g.activeArena;
    const arenaCamY =
      viewH >= g.worldHeight
        ? (g.worldHeight - viewH) * 0.5
        : clamp(arena.floorY + 84 - viewH, 0, Math.max(0, g.worldHeight - viewH));
    const focusX = p.x * 0.6 + (g.chief?.x ?? p.x) * 0.4;
    const arenaCamX =
      viewW >= arena.w
        ? arena.x + (arena.w - viewW) * 0.5
        : clamp(focusX - viewW * 0.5, arena.x, arena.x + arena.w - viewW);

    camX = followX + (arenaCamX - followX) * cam.arenaBlend;
    camY = followY + (arenaCamY - followY) * cam.arenaBlend;
  } else if (cam.arenaBlend > 0.001) {
    // Ease smoothly back to follow target if activeArena is cleared mid-blend.
    camX = damp(cam.x, followX, 6.0, dt);
    camY = damp(cam.y, followY, 6.0, dt);
  }

  cam.x = camX;
  cam.y = camY;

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
