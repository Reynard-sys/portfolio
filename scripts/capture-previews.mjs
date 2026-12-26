// Photographs what is inside each page for the Log Pose, into public/images/ashore/<name>[-night].webp.
//   npm run build && npm run start -- -p 3101
//   node scripts/capture-previews.mjs http://localhost:3101 [name,name] [--out dir]
// Run it again when a page's look changes. Needs Chrome (set CHROME to its path if it is not found).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const [site = "http://localhost:3000", ...rest] = process.argv.slice(2);
const outAt = rest.indexOf("--out");
const out = outAt < 0 ? path.join(root, "public/images/ashore") : rest[outAt + 1];
const wanted = rest[0] && !rest[0].startsWith("--") ? rest[0].split(",") : null;
mkdirSync(out, { recursive: true });

// Each picture is a 16:9 cut of the live page, `w` pixels wide. It starts `y` below the top of the
// element and is centred on it, plus `dx`.
const SHOTS = [
  { name: "builds", at: "/#gl-projects", el: "#gl-projects", w: 1090, y: 262 },
  { name: "case-study", at: "/#gl-projects", click: "#gl-projects button[aria-label*='view case study']", el: "dialog[open] > *", w: 720, y: -6 },
  { name: "hackathons", at: "/honors", el: "#gl-events", w: 1060, y: 180 },
  { name: "certificates", at: "/honors", el: "#gl-certs", w: 900, y: 180 },
  { name: "events", at: "/voyage", el: "#gl-seachart", w: 1060, dx: 50, y: 130 },
  { name: "goals", at: "/voyage", el: "#gl-bounties", w: 900, dx: -95, y: 262 },
  { name: "friends", at: "/crew", el: "#gl-nakama", w: 960, y: 130 },
  { name: "comments", at: "/crew", el: "#gl-comments", w: 900, dx: 50, y: 140 },
  { name: "king", at: "/play/king", el: "body", w: 1200, y: 0 },
  { name: "escape", at: "/play/escape", el: "body", w: 1200, y: 0 },
].filter(({ name }) => !wanted || wanted.includes(name));

const chromePath = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error("Chrome not found. Set CHROME to its path.");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Even a crash must not leave browsers running. */
const running = new Set();
process.on("exit", () => running.forEach((chrome) => chrome.kill()));

/** Chrome stops drawing tabs it thinks nobody can see, so every picture gets a browser of its own. */
async function open(debugPort) {
  const chrome = spawn(chromePath, [
    "--headless=new", `--remote-debugging-port=${debugPort}`, "--no-first-run", "--ignore-gpu-blocklist",
    `--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), "ashore-"))}`, "about:blank",
  ], { stdio: "ignore" });
  running.add(chrome);
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const all = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      target = all.find((t) => t.type === "page");
      if (!target) await wait(150);
    } catch {
      await wait(150);
    }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    waiting.get(m.id)?.(m);
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.result?.value;
  return { send, js, close: () => { ws.close(); chrome.kill(); running.delete(chrome); } };
}

let port = 9800 + Math.floor(Math.random() * 90);

async function photograph({ name, at, el, click, w, dx = 0, y }, night) {
  const { send, js, close } = await open(port++);
  // Never leave a browser behind if a page gets stuck
  const stuck = setTimeout(() => { console.error(`${name}: gave up`); close(); process.exitCode = 1; }, 25000);
  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 860, deviceScaleFactor: 1, mobile: false });
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `new MutationObserver((_, seen) => { document.documentElement.dataset.introSeen = ""; seen.disconnect(); }).observe(document, { childList: true });
        localStorage.setItem("onepiece-portfolio-theme", "${night ? "blackbeard" : "gear5"}");
        addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = "[data-page-bar] { display: none !important } header.sticky, .powers-dock, .powers-pill, .site-tabbar { visibility: hidden !important } html { scroll-behavior: auto !important }";
          document.head.append(style);
        });`,
    });
    await send("Page.navigate", { url: site + at });
    await wait(1800);
    const q = JSON.stringify(el);
    if (click) await js(`document.querySelector(${JSON.stringify(click)}).click()`);
    else await js(`scrollTo(0, document.querySelector(${q}).getBoundingClientRect().top + scrollY + ${y})`);
    await wait(3600);
    const box = await js(`(({ x, y, width }) => ({ x, y: y + scrollY, width, top: scrollY }))(document.querySelector(${q}).getBoundingClientRect())`);
    const clip = { x: box.x + (box.width - w) / 2 + dx, y: click ? box.y + y : box.top, width: w, height: (w * 9) / 16, scale: 1 };
    const shot = await send("Page.captureScreenshot", { format: "png", clip });
    const file = `${name}${night ? "-night" : ""}`;
    const info = await sharp(Buffer.from(shot.result.data, "base64")).resize(560).sharpen(0.5).webp({ quality: 74, effort: 6 })
      .toFile(path.join(out, `${file}.webp`));
    console.log(`${file}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
  } finally {
    clearTimeout(stuck);
    close();
  }
}

// Three at a time keeps the 3D scenes from starving each other
const jobs = [false, true].flatMap((night) => SHOTS.map((shot) => [shot, night]));
await Promise.all([0, 1, 2].map(async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await photograph(...job);
}));
process.exit();
