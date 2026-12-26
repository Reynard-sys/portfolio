// Run with: npx tsx --test tests/intro-animation.test.ts
import { strict as assert } from "node:assert";
import { stat } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { exposure } from "../src/components/intro/acting";
import { bounds } from "../src/components/intro/celBounds";
import { DURATION, SNATCH } from "../src/components/intro/introCut";
import { COMPACT_SCALE, loadLuffySpriteSheets, type LoadedLuffySheets } from "../src/components/intro/luffySpriteAtlas";

test("the intro uses every packed drawing and keeps its pivot inside the cel", async () => {
  const seen = new Set<string>();
  for (let ms = 0; ms <= DURATION; ms++) {
    const { sheet, index, offset, w, scale, height } = exposure(ms);
    assert.ok(height > 0 && offset <= 0 && -offset <= w * scale, `invalid pivot at ${ms} ms`);
    seen.add(`${sheet}/${index}`);
  }

  let bytes = 0;
  for (const [sheet, boxes] of Object.entries(bounds)) {
    const root = "public/images/intro-luffy/cels";
    const desktop = sharp(`${root}/${sheet}.avif`);
    const fallback = sharp(`${root}/${sheet}.webp`);
    const image = await desktop.metadata();
    const webp = await fallback.metadata();
    bytes += (await stat(`${root}/${sheet}.avif`)).size;
    assert.equal(image.width, webp.width);
    assert.equal(image.height, webp.height);
    const alpha = await desktop.extractChannel("alpha").raw().toBuffer();
    assert.ok(alpha.equals(await fallback.extractChannel("alpha").raw().toBuffer()), `${sheet} alpha mismatch`);
    const mobile = await sharp(`${root}/compact/${sheet}.webp`).metadata();
    assert.ok(image.hasAlpha && mobile.hasAlpha);
    assert.equal(mobile.width, Math.round(image.width * COMPACT_SCALE));
    assert.equal(mobile.height, Math.round(image.height * COMPACT_SCALE));
    for (const [index, [x, y, w, h]] of boxes.entries()) {
      const id = `${sheet}/${index}`;
      assert.ok(seen.has(id), `unused drawing ${id}`);
      assert.ok(x >= 0 && y >= 0 && x + w <= image.width && y + h <= image.height, id);
    }
  }
  assert.ok(bytes <= 2_050_000, `desktop sprite budget exceeded: ${bytes}`);
});

test("the grab holds through contact and the launch stays in profile", () => {
  assert.equal(exposure(SNATCH).sheet, "reach");
  assert.equal(exposure(SNATCH - 15).index, exposure(SNATCH + 15).index);
  assert.equal(exposure(1430).sheet, "goggles");
  assert.equal(exposure(1740).sheet, "windup");
  for (let ms = 2221; ms <= DURATION; ms += 5) {
    const { sheet } = exposure(ms);
    assert.ok(sheet === "sprint" || sheet === "dash", `unexpected pose at ${ms} ms`);
  }
});

test("desktop playback keeps a bounded set of sheets and closes each bitmap once", async (t) => {
  const decoded = new Set<string>();
  const closed: string[] = [];
  let peak = 0;
  const browser = {
    innerWidth: 1440, innerHeight: 900, navigator: {}, setTimeout, clearTimeout,
    Image: class {
      naturalWidth = 2;
      async decode() {}
    },
    fetch: async (url: string) => ({ ok: true, blob: async () => url }),
    createImageBitmap: async (url: string) => {
      assert.ok(url.endsWith(".avif") && !url.includes("/compact/") && !decoded.has(url));
      decoded.add(url);
      peak = Math.max(peak, decoded.size - closed.length);
      return { close: () => closed.push(url) };
    },
  };
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  let release: () => void;
  t.after(() => {
    release?.();
    Reflect.deleteProperty(globalThis, "window");
  });
  const sheets = await new Promise<LoadedLuffySheets>((resolve, reject) => {
    release = loadLuffySpriteSheets(sheets => sheets ? resolve(sheets) : reject(new Error("load failed")));
  });
  assert.equal(sheets.scale, 1);
  for (let ms = 0; ms <= DURATION; ms += 10) {
    assert.ok(sheets.advance(ms), `late decode at ${ms} ms`);
    assert.ok(sheets.images.has(exposure(ms).sheet));
    await Promise.resolve();
  }
  assert.equal(decoded.size, Object.keys(bounds).length);
  assert.ok(peak <= 4);
  assert.deepEqual([...sheets.images.keys()], ["dash"]);
  release!();
  assert.equal(sheets.images.size, 0);
  assert.deepEqual(closed.sort(), [...decoded].sort());
});
