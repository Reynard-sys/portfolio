import { dangerTier, DANGER_COLORS, eyeGlint } from "./bossEffects";
import { pose, type Pen } from "./cel";
import { bossMovePose, type BossId } from "./bosses";
import type { Enemy, Escape } from "./engine";

// Four drawings per row: ready, crossing stride, anticipation, release.
// Widths include the weapon, so the torso doesn't shrink during a swing.
const keeperRows: Record<BossId, number> = {
  blugori: 0, garmr: 1, rhino: 2, manticore: 3, minotaurus: 4, hannyabal: 5, magellan: 6,
};
// Eye positions within the seven windup drawings, relative to the feet.
const eye = [[13, -59], [19, -51], [9, -58], [16, -36], [11, -61], [12, -63], [13, -60]];
const patrolRows = { guard: 9, shield: 10, beast: 11, flyer: 12 };
const sizes = [
  [98, 96, 96, 108], [86, 95, 84, 111], [83, 86, 84, 112],
  [85, 88, 80, 95], [88, 92, 89, 100], [94, 91, 96, 104],
  [96, 97, 90, 118], [106, 104, 100, 126], [111, 112, 102, 126],
  [61, 71, 63, 83], [61, 70, 62, 78], [62, 69, 59, 76], [66, 65, 66, 67],
];

export function drawKeeperCel(c: Pen, image: HTMLImageElement, g: Escape, e: Enemy, reduce: boolean) {
  if (!image.naturalWidth) return false;
  const boss = e.kind === "boss";
  const id = e.bossId ?? g.activeBossConfig.id;
  const row = e.kind === "boss"
    ? keeperRows[id] + (id === "magellan" ? g.bossLastPhase - 1 : 0)
    : patrolRows[e.kind];
  const still = reduce || e.frozen > 0;
  const time = reduce ? 0 : g.local + e.frozen;
  const action = boss ? bossMovePose(g.bossMove) : "idle";
  const stun = e.stun > 0 || e.stagger > 0 || (boss && !!g.bossExposed);
  const load = e.windup > 0 || e.parryStance > 0 || (boss && action === "dive" && g.bossSubPhase === 1);
  const release = e.lunge > 0 || (e.sweepActive ?? 0) > 0 || action === "roar" ||
    (boss && ((g.bossSubPhase === 2 && action === "dive") || (g.bossSubPhase === 1 && action === "channel")));
  const gait = pose(e, time, boss ? 98 : 72, !stun && !load && !release, 0, 0, 0, still);
  const step = gait.gait > .2 && Math.sin(gait.stride) > 0;
  const flying = e.kind === "flyer";
  const frame = stun ? 2 : release ? 3 : load ? 2 : flying ? [0, 1, 2, 1][Math.floor(time * 10) % 4] : step ? 1 : 0;
  const size = sizes[row][frame];
  const lift = !still && step && frame === 1 ? Math.abs(Math.sin(gait.stride)) * 5 : 0;
  c.save();
  if (e.rolling) {
    c.translate(0, -34);
    c.rotate(still ? 0 : time * 12);
    c.translate(0, 34);
  }
  if (stun) c.rotate(-.16);
  const offset = frame === 3 ? size * .11 : row === 0 && frame === 0 ? 7 : 0;
  c.drawImage(image, frame * 288, row * 288, 288, 288, offset - size / 2,
    -size - lift + (flying ? 18 : 0), size, size);
  if (boss && load && !stun && e.windup > 0) {
    const cfg = g.activeBossConfig;
    const tier = dangerTier(g, e, cfg);
    const [x, y] = eye[keeperRows[id]];
    eyeGlint(c, x, y, {
      color: tier?.color ?? cfg.accent, core: tier?.core ?? "#fffbe8", eye: cfg.accent,
      climax: tier === DANGER_COLORS.climax, trail: false,
      progress: Math.max(.05, 1 - e.windup / Math.max(.01, g.bossWindupDuration)),
    }, time, g.bossLastPhase);
  }
  c.restore();
  return true;
}
