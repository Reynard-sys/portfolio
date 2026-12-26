// Photographs the 3D treasure chest on /honors, into public/images/chest/<layout>-<open|shut>[-night].webp.
// The page shows these where WebGL is missing or was lost, so take them again when the chest or its CSS sizes change.
//   npm run build && npm run start -- -p 3101
//   node scripts/capture-chest.mjs http://localhost:3101 [layout,layout]
// Needs Chrome (set CHROME to its path if it is not found).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/images/chest");
const [site = "http://localhost:3000", only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const LAYOUTS = {
  phone: { width: 390, height: 900, scale: 2 },
  tablet: { width: 820, height: 1000, scale: 1.25 },
  desktop: { width: 1440, height: 1000, scale: 1 },
  landscape: { width: 844, height: 470, scale: 1.25 },
};
const chromePath = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error("Chrome not found. Set CHROME to its path.");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function photograph(layout) {
  const { width, height, scale } = LAYOUTS[layout];
  const profile = mkdtempSync(path.join(os.tmpdir(), "chest-"));
  const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--ignore-gpu-blocklist", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const quit = () => chrome.kill();
  process.on("exit", quit);
  const port = await new Promise((r) => {
    let log = "";
    chrome.stderr.on("data", (d) => { const m = /127\.0\.0\.1:(\d+)/.exec((log += d)); if (m) r(m[1]); });
  });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.result?.value;
  const until = async (test) => {
    for (let i = 0; i < 100; i++) { if (await js(test)) return; await wait(150); }
    throw new Error(`${layout}: gave up waiting for ${test}`);
  };

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `new MutationObserver((_, seen) => { document.documentElement.dataset.introSeen = ""; seen.disconnect(); }).observe(document, { childList: true });
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, opts) { return real.call(this, kind, /webgl/.test(kind) ? { ...opts, preserveDrawingBuffer: true } : opts); };`,
  });
  for (const night of [false, true]) {
    await send("Page.navigate", { url: `${site}/honors` });
    await wait(600);
    await js(`localStorage.setItem("onepiece-portfolio-theme", "${night ? "blackbeard" : "gear5"}")`);
    await send("Page.reload");
    await wait(600);
    await until(`!!document.querySelector("#gl-certs [data-ready] canvas")`);
    await js(`document.querySelector("#warrant-board").scrollIntoView({ block: "center", behavior: "instant" })`);
    await wait(3500);
    for (const state of ["open", "shut"]) {
      if (state === "shut") {
        await js(`document.querySelector("[aria-controls='warrant-board']").click()`);
        await wait(2600);
      }
      // The same box as .host::before in TreasureVault.module.css, with its sides and foot faded out
      const png = await js(`(() => {
        const stage = document.querySelector("#gl-certs [data-ready]");
        const chest = stage.querySelector("canvas");
        const board = document.querySelector("#warrant-board").parentElement;
        const slot = board.getBoundingClientRect(), from = chest.getBoundingClientRect();
        const k = chest.width / from.width;
        const w = ${width} < 640 ? innerWidth : slot.width * 1.4;
        const pad = parseFloat(getComputedStyle(stage).paddingTop);
        const h = 210 + pad + slot.height + board.nextElementSibling.offsetHeight;
        const c = document.createElement("canvas");
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        const g = c.getContext("2d");
        g.drawImage(chest, (from.left - (slot.left + slot.width / 2 - w / 2)) * k, (from.top - (slot.top - pad - 110)) * k);
        g.globalCompositeOperation = "destination-in";
        const fade = (x, y, stops) => { const f = g.createLinearGradient(0, 0, x, y); stops.forEach(([at, a]) => f.addColorStop(at, "rgba(0,0,0," + a + ")")); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height); };
        if (${width} >= 640) fade(c.width, 0, [[0, 0], [0.06, 1], [0.94, 1], [1, 0]]);
        fade(0, c.height, [[0, 1], [0.94, 1], [1, 0]]);
        return c.toDataURL().split(",")[1];
      })()`);
      const file = `${layout}-${state}${night ? "-night" : ""}.webp`;
      const info = await sharp(Buffer.from(png, "base64")).resize({ width: width < 640 ? 780 : 1160, withoutEnlargement: true }).webp({ quality: 80, alphaQuality: 85 }).toFile(path.join(out, file));
      console.log(file, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
  }
  ws.close();
  const gone = new Promise((r) => chrome.once("exit", r));
  quit();
  await gone;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}

await Promise.all((only ? only.split(",") : Object.keys(LAYOUTS)).map(photograph));
process.exit();
