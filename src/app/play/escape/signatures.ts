// Motion cues drawn behind the actor use local art units. Projectiles
// and contact effects use world units so their edges follow the engine.
import type { BossId, Bolt, Enemy } from "./engine";
import { type Pen, ink, paper, cel, dot, joint } from "./cel";

const tau = 2 * Math.PI;

// A different silhouette for each windup, repeated in the impact debris.
function emblem(c: Pen, id: BossId, color: string) {
  switch (id) {
    case "blugori":
      cel(c, "", "M-8 -4 H3 Q11 0 3 4 H-8 Q-15 0 -8 -4Z", 2.4, color);
      cel(c, "", "M-8 0 H-16 M-4 -4 H3", 1.4, paper);
      break;
    case "garmr":
      cel(c, color, "M-12 0 L1 -5 L17 0 L1 4Z", .9);
      cel(c, paper, "M-9 0 L1 -4 L13 0 L2 -1Z", 0);
      break;
    case "rhino":
      cel(c, "#54233a", "M-10 -6 L3 -8 L11 -2 L6 7 L-7 6Z", 1);
      cel(c, color, "M-9 -5 L2 -7 L9 -2 L1 -4 L-4 3 L-3 -3Z", 0);
      cel(c, paper, "M-6 -5 L2 -6 L-3 -4Z", 0);
      break;
    case "manticore":
      cel(c, color, "M-17 0 Q-3 -1 0 -10 Q1 -2 17 0 Q2 1 0 10 Q-2 1 -17 0Z", .8);
      cel(c, paper, "M-8 0 L0 -4 L7 0 L0 4Z", 0);
      break;
    case "minotaurus":
      cel(c, "#27223c", "M-10 -6 L2 -8 L14 0 L3 8 L-10 6Z", 1.5, color);
      cel(c, color, "M-6 -6 L5 0 L-6 6 L-2 0Z", 0);
      cel(c, paper, "M2 -6 L12 0 L6 -1Z", 0);
      break;
    case "hannyabal":
      cel(c, color, "M-15 -7 Q-4 -4 1 -8 Q14 -8 12 3 Q7 12 -5 6 L-17 3 L-6 1Z", .9);
      cel(c, "#ffb742", "M-10 -3 Q10 -7 9 2 Q7 7 -5 3 L0 2Z", 0);
      cel(c, paper, "M-2 -1 Q8 0 6 3 L0 3Z", 0);
      break;
    case "magellan":
      cel(c, color, "M-15 0 Q11 -14 9 1 Q6 12 -15 0Z", .9);
      cel(c, paper, "M-3 -3 Q6 -8 6 -1Z", 0);
      dot(c, -12, 6, 2.2, color);
  }
}

export function chargeArt(c: Pen, id: BossId, color: string, u: number, roar: boolean) {
  const count = id === "blugori" ? 15 : id === "garmr" || id === "manticore" ? 6 : 8;
  const r = roar ? 34 + u * 43 : 57 - u * 16;
  const size = roar ? 1.4 * (1 - u) : .48 + u * .44;
  if (size <= 0) return;
  c.save();
  c.globalAlpha *= roar ? 1 : .45 + u * .55;
  if (id === "rhino" || id === "minotaurus") {
    // Power collects along the floor before the fissures open.
    for (const side of [-1, 1]) {
      joint(c, 0, 33);
      c.scale(side, 1);
      for (let i = 0; i < 3; i++) {
        joint(c, 23 + 13 * i, -3 - 3 * i, -.62);
        c.scale(size, size);
        emblem(c, id, color);
        c.restore();
      }
      cel(c, color, "M12 -1 L32 -6 L28 -3 L69 -8 L39 -1Z", 0);
      c.restore();
    }
  }
  if (id === "manticore") {
    c.rotate(-u * .84);
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6);
      cel(c, "", "M46 0 L-23 40", .7, color);
    }
  }
  c.rotate(u * (id === "hannyabal" ? 2.2 : .93));
  for (let i = 0; i < count; i++) {
    c.rotate(tau / count);
    joint(c, r, 0, id === "garmr" ? Math.PI : id === "manticore" ? 0 : Math.PI / 2);
    c.scale(size, size);
    emblem(c, id, color);
    c.restore();
  }
  c.restore();
}

