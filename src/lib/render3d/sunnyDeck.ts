import { Fittings, V, facing, oak, patch, pine, rope, white } from "./goingMerry";
import { cream, dark, detail, gold, lawn, line, rail, red, sides } from "./sunnyHull";

const { sin, cos, PI } = Math;

function tower(f: Fittings, glass: Fittings, x: number, y: number, r: number, library: boolean) {
  const p = (h: number, d = 0, a = 0) => V(x + r * d * cos(a), y + r * h, r * d * sin(a));
  const drum = (h: number, k: number, a: number, b: number, c: number) => f.rod(p(h), p(k), c, r * a, r * b, 44);
  drum(-0.48, -0.08, 0.28, 1, white);
  drum(-0.08, 0, 1, 1, white);
  drum(0, 0.41, 0.824, 0.824, cream);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    f.rod(p(-0.464, 0.304, a), p(-0.063, 0.994, a), 0x97859a, r * 0.021, r * 0.058);
    const at = (h: number, t: number) => p(h, 0.836, a + t);
    glass.add(
      facing(
        patch(4, 1, (u, v) => at(0.044 + 0.324 * v, 0.27 * (u - 0.5))),
        (q) => q.clone().sub(p(0)),
      ),
      white,
    );
    for (const t of [-0.14, 0, 0.14]) f.rod(at(0.03, t), at(0.38, t), dark, r * 0.015);
    for (const h of [0.038, 0.202, 0.375]) f.rod(at(h, -0.14), at(h, 0.14), dark, r * 0.017);
  }
  if (library) rail(f, (t) => p(0, 1, 2 * PI * t), 38, 0.204);
  drum(0.39, 0.433, 1.035, 1.035, gold);
  const roof = (a: number, v: number) => p(0.43 + 0.642 * sin(v), 1.034 * cos(v), a);
  for (let i = 0; i < 16; i++) {
    f.add(
      facing(
        patch(5, detail(14), (u, v) => roof(((i + u - 0.5) * PI) / 8, (v * PI) / 2)),
        (q) => q.clone().sub(p(0.43)),
      ),
      i % 2 ? gold : red,
    );
  }
  // Arched dormers over the strip of cabin windows
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const pt = (w: number, h: number, d: number) => p(h, d, a).add(V(-r * w * sin(a), 0, r * w * cos(a)));
    const arch = (t: number, d: number) => pt(0.142 * cos(PI * t), 0.562 + 0.167 * sin(PI * t), d);
    f.add(
      facing(
        patch(16, 1, (u, v) => arch(u, 0.822 + 0.202 * v)),
        () => V(0, 1),
      ),
      red,
    );
    f.add(
      facing(
        patch(16, 1, (u, v) => arch(u, 1.024).lerp(pt(0, 0.535, 1.024), v)),
        () => V(cos(a), 0, sin(a)),
      ),
      dark,
    );
    line(f, (t) => arch(t, 1.024), gold, 0.022 * r, 16);
    f.rod(pt(0, 0.54, 1.032), pt(0, 0.71, 1.032), gold, 0.013 * r);
    f.rod(pt(-0.121, 0.588, 1.032), pt(0.121, 0.588, 1.032), gold, 0.013 * r);
    f.rod(pt(-0.153, 0.53, 1.02), pt(0.153, 0.53, 1.02), red, 0.032 * r);
  }
  if (library) {
    drum(0.984, 1.04, 0.474, 0.47, white);
    rail(f, (t) => p(1.03, 0.466, t * 2 * PI), 18, 0.167);
  }
}

export function buildSunnyDeck(f: Fittings, glass: Fittings) {
  cabins(f, glass);
  stern(f, glass);
  garden(f);
  tower(f, glass, 0.83, 8.96, 0.716, false);
  tower(f, glass, -5.62, 3.53, 1.173, true);
}

