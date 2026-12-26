import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { looped, reelOf, stamp, stepped } from "./frameArt";
import { hazardPos, type Hazard } from "./world";

/** How long one keeps wobbling after a sandal lands on it. Matches the pulse the run gives it. */
const WOBBLE = 0.42;
/** From the middle of the snail down to the underside of its lamp. */
const SEAT = 31;
const CHAIN = 150;

/**
 * A surveillance Den Den Mushi, hung on a chain to watch the drop. It cannot be hurt, only stamped on or
 * clawed, which makes it the prison's best stepping stone.
 */
export function drawWatchSnail(c: Pen, hz: Hazard, time: number, reduce: boolean, pulse = 0) {
  const reel = reelOf("snail");
  if (!reel) return;
  const at = hazardPos(hz, time), hit = Math.max(0, Math.min(1, pulse / WOBBLE)), u = 1 - hit;
  const sway = reduce ? 0 : Math.sin(time * 1.5 + hz.x * 0.02) * 0.03 + Math.sin(u * 19) * hit * 0.1;
  const dip = Math.sin(Math.min(1, u * 2.4) * Math.PI) * (hit > 0 ? 9 : 0);
  c.save();
  // Everything hangs from the top of the chain, so a stamp swings the whole of it
  c.translate(at.x, at.y - CHAIN);
  c.rotate(sway);
  c.translate(0, CHAIN + dip);
  pool(c, 0, 0, 66, 58, hit > 0 ? "#fff2c67e" : "#ffe9b836");
  for (let k = 0, y = -30; y > -CHAIN - dip; k++, y -= 9) {
    c.globalAlpha = Math.max(0, 1 + (y + 40) / (CHAIN - 30));
    c.beginPath();
    c.ellipse(0, y, k % 2 ? 1.5 : 3.4, 5.6, 0, 0, Math.PI * 2);
    c.strokeStyle = "#0b0912";
    c.lineWidth = 4.4;
    c.stroke();
    c.strokeStyle = "#8d8797";
    c.lineWidth = 1.7;
    c.stroke();
  }
  c.globalAlpha = 1;
  c.translate(0, SEAT);
  const { idle, hurt } = reel.clips;
  stamp(c, "snail", hit > 0 ? stepped(hurt!.f!, u) : looped(idle!.f!, reduce ? 0 : time * 6 + hz.x * 0.13), 1);
  c.restore();
}
