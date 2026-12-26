import * as THREE from "three";
import { landDistance } from "../sim/land";
import { ARENA, GATES, ISLES, WHIRLS, WORLD } from "../sim/map";
import { random } from "../sim/math";
import type { Isle, IsleModel, SeaId } from "../sim/types";
import { shared, type Quality } from "./toon";
import { extend, FX, NOISE_GLSL, Pile, worldInk, worldPaint } from "./world-mesh";
import { lump, place } from "./world-rocks";
import type { Pole } from "./world-isles";

const TAU = Math.PI * 2;
const C = (hex: number) => new THREE.Color(hex);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FORTS = new Set<IsleModel>(ISLES.filter((i) => i.kind === "fort").map((i) => i.id));
type Part = { dispose(): void };

/* ------------------------------------------------------------- Reef roads */
/** The way from each port to the fortress. Buoys stand along both sides of it. */
const ROADS: [number, number][][] = [
  [[142, 452], [176, 394], [208, 342], [262, 288], [272, 236], [270, 180], [306, 158]],
  [[446, 312], [510, 300], [548, 360], [636, 372]],
  [[714, 306], [728, 236], [738, 176], [764, 152]],
  [[858, 424], [874, 470], [900, 486]],
  [[946, 494], [990, 456], [1014, 414], [1016, 362]],
];
export function buoyPlaces() {
  const out: { x: number; y: number; port: boolean }[] = [];
  for (const road of ROADS) {
    let left = 12;
    for (let i = 1; i < road.length; i++) {
      const [[ax, ay], [bx, by]] = [road[i - 1], road[i]];
      const l = Math.hypot(bx - ax, by - ay);
      for (; left < l; left += 30) {
        const [x, y] = [ax + ((bx - ax) * left) / l, ay + ((by - ay) * left) / l];
        for (const s of [-1, 1]) {
          const [p, q] = [x - ((by - ay) / l) * 11 * s, y + ((bx - ax) / l) * 11 * s];
          if (landDistance(p, q) > 3.5 && WHIRLS.every((w) => Math.hypot(w.x - p, w.y - q) > w.r + 3)) out.push({ x: p, y: q, port: s < 0 });
        }
      }
      left -= l;
    }
  }
  return out;
}
export function addBuoy(pile: Pile, x: number, z: number, port: boolean) {
  const main = port ? C(0xe8452f) : C(0x2f86c9);
  const white = C(0xfff6e4);
  const cyl = (a: number, b: number) => new THREE.CylinderGeometry(a, b, 1, 9);
  pile.add(cyl(1.15, 1.35), place(x, 0.1, z, 1, 0.9, 1), main, { crease: 2 });
  pile.add(cyl(0.6, 1), place(x, 1.0, z, 1, 0.9, 1), white, { crease: 2 });
  pile.add(cyl(0.38, 0.6), place(x, 1.9, z, 1, 1, 1), main, { crease: 2 });
  pile.add(new THREE.IcosahedronGeometry(0.5, 1), place(x, 2.7, z), C(0xffd45e), { crease: 2, fx: FX.lamp });
}
/** Things that fell off a ship. */
export function addFlotsam(pile: Pile, x: number, z: number, seed: number) {
  const r = random("flotsam" + seed);
  const cask = (px: number, pz: number, s: number) => {
    const turn = r() * TAU;
    pile.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), place(px, 0.15, pz, 1.35 * s, 1.7 * s, 1.35 * s, 1.45, turn, 0), C(0xb0713c), { crease: 2 });
    for (const q of [-0.5, 0.5]) pile.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), place(px + Math.sin(turn) * q * s, 0.15, pz + Math.cos(turn) * q * s, 1.5 * s, 0.22 * s, 1.5 * s, 1.45, turn, 0), C(0x5c4a52), { crease: 2 });
  };
  cask(x, z, 1);
  if (r() < 0.6) cask(x + 2.2, z + r() * 2 - 1, 0.8);
  if (r() < 0.7) pile.add(new THREE.BoxGeometry(1, 1, 1), place(x - 1.8, 0.1, z + 1, 3.2, 0.3, 0.7, 0.05, r() * TAU, 0.08), C(0x8c5d38));
}

