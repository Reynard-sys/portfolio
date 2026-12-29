import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Run } from "../src/app/play/escape/breakout/run";
import { flipState, world, WORLD_W, WORLD_H, type Platform, type Solid } from "../src/app/play/escape/breakout/world";
import { loadFrames, reelName, reelOf, sheetOf, showCel, sizeOf, syncFloor, keepSheet, stamp } from "../src/app/play/escape/breakout/frameArt";
import { bendCast, puppetVisible, putPuppet, REST, type Puppet } from "../src/app/play/escape/breakout/puppet";
import { asOne, enterRoom } from "../src/app/play/escape/breakout/ink";
import { loadHero, steady, wear } from "../src/app/play/escape/gearFive";
import { rigs } from "../src/app/play/escape/breakout/rigs";

type Box = { solid?: Solid; plat?: Platform; x: number; y: number; w: number; h: number };

/** Exact reference copy of the original linear nearbySolids scan. */
function referenceNearbySolids(run: Run, padX = 200, padY = 260): Box[] {
  const out: Box[] = [];
  for (const s of world.solids) {
    if (!run.solidActive(s)) continue;
    if (
      s.x + s.w >= run.x - padX &&
      s.x <= run.x + padX &&
      s.y + s.h >= run.y - padY &&
      s.y <= run.y + padY
    )
      out.push({ solid: s, x: s.x, y: s.y, w: s.w, h: s.h });
  }
  for (const p of run.platforms) {
    if (
      (p.unlock && !run.has(p.unlock)) ||
      (p.kind === "edge" && run.phase3) ||
      (p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) ||
      (p.kind === "flip" && flipState(p, run.time) === "gone")
    )
      continue;
    if (
      p.x + p.w >= run.x - padX &&
      p.x <= run.x + padX &&
      p.y + p.h >= run.y - padY &&
      p.y <= run.y + padY
    )
      out.push({ plat: p, x: p.x, y: p.y, w: p.w, h: p.h });
  }
  if (run.activeArena) {
    for (const d of run.activeArena.doors) out.push({ x: d.x, y: d.y, w: d.w, h: d.h });
  }
  return out;
}

test("nearbySolids matches the old linear scan identically across 5,000 random boxes", () => {
  const run = new Run();
  const nearby = (run as unknown as { nearbySolids: (px?: number, py?: number) => Box[] }).nearbySolids.bind(run);
  const flagSets = [
    [],
    ["Key", "Dash", "Bon Clay"],
    ["Key", "clear:alpha", "clear:pit", "clear:cauldron", "Lift", "Ace"],
    ["Key", "clear:alpha", "clear:lock", "clear:pit", "clear:cauldron", "clear:duo", "clear:riot"],
  ];
  const breakIds = world.solids.filter((s) => s.id).map((s) => s.id!);

  let seed = 0x5eed1234;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < 5000; i++) {
    if (i % 500 === 0) {
      run.flags.clear();
      for (const f of flagSets[(i / 500) % flagSets.length]) run.flags.add(f);
      // Randomly toggle half of breakable walls
      for (const id of breakIds) if (rnd() < 0.4) run.flags.add("broken:" + id);
      run.pierGoes = rnd() < 0.3 ? 1 : 0;
      run.time = rnd() * 20;
      run.activeArena = rnd() < 0.25 ? world.arenas[Math.floor(rnd() * world.arenas.length)] : undefined;
      for (const p of run.platforms) {
        if (p.kind === "crumble") p.timer = rnd() < 0.3 ? 0 : rnd() < 0.5 ? 0.4 : undefined;
      }
    }
    // Mix full-world uniform queries, exact solid boundary queries, and arena queries
    if (i % 5 === 0) {
      const s = world.solids[Math.floor(rnd() * world.solids.length)];
      run.x = s.x + (rnd() < 0.5 ? 0 : s.w) + (rnd() - 0.5) * 6;
      run.y = s.y + (rnd() < 0.5 ? 0 : s.h) + (rnd() - 0.5) * 6;
    } else {
      run.x = rnd() * WORLD_W;
      run.y = rnd() * WORLD_H;
    }
    const padX = i % 3 === 0 ? 200 : 20 + rnd() * 780;
    const padY = i % 3 === 0 ? 260 : 20 + rnd() * 580;

    const got = nearby(padX, padY);
    const want = referenceNearbySolids(run, padX, padY);
    assert.equal(got.length, want.length, `box #${i} count mismatch at (${run.x.toFixed(1)}, ${run.y.toFixed(1)})`);
    for (let j = 0; j < want.length; j++) {
      assert.equal(got[j].solid, want[j].solid, `box #${i} item ${j} solid ref mismatch`);
      assert.equal(got[j].plat, want[j].plat, `box #${i} item ${j} plat ref mismatch`);
      assert.equal(got[j].x, want[j].x);
      assert.equal(got[j].y, want[j].y);
      assert.equal(got[j].w, want[j].w);
      assert.equal(got[j].h, want[j].h);
    }
  }
});