export function trail(c: Pen, id: BossId, color: string, length: number, t: number) {
  for (let i = 0; i < 7; i++) {
    const u = (t * 3.6 + i * .37) % 1;
    const sign = i % 2 ? -1 : 1;
    const size = (1 - u) * 1.25;
    joint(c, -length * u, sign * (17 + (i % 3) * 11 + u * 12), sign * u * .7);
    c.scale(size, size);
    emblem(c, id, color);
    c.restore();
  }
}

export function groundBurst(c: Pen, id: BossId, color: string, p: number) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (19 + p * (80 + i * 42));
      const y = -4 * p * (1 - p) * (32 + (i * 31) % 70);
      joint(c, x, y, side * (3 * p - 1.6));
      c.scale(1 - p, 1 - p);
      emblem(c, id, color);
      c.restore();
    }
  }
}

// The leading point of each blow remains at the common damage edge.
// Extra trails sit inside the arc and collapse with its follow-through.
export function edgeArt(c: Pen, id: BossId, color: string, p: number) {
  c.save();
  c.translate(152, 0);
  c.scale(1 - p * p, 1 - p * p);
  if (id === "blugori") {
    cel(c, color, "M-120 -72 Q-2 -77 -1 5 L-15 -6 L-14 12 L-31 -10 Q-38 -56 -120 -72", 0);
    cel(c, paper, "M-92 -65 Q-17 -58 -13 -14 L-22 -24 L-22 -14 Q-28 -51 -92 -65", 0);
  } else if (id === "rhino") {
    cel(c, color, "M-95 42 Q-18 33 -1 -68 L0 -18 L-8 14 L-16 9 L-37 35 L-35 22Z", 0);
    cel(c, "#fff197", "M-68 36 Q-23 22 -6 -39 Q-19 21 -68 36", 0);
  } else if (id === "minotaurus") {
    cel(c, color, "M-87 -62 L-32 -39 L-39 -63 L-10 -26 L-7 -37 L0 19 L-22 48 L-22 26 L-57 43 L-28 10 L-68 1 L-33 -8Z", 0);
    cel(c, paper, "M-48 -29 L-13 -12 L-10 10 L-34 24 L-19 4Z", 0);
  } else if (id === "hannyabal") {
    cel(c, color, "M-119 33 C-21 54 -10 -18 -74 -58 Q-4 -41 -16 0 L-4 -11 Q-19 54 -119 33", 0);
    cel(c, "#ffce63", "M-95 36 Q-24 37 -24 -13 Q-8 34 -95 36", 0);
  } else if (id === "magellan") {
    cel(c, color, "M-110 -60 Q-64 -71 -21 -20 L-7 4 L-29 0 L-35 14 L-59 -2 L-79 0 L-65 -19Z", 0);
    cel(c, paper, "M-64 -34 L-39 -21 L-50 -18Z M-31 -3 L-20 -2 L-23 10Z", 0);
  }
  c.restore();
}