// The two stern galleries follow the same round-cornered perimeter.
function gallery(f: Fittings, y: number, upper: boolean) {
  const x = upper ? -4.99 : -4.87,
    z = upper ? 2.144 : 2.043;
  const start = upper ? -1.755 : -2.31;
  for (const s of sides) {
    const rim = (t: number, h = 0, out = 0) => {
      const d = t * (start - x + z - 0.24),
        r = 0.56,
        l = start - x - r;
      const a = Math.min(PI / 2, Math.max(0, (d - l) / r));
      return V(
        Math.max(start - d, x + r) - (r + out) * sin(a),
        y + h,
        s * Math.max(0, z - r + (r + out) * cos(a) - Math.max(0, d - l - (r * PI) / 2)),
      );
    };
    for (const [low, high, c] of [
      [-0.427, -0.339, white],
      [-0.339, -0.092, upper ? red : dark],
      [-0.092, 0, white],
    ]) {
      f.add(
        facing(
          patch(40, 1, (u, v) => rim(u, low + (high - low) * v)),
          (p) => V(p.x + 2.4, 0, p.z),
        ),
        c,
      );
    }
    for (const h of [0, -0.414]) {
      f.add(
        facing(
          patch(40, 1, (u, v) => rim(u, h).lerp(V(start, y + h), v)),
          () => V(0, h ? -1 : 1),
        ),
        h ? oak : pine,
      );
      line(f, (t) => rim(t, h), white, 0.043, 44);
    }
    if (!upper) for (let i = 1; i < 9; i++) f.ball(rim(i / 10, -0.223), gold, 0.075);
    rail(f, (t) => rim(t), 29, 0.233);
  }
}

function cabins(f: Fittings, glass: Fittings) {
  gallery(f, 1.408, false);
  gallery(f, 2.842, true);
  f.box(V(-3.074, 1.94), cream, 2.826, 1.095, 3.37);
  f.box(V(-3.2, 3.148), cream, 2.25, 0.614, 2.67);
  // Barrel roof and ends
  const arch = (u: number, v: number) =>
    V(-4.37 + 2.338 * u, 3.407 + 0.649 * cos((v - 0.5) * PI), 1.376 * sin((v - 0.5) * PI));
  f.add(
    facing(patch(1, detail(36), arch), () => V(0, 1)),
    0xf05231,
  );
  for (const u of [0, 1]) {
    f.add(
      facing(
        patch(32, 1, (t, v) => arch(u, t).lerp(arch(u, t).setY(3.41), v)),
        () => V(2 * u - 1, 0),
      ),
      cream,
    );
    line(f, (t) => arch(u, t), red, 0.05, 32);
  }
  rail(f, (t) => V(-4.32 + 2.26 * t, 4.036, 0.282), 14, 0.21);
  rail(f, (t) => V(-4.32 + 2.26 * t, 4.036, -0.282), 14, 0.21);

  function window(x: number, z: number, side: boolean) {
    const at = (h: number, w: number, d = 0) =>
      side ? V(x + w, 1.969 + h, z + Math.sign(z) * d) : V(x - d, 1.969 + h, z + w);
    glass.box(at(0, 0, 0.008), white, side ? 0.382 : 0.026, 0.562, side ? 0.026 : 0.382);
    for (const w of [-0.196, 0, 0.196]) f.rod(at(-0.29, w, 0.022), at(0.29, w, 0.022), dark, 0.021);
    for (const h of [-0.29, -0.099, 0.099, 0.29]) f.rod(at(h, -0.208, 0.022), at(h, 0.208, 0.022), dark, 0.02);
    f.rod(at(-0.318, -0.234, 0.03), at(-0.318, 0.234, 0.03), white, 0.039);
  }
  for (const s of sides) {
    for (const x of [-4.043, -3.528, -2.62]) window(x, 1.688 * s, true);
    for (const z of [0.82, 1.353]) window(-4.487, z * s, false);
    const door = (x: number, y: number, d: number = 0) => V(x, y, s * (1.698 + d));
    f.box(door(-3.081, 1.762), oak, 0.349, 0.7, 0.038);
    f.rod(door(-3.081, 2.109), door(-3.081, 2.109, 0.026), oak, 0.174, 0.174, 18);
    for (let i = -1; i <= 1; i += 2) {
      for (let j = 0; j < 6; j++) {
        f.box(door(-3.081 + 0.193 * i, 1.474 + 0.117 * j, 0.033), j % 2 ? red : white, 0.065, 0.117, 0.054);
      }
    }
    line(f, (t) => door(-3.081 + 0.19 * cos(t * PI), 2.106 + 0.19 * sin(t * PI), 0.033), white, 0.036);
    f.ball(door(-3.081, 2.109, 0.036), gold, 0.09, 0.09, 0.035);
    glass.ball(door(-3.081, 2.109, 0.065), white, 0.065, 0.065, 0.019);
    for (let i = 0; i < 4; i++) {
      const x = -4.019 + i * 0.545;
      const point = (y: number, d: number) => V(x, y, s * d);
      f.box(point(3.155, 1.375), 0xf05231, 0.545, 0.619, 0.052);
      f.box(point(3.145, 1.41), oak, 0.344, 0.599, 0.02);
      f.rod(point(3.437, 1.336), point(3.437, 1.425), oak, 0.171, 0.171, 18);
      f.rod(point(3.38, 1.417), point(3.38, 1.449), dark, 0.119, 0.119, 18);
      glass.rod(point(3.38, 1.447), point(3.38, 1.456), white, 0.079, 0.079, 14);
    }
    for (const x of [-4.368, -2.04]) {
      const at = (d: number) => V(x + Math.sign(x + 3) * d, 3.467, 0.823 * s);
      f.rod(at(-0.069), at(0.027), gold, 0.147, 0.147, 20);
      glass.rod(at(0.026), at(0.036), white, 0.106, 0.106, 18);
    }
  }
  for (const x of [-4.38, -2.01]) {
    const p = (y: number, d: number) => V(x + Math.sign(x + 3) * d, y);
    f.box(p(3.241, 0), oak, 0.046, 0.79, 0.485);
    f.rod(p(3.605, -0.02), p(3.605, 0.026), oak, 0.246, 0.246, 20);
    for (const s of sides) f.rod(p(2.843, 0.03).setZ(0.257 * s), p(3.614, 0.03).setZ(0.257 * s), red, 0.048);
    line(f, (t) => p(3.607 + 0.255 * sin(PI * t), 0.029).setZ(0.253 * cos(PI * t)), red, 0.045);
    f.rod(p(3.588, 0.026), p(3.588, 0.046), gold, 0.137, 0.137, 20);
    glass.rod(p(3.588, 0.046), p(3.588, 0.056), white, 0.099, 0.099, 20);
    f.ball(p(3.19, 0.04).setZ(-0.156), gold, 0.043);
  }
}