/* ------------------------------------------------------------------- Gates */
const SINK = 9;
/** A chain boom between two Navy towers. It drops from the middle outwards when the way opens. */
export function createGates(root: THREE.Group) {
  const paint = worldPaint();
  const line = worldInk(2);
  const parts: Part[] = [paint, line];
  const booms = GATES.map((gate) => {
    const [dx, dz] = [gate.b.x - gate.a.x, gate.b.y - gate.a.y];
    const L = Math.hypot(dx, dz);
    const turn = -Math.atan2(dz, dx);
    const holder = new THREE.Group();
    holder.position.set(gate.a.x, 0, gate.a.y);
    holder.rotation.y = turn;
    root.add(holder);

    const towers = new Pile();
    const [wall, pale, blue, dark, brass] = [C(0xd9d3c6), C(0xf4efe2), C(0x2f6fb5), C(0x6f7484), C(0xf0b944)];
    const cyl = (a: number, b: number, n = 12) => new THREE.CylinderGeometry(a, b, 1, n);
    for (const s of [0, 1]) {
      // A step back into the cliff, so the stone does not narrow the passage
      const x = s ? L + 3.4 : -3.4;
      const out = s ? -1 : 1;
      towers.add(cyl(1.02, 1.16, 9), place(x, 0.6, 0, 6.4, 4, 6.4, 0, s, 0), C(0xa89c90), { crease: 0, fx: FX.rock });
      towers.add(cyl(0.9, 1), place(x, 7.5, 0, 5, 11, 5), wall, { crease: 2 });
      towers.add(cyl(0.91, 0.93), place(x, 5.2, 0, 5.15, 0.9, 5.15), blue, { crease: 2 });
      towers.add(cyl(1, 0.86), place(x, 13.7, 0, 5.9, 1.6, 5.9), pale, { crease: 2 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        towers.add(new THREE.BoxGeometry(1, 1, 1), place(x + Math.cos(a) * 5.2, 15.2, Math.sin(a) * 5.2, 1.5, 1.6, 2.1, 0, -a, 0), pale);
      }
      towers.add(new THREE.ConeGeometry(1, 1, 10), place(x, 17.6, 0, 4.3, 5.2, 4.3), blue, { crease: 2 });
      towers.add(new THREE.IcosahedronGeometry(0.7, 1), place(x, 20.6, 0), brass, { crease: 2 });
      // Winch hole where the chain goes in
      towers.add(new THREE.TorusGeometry(1.5, 0.45, 6, 12), place(x + out * 4.7, 2.6, 0, 1, 1, 1, 0, Math.PI / 2, 0), dark, { crease: 2 });
      // Banner towards the camera, undoing the gate's own turn
      const face = turn;
      const [fx, fz] = [x - Math.sin(face) * 5.1, Math.cos(face) * 5.1];
      const cloth = new THREE.PlaneGeometry(4.2, 7.4, 1, 1);
      const p = cloth.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, 0.55);
      towers.add(cloth, place(fx, 8.8, fz, 1, 1, 1, 0, -face, 0), blue, { ink: false });
      const gull = (sx: number) => {
        const g = new THREE.BufferGeometry();
        const w = [[0, -0.9], [0.75, 0.75], [1.85, 0.45], [0.8, -0.2]].map(([a, b]) => [a * sx, b, 0.38]);
        const order = sx > 0 ? [0, 3, 1, 3, 2, 1] : [0, 1, 3, 3, 1, 2];
        g.setAttribute("position", new THREE.Float32BufferAttribute(order.flatMap((i) => w[i]), 3));
        return g;
      };
      for (const q of [-1, 1]) towers.add(gull(q), place(fx, 9.1, fz, 1, 1, 1, 0, -face, 0), C(0xffffff), { ink: false });
      towers.add(new THREE.PlaneGeometry(4.2, 0.6), place(fx - Math.sin(face) * 0.02, 5.6, fz + 0.52, 1, 1, 1, 0, -face, 0), brass, { ink: false });
      // Lamp for the night
      towers.add(new THREE.BoxGeometry(1, 1.4, 0.4), place(fx, 13.6, fz + 0.9, 1, 1, 1, 0, -face, 0), C(0xffd45e), { fx: FX.lamp });
    }
    const built = towers.build();
    const tower = new THREE.Mesh(built.body, paint);
    tower.castShadow = tower.receiveShadow = true;
    holder.add(tower, new THREE.Mesh(built.ink, line));
    parts.push(built.body, built.ink);

    const open = { value: 0 };
    const drop = `{ float s = clamp(transformed.x / ${L.toFixed(1)}, 0., 1.), far = abs(s - .5) * 2.;
      float k = clamp(uOpen * 1.7 - far * .7, 0., 1.);
      transformed.y += sin(uTime * 1.3 + transformed.x * .22) * .16 * (1. - k) - ${SINK.toFixed(1)} * k * k; }`;
    const boomPaint = extend(worldPaint({ vertex: drop, key: "boom" }), "king-boom" + L.toFixed(1), (sh) => { sh.uniforms.uOpen = open; sh.vertexShader = "uniform float uOpen;\n" + sh.vertexShader; });
    const boomLine = worldInk(2, { vertex: drop });
    boomLine.uniforms.uOpen = open;
    boomLine.vertexShader = "uniform float uOpen;\n" + boomLine.vertexShader;
    const boom = new Pile();
    const [iron, light, red, white] = [C(0x5b5f74), C(0x868ba2), C(0xe04a34), C(0xfff4e0)];
    const link = new THREE.TorusGeometry(1.25, 0.4, 5, 10).scale(1.35, 0.82, 1);
    const n = Math.round((L - 4) / 2.5);
    for (let i = 0; i <= n; i++) boom.add(link, place(2 + ((L - 4) * i) / n, 0.75 + 1.5 * Math.abs(i / n - 0.5) ** 2 * 4 * 0.6, 0, 1, 1, 1, i % 2 ? Math.PI / 2 : 0.25), i % 2 ? iron : light, { crease: 2 });
    const floats = Math.round(L / 11);
    for (let i = 0; i < floats; i++) {
      const x = ((i + 0.5) / floats) * L;
      // Striped floats with iron horns
      const drum = cyl(1, 1, 10);
      for (const [q, w, c] of [[-1.7, 1.55, white], [0, 1.85, red], [1.7, 1.55, white]] as const) boom.add(drum, place(x, 0.5, q, w, 1.72, w, Math.PI / 2), c, { crease: 2 });
      for (let j = 0; j < 4; j++) { const a = 0.35 + (j / 3) * 2.44; boom.add(new THREE.ConeGeometry(0.42, 1.5, 6), place(x + Math.cos(a) * 2.3, 0.5 + Math.sin(a) * 2.3, 0, 1, 1, 1, 0, 0, a - Math.PI / 2), iron, { crease: 2 }); }
    }
    const b = boom.build();
    const mesh = new THREE.Mesh(b.body, boomPaint);
    mesh.castShadow = mesh.receiveShadow = true;
    const shell = new THREE.Mesh(b.ink, boomLine);
    holder.add(mesh, shell);
    parts.push(b.body, b.ink, boomPaint, boomLine);
    return { open, mesh, shell };
  });
  let first = true;
  return {
    update(dt: number, gates: readonly boolean[]) {
      booms.forEach(({ open, mesh, shell }, i) => {
        const to = gates[i] ? 1 : 0;
        // A save that starts past a gate should not watch it fall
        open.value = first ? to : open.value + Math.sign(to - open.value) * Math.min(Math.abs(to - open.value), dt / 2.6);
        mesh.visible = shell.visible = open.value < 1;
        // The shadow map does not know the chain has moved
        mesh.castShadow = open.value === 0;
      });
      first = false;
    },
    dispose: () => parts.forEach((p) => p.dispose()),
  };
}

