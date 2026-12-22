import { cel, dot, ink, joint, type Pen } from "./cel";
import type { Escape } from "./engine";
import { arenas, dock, vessel } from "./world";

// The same derrick carries the grates at all three waterlines.
function drawRigging(c: Pen, g: Escape) {
  if (Math.abs(g.player.x - dock.x) > 1400 || g.player.y < 900) return;
  joint(c, dock.x, 1950);
  c.globalAlpha = .42;
  cel(c,"#111c2c","M-18 -172L-10 -207H10L18 -172L35 2010H-35Z",5);
  cel(c,"#5a5751","M-16 -166H-12L-19 2010H-32ZM1 -160H4L11 2010H-3Z",0);
  for (const y of [-100, 405, 898, 1380, 1840]) {
    joint(c,0,y);
    cel(c,"#121a2c","M-304 0L-302 -14H304V0L48 9L29 43H-29L-48 9Z",3);
    cel(c,"","M-299 -11H301M-24 31H23",2,"#bc9b6d");
    cel(c,"","M-286 0L-15 286M286 0L15 286M-260 0V482M260 0V482",5,ink);
    cel(c,"","M-286 0L-15 286M286 0L15 286M-260 0V482M260 0V482",1,"#c8ac80");
    for (const x of [-260,260]) {
      dot(c,x,-3,17,ink);
      dot(c,x,-3,12,"#a88a55");
      dot(c,x,-3,7,ink);
    }
    c.restore();
  }
  c.restore();
}

// A pair of forged links, edge-on through face-on. Tile in the direction
// of tension, ending in a pin on the hull and at the axle of the windlass.
let chain: CanvasPattern | null = null;
function drawChain(c: Pen, x: number, y: number, dx: number, dy: number) {
  if (!chain) {
    const tile = document.createElement("canvas");
    tile.width = 128;
    tile.height = 44;
    const brush = tile.getContext("2d");
    if (!brush) return;
    brush.setTransform(2, 0, 0, 2, 0, 22);
    for (let i = 0; i < 4; i++) {
      const edge = i % 2 === 0;
      const radius = edge ? 1 : 5.8;
      brush.beginPath();
      brush.roundRect(16 * i - 12, -radius, 24, radius * 2, radius);
      const metal = brush.createLinearGradient(0, -radius - 2, 0, radius + 2);
      metal.addColorStop(0, "#d5f5ff");
      metal.addColorStop(0.21, "#69869c");
      metal.addColorStop(0.42, "#253244");
      metal.addColorStop(0.7, "#b18552");
      metal.addColorStop(1, "#25232c");
      brush.strokeStyle = "#030913";
      brush.lineWidth = 7;
      brush.stroke();
      brush.strokeStyle = metal;
      brush.lineWidth = 4;
      brush.stroke();
    }
    // Repeat the seamless middle pair in a single fill per mooring.
    const repeat = document.createElement("canvas");
    repeat.width = 64;
    repeat.height = 44;
    const ctx = repeat.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(tile, -32, 0);
    chain = c.createPattern(repeat, "repeat-x");
    if (!chain) return;
  }
  const length = Math.hypot(dx, dy);
  joint(c, x, y, Math.atan2(dy, dx));
  // Keep the cold highlight facing up on both sides of the ship.
  if (dx < 0) c.scale(1, -1);
  const n = Math.max(1, Math.round(length / 32));
  c.translate(0, -11);
  c.scale(length / (64 * n), 0.5);
  c.fillStyle = chain;
  c.fillRect(0, 0, n * 64, 44);
  c.restore();
}

export function drawDock(c: Pen, g: Escape, t: number, art?: HTMLImageElement) {
  if (g.arenaState === "locked") return;
  drawRigging(c, g);
  const campaign = g.campaign!;
  const ship = vessel(campaign.cleared.size);
  const y = ship.y - 117 + Math.sin(t * 1.5) * (campaign.cleared.size < 6 ? 1 : 4);
  const nearShip = Math.abs(g.player.x - ship.x) < 1800 && Math.abs(g.player.y - ship.y) < 1450;
  if (nearShip && art?.naturalWidth) {
    joint(c, ship.x, y);
    const light = c.createRadialGradient(0, -70, 16, 0, -70, 265);
    light.addColorStop(0, "#80e6f75c");
    light.addColorStop(1, "#4ab0de00");
    c.fillStyle = light;
    c.fillRect(-270, -340, 540, 540);
    c.drawImage(art, 48, 0, 704, 467, -167, -184, 334, 228);
    for (const i of g.saved) {
      joint(c, -84 + i * 30, -26, Math.sin(t * 2 + i) * 0.08);
      cel(c, "#131d31", "M-8 0Q-8 -13 0 -13Q8 -12 8 0Z", 1);
      dot(c, 0, -15, 6, ink);
      dot(c, 1, -15, 4, "#e4a366");
      cel(
        c,
        ["#e56765", "#5dc7e2", "#f8e480", "#8bb272", "#cf84e1", "#fd8a44"][i],
        "M-7 -15Q-6 -26 6 -19L8 -16Z",
        1,
      );
      c.restore();
    }
    c.restore();
  }
  for (const [i, a] of arenas.entries()) {
    if (i === 6) break;
    const west = a.enterFrom === "right";
    const x1 = ship.x + (west ? -108 : 80);
    const y1 = y + [12, -4, 12, -4, -21, -21][i];
    const x2 = west ? a.x + a.w : a.x;
    const y2 = a.floorY - 91;
    const released = campaign.cleared.has(i);
    if (!released) {
      c.save();
      const distance = Math.hypot(g.player.x - ship.x, g.player.y - ship.y);
      c.globalAlpha = 0.46 + 0.48 * Math.max(0, 1 - distance / 760);
      drawChain(c, x1, y1, x2 - x1, y2 - y1);
      c.restore();
    }
    if (nearShip) {
      dot(c, x1, y1, 9, "#090f1c");
      dot(c, x1, y1, 7, released ? "#76d2cd" : "#ba8751");
      dot(c, x1, y1, 5, "#27283a");
      dot(c, x1 - 1, y1 - 1, 2.5, released ? "#99ffe1" : "#efe1bd");
    }
    if (art?.naturalWidth && Math.abs(g.player.x - x2) < 1200 && Math.abs(g.player.y - y2) < 1250) {
      c.drawImage(art, 768, 480, 734, 540, x2 - 117, y2 - 84, 234, 178);
      dot(c, x2, y2, 12, ink);
      dot(c, x2, y2, 9, released ? "#6ef1d2" : "#ffbe59");
      joint(c, x2, y2);
      cel(c, "", released ? "M-6 0L-2 4L6 -5" : "M0 -6V6M-6 0H6", 2.5, ink);
      c.restore();
    }
  }
}

// Only the duel perimeter is closed. Rising spray marks its exact edge.
export function drawUndertow(c: Pen, g: Escape, t: number) {
  const a = g.activeArena!;
  const x = a.enterFrom === "right" ? a.x+a.w : a.x;
  joint(c,x,a.floorY);
  c.globalAlpha = g.shutterProgress;
  const glow = c.createLinearGradient(-25,0,25,0);
  glow.addColorStop(0,"#73ecfc00");
  glow.addColorStop(.5,"#73ecfc66");
  glow.addColorStop(1,"#73ecfc00");
  c.fillStyle=glow;
  c.fillRect(-25,-420,50,420);
  for(let i=0;i<27;i++){
    const h = (i*67+t*165)%420;
    dot(c,Math.sin(h*.06+i)*11,-h,1.1+i%3,"#b7f9ff");
  }
  c.restore();
}
