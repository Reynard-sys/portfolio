// Renders the section backdrops into public/textures/scene-*.webp.
//   node scripts/render-scenes/render.mjs [job,job] [--draft] [--out dir]
// Models live in scenes.js and are lit in studio.js, inside headless Chrome.
// Needs Chrome (set CHROME to its path if it is not found) and Next's `sharp`.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const args = process.argv.slice(2);
const draft = args.includes("--draft");
const outAt = args.indexOf("--out");
const out = outAt < 0 ? path.join(root, "public/textures") : args[outAt + 1];
const wanted = args[0] && !args[0].startsWith("--") ? args[0].split(",") : null;

const TYPES = { ".js": "text/javascript", ".html": "text/html" };
const server = createServer(async (req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  try {
    if (!file.startsWith(root)) throw new Error("outside project");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));

const chromePath = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error("Chrome not found. Set CHROME to its path.");
const debugPort = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn(chromePath, [
  "--headless=new", `--remote-debugging-port=${debugPort}`, "--no-first-run", "--ignore-gpu-blocklist",
  `--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), "render-"))}`, "about:blank",
], { stdio: "ignore" });

try {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const url = encodeURIComponent(`http://127.0.0.1:${server.address().port}/scripts/render-scenes/index.html`);
      target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?${url}`, { method: "PUT" })).json();
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  const seen = new Set();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) waiting.get(m.id)?.(m);
    else if (m.method === "Runtime.exceptionThrown") console.error(m.params.exceptionDetails.exception?.description);
    else if (m.method === "Runtime.consoleAPICalled") {
      const text = m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 900);
      const key = text.replace(/\d+/g, "");
      if (m.params.type !== "error" || !seen.has(key)) console.log(" ", text);
      seen.add(key);
    }
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => {
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  await send("Runtime.enable");
  for (let i = 0; i < 60 && !(await js("!!window.renderJob")); i++) await new Promise((r) => setTimeout(r, 150));
  const jobs = (await js("window.jobNames")).filter((n) => !wanted || wanted.includes(n));
  for (const name of jobs) {
    const began = Date.now();
    const png = Buffer.from(await js(`renderJob(${JSON.stringify(name)}, ${draft})`), "base64");
    const info = await sharp(png).webp({ quality: 66, alphaQuality: 80, effort: 6 }).toFile(path.join(out, `scene-${name}.webp`));
    console.log(`${name}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB, ${((Date.now() - began) / 1000).toFixed(1)}s`);
  }
  ws.close();
} finally {
  chrome.kill();
  server.close();
}