/* ------------------------------------------------------------------- Arena */
/** Fox-fire lanterns on a rope around the last duel. They stay under water until it starts. */
export function createRing(root: THREE.Group) {
  const R = ARENA.r + 1.5;
  const up = { value: 0 };
  // The lantern nearest the camera comes up first and the rest follow round both sides
  const rise = `{ float late = abs(atan(position.x, position.z)) / ${Math.PI.toFixed(4)};
    float k = clamp(uUp * 1.6 - late * .6, 0., 1.);
    transformed.y += 7. * (k * (1. + .5 * (1. - k)) - 1.);
    float tip = max(0., position.y - 2.75), ph = position.x * 2.1 + position.z * 1.7;
    transformed.x += tip * .32 * sin(uTime * 8. + floor(ph)); transformed.y += tip * .3 * sin(uTime * 11. + floor(ph) * 2.); }`;
  const paint = extend(worldPaint({ floats: true, vertex: rise }), "king-ring", (sh) => { sh.uniforms.uUp = up; sh.vertexShader = "uniform float uUp;\n" + sh.vertexShader; });
  const line = worldInk(1.8, { floats: true, vertex: rise });
  line.uniforms.uUp = up;
  line.vertexShader = "uniform float uUp;\n" + line.vertexShader;

  const pile = new Pile();
  const [wood, rope, paper, core, foam] = [C(0x5a3350), C(0xe8c98a), C(0x58e0e6), C(0xeaffff), C(0xffffff)];
  const N = 44;
  const point = (a: number, y: number) => V(Math.sin(a) * R, y, Math.cos(a) * R);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const p = point(a, 0);
    pile.add(new THREE.CylinderGeometry(1, 0.8, 1, 8), place(p.x, 0.3, p.z, 1.15, 0.8, 1.15), wood, { crease: 2 });
    pile.add(new THREE.CylinderGeometry(0.62, 0.62, 1, 8), place(p.x, 1.55, p.z, 1.2, 1.7, 1.2), paper, { crease: 2, fx: FX.fox });
    pile.add(new THREE.CylinderGeometry(0.7, 0.95, 1, 8), place(p.x, 2.5, p.z, 1, 0.4, 1), wood, { crease: 2 });
    pile.add(new THREE.ConeGeometry(0.72, 2, 7, 2), place(p.x, 3.6, p.z), (_x, y) => (y > 3.7 ? core : paper), { crease: 2, fx: FX.fox });
    const next = ((i + 1) / N) * TAU;
    const sag = new THREE.CatmullRomCurve3([point(a, 1.9), point((a + next) / 2, 1.05), point(next, 1.9)]);
    pile.add(new THREE.TubeGeometry(sag, 6, 0.2, 5), null, rope, { crease: 2 });
    // Broken foam along the line, so the edge reads from a glance at the water
    const dash = new THREE.RingGeometry(R - 0.42, R + 0.42, 7, 1, a + 0.022, TAU / N - 0.044).rotateX(-Math.PI / 2);
    pile.add(dash, place(0, 0.3, 0), foam, { ink: false, fx: FX.fox });
  }
  const { body, ink } = pile.build();
  const holder = new THREE.Group();
  holder.position.set(ARENA.x, 0, ARENA.y);
  holder.visible = false;
  holder.add(new THREE.Mesh(body, paint), new THREE.Mesh(ink, line));
  root.add(holder);
  return {
    update(dt: number, duel: boolean) {
      up.value = Math.min(1, Math.max(0, up.value + (duel ? dt : -dt) / 0.5));
      holder.visible = up.value > 0;
    },
    warm() {
      holder.visible = true;
    },
    dispose: () => [body, ink, paint, line].forEach((p) => p.dispose()),
  };
}

