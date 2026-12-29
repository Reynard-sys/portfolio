import type { Pen } from "../cel";
import { drawAlly, type Ally } from "./allyArt";
import { reelName, reelOf, sizeOf, stampIdle } from "./frameArt";
import type { Run } from "./run";
import { drawCall } from "./storyProps";
import type { Speaker, Telling } from "./tale";
import { world, type Kind } from "./world";

const friends: Partial<Record<Speaker, Ally>> = {
  buggy: "Buggy", three: "Mr. 3", bon: "Bon Clay", inazuma: "Inazuma", iva: "Ivankov", jinbe: "Jinbe",
};

const keepers: Partial<Record<string, Kind>> = {
  "fight:alpha": "alpha", "fight:pit": "bull", "fight:cauldron": "venom",
  "after:cauldron": "venom", "fight:duo": "hanny", "fight:gates": "demon", teach: "teach",
};

type Actor = { x: number; ally?: Ally; keeper?: Kind };
type Group = {
  actors: Actor[];
  heroX: number;
  facing: number;
  center: number;
  width: number;
  height: number;
  floor: number;
};
const groups = new WeakMap<Telling, Group>();

/** Place the cast once per exchange. A preview of a keeper must never start a wave. */
export function conversation(g: Run, tale: Telling): Group {
  const saved = groups.get(tale);
  if (saved) return saved;
  const keeper = keepers[tale.id];
  const allies = new Set<Ally>();
  for (const { who } of tale.scene.beats) {
    const ally = who && friends[who];
    if (ally) allies.add(ally);
  }
  // The captain can enter while the player is still falling after the previous wave.
  const floor = tale.id === "teach" && g.activeArena?.id === "clash"
    ? g.activeArena.y + g.activeArena.h : g.y;
  const solids = world.solids.filter(g.solidActive);
  const decks = [...solids, ...g.platforms.filter(p => !p.unlock || g.has(p.unlock))]
    .filter(p => Math.abs(p.y - floor) < 3);
  const walls = solids.filter(p => p.y < floor - 4 && p.y + p.h > floor - 72);
  function room(dir: number) {
    for (let d = 10; d <= 360; d += 10) {
      const x = g.x + dir * d;
      const covers = (p: { x: number; w: number }) => x >= p.x && x <= p.x + p.w;
      if (walls.some(covers) || !decks.some(covers)) return d - 10;
    }
    return 360;
  }
  const right = room(1), left = room(-1);
  const facing = right === left ? g.face : right > left ? 1 : -1;
  // Keep the whole party on the same ledge. Leave room behind the hero for allies
  // even if the player stopped with their back to the arena door.
  const front = Math.max(left, right), back = Math.min(left, right);
  const gap = 84;
  const heroX = keeper ? g.x + facing * Math.max(0, allies.size * gap + 24 - back) : g.x;
  const actors: Actor[] = [];
  let height = 130;
  if (keeper) {
    actors.push({ keeper, x: heroX + facing * 184 });
    const reel = reelOf(reelName({ kind: keeper, phase: 1 }));
    if (reel?.clips.idle?.f) {
      height = Math.max(...reel.clips.idle.f.map(i => reel.cels[i][5] * sizeOf(keeper) / reel.ppw));
    }
  }
  let ahead = Math.max(80, Math.min(112, front - 24));
  let behind = gap;
  for (const ally of allies) {
    if (keeper || (ahead > front - 18 && behind <= back)) {
      actors.push({ ally, x: heroX - facing * behind });
      behind += gap;
    } else {
      actors.push({ ally, x: heroX + facing * ahead });
      ahead += gap;
    }
  }
  // Guards and the warden on Level 4 speak over a Den Den Mushi.
  if (!actors.length) actors.push({ x: heroX + facing * Math.max(58, Math.min(90, front - 20)) });
  const min = Math.min(heroX - 53, ...actors.map(a => a.x - (a.keeper ? 144 : 58)));
  const max = Math.max(heroX + 53, ...actors.map(a => a.x + (a.keeper ? 144 : 58)));
  const group = { actors, heroX, facing, center: (min + max) / 2, width: max - min, height, floor };
  groups.set(tale, group);
  return group;
}

export function drawParticipants(c: Pen, group: Group, tale: Telling, phone: HTMLImageElement, calm: boolean) {
  const t = calm ? 0 : tale.total;
  const who = tale.scene.beats[tale.beat].who;
  for (const { x, keeper, ally } of group.actors) {
    c.save();
    c.translate(x, group.floor);
    if (keeper) {
      c.save();
      c.globalAlpha = 0.62;
      c.fillStyle = "#090612";
      c.beginPath();
      c.ellipse(0, -1, 40, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.scale(-group.facing, 1);
      stampIdle(c, keeper, t);
    } else if (ally) {
      const speaking = who && friends[who] === ally;
      drawAlly(c, ally, 0, 0, ally === "Ivankov" ? 92 : 76, t, {
        look: Math.sign(group.heroX - x), near: 1, still: calm,
        act: speaking && !calm ? Math.min(1, tale.age / 1.45) : 0,
      });
    } else {
      c.scale(-group.facing * 0.43, 0.43);
      drawCall(c, phone, t, who === "luffy", calm);
    }
    c.restore();
  }
}