function stern(f: Fittings, glass: Fittings) {
  f.curve([V(-4.52, 2.556), V(-5.382, 2.556), V(-5.62, 2.833), V(-5.62, 3.26)], white, 0.197);
  for (const s of sides) {
    const p = (y: number, z = 0, x = 0) => V(-5.62 + x, y, s * (1.703 + z));
    f.curve([V(-5.62, 3.99, s * 0.884), p(4.231, -0.37), p(4.544)], dark, 0.068);
    f.rod(p(4.007), p(4.303), dark, 0.082, 0.156);
    glass.ball(p(4.529), white, 0.197, 0.263, 0.197, 18);
    for (const dir of sides)
      for (const side of sides) {
        f.rod(p(4.262, dir * 0.095, side * 0.095), p(4.74, dir * 0.174, side * 0.174), dark, 0.019);
      }
    f.rod(p(4.707), p(4.943), dark, 0.316, 0.083, 6);
    f.ball(p(4.978), gold, 0.077);
  }

  // Recessed Coup de Burst nozzle, with a stepped bore and radial grille.
  const nozzle = (x: number) => V(-x, 1.509);
  f.rod(nozzle(4.22), nozzle(5.36), oak, 0.445, 0.481, 40);
  const profile = [
    [5.34, 0.48, 0x823e23],
    [5.34, 0.628, 0x823e23],
    [5.58, 0.635, oak],
    [5.769, 0.824, 0xb96432],
    [6.295, 0.83, 0xca7940],
    [6.38, 0.785, 0xca7940],
    [6.38, 0.69, oak],
    [6.323, 0.641, 0x753c2a],
    [5.893, 0.585, 0x4f261f],
    [5.834, 0.468, dark],
  ];
  for (let i = 1; i < profile.length; i++) {
    const [a, r, c] = profile[i - 1],
      [b, R] = profile[i];
    f.add(
      patch(detail(54), 1, (u, v) => {
        const radius = r + (R - r) * v;
        return nozzle(a + (b - a) * v).add(V(0, radius * cos(u * 2 * PI), radius * sin(u * 2 * PI)));
      }),
      c,
    );
  }
  f.rod(nozzle(5.79), nozzle(5.834), dark, 0.48, 0.48, 42);
  for (const r of [0.232, 0.366, 0.449]) {
    line(f, (t) => nozzle(5.855).add(V(0, r * sin(t * 2 * PI), r * cos(t * 2 * PI))), 0x766268, 0.018, 40);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12;
    f.rod(nozzle(5.848), nozzle(5.848).add(V(0, 0.442 * sin(a), 0.442 * cos(a))), 0x66535a, 0.018);
  }
  f.ball(nozzle(5.868), dark, 0.063, 0.123, 0.123);
  f.rod(V(-4.238, -0.344), V(-4.238, 1.126), dark, 0.133);
  for (let i = 0; i < 5; i++) {
    const y = 0.519 - i * 0.282,
      w = 1.35 - (i === 4 ? 0.289 : 0);
    f.box(V(-5.543 + w / 2, y), i % 2 ? dark : oak, w, 0.281, 0.167);
    if (i % 2)
      for (const s of sides) for (let j = 0; j < 3; j++) f.ball(V(-4.408 - 0.42 * j, y, 0.085 * s), gold, 0.056);
  }
  f.curve([V(-4.238, 0.76), V(-4.238, -0.357), V(-4.48, -0.696), V(-5.541, -0.729)], dark, 0.09);
}

