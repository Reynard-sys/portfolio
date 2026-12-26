// Run with: npx tsx --test tests/intro-animation.test.ts
import { strict as assert } from "node:assert";
import { stat } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { exposure } from "../src/components/intro/acting";
import { bounds } from "../src/components/intro/celBounds";
import { DURATION, SNATCH } from "../src/components/intro/introCut";
import { COMPACT_SCALE, loadLuffySpriteSheets, type LoadedLuffySheets } from "../src/components/intro/luffySpriteAtlas";

async function checkSheet(path: string) {
  const avif = sharp(`${path}.avif`);
  const webp = sharp(`${path}.webp`);
  const image = await avif.metadata();
  const fallback = await webp.metadata();
  assert.equal(image.width, fallback.width);
  assert.equal(image.height, fallback.height);
  assert.ok(image.hasAlpha && fallback.hasAlpha);
  const alpha = await avif.extractChannel("alpha").raw().toBuffer();
  assert.ok(alpha.equals(await webp.extractChannel("alpha").raw().toBuffer()), `${path} alpha mismatch`);
  return { width: image.width, height: image.height, bytes: (await stat(`${path}.avif`)).size };
}

test("the intro uses every packed drawing and keeps its pivot inside the cel", async () => {
  const seen = new Set<string>();
  for (let ms = 0; ms <= DURATION; ms++) {
    const { sheet, index, offset, w, scale, height } = exposure(ms);
    assert.ok(height > 0 && offset <= 0 && -offset <= w * scale, `invalid pivot at ${ms} ms`);
    seen.add(`${sheet}/${index}`);
  }

  let desktopBytes = 0;
  let mobileBytes = 0;
  for (const [sheet, boxes] of Object.entries(bounds)) {
    const root = "public/images/intro-luffy/cels";
    const image = await checkSheet(`${root}/${sheet}`);
    const mobile = await checkSheet(`${root}/compact/${sheet}`);
    desktopBytes += image.bytes;
    mobileBytes += mobile.bytes;
    assert.equal(mobile.width, Math.round(image.width * COMPACT_SCALE));
    assert.equal(mobile.height, Math.round(image.height * COMPACT_SCALE));
    for (const [index, [x, y, w, h]] of boxes.entries()) {
      const id = `${sheet}/${index}`;
      assert.ok(seen.has(id), `unused drawing ${id}`);
      assert.ok(x >= 0 && y >= 0 && x + w <= image.width && y + h <= image.height, id);
    }
  }
  assert.ok(desktopBytes <= 2_050_000, `desktop sprite budget exceeded: ${desktopBytes}`);
  assert.ok(mobileBytes <= 1_450_000, `mobile sprite budget exceeded: ${mobileBytes}`);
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

for (const { name, width, compact, avif } of [
  { name: "desktop", width: 1440, compact: false, avif: true },
  { name: "mobile", width: 390, compact: true, avif: true },
  { name: "mobile WebP fallback", width: 390, compact: true, avif: false },
]) {
  test(`${name} playback keeps a bounded set of sheets and closes each bitmap once`, async (t) => {
    const decoded = new Set<string>();
    const closed: string[] = [];
    let peak = 0;
    const browser = {
      innerWidth: width, innerHeight: 900, navigator: {}, setTimeout, clearTimeout,
      Image: class {
        naturalWidth = 2;
        async decode() {
          if (!avif) throw new Error("Unsupported image format");
        }
      },
      fetch: async (url: string) => ({ ok: true, blob: async () => url }),
      createImageBitmap: async (url: string) => {
        assert.ok(url.endsWith(avif ? ".avif" : ".webp"));
        assert.equal(url.includes("/compact/"), compact);
        assert.ok(!decoded.has(url));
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
    assert.equal(sheets.scale, compact ? COMPACT_SCALE : 1);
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
}
