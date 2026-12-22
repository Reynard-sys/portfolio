import { BOSS_CONFIGS } from "./bosses";
import { districts } from "./campaign";
import type { Escape } from "./engine";
import type { Point } from "./levels";
import { arenas, cells, landings, operating, region, shafts } from "./world";

// Plan on the passages, not a straight line through the rock. The pump
// on the quay reaches the east bank before it can lift you a full storey.
const storey = [0, 1, 0, 1, 2, 2, 3];
const routes = [0, 1, 4, 5, 3, 2, 6];

export function guide(g: Escape) {
  const freed = g.campaign!.cleared;
  const p = g.player;
  const local = region(p, freed.size >= 6);
  const next = routes.find((i) => !freed.has(i)) ?? 6;
  const id = g.arenaState === "locked" || (Math.abs(p.x - 3300) > 650 && !freed.has(local)) ? local : next;
  const a = arenas[id];
  const rescue = id === 0 && !g.saved.includes(0) && p.x > cells[0].x - 60;
  const end = rescue ? cells[0] : { x: a.triggerX, y: a.floorY };
  const target = rescue ? "Rescue Patch" : "Defeat " + BOSS_CONFIGS[id].name;
  const district = districts[id][0];
  const path: Point[] = [];
  const goal = storey[id];
  let row = storey[local];
  let x = p.x;
  // Region boundaries are in mid-air. Only show the turn when the
  // player can actually step onto the landing.
  const shaftIndex = shafts.findIndex((s) => Math.abs(p.x - s) < 110);
  if (row === 3 && p.y > 466) row--;
  else if (shaftIndex >= 0 && row < 3) {
    const offset = p.y - landings[row][shaftIndex];
    if (goal >= row && row > 0 && offset > 6) row--;
    else if (goal === row && row < 2 && offset < -190 && g.vy > 0) row++;
  }
  const ascend = row < goal;
  while (row !== goal && row < 3) {
    if (row === 2 && ascend) {
      path.push({ x: 2800, y: 1950 }, { x: 2800, y: 460 });
      break;
    }
    const destination = goal === 3 ? 2800 : end.x;
    let best = Infinity,
      col = -1;
    for (const [i, s] of shafts.entries()) {
      const cost = Math.abs(x - s) + Math.abs(destination - s) * 0.78;
      if ((!ascend || operating(g.updrafts, row, i)) && cost < best) {
        best = cost;
        col = i;
      }
    }
    if (col < 0) break;
    x = shafts[col];
    path.push({ x, y: landings[row][col] });
    row += ascend ? 1 : -1;
    path.push({ x, y: landings[row][col] });
  }
  path.push(end);
  const shaft = path.length > 1;
  const atShaft = shaft && Math.abs(path[0].x - p.x) < (ascend ? 75 : 105);
  const bank = !shaft && goal === 0 && id === 2 && p.x < 3740 && p.y > 3490;
  const lift = bank && Math.abs(p.x - 3570) < 75;
  const dx = (bank ? 3570 : path[0].x) - p.x;
  const arrow = lift ? "↑" : atShaft ? (ascend ? "↑" : "↓") : dx < 0 ? "←" : "→";
  const side = dx < 0 ? "west" : "east";
  const rise =
    g.ground &&
    g.ledges.find(
      (l) =>
        !l.oneWay &&
        l.y < p.y - 12 &&
        l.y > p.y - 245 &&
        (dx < 0 ? Math.abs(l.x + l.w - p.x) < 65 : Math.abs(l.x - p.x) < 65),
    );
  const step =
    rise && !atShaft && !bank
      ? (p.y - rise.y > 150 ? "Double jump" : "Jump") + " onto the ledge"
      : bank
        ? "Ride dock steam over the east wall"
        : atShaft
          ? ascend
            ? "Stay in the rising steam"
            : "Hold Down + Jump to descend"
          : shaft
            ? `Go ${side} to the ${ascend ? "current" : "brass grate"}`
            : rescue
              ? "Follow the lamps west"
              : `${district} · Head ${side}`;
  return { id, target, step, arrow, path, district, rescue };
}