function garden(f: Fittings) {
  for (const s of sides) {
    for (const d of sides) {
      const h = d > 0 ? 3.296 : 2.846,
        x = d > 0 ? 1.458 : -1.948;
      const at = (t: number, y: number, z = 0) => V(x - d * (1 - t) * 0.966, y, s * (1.608 + z));
      const steps = d > 0 ? 11 : 8;
      for (let i = 0; i < steps; i++) {
        f.box(
          at((i + 0.5) / steps, lawn + ((h - lawn) * (i + 1)) / steps - 0.081),
          i % 2 ? pine : 0xe4aa68,
          1 / steps,
          0.161,
          0.686,
        );
      }
      for (const z of [-0.348, 0.348]) {
        f.rod(at(0, lawn, z), at(1, h, z), white, 0.049);
        rail(f, (t) => at(t, lawn + (h - lawn) * t, z), 6, 0.282);
      }
    }
    // Tangerines on the lawn. Golden-angle spacing keeps the crown irregular.
    const tree = V(-1.282, lawn, s * 0.794);
    f.rod(tree, tree.clone().add(V(0, 0.976)), oak, 0.074, 0.052);
    f.rod(tree, tree.clone().add(V(0, 0.188)), 0x934523, 0.219, 0.268, 14);
    f.rod(tree.clone().add(V(0, 0.164)), tree.clone().add(V(0, 0.224)), pine, 0.29, 0.29, 14);
    for (let i = 0; i < 14; i++) {
      const a = 2.4 * i,
        h = i / 14,
        r = 0.3 - 0.21 * h;
      const leaf = tree.clone().add(V(r * cos(a), 0.589 + h * 0.629, r * sin(a)));
      f.ball(leaf, [0x448031, 0x539c32, 0x74ae32, 0x38723b][i % 4], 0.202, 0.213, 0.199, 12);
      if (i % 2 === 0) f.ball(leaf.add(V(0.164 * cos(a), 0.011, 0.164 * sin(a))), 0xff840a, 0.076);
    }
  }
  for (const [y, r, c] of [
    [1.823, 0.466, oak],
    [1.978, 0.523, pine],
    [2.021, 0.362, rope],
  ]) {
    f.rod(V(0.83, y - 0.047), V(0.83, y + 0.047), c, r, r, 22);
  }
  f.rod(V(-0.397, lawn), V(-0.397, lawn + 0.05), dark, 0.453, 0.453, 28);
  f.rod(V(-0.397, lawn + 0.05), V(-0.397, lawn + 0.068), pine, 0.392, 0.392, 28);

  const wheel = (a: number, r: number) => V(2.29, 3.731 + r * sin(a), r * cos(a));
  f.rod(V(2.434, 3.275), V(2.434, 3.746), oak, 0.117, 0.078);
  f.rod(V(2.193, 3.731), V(2.49, 3.731), gold, 0.083, 0.083, 14);
  line(f, (t) => wheel(2 * PI * t, 0.258), oak, 0.038, 32);
  for (let i = 0; i < 8; i++) {
    f.rod(wheel(0, 0), wheel((i * PI) / 4, 0.36), oak, 0.022);
    f.ball(wheel((i * PI) / 4, 0.36), gold, 0.033);
  }
}