export function rushArt(c: Pen, e: Enemy, t: number) {
  const u = Math.max(0, Math.min(1, 1 - e.lunge / .18));
  if (e.kind === "guard") {
    joint(c, 0, -22);
    cel(c, "#ff953b", "M-32 7 Q4 -12 56 -1 Q8 9 -32 7Z", 0);
    cel(c, paper, "M-10 3 Q14 -6 46 -1 Q14 4 -10 3Z", 0);
    cel(c, "#ff5c42", "M-42 -5 Q-16 -10 10 -8 L-18 -2Z", 0);
    c.restore();
  } else if (e.kind === "shield") {
    joint(c, 0, -21);
    for (let i = 0; i < 3; i++) {
      const p = (u + i / 3) % 1;
      joint(c, 16 + 26 * p, 0);
      c.scale(1 - p * 0.25, 1 - p * 0.18);
      cel(c, i === 0 ? paper : "#82eaff", "M-6 -16 Q7 -7 12 0 Q7 7 -6 16 Q1 6 4 0 Q1 -6 -6 -16Z", 0);
      c.restore();
    }
    c.restore();
  } else {
    joint(c, 0, -16);
    for (let i = 0; i < 3; i++) {
      joint(c, 4, 6 * i - 7 + Math.sin(t * 22 + i) * 1.5);
      cel(c, i === 1 ? paper : "#c8ff66", "M-30 5 Q4 -6 36 -1 Q2 4 -30 5Z", 0);
      c.restore();
    }
    c.restore();
  }
}

// Orient artwork by actual velocity, including after bounces and turns.
export function projectile(c: Pen, b: Bolt, id: BossId, color: string, t: number) {
  joint(c, b.x, b.y, Math.atan2(b.dy, b.dx));
  c.lineJoin = "round";
  if (b.kind === "pulse") {
    cel(c, "#fe3161", "M-29 -6 L-8 -5 L2 -9 L12 0 L2 9 L-8 5 L-29 6 L-14 0Z", 1.4);
    cel(c, paper, "M-17 0 L1 -5 L8 0 L1 5Z", 0);
    dot(c, 2, 0, 2.5, ink);
  } else if (b.kind === "spit") {
    cel(c, "#a0e450", "M-18 -6 Q-5 -4 0 -9 Q12 -11 10 2 Q6 14 -6 7 L-21 7 L-9 1Z");
    cel(c, paper, "M-6 -3 Q3 -11 7 -2 Q0 -5 -6 -3", 0);
    dot(c, -19, -1 + Math.sin(t * 18) * 3, 2.5, "#e4ff9c");
  } else if (id === "magellan") {
    if (!b.dx && !b.dy) {
      cel(c, color, "M-13 8 Q-8 2 -9 -4 Q-4 1 0 -10 Q4 0 8 -3 L13 8Z");
      dot(c, 3, -9 + Math.sin(t * 7) * 3, 2.7, color);
      cel(c, paper, "M-6 4 L-1 1 L5 4Z", 0);
    } else {
      if (b.heavy) c.scale(1.3, 1.3);
      cel(c, color, "M-30 -5 L-11 -4 L-15 -12 L2 -8 L17 0 L-1 7 L-22 10 L-13 3Z");
      cel(c, "#3f164d", "M-12 -7 L12 0 L-5 2 L-1 -1Z", 0);
      cel(c, paper, "M-6 -4 L4 -1 L-2 0Z M-6 5 L10 1 L-1 5Z", 0);
      dot(c, -24, 1, 2, color);
    }
  } else if (id === "rhino" || id === "minotaurus" || id === "blugori") {
    if (b.heavy) c.scale(1.28,1.28);
    cel(c, color, "M-23 -8 L0 -10 L9 0 L-1 10 L-30 4 L-12 1Z", 0);
    c.rotate(t * 7);
    dot(c, 0, 0, 11, ink);
    emblem(c, id === "minotaurus" ? id : "rhino", color);
    cel(c, paper, "M-8 2 L-1 6 L4 5 L0 9Z", 0);
  } else if (id === "hannyabal" || id === "manticore") {
    cel(c, color, "M-30 -8 Q-16 0 -3 -6 V6 L-26 4 L-14 0Z", 0);
    emblem(c, id, color);
  } else {
    cel(c, color, "M-23 -4 L7 -3 L17 0 L7 3 L-23 4 L-12 0Z", 1.3);
    emblem(c, id, color);
  }
  c.restore();
}
