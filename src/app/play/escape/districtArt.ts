import { bells } from "./campaign";
import { brass, cel, dot, ink, joint, paper, type Pen } from "./cel";
import type { Escape } from "./engine";

// Prisoners cut each keeper's device into the cloth over their cell.
const devices = [
  "M0 -19V19M-13 -10H13M-23 3Q0 35 23 3M-24 11L-23 3L-15 4M15 4L23 3L24 11M-5 -22a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
  "M0 -26V26M-21 -13L21 13M21 -13L-21 13M-8 -20L0 -12L8 -20M-8 20L0 12L8 20M-21 -4L-10 -6L-12 -17M21 4L10 6L12 17",
  "M0 25Q-30 23 -14 -12Q-12 1 -6 2Q-10 -12 6 -25Q1 -15 14 -4Q30 18 0 25ZM0 22Q-9 16 1 5Q10 17 0 22",
  "M-22 -4Q0 10 22 -4Q16 17 0 17Q-16 17 -22 -4ZM-9 21H9M-9 -12Q-4 -16 -9 -21M2 -9Q7 -15 2 -22M12 -10L21 -22",
  "M-24 -20Q-22 0 -8 -6L0 -12L8 -6Q22 0 24 -20Q28 4 12 6L6 22H-6L-12 6Q-28 4 -24 -20ZM-7 2L-3 5M7 2L3 5",
  "M-19 -24L-6 -15L14 14M-14 14L6 -15L19 -24L14 -8L-19 23M19 23L-14 -8ZM-22 6L-5 20M22 6L5 20",
  "M0 -24V24M-16 24V-12Q0 -35 16 -12V24M-26 8Q-16 -2 0 8T26 8M-26 18Q-16 8 0 18T26 18",
];

function pennant(c: Pen, x: number, y: number, g: Escape, t: number) {
  const tint = g.campaign?.cleared.has(g.level) ? "#6af2ca" : g.blueprint.relic.accent;
  joint(c, x, y, Math.sin(t * 0.87) * 0.025);
  c.globalAlpha = 0.68;
  cel(c, "", "M-39 0V-600M39 0V-600", 3, "#020715");
  cel(c, "#111528", "M-43 0H43V113L36 104L35 125L9 149L11 137L-3 159L-25 135L-23 113L-30 131L-43 119Z", 3);
  cel(c, tint, "M-42 3H42V112L37 104L36 124L-2 154L-42 118Z", 0);
  c.globalAlpha = 0.89;
  cel(c, "#0b132a", "M-40 0H40V108L35 99L34 123L9 145L11 125L-3 152L-24 130L-22 101L-31 126L-40 116Z", 0);
  cel(c, "#34456366", "M-30 1H-6L-21 97L-31 126ZM14 1H28L18 77L11 125Z", 0);
  cel(c, "", "M-32 8V91L0 123L32 91V8M-32 35L0 12L32 35M0 111L0 100", 1, tint);
  cel(c, "#0d1120", "M-54 -3H54V3H-54Z", 1, "#6b6471");
  joint(c, 0, 63);
  cel(c, "", devices[g.level], 3.4, tint);
  c.restore();
  c.restore();
}

export function drawDistrict(c: Pen, g: Escape, t: number) {
  const a = g.activeArena!;
  const x = a.enterFrom === "right" ? a.x + a.w + 148 : a.x - 148;
  pennant(c, x, a.floorY - 325, g, t);
  const lost = g.campaign?.lost;
  if (lost) {
    joint(c, lost.x, lost.y - 38 + 4 * Math.sin(t * 3));
    for (let i = 0; i < 3; i++) {
      c.rotate(t * 0.75 + 2.09);
      cel(c, "", "M-17 0A17 17 0 0 1 16 -6", 1 + i, "#79efff");
      dot(c, -17, 0, 2, paper);
    }
    cel(c, "#99ffff", "M0 -11L4 -3L10 0L3 4L0 11L-3 3L-9 0L-3 -3Z");
    c.restore();
  }
}

// Draw after the lantern chains so they never run through the bell.
export function drawBell(c: Pen, g: Escape, t: number, b: typeof bells[number]) {
  joint(c, b.x, b.y, .05 * Math.sin(t * 1.7));
  const tint = b.color;
  const lit = g.relicLedger[b.needs] === "collected";
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, 85);
  glow.addColorStop(0, tint + (lit ? "b0" : "44"));
  glow.addColorStop(1, tint + "00");
  c.fillStyle = glow;
  c.fillRect(-85,-85,170,170);
  cel(c, "", "M0 -24V-780", 3.5, ink);
  cel(c, "", "M-1 -24V-780", 1, "#766965");
  cel(c, "", "M-6 -17V-25Q0 -35 6 -25V-17", 3, tint);
  dot(c, 0, 19, 6, tint);
  cel(c, "#57374a", "M-24 14C-9 2 -23 -21 0 -21S9 2 24 14V18Q0 13 -24 18Z", 2.5);
  cel(c, tint, "M-19 11Q-12 3 -13 -8Q-11 -17 1 -18L-4 -14L0 -11L-7 11ZM6 -16Q13 -13 13 0L19 11L10 10Z M-22 13Q0 10 22 13L23 16Q0 13 -23 16Z", 0);
  cel(c, paper, "M-13 -4L-10 -10L-8 -8L-11 5Z", 0);
  cel(c, lit ? paper : ink, "M0 -8L6 0L0 8L-6 0Z", 1.4, tint);
  c.restore();
}