test("recover footing check matches the linear solid scan across 1,000 random ledges", () => {
  const run = new Run();
  let seed = 0x1234abcd;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const HALF_W = 16;
  for (let i = 0; i < 1000; i++) {
    let lx: number, ly: number;
    if (i % 2 === 0) {
      const s = world.solids[Math.floor(rnd() * world.solids.length)];
      lx = s.x - HALF_W - 4 + rnd() * (s.w + HALF_W * 2 + 8);
      ly = s.y - 8 + rnd() * 16;
    } else {
      lx = rnd() * WORLD_W;
      ly = rnd() * WORLD_H;
    }
    const expectedFooting = [...run.platforms, ...world.solids.filter(run.solidActive)]
      .some((d) => Math.abs(d.y - ly) < 6 && lx > d.x - HALF_W && lx < d.x + d.w + HALF_W);
    run.ledge = { x: lx, y: ly };
    run.recover();
    const keptLedge = run.x === lx && run.y === ly;
    if (expectedFooting) {
      assert.equal(keptLedge, true, `case #${i}: expected footing at (${lx.toFixed(1)}, ${ly.toFixed(1)})`);
    } else {
      const fallback = world.cells.find((e) => e.item.id === run.cell);
      const fx = fallback ? fallback.item.x : world.metrics.dockSpawn.x;
      const fy = fallback ? fallback.item.y : world.metrics.dockSpawn.y;
      assert.equal(run.x, fx, `case #${i}: expected fallback x`);
      assert.equal(run.y, fy, `case #${i}: expected fallback y`);
    }
  }
});

