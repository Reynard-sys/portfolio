import * as THREE from "three";
import { clamp, lerp } from "../sim/math";
import type { Sea } from "../sim/sea";
import type { Hull, SeaEvent, Vec } from "../sim/types";
import { createFx } from "./fx";
import { createFleet } from "./ships";
import { shared, type Quality } from "./toon";
import { createWater, waveHeight } from "./water";
import { createWorld } from "./world";

const PITCH = (52 * Math.PI) / 180;
const FOV = 34;
const TAN = Math.tan((FOV * Math.PI) / 360);

export type StageOptions = { quality: Quality; night: boolean; reduced: boolean; shake: number };
/** Shake each event adds, 0 to 1. */
const TRAUMA: Partial<Record<SeaEvent["type"], number>> = {
  hurt: 0.62, parry: 0.34, perfect: 0.12, roar: 0.5, gate: 0.6, capture: 0.4, fruit: 0.5, bolt: 0.4, crack: 0.3, chain: 0.08,
};

/** Owns the renderer, the light and the camera, and draws one Sea. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 10, 400);
  readonly ready: Promise<void>;
  private world: ReturnType<typeof createWorld>;
  private water: ReturnType<typeof createWater>;
  private fleet: ReturnType<typeof createFleet>;
  private fx: ReturnType<typeof createFx>;
  private sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  private sky = new THREE.HemisphereLight(0xcfe9ff, 0x5a6fa8, 1.5);
  private focus = new THREE.Vector3();
  private look = { x: 0, y: 0, zoom: 1 };
  private trauma = 0;
  private kick = { x: 0, y: 0 };
  private time = 0;
  private gone = false;
  private size = { w: 1, h: 1 };
  private ratio = 1;
  private maxRatio: number;
  private slowFrames = 0;
  private goodFrames = 0;
  private steady = 0;
  private spot = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8);
  private point = new THREE.Vector3();
  private hulls: Hull[] = [];
  private seen = { x: 0, y: 0 };
  private fresh = true;

  constructor(canvas: HTMLCanvasElement, sea: Sea, readonly options: StageOptions) {
    const { quality, night } = options;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, quality === "high" ? 2 : quality === "medium" ? 1.5 : 1.15);
    this.ratio = this.maxRatio;
    shared.night.value = night ? 1 : 0;
    if (night) {
      this.sun.color.set(0xa9c0ff);
      this.sun.intensity = 1.75;
      this.sky.color.set(0x7f8fe0);
      this.sky.groundColor.set(0x3a2f6e);
      this.sky.intensity = 1.35;
    }
    this.sun.castShadow = quality !== "low";
    this.sun.shadow.mapSize.setScalar(quality === "high" ? 2048 : 1024);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.08;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -72;
    c.right = c.top = 72;
    c.near = 10;
    c.far = 260;
    this.scene.add(this.sun, this.sun.target, this.sky);
    this.world = createWorld(this.scene, quality, sea.captured);
    this.water = createWater(this.scene, quality);
    this.fleet = createFleet(this.scene, quality);
    this.fx = createFx(this.scene, quality);
    sea.sees = (p) => {
      const q = this.project(p.x, p.y, 0, this.seen);
      return q.x > 14 && q.y > 14 && q.x < this.size.w - 14 && q.y < this.size.h - 14;
    };
    this.ready = this.world.ready.then(() => this.warm(sea));
    this.focus.set(sea.hero.x, 0, sea.hero.y);
    this.resize();
  }
  resize() {
    const canvas = this.renderer.domElement;
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    this.size = { w, h };
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    shared.view.value.set(w * this.ratio, h * this.ratio);
    shared.ink.value = this.ratio * clamp(h / 760, 0.62, 1.2);
  }
  /** Draw one of everything behind the loading screen, so no shader compiles in the middle of a fight. */
  private async warm(sea: Sea) {
    if (this.gone) return;
    this.render(sea, 1, 0, 0);
    this.world.warm();
    this.fleet.warm();
    this.fx.warm();
    // Some drivers never report back; a hitch later beats waiting for ever
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((done) => setTimeout(done, 5000))]);
    if (this.gone) return;
    this.renderer.render(this.scene, this.camera);
    this.render(sea, 1, 0, 0);
  }
  /** Give up resolution before frames, and take it back only after a long smooth spell. */
  private adapt(real: number) {
    // Paused, or back from a stall that says nothing about drawing speed
    if (real <= 0 || real >= 0.5) return;
    this.steady += real;
    if (real > 0.0225) this.slowFrames++;
    else this.goodFrames++;
    if (this.slowFrames + this.goodFrames < 90) return;
    const share = this.slowFrames / 90;
    this.slowFrames = this.goodFrames = 0;
    if (share >= 0.01) this.steady = 0;
    const next = share > 0.35 ? Math.max(Math.min(0.8, this.maxRatio), this.ratio - 0.25) : share < 0.01 && this.steady > 8 ? Math.min(this.maxRatio, this.ratio + 0.2) : this.ratio;
    if (Math.abs(next - this.ratio) > 0.01) {
      this.ratio = next;
      this.steady = 0;
      this.resize();
    }
  }
  event(e: SeaEvent) {
    this.fx.event(e, this.time);
    this.fleet.event(e);
    let add = TRAUMA[e.type] ?? 0;
    if (e.type === "blast") add = 0.12 * e.size;
    else if (e.type === "sink") add = 0.16 + 0.12 * e.size;
    else if (e.type === "bump") add = Math.min(0.3, e.speed * 0.012);
    else if (e.type === "muzzle" && e.shot === "player") {
      this.kick.x -= Math.cos(e.a) * 0.16;
      this.kick.y -= Math.sin(e.a) * 0.16;
    }
    const near = 1 - clamp(Math.hypot(e.x - this.focus.x, e.y - this.focus.z) / 80, 0, 0.9);
    this.trauma = Math.min(1, this.trauma + add * near);
  }
  /** Direction from the ship to a point on the canvas, in CSS pixels. */
  aim(px: number, py: number, from: Vec) {
    this.ray.setFromCamera(this.spot.set((px / this.size.w) * 2 - 1, 1 - (py / this.size.h) * 2), this.camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.point)) return null;
    return Math.atan2(this.point.z - from.y, this.point.x - from.x);
  }
  /** World to CSS pixels. */
  project(x: number, y: number, height = 0, out: { x: number; y: number } = { x: 0, y: 0 }) {
    // Beyond this the south lies behind the camera, where the picture flips. Same direction, nearer point
    const dx = x - this.focus.x;
    const dy = y - this.focus.z;
    const far = Math.hypot(dx, dy) / 85;
    if (far > 1) {
      x = this.focus.x + dx / far;
      y = this.focus.z + dy / far;
    }
    this.point.set(x, height, y).project(this.camera);
    out.x = ((this.point.x + 1) / 2) * this.size.w;
    out.y = ((1 - this.point.y) / 2) * this.size.h;
    return out;
  }
  /** `alpha` blends the last two simulation steps; `dt` is world time, `real` is wall time. */
  /** `raw` is the true length of the frame, however long; `real` is what the camera may move by. */
  render(sea: Sea, alpha: number, dt: number, real: number, raw = real) {
    this.adapt(raw);
    this.time += dt;
    shared.time.value = this.time;
    const h = sea.hero;
    const x = lerp(h.px, h.x, alpha);
    const y = lerp(h.py, h.y, alpha);

    // Lead the eye towards the guns and the bow, wider while bosses are about
    let tx = Math.cos(h.aim) * 5 + h.vx * 0.22;
    let ty = Math.sin(h.aim) * 3.4 + h.vy * 0.18;
    let zoom = 1;
    // Close on a captain making an entrance, and back on the player before the fight starts
    const close = sea.phase === "intro" && sea.introTime > 0.95;
    if (sea.boss) {
      zoom = sea.boss.boss === "reynard" ? 1.24 : 1.18;
      const share = close ? 1 : 0.26;
      const reach = close ? 90 : 14;
      const lead = close ? 0 : 0.5;
      tx = tx * lead + clamp((sea.boss.x - x) * share, -reach, reach);
      ty = ty * lead + clamp((sea.boss.y - y) * share, -reach, reach);
      if (close) zoom = 0.72;
    } else if (sea.siege) zoom = 1.12;
    else if (!sea.inCombat) zoom = 1.06;
    // The first picture starts where the camera wants to be
    const k = this.fresh ? 1 : 1 - Math.exp(-(sea.phase === "intro" ? 4.5 : 3.2) * real);
    this.look.x += (tx - this.look.x) * k;
    this.look.y += (ty - this.look.y) * k;
    this.look.zoom += (zoom - this.look.zoom) * (this.fresh ? 1 : 1 - Math.exp(-(sea.phase === "intro" ? 4 : 1.8) * real));
    if (real > 0) this.fresh = false;

    this.trauma = Math.max(0, this.trauma - real * 1.5);
    const shake = this.options.reduced ? 0 : this.trauma ** 2 * this.options.shake;
    this.kick.x *= Math.exp(-14 * real);
    this.kick.y *= Math.exp(-14 * real);
    const t = performance.now() / 1000;
    const sx = Math.sin(t * 61) * 1.5 * shake + (this.options.reduced ? 0 : this.kick.x);
    const sy = Math.sin(t * 73 + 1) * 1.5 * shake + (this.options.reduced ? 0 : this.kick.y);

    this.focus.set(x + this.look.x, 0, y + this.look.y);
    // 55 units tall on a wide screen; phones held upright see at least 52 across
    const tall = Math.max(55, 52 / this.camera.aspect) * this.look.zoom;
    const far = (Math.min(tall, 104) * Math.sin(PITCH)) / (2 * TAN);
    this.camera.position.set(this.focus.x + sx, Math.sin(PITCH) * far, this.focus.z + sy + Math.cos(PITCH) * far);
    this.camera.lookAt(this.focus.x + sx, 0, this.focus.z + sy);
    if (shake) this.camera.rotateZ(Math.sin(t * 47) * 0.02 * shake);
    this.camera.updateMatrixWorld();

    // Snap the light to whole texels so shadow edges do not crawl
    const cell = 144 / this.sun.shadow.mapSize.x;
    const lx = Math.round(this.focus.x / cell) * cell;
    const lz = Math.round(this.focus.z / cell) * cell;
    this.sun.target.position.set(lx, 0, lz);
    this.sun.position.set(lx - 50, 100, lz + 45);

    const height = (hx: number, hz: number) => waveHeight(hx, hz, this.time);
    this.world.update({ time: this.time, dt, x: this.focus.x, y: this.focus.z, gates: sea.gates, captured: sea.captured, duel: sea.boss?.boss === "reynard" });
    this.water.update(this.focus.x, this.focus.z);
    this.fleet.sync(h, sea.foes, sea.traders, { time: this.time, dt, alpha, height });
    this.hulls.length = 0;
    this.hulls.push(h, ...sea.foes, ...sea.traders);
    this.fx.sync({
      shots: sea.shots, telegraphs: sea.hazards.map((z) => z.mark).sort((a, b) => Number(!!b.soft) - Number(!!a.soft)), pools: sea.pools, pickups: sea.pickups,
      hulls: this.hulls, time: this.time, dt, alpha, height,
    });
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.gone = true;
    this.world.dispose();
    this.water.dispose();
    this.fleet.dispose();
    this.fx.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
  }
}