// Wick keeps station behind the runner. A folded wing and tail fan give
// separate silhouettes for gliding, perching and a bell's first call.
export function drawWick(c: Pen, g: Escape, t: number) {
  const b = bells[g.campaign?.equipped ?? -1];
  if (!b || g.arenaState === "locked" || g.dash > 0) return;
  const perch = g.focus > 0;
  const x = g.player.x - g.face * (perch ? 18 : 44);
  joint(c, x, g.player.y - (perch ? 47 : 74 + Math.sin(t * 4) * 5));
  c.scale(g.face, 1);
  cel(c, b.color, "M-6 2L-23 -3L-18 4L-21 9L-4 6Z");
  cel(c, brass, "M-11 1Q-1 0 0 -7Q3 -14 9 -10Q15 -5 10 0Q8 11 -5 8Z");
  cel(c, paper, "M-3 7Q7 5 8 -1L11 -2Q10 8 -3 7", 0);
  dot(c, 8, -6, 2.2, ink);
  dot(c, 8.5, -6.5, .7, paper);
  cel(c, "#ff8660", "M12 -5L18 -3L12 -1Z", 1);
  joint(c, 0, 1, perch ? -.42 : .47 + Math.sin(t * 21) * .92);
  cel(c, b.color, "M0 -2Q-7 -8 -18 -8L-14 -2L-17 -1Q-3 9 0 2Z");
  cel(c, paper, "M-3 -2L-15 -6L-9 -2Z", 0);
  c.restore();
  c.restore();
}

// Hanging scenery sits well above the fighting line. The same metalwork
// appears on both sides of the lock so the player can track the room's edges.
const ironwork = [
  "M-8 -90H8V-60H38V-50H8V16L29 1L17 -3L45 -26L48 9L39 4Q32 27 0 39Q-32 27 -39 4L-48 9L-45 -26L-17 -3L-29 1L-8 16V-50H-38V-60H-8Z",
  "M-62 -185H64L57 -70L40 -25L36 -92L21 -46L18 13L10 -12L0 58L-13 -22L-23 -52L-26 21L-38 -30L-41 -79L-50 -52L-55 -96Z",
  "M-39 -190H-14V-101L24 -71V-19H34V-6H-4V-50L-39 -79ZM-14 1H44V12H37V37H-7V12H-14ZM13 -190H34V-109L53 -94V-34H34V-79L13 -94Z",
  "M-35 -107H-23L-21 -40L-11 -29L-14 33L-19 40L-19 -7H-25V40H-31V-7H-37V40L-43 33L-46 -29L-36 -40ZM23 -107H36L33 -39Q60 35 15 43L21 -31Z",
  "M-49 -120Q60 -88 5 32Q25 -70 -51 -82ZM-62 -65Q-6 -51 -12 16Q-31 -32 -58 -34ZM2 -138Q81 -128 39 8Q47 -86 13 -99Z",
  "M-10 -123H10V-78H41L33 -66H13L10 17L0 54L-10 17L-13 -66H-33L-41 -78H-10ZM-41 -173H-32V-131L-27 -127V-94L-37 -81L-47 -94V-126L-41 -130Z",
  "M-18 -96H18V-80H10V-55C10 -30 50 -30 43 5Q39 36 0 38Q-39 36 -43 5C-50 -30 -10 -30 -10 -55V-80H-18Z",
];

export function drawArenaScenery(c: Pen, g: Escape, t: number, blend: number) {
  const a = g.activeArena!;
  for (const side of [-1, 1]) {
    const fixed = g.level === 1 || g.level === 2;
    joint(c, a.x + a.w * (.5 + side * .343), a.floorY - 324,
      fixed ? 0 : side * (.09 + Math.sin(t * .72) * .033));
    c.scale(side, 1);
    c.globalAlpha = .63 * blend;
    const edge = g.activeBossConfig.accent + "59";
    if (!fixed) {
      c.setLineDash([10, 2]);
      cel(c, "", "M0 -520V-83", 6, ink);
      c.setLineDash([]);
      cel(c, "", "M-18 -104L-42 -88M18 -104L42 -88M0 -114V-97", 3, ink);
    }
    cel(c, "#070d22", ironwork[g.level], 1.7, edge);
    if (g.level === 0) {
      dot(c, 0, -89, 14, ink);
      dot(c, 0, -89, 6, edge);
      cel(c, "", "M-36 -51H35M0 -41V24", 2, edge);
    } else if (g.level === 1) {
      cel(c, edge, "M-26 19L-34 -26L-32 -85ZM0 53L-10 -25L5 -82ZM40 -30L47 -91L52 -78Z", 0);
    } else if (g.level === 2) {
      cel(c, "", "M0 15V31M10 15V31M20 15V31M30 15V31M-43 -96H-10", 4, edge);
    } else if (g.level === 6) {
      cel(c, edge, "M-38 -4Q-18 -14 0 -4T38 -4Q43 30 0 33Q-40 30 -38 -4Z", 0);
      for (let i = 0; i < 4; i++) dot(c, -18 + i * 11, 20 - (t * 13 + i * 8) % 23, 2 + i, ink);
    }
    c.restore();
  }
}