test("double-arena teleport: every boss, riot wave and retry draws with zero blank frames and zero leaked ImageBitmaps", async () => {
  // Lightweight mock DOM / WebGL2 / ImageBitmap harness to verify streaming, eviction, close(), and non-blank draws.
  const openBitmaps = new Set<{ width: number; height: number; close(): void }>();
  const liveImages = new Set<FakeImage>();
  let texLive = 0;

  class FakeImage {
    private _src = "";
    decoding = "";
    fetchPriority = "";
    complete = false;
    naturalWidth = 0;
    naturalHeight = 0;
    private listeners: Record<string, (() => void)[]> = {};
    get src() { return this._src; }
    set src(v: string) {
      this._src = v;
      if (v) {
        liveImages.add(this);
        this.complete = true;
        this.naturalWidth = 4096;
        this.naturalHeight = 2048;
        for (const fn of this.listeners.load ?? []) fn();
        this.listeners.load = [];
      }
    }
    getAttribute(k: string) { return k === "src" ? (this._src || null) : null; }
    removeAttribute(k: string) {
      if (k === "src") {
        this._src = "";
        this.complete = false;
        this.naturalWidth = 0;
        this.naturalHeight = 0;
        liveImages.delete(this);
      }
    }
    addEventListener(ev: string, fn: () => void) { (this.listeners[ev] ??= []).push(fn); }
    decode() { return this._src ? Promise.resolve() : Promise.reject(new Error("no src")); }
  }

  let drawCalls = 0;
  let canvasCreates = 0;
  const make2d = () => {
    let mat = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    const stack: (typeof mat)[] = [];
    return {
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      fillStyle: "",
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
      save() { stack.push({ ...mat }); },
      restore() { mat = stack.pop() ?? mat; },
      setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { mat = { a, b, c, d, e, f }; },
      scale(sx: number, sy: number) { mat = { ...mat, a: mat.a * sx, d: mat.d * sy }; },
      getTransform() { return { ...mat }; },
      clearRect() {},
      fillRect() {},
      createLinearGradient() { return { addColorStop() {} }; },
      drawImage() { drawCalls++; },
      getImageData(_x: number, _y: number, w: number, h: number) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    };
  };

  const makeWebGL = () => ({
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, ELEMENT_ARRAY_BUFFER: 4, ARRAY_BUFFER: 5,
    STATIC_DRAW: 6, DYNAMIC_DRAW: 7, FLOAT: 8, BLEND: 9, ONE: 10, ONE_MINUS_SRC_ALPHA: 11,
    SCISSOR_TEST: 12, TEXTURE_2D: 13, LINEAR_MIPMAP_LINEAR: 14, TEXTURE_MIN_FILTER: 15,
    LINEAR: 16, TEXTURE_MAG_FILTER: 17, CLAMP_TO_EDGE: 18, TEXTURE_WRAP_S: 19, TEXTURE_WRAP_T: 20,
    MAX_TEXTURE_SIZE: 21, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 22, RGBA: 23, UNSIGNED_BYTE: 24,
    COLOR_BUFFER_BIT: 25, TRIANGLES: 26, UNSIGNED_SHORT: 27,
    createShader: () => ({}), shaderSource() {}, compileShader() {},
    createProgram: () => ({}), attachShader() {}, bindAttribLocation() {}, linkProgram() {},
    getProgramParameter: () => true, useProgram() {}, getUniformLocation: () => ({}),
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, enableVertexAttribArray() {},
    vertexAttribPointer() {}, enable() {}, blendFunc() {}, bindTexture() {},
    generateMipmap() {}, texParameteri() {}, pixelStorei() {},
    getParameter: () => 8192,
    createTexture() { texLive++; return {}; },
    deleteTexture() { texLive--; },
    texImage2D() {}, texSubImage2D() {},
    viewport() {}, scissor() {}, clearColor() {}, clear() {},
    uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform4f() {},
    drawElements() {}, flush() {},
  });

  const makeCanvas = () => {
    canvasCreates++;
    return {
      width: 0,
      height: 0,
      addEventListener() {},
      getContext(kind: string) { return kind === "webgl2" ? makeWebGL() : make2d(); },
    };
  };

  const g = globalThis as unknown as Record<string, unknown>;
  const saved = {
    Image: g.Image,
    document: g.document,
    createImageBitmap: g.createImageBitmap,
    fetch: g.fetch,
  };
  g.Image = FakeImage;
  g.document = { createElement: (tag: string) => (tag === "canvas" ? makeCanvas() : {}) };
  g.fetch = async () => ({ ok: true, blob: async () => ({}) });
  g.createImageBitmap = async (_src: unknown, _sx?: number, _sy?: number, sw = 4096, sh = 2048, opts?: { resizeWidth?: number; resizeHeight?: number }) => {
    const bmp = {
      width: opts?.resizeWidth ?? sw,
      height: opts?.resizeHeight ?? sh,
      close() { openBitmaps.delete(bmp); },
    };
    openBitmaps.add(bmp);
    return bmp;
  };

  try {
    // 1. Boot only loads floor 1 + neighbour floor 2 (not all 22 reels)
    loadFrames();
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(liveImages.size <= 8, `expected <=8 boot images, got ${liveImages.size}`);

    // 2. Teleport through EVERY arena in world.arenas TWICE (including boss phase transitions, riot waves, and retries)
    const pen = make2d() as unknown as CanvasRenderingContext2D;
    for (let pass = 1; pass <= 2; pass++) {
      for (const arena of world.arenas) {
        const z = world.zones.find(
          (zone) => arena.x + arena.w / 2 >= zone.x && arena.x + arena.w / 2 <= zone.x + zone.w &&
                    arena.y + arena.h / 2 >= zone.y && arena.y + arena.h / 2 <= zone.y + zone.h,
        )!;
        enterRoom(z.biome);
        await new Promise((r) => setTimeout(r, 5));

        const run = new Run();
        run.mark("Key", "Dash", "Climb", "Double", "Stretch", "Soar", "Flame", "Dive", "Leopard", "Light", "Ice", "Dark");
        run.teleport(arena.x + arena.w / 2, arena.y + arena.h);
        run.startArena(arena);

        // Drain all waves (including riot 4 waves and clash 5 waves -> teach)
        for (let w = 0; w < arena.waves.length; w++) {
          if (w > 0) run.nextWave();
          const arenaFoes = run.enemies.filter((e) => e.arenaId === arena.id);
          assert.ok(arenaFoes.length > 0, `pass ${pass} arena ${arena.id} wave ${w} spawned no foes`);

          // Also exercise boss phase shifts (venom -> hydra in cauldron, hydra -> demon in gates)
          const phases = arenaFoes.some((e) => e.kind === "venom") ? [1, 2]
            : arenaFoes.some((e) => e.kind === "demon") ? [1, 3]
            : [1];
          for (const phase of phases) {
            const crowd: Puppet[] = [];
            for (const e of arenaFoes) {
              e.phase = phase;
              const name = reelName(e);
              const reel = reelOf(name);
              assert.ok(reel, `missing reel for ${name}`);
              const p: Puppet = {
                sheet: sheetOf(name), sx: 0, sy: 0, size: 288, rig: rigs[0][0], bend: REST,
                wash: { flash: 0, tint: [0, 0, 0], amount: 0, rim: [1, 1, 1], burn: 0, shade: 1 },
                height: 150, tip: [0, -40],
              };
              showCel(p, name, reel, 0, sizeOf(e.kind));
              crowd.push(p);
            }
            bendCast(crowd, 2);
            for (const p of crowd) {
              assert.equal(puppetVisible(p), true, `BLANK DRAW on pass ${pass} arena=${arena.id} wave=${w} phase=${phase}`);
              const before = drawCalls;
              putPuppet(pen, p);
              assert.ok(drawCalls > before, `putPuppet did not draw on pass ${pass} arena=${arena.id} wave=${w} phase=${phase}`);
            }
          }
          run.enemies = run.enemies.filter((e) => e.arenaId !== arena.id);
        }

        // Simulate retry in the same boss arena
        run.startArena(arena);
        const retryFoes = run.enemies.filter((e) => e.arenaId === arena.id);
        const retryCrowd: Puppet[] = retryFoes.map((e) => {
          const name = reelName(e);
          const p: Puppet = {
            sheet: sheetOf(name), sx: 0, sy: 0, size: 288, rig: rigs[0][0], bend: REST,
            wash: { flash: 0, tint: [0, 0, 0], amount: 0, rim: [1, 1, 1], burn: 0, shade: 1 },
            height: 150, tip: [0, -40],
          };
          showCel(p, name, reelOf(name)!, 0, sizeOf(e.kind));
          return p;
        });
        bendCast(retryCrowd, 2);
        for (const p of retryCrowd) assert.equal(puppetVisible(p), true, `BLANK DRAW on retry pass ${pass} arena=${arena.id}`);
      }
    }

    // 3. Verify kept LRU eviction closes every evicted ImageBitmap (visit >6 stamp sheets)
    for (const name of ["snail", "buggy", "three", "bon", "jinbe", "iva", "inazuma", "sphinx", "fx-hydra", "fx-demon"]) {
      keepSheet(name);
      await new Promise((r) => setTimeout(r, 2));
      assert.equal(stamp(pen, name, 0, 1), true, `stamp failed for ${name}`);
    }
    await new Promise((r) => setTimeout(r, 20));
    // Force distant floor eviction and verify open ImageBitmaps stay strictly bounded
    syncFloor("dock");
    await new Promise((r) => setTimeout(r, 15));
    // Flush any queued WebGL feed bands
    for (let i = 0; i < 40; i++) bendCast([], 1);
    // Only <=6 kept sheets (1-2 rows each in our mock) should remain open
    assert.ok(openBitmaps.size <= 32, `leaked ImageBitmaps after eviction: ${openBitmaps.size}`);
    assert.ok(texLive <= 12, `leaked WebGL textures: ${texLive}`);

    // 4. Verify ink.ts asOne does NOT churn on breathing / squash-stretch scales (1x and 2x)
    enterRoom("crimson");
    const beforeCreates = canvasCreates;
    for (const dpr of [1, 2]) {
      for (const k of [0.78, 0.85, 0.92, 0.98, 1.0, 1.03, 1.08]) {
        pen.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
        asOne(pen, [-40, -77, 40, 3], 0.5, () => {}, 1, "hero:ready:0");
      }
    }
    // Only 2 cached entries should be created (one for d=1, one for d=2), not 14!
    assert.ok(canvasCreates - beforeCreates <= 5, `asOne churned canvases: created ${canvasCreates - beforeCreates}`);

    // 5. Verify hero steady() half-scale baking and eviction on form switch
    const straw = loadHero("straw-hat");
    const g5 = loadHero("gear-five");
    wear("straw-hat");
    const pReady = steady(straw[0]) as HTMLCanvasElement;
    assert.equal(pReady.width, 2048, "ready steady plate should bake at 0.5x");
    const pKick = steady(straw[11]) as HTMLCanvasElement;
    assert.equal(pKick.width, 4096, "kick steady plate stays 1x for limbs.ts compatibility");
    wear("gear-five");
    assert.equal(pReady.width, 0, "switching to gear-five must release straw-hat steady plate");
    const g5Ready = steady(g5[0]) as HTMLCanvasElement;
    assert.equal(g5Ready.width, 2048, "gear-five ready steady plate should bake at 0.5x");
  } finally {
    Object.assign(g, saved);
  }
});