/* ------------------------------------------------------------------- Flags */
/** Three flags on one sheet: Navy gull, Jolly Roger, port pennant. */
function flagSheet() {
  const [w, h] = [256, 160];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h * 3;
  const c = canvas.getContext("2d")!;
  const ink = "#1b1430";
  const ground = ["#2f6fb5", "#241f33", "#fff4dc"];
  ground.forEach((fill, i) => {
    c.save();
    c.translate(0, i * h);
    c.fillStyle = ink;
    c.fillRect(0, 0, w, h);
    c.fillStyle = fill;
    c.fillRect(9, 9, w - 18, h - 18);
    c.translate(w / 2, h / 2);
    if (i === 0) {
      c.fillStyle = "#ffffff";
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, 26);
        c.quadraticCurveTo(s * 26, -42, s * 58, -34);
        c.quadraticCurveTo(s * 84, -30, s * 96, -6);
        c.quadraticCurveTo(s * 62, -20, s * 44, 2);
        c.quadraticCurveTo(s * 28, 24, 0, 48);
        c.fill();
      }
    } else if (i === 1) {
      c.strokeStyle = "#fff8ea";
      c.lineCap = "round";
      c.lineWidth = 15;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-62 * s, -46); c.lineTo(62 * s, 50); c.stroke(); }
      c.fillStyle = "#fff8ea";
      for (const [x, y] of [[-66, -50], [66, -50], [-66, 54], [66, 54]]) { c.beginPath(); c.arc(x, y - 7, 11, 0, TAU); c.arc(x - Math.sign(x) * -9, y + 5, 11, 0, TAU); c.fill(); }
      c.beginPath(); c.ellipse(0, 2, 38, 36, 0, 0, TAU); c.fill();
      c.fillRect(-20, 26, 40, 24);
      c.fillStyle = "#241f33";
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 15, 8, 9.5, 11.5, 0, 0, TAU); c.fill(); c.fillRect(s * 8 - 1.5, 34, 3, 16); }
      c.fillRect(-4, 22, 8, 7);
      // Straw hat
      c.fillStyle = "#f3bd45"; c.beginPath(); c.ellipse(0, -18, 54, 11, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(0, -22, 30, 30, 0, Math.PI, 0); c.fill();
      c.fillStyle = "#e0412d"; c.fillRect(-31, -30, 62, 10);
    } else {
      c.fillStyle = "#ec5a3c"; c.fillRect(-w / 2 + 9, -22, w - 18, 44);
      c.fillStyle = "#fff4dc"; c.beginPath(); c.arc(0, 0, 32, 0, TAU); c.fill();
      c.fillStyle = "#2b8fa8"; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.fill();
    }
    c.restore();
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function createFlags(root: THREE.Group) {
  const MAX = 40;
  const sheet = flagSheet();
  const geometry = new THREE.PlaneGeometry(1, 0.62, 8, 3).translate(0.5, -0.31, 0);
  // x is which picture, y how much of the cloth is up, z a phase
  const look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("look", look);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { sheet: { value: sheet }, uTime: shared.time, uNight: shared.night },
    vertexShader: `
      attribute vec3 look; uniform float uTime; varying vec2 vUv2; varying float vFold;
      void main() {
        vec3 p = position;
        float s = p.x, ph = s * 7. - uTime * 6.5 + look.z;
        p.z += sin(ph) * .13 * s; p.y += sin(ph * .7 + 1.) * .05 * s - .10 * s * s;
        p.x *= .97 - .05 * cos(ph);
        p.y *= look.y;
        vFold = cos(ph) * s;
        vUv2 = vec2(uv.x, (uv.y + 2. - look.x) / 3.);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D sheet; uniform float uNight; varying vec2 vUv2; varying float vFold;
      void main() {
        vec3 c = texture2D(sheet, vUv2).rgb;
        c *= vFold > .25 ? .72 : 1.;
        gl_FragColor = vec4(c * mix(vec3(1.), vec3(.52, .58, .8), uNight), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  root.add(mesh);
  const flags: { isle: Isle; shown: number; want: number }[] = [];
  const m = new THREE.Matrix4();
  const at = V(0, 0, 0);
  return {
    add(isle: Isle, poles: Pole[], captured: boolean) {
      for (const p of poles) {
        if (flags.length >= MAX) return;
        const i = flags.length;
        at.set(p.x, p.y, p.z).applyAxisAngle(V(0, 1, 0), -isle.turn).multiplyScalar(isle.scale);
        const size = p.w * isle.scale * (FORTS.has(isle.id) ? 1.75 : 1.5);
        m.compose(at.add(V(isle.x, 0, isle.y)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.32), V(size, size, size));
        mesh.setMatrixAt(i, m);
        const face = FORTS.has(isle.id) ? (captured ? 1 : 0) : isle.id === "thriller" || isle.id === "syrup" ? 1 : 2;
        look.setXYZ(i, face, 1, i * 1.7);
        flags.push({ isle, shown: face, want: face });
      }
      mesh.count = flags.length;
      mesh.instanceMatrix.needsUpdate = look.needsUpdate = true;
    },
    update(dt: number, captured: ReadonlySet<IsleModel>) {
      for (let i = 0; i < flags.length; i++) {
        const f = flags[i];
        if (FORTS.has(f.isle.id)) f.want = captured.has(f.isle.id) ? 1 : 0;
        const up = look.getY(i);
        if (f.shown === f.want && up >= 1) continue;
        // Strike the old colours, then run up the new ones
        if (f.shown !== f.want) {
          if (up > 0.04) look.setY(i, Math.max(0.03, up - dt * 2.2));
          else look.setX(i, (f.shown = f.want));
        } else look.setY(i, Math.min(1, up + dt * 1.3));
        look.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      sheet.dispose();
      mesh.dispose();
    },
  };
}

/* ------------------------------------------------------------------- Gulls */
export function createGulls(root: THREE.Group, quality: Quality) {
  const per = quality === "low" ? 2 : 4;
  const isles = ISLES.filter((i) => i.id !== "wano" && i.id !== "thriller");
  // Wings with a grey tip, a body and a tail
  const tri: number[] = [];
  const paint: number[] = [];
  const flap: number[] = [];
  const add = (points: number[][], shade: number) => { for (const p of points) { tri.push(p[0], p[1], p[2]); flap.push(Math.max(0, Math.abs(p[2]) - 0.12)); paint.push(shade); } };
  for (const s of [-1, 1]) {
    add([[0.34, 0, 0.1 * s], [-0.24, 0, 0.1 * s], [0.3, 0, 0.8 * s]], 0);
    add([[0.3, 0, 0.8 * s], [-0.24, 0, 0.1 * s], [0.04, 0, 0.8 * s]], 0);
    add([[0.3, 0, 0.8 * s], [0.04, 0, 0.8 * s], [-0.16, 0, 1.5 * s]], 1);
    add([[0.62, 0, 0], [-0.4, 0, 0.17 * s], [-0.4, 0, 0]], 0);
    add([[-0.4, 0, 0], [-0.74, 0, 0.2 * s], [-0.7, 0, 0]], 0);
  }
  add([[0.62, 0.02, 0.05], [0.62, 0.02, -0.05], [0.84, 0, 0]], 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
  g.setAttribute("flap", new THREE.Float32BufferAttribute(flap, 1));
  g.setAttribute("tone", new THREE.Float32BufferAttribute(paint, 1));
  const ring: number[] = [];
  const mood: number[] = [];
  const r = random("gulls");
  for (const i of isles) for (let k = 0; k < per; k++) {
    ring.push(i.x + (r() - 0.5) * 10, i.y + (r() - 0.5) * 10, i.scale * (6 + r() * 7), 15 + r() * 12);
    mood.push(r() * TAU, (r() < 0.5 ? -1 : 1) * (0.14 + r() * 0.12), 1.15 + r() * 0.5);
  }
  g.setAttribute("ring", new THREE.InstancedBufferAttribute(new Float32Array(ring), 4));
  g.setAttribute("mood", new THREE.InstancedBufferAttribute(new Float32Array(mood), 3));
  g.instanceCount = mood.length / 3;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: shared.time, uNight: shared.night },
    vertexShader: `
      attribute vec4 ring; attribute vec3 mood; attribute float flap, tone; uniform float uTime; varying float vTone;
      void main() {
        float a = mood.x + uTime * mood.y, beat = sin(uTime * 7. + mood.x * 9.) * smoothstep(-.2, .5, sin(uTime * .7 + mood.x * 5.));
        vec3 p = position * mood.z;
        p.y += flap * mood.z * (.35 + .62 * beat);
        // Lean into the turn, nose along the circle
        float s = sign(mood.y); p.y += p.z * .35 * s;
        vec2 d = vec2(-sin(a), cos(a)) * s, n = vec2(-d.y, d.x);
        vec3 at = vec3(ring.x + cos(a) * ring.z, ring.w + sin(a * 2. + mood.x) * 1.6, ring.y + sin(a) * ring.z);
        at.xz += d * p.x + n * p.z; at.y += p.y;
        vTone = tone;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
      }`,
    fragmentShader: `
      uniform float uNight; varying float vTone;
      void main() {
        vec3 c = vTone < .5 ? vec3(1.) : vTone < 1.5 ? vec3(.22, .24, .38) : vec3(1., .62, .15);
        gl_FragColor = vec4(c * mix(vec3(1.), vec3(.45, .52, .78), uNight), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  root.add(mesh);
  return { dispose() { g.dispose(); material.dispose(); } };
}

/* ------------------------------------------------------------------- Smoke */
/** A white clump with normals as round as a ball, so light falls on it in clean bands. */
function puffGeometry(detail: number, k: number) {
  const g = lump(detail, k, 2);
  g.setAttribute("normal", g.attributes.position.clone());
  g.normalizeNormals();
  g.setAttribute("smoothNormal", g.attributes.normal);
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}
/** Chimneys and signal fires, so a place shows before it is on screen. */
const FIRES: { isle: IsleModel; x: number; y: number; z: number; size: number; color: number }[] = [
  { isle: "dawn", x: -2.4, y: 2.6, z: 3.2, size: 0.8, color: 0xffffff },
  { isle: "baratie", x: 1.7, y: 6.6, z: -0.6, size: 1.1, color: 0xfff1dc },
  { isle: "syrup", x: 2.3, y: 7.6, z: -3.4, size: 0.8, color: 0xffffff },
  { isle: "shells", x: -2.9, y: 5.2, z: -3.6, size: 1, color: 0x7f86a0 },
  { isle: "drum", x: 5.4, y: 2.2, z: 2.6, size: 0.8, color: 0xb9c6e4 },
  { isle: "alabasta", x: 5.2, y: 2, z: 2.2, size: 0.8, color: 0xffecc8 },
  { isle: "enies", x: 3.5, y: 2, z: 1.2, size: 1, color: 0x8a90aa },
  { isle: "sabaody", x: 0.8, y: 1.8, z: 4.6, size: 0.9, color: 0xffd3e6 },
  { isle: "thriller", x: 3.2, y: 3, z: 1.6, size: 1.3, color: 0x9a7ec4 },
  { isle: "marineford", x: -5.4, y: 2, z: 1.8, size: 1.1, color: 0x7f86a0 },
];
export function createSmoke(root: THREE.Group, quality: Quality) {
  const per = quality === "low" ? 6 : 9;
  const geometry = puffGeometry(1, 0.1);
  const n = FIRES.length * per;
  // Every puff knows its own age, so the column needs no upkeep
  const puff = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  geometry.setAttribute("puff", puff);
  const rise = `{ float t = fract(puff.x + uTime * .085);
      float grow = smoothstep(0., .18, t) * (1. - smoothstep(.55, 1., t));
      transformed *= (.35 + 1.5 * t) * grow;
      transformed += vec3(4.2 * t * t + sin(t * 9. + puff.y) * .35, 9. * t, -1.2 * t) ; }`;
  const material = worldPaint({ vertex: rise, key: "smoke" });
  extend(material, "king-smoke", (s) => { s.vertexShader = "attribute vec2 puff;\n" + s.vertexShader; });
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  const m = new THREE.Matrix4();
  FIRES.forEach((f, i) => {
    const isle = ISLES.find((q) => q.id === f.isle)!;
    const at = V(f.x, f.y, f.z).applyAxisAngle(V(0, 1, 0), -isle.turn).multiplyScalar(isle.scale);
    const s = f.size * 1.9;
    for (let k = 0; k < per; k++) {
      m.makeScale(s, s, s).setPosition(isle.x + at.x, at.y, isle.y + at.z);
      mesh.setMatrixAt(i * per + k, m);
      mesh.setColorAt(i * per + k, C(f.color));
      puff.setXY(i * per + k, k / per + i * 0.037, i * 2.1);
    }
  });
  mesh.frustumCulled = false;
  root.add(mesh);
  return { dispose() { geometry.dispose(); material.dispose(); mesh.dispose(); } };
}

/* ----------------------------------------------------- The edge of the world */
/** Lit side, body and shade of the clouds over each sea. */
const EDGE: Record<SeaId, [number, number, number]> = { 0: [0xffffff, 0xdff1fb, 0xa9cfe8], 1: [0xffffff, 0xd8e8fb, 0x9dbbe6], 2: [0xa79ad8, 0x7f76bb, 0x57519a] };
/** Banks of cloud all round, thickest far out. Lightning runs through the ones in the New World. */
export function createClouds(root: THREE.Group, quality: Quality) {
  // Only the part above the sea
  const [puff, bank] = [[12, 4], quality === "low" ? [14, 4] : [20, 5]].map(([w, h]) => {
    const g = new THREE.SphereGeometry(1, w, h, 0, TAU, 0, 1.75);
    g.setAttribute("smoothNormal", g.attributes.normal);
    return g;
  });
  const breathe = "{ float ph = instanceMatrix[3].x * .11 + instanceMatrix[3].z * .17; transformed *= 1. + .045 * sin(uTime * .5 + ph); transformed.x += .06 * sin(uTime * .23 + ph * 2.); }";
  const flash = { value: 0 };
  // Three painted tones that always curl the same way, whatever the sun does
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uNight: shared.night, uFlash: flash, tones: { value: [0, 1, 2].flatMap((sea) => EDGE[sea as SeaId].map(C)) } },
    vertexShader: `
      uniform float uTime; varying vec3 vN; varying vec3 vAt; varying float vSeed;
      void main() {
        vec3 transformed = position;
        ${breathe}
        vec4 at = modelMatrix * instanceMatrix * vec4(transformed, 1.);
        vN = normal; vAt = at.xyz; vSeed = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .23;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 tones[9]; uniform float uNight, uFlash, uTime; varying vec3 vN; varying vec3 vAt; varying float vSeed;
      ${NOISE_GLSL}
      vec3 pick(int k) {
        vec3 a = mix(tones[k], tones[k + 3], smoothstep(398., 438., vAt.x));
        return mix(a, tones[k + 6], smoothstep(818., 858., vAt.x));
      }
      void main() {
        vec3 n = normalize(vN);
        float l = dot(n, normalize(vec3(-.5, .62, -.18))) + .10 * sin(n.x * 5. + vSeed) * sin(n.z * 5. + vSeed * 1.7);
        float w = fwidth(l);
        vec3 c = mix(pick(2), pick(1), smoothstep(-w, w, l - .12));
        c = mix(c, pick(0), smoothstep(-w, w, l - .52));
        c *= mix(vec3(1.), vec3(.34, .40, .66), uNight);
        c = mix(c, vec3(.93, .88, 1.), uFlash * step(830., vAt.x) * step(.45, vnoise(vAt.xz * .03 + floor(uTime))));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const line = worldInk(1.5, { color: 0x6a78b4, vertex: breathe });
  const r = random("edge");
  const rows = quality === "low" ? [[6, 7, 0.95], [28, 17, 0.9], [62, 27, 1]] : [[1.5, 3.4, 1.7], [7, 7, 0.95], [20, 12, 0.95], [40, 18, 1], [68, 27, 1]];
  const segments = new Map<string, { shape: THREE.BufferGeometry; list: THREE.Matrix4[] }>();
  const [W, H] = [WORLD.width, WORLD.height];
  for (const [out, size, gap] of rows) {
    const path = [[-out, -out, W + out, -out], [W + out, -out, W + out, H + out], [W + out, H + out, -out, H + out], [-out, H + out, -out, -out]];
    path.forEach(([ax, ay, bx, by], side) => {
      const l = Math.hypot(bx - ax, by - ay);
      const n = Math.round(l / (size * gap));
      for (let i = 0; i < n; i++) {
        const t = (i + r() * 0.5) / n;
        const away = (r() - 0.35) * size * 0.8;
        const [nx, ny] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
        const x = ax + (bx - ax) * t + nx * away;
        const z = ay + (by - ay) * t + ny * away;
        const s = size * (0.72 + r() * 0.6);
        // Clouds at the south edge stand between the camera and the sea, so they stay low
        const tall = side === 2 ? 0.42 : 0.62;
        const shape = size < 9 ? puff : bank;
        const key = `${Math.floor(x / 90)}:${Math.floor(z / 90)}:${shape.id}`;
        let segment = segments.get(key);
        if (!segment) segments.set(key, (segment = { shape, list: [] }));
        segment.list.push(new THREE.Matrix4().compose(V(x, s * tall * 0.3, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * TAU), V(s, s * tall, s * 0.85)));
      }
    });
  }
  const meshes: THREE.InstancedMesh[] = [];
  for (const { shape, list } of segments.values()) {
    const body = new THREE.InstancedMesh(shape, material, list.length);
    list.forEach((m, i) => body.setMatrixAt(i, m));
    body.computeBoundingSphere();
    const ink = new THREE.InstancedMesh(shape, line, list.length);
    ink.instanceMatrix = body.instanceMatrix;
    ink.boundingSphere = body.boundingSphere;
    root.add(body, ink);
    meshes.push(body, ink);
  }
  let next = 4;
  return {
    update(time: number, dt: number) {
      next -= dt;
      if (next < 0) next = 3.5 + (Math.sin(time * 91.7) * 0.5 + 0.5) * 6;
      // Two quick beats
      flash.value = next > 3.38 && next < 3.5 ? 1 : next > 3.18 && next < 3.26 ? 0.8 : 0;
    },
    dispose() {
      for (const m of meshes) m.dispose();
      puff.dispose();
      bank.dispose();
      material.dispose();
      line.dispose();
    },
  };
}

/* ----------------------------------------------------------------- Weather */
/** One cloud of specks round the camera: snow near Drum, bubbles at Sabaody, embers past the second wall. */
export function createWeather(root: THREE.Group, quality: Quality) {
  const n = quality === "low" ? 70 : quality === "medium" ? 140 : 220;
  const r = random("weather");
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, () => r()), 3));
  g.setAttribute("seed", new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, () => r()), 2));
  const focus = { value: new THREE.Vector2() };
  const amount = { value: 0 };
  const kind = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: shared.time, view: shared.view, focus, amount, kind },
    vertexShader: `
      attribute vec2 seed; uniform float uTime, amount, kind; uniform vec2 view, focus; varying vec2 vSeed; varying float vPx;
      void main() {
        vec3 box = vec3(170., 34., 130.), v = kind < .5 ? vec3(3., -5.5, 2.) : kind < 1.5 ? vec3(.8, 1.9, .3) : vec3(5., 3.4, -1.5);
        vec3 p = position * box + v * uTime * (.7 + .6 * seed.x);
        p.x += sin(uTime * (.8 + seed.y) + seed.x * 40.) * 1.6;
        p.xz -= focus; p = mod(p, box) - vec3(box.x * .5, 0., box.z * .62);
        p.xz += focus;
        vec4 e = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * e;
        float edge = smoothstep(0., 3., p.y) * smoothstep(box.y, box.y - 5., p.y);
        float size = kind < .5 ? .26 + .3 * seed.y : kind < 1.5 ? .6 + 1.2 * seed.y * seed.y : .26 + .34 * seed.y;
        if (kind > 1.5) size *= .4 + .6 * step(0., sin(uTime * 9. + seed.x * 50.) + .5);
        vPx = size * edge * projectionMatrix[1][1] * view.y / -e.z;
        gl_PointSize = seed.x > amount ? 0. : vPx;
        if (seed.x > amount) gl_Position = vec4(2., 2., 2., 1.);
        vSeed = seed;
      }`,
    fragmentShader: `
      uniform float kind; varying vec2 vSeed; varying float vPx;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; float r = length(p), a = 1.5 / max(vPx * .5, 1.);
        vec4 c;
        if (kind < .5) c = vec4(1., 1., 1., smoothstep(1., 1. - a, r));
        else if (kind < 1.5) {
          // A drawn soap bubble: rim, one crescent, one dot
          float rim = smoothstep(1., 1. - a, r) * smoothstep(.84 - a, .84, r);
          float shine = smoothstep(.70, .70 - a, r) * smoothstep(.56 - a, .56, length(p - vec2(.16, .16)) ) * step(p.x + p.y, -.25);
          c = vec4(mix(vec3(.80, .95, 1.), vec3(1.), shine), max(max(rim * .95, shine), smoothstep(1., 1. - a, r) * .13));
        } else c = vec4(vSeed.y > .5 ? vec3(1., .55, .25) : vec3(1., .80, .45), smoothstep(1., 1. - a, abs(p.x) + abs(p.y)));
        if (c.a < .02) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  root.add(points);
  const near = (id: IsleModel, reach: number, x: number, y: number) => {
    const i = ISLES.find((q) => q.id === id)!;
    return Math.min(1, Math.max(0, (reach - Math.hypot(x - i.x, y - i.y)) / 40));
  };
  return {
    update(x: number, y: number) {
      const snow = near("drum", 130, x, y);
      const bubbles = near("sabaody", 105, x, y);
      const embers = Math.min(1, Math.max(0, (x - 860) / 60)) * 0.42 * (1 - bubbles);
      const most = Math.max(snow, bubbles, embers);
      kind.value = most === snow ? 0 : most === bubbles ? 1 : 2;
      amount.value = most * (kind.value === 1 ? 0.3 : 1);
      points.visible = most > 0.01;
      focus.value.set(x, y);
    },
    /** Hidden in calm waters, so show it once to compile. */
    warm() {
      points.visible = true;
    },
    dispose() {
      g.dispose();
      material.dispose();
    },
  };
}
