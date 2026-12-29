"use client";
import { memo, useEffect, useRef, type MutableRefObject } from "react";
import { crests, floorNumber, hazardPos, world, type Biome, type Crest, type Hazard, type Item } from "./world";
import type { Run } from "./run";
import s from "./campaign.module.css";

export const BOSS_NAMES: Record<string, string> = {
  alpha: "Blugori Alpha",
  bull: "Minotaurus",
  rhino: "Minorhinoceros",
  sphinx: "Sphinx",
  hanny: "Hannyabal",
  teach: "Blackbeard",
  venom: "Magellan",
  demon: "Venom Demon Magellan",
};

export const BIOME_COLOR: Record<Biome, { fill: string; stroke: string; contour: string }> = {
  dock: { fill: "#173147", stroke: "#88bdd9", contour: "#2b5678" },
  crimson: { fill: "#3e1927", stroke: "#ff8378", contour: "#6e2c40" },
  beast: { fill: "#13353a", stroke: "#74dbca", contour: "#245d63" },
  starvation: { fill: "#3a2915", stroke: "#f7c966", contour: "#6e4e27" },
  blazing: { fill: "#3d1d13", stroke: "#ff914d", contour: "#753721" },
  mirror: { fill: "#1f244c", stroke: "#9beeff", contour: "#3d4a8a" },
  freezing: { fill: "#122f45", stroke: "#7cd7ff", contour: "#25577a" },
  newkama: { fill: "#40183a", stroke: "#ff9ccc", contour: "#732d67" },
  eternal: { fill: "#23173d", stroke: "#c59bff", contour: "#472f75" },
  alert: { fill: "#3a1322", stroke: "#ff727d", contour: "#6e263f" },
  gates: { fill: "#1b3650", stroke: "#ffe07d", contour: "#3e698a" },
};

export function itemColor(it: Item): string {
  if (it.type === "cell") return "#67fad0";
  if (it.type === "ally" || it.id === "Ivankov") return "#ffcf68";
  if (it.type === "story") return "#ff8252";
  if (it.type === "switch") return "#ffd166";
  if (it.id in crests) return crests[it.id as Crest].color;
  return "#8ce8ff";
}

const WIN_W = 1900;
const WIN_H = 1290;
const RADAR_W = 180;
const RADAR_H = 120;
const RADAR_MS = 200; // 5 Hz cap

const RADAR_GATES = world.solids.filter((sl) => !sl.bedrock);
const RADAR_ITEMS = world.items.filter((it) => it.type !== "crate");
const RADAR_TYPES = new Set<Hazard["type"]>(["ring", "orb", "soar", "updraft", "saw", "watchSnail", "spring"]);
const RADAR_HAZARDS = world.hazards
  .filter((h) => RADAR_TYPES.has(h.type))
  .map((h) => ({
    h,
    minX: Math.min(h.x, h.x2 ?? h.x) - (h.w ?? h.r ?? 60),
    maxX: Math.max(h.x, h.x2 ?? h.x) + (h.w ?? h.r ?? 60),
    minY: Math.min(h.y, h.y2 ?? h.y) - h.h,
    maxY: Math.max(h.y, h.y2 ?? h.y) + h.h,
    moving: (h.type === "saw" || h.type === "watchSnail") && (h.x2 !== undefined || h.y2 !== undefined),
  }));

function risingHazard(g: Run) {
  const risingAbyss = g.abyssActive && (g.zone.id === "threshold" || g.zone.id === "throat" || g.zone.id === "bulkhead");
  const risingVenom = g.venomActive && g.zone.id === "shaft";
  return { risingAbyss, risingVenom, hazardY: risingAbyss ? g.abyssY : risingVenom ? g.venomY : null };
}

/** Fingerprint of everything the corner radar shows; unchanged while idle so zero redraws run. */
export function miniMapKey(g: Run): string {
  const vx = g.x - WIN_W / 2;
  const vy = g.y - WIN_H / 2;
  const { risingAbyss, risingVenom, hazardY } = risingHazard(g);
  let hasMoving = false;
  for (let i = 0; i < RADAR_HAZARDS.length; i++) {
    const e = RADAR_HAZARDS[i];
    if (e.moving && e.maxX >= vx && e.minX <= vx + WIN_W && e.maxY >= vy && e.minY <= vy + WIN_H) {
      hasMoving = true;
      break;
    }
  }
  if (!hasMoving) {
    for (let i = 0; i < g.platforms.length; i++) {
      const p = g.platforms[i];
      if (!(p.motion || p.motionX) || (p.unlock && !g.has(p.unlock))) continue;
      if (p.x + p.w >= vx && p.x <= vx + WIN_W && p.y >= vy - 40 && p.y <= vy + WIN_H + 40) {
        hasMoving = true;
        break;
      }
    }
  }
  const liftIn = g.zone.id === "lift" || g.zone.id === "landing" ? Math.round(g.liftY / 16) : 0;
  return (
    `${Math.round(g.x / 16)},${Math.round(g.y / 16)},${g.face >= 0 ? 1 : -1},` +
    `${g.zone.id},${g.depthMeters},${g.cell},${g.flags.size},${g.platforms.length},` +
    `${risingAbyss ? 1 : risingVenom ? 2 : 0},${hazardY === null ? -1 : Math.round(hazardY / 16)},` +
    `${liftIn},${hasMoving ? Math.floor(g.time * 5) : 0}`
  );
}

function drawMiniMap(c: CanvasRenderingContext2D, g: Run, cw: number, ch: number) {
  const vx = g.x - WIN_W / 2;
  const vy = g.y - WIN_H / 2;
  const bc = BIOME_COLOR[g.zone.biome];
  const { risingAbyss, hazardY } = risingHazard(g);

  // Match SVG preserveAspectRatio="xMidYMid slice"
  const scale = Math.max(cw / WIN_W, ch / WIN_H);
  const ox = (cw - WIN_W * scale) * 0.5;
  const oy = (ch - WIN_H * scale) * 0.5;

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#10191e";
  c.fillRect(0, 0, cw, ch);
  c.translate(ox - vx * scale, oy - vy * scale);
  c.scale(scale, scale);
  c.lineJoin = "round";
  c.lineCap = "round";

  for (let i = 0; i < world.cavities.length; i++) {
    const cv = world.cavities[i];
    if (cv.x + cv.w < vx || cv.x > vx + WIN_W || cv.y + cv.h < vy || cv.y > vy + WIN_H) continue;
    c.fillStyle = BIOME_COLOR[cv.biome].fill;
    c.fillRect(cv.x, cv.y, cv.w, cv.h);
    c.strokeStyle = "rgba(220, 208, 180, 0.62)";
    c.lineWidth = 16;
    c.strokeRect(cv.x, cv.y, cv.w, cv.h);
  }

  for (let i = 0; i < RADAR_GATES.length; i++) {
    const sl = RADAR_GATES[i];
    if ((sl.hides && !g.has("Buggy")) || !g.solidActive(sl)) continue;
    if (sl.x + sl.w < vx || sl.x > vx + WIN_W || sl.y + sl.h < vy || sl.y > vy + WIN_H) continue;
    c.fillStyle = sl.openWhen ? "#e86e4f" : "#e5ba5c";
    c.fillRect(sl.x, sl.y, sl.w, sl.h);
    c.strokeStyle = "#0b0712";
    c.lineWidth = 10;
    c.strokeRect(sl.x, sl.y, sl.w, sl.h);
    if (sl.openWhen) {
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(sl.x + 4, sl.y + 4);
      c.lineTo(sl.x + sl.w - 4, sl.y + sl.h - 4);
      c.moveTo(sl.x + sl.w - 4, sl.y + 4);
      c.lineTo(sl.x + 4, sl.y + sl.h - 4);
      c.stroke();
    }
  }

  for (let i = 0; i < g.platforms.length; i++) {
    const p = g.platforms[i];
    if ((p.unlock && !g.has(p.unlock)) || p.x + p.w < vx || p.x > vx + WIN_W || p.y < vy - 40 || p.y > vy + WIN_H + 40) continue;
    if (p.kind === "flip") {
      c.strokeStyle = "#0b0712";
      c.lineWidth = 34;
      c.beginPath();
      c.moveTo(p.x, p.y + 12);
      c.lineTo(p.x + p.w, p.y + 12);
      c.stroke();
      c.strokeStyle = "#e5c266";
      c.lineWidth = 20;
      c.setLineDash([44, 30]);
      c.beginPath();
      c.moveTo(p.x, p.y + 12);
      c.lineTo(p.x + p.w, p.y + 12);
      c.stroke();
      c.setLineDash([]);
      continue;
    }
    c.fillStyle = p.kind === "lift" ? "#e8be59" : p.kind === "crumble" ? "#d48d55" : "#d8cdb2";
    c.fillRect(p.x, p.y, p.w, 28);
    c.strokeStyle = "#0b0712";
    c.lineWidth = 10;
    if (p.kind === "crumble") c.setLineDash([34, 20]);
    c.strokeRect(p.x, p.y, p.w, 28);
    if (p.kind === "crumble") c.setLineDash([]);
    if (p.kind === "lift") {
      const mx = p.x + p.w / 2;
      c.beginPath();
      c.moveTo(mx - 22, p.y + 18);
      c.lineTo(mx, p.y + 4);
      c.lineTo(mx + 22, p.y + 18);
      c.stroke();
    }
  }

  for (let i = 0; i < RADAR_HAZARDS.length; i++) {
    const e = RADAR_HAZARDS[i];
    if (e.maxX < vx || e.minX > vx + WIN_W || e.maxY < vy || e.minY > vy + WIN_H) continue;
    const h = e.h;
    if (h.type === "ring") {
      c.beginPath();
      c.arc(h.x, h.y, 34, 0, Math.PI * 2);
      c.strokeStyle = "#0b0712";
      c.lineWidth = 28;
      c.stroke();
      c.strokeStyle = "#eac463";
      c.lineWidth = 14;
      c.stroke();
    } else if (h.type === "orb") {
      c.beginPath();
      c.arc(h.x, h.y, 28, 0, Math.PI * 2);
      c.fillStyle = "#c48be8";
      c.fill();
      c.strokeStyle = "#0b0712";
      c.lineWidth = 12;
      c.stroke();
    } else if (h.type === "saw") {
      const pos = hazardPos(h, g.time);
      const sr = Math.max(28, h.r ?? 28);
      if (h.x2 !== undefined || h.y2 !== undefined) {
        c.strokeStyle = "#9c4856";
        c.lineWidth = 14;
        c.setLineDash([28, 22]);
        c.beginPath();
        c.moveTo(h.x, h.y);
        c.lineTo(h.x2 ?? h.x, h.y2 ?? h.y);
        c.stroke();
        c.setLineDash([]);
      }
      c.beginPath();
      c.arc(pos.x, pos.y, sr, 0, Math.PI * 2);
      c.fillStyle = "#26131d";
      c.fill();
      c.strokeStyle = "#d84f60";
      c.lineWidth = 14;
      c.stroke();
      c.beginPath();
      c.arc(pos.x, pos.y, sr * 0.56, 0, Math.PI * 2);
      c.strokeStyle = "#d8cdb2";
      c.lineWidth = 10;
      c.setLineDash([16, 12]);
      c.stroke();
      c.setLineDash([]);
    } else if (h.type === "watchSnail") {
      const pos = hazardPos(h, g.time);
      c.beginPath();
      c.moveTo(pos.x, pos.y - 36);
      c.lineTo(pos.x + 30, pos.y);
      c.lineTo(pos.x, pos.y + 36);
      c.lineTo(pos.x - 30, pos.y);
      c.closePath();
      c.fillStyle = "#efe2c2";
      c.fill();
      c.strokeStyle = "#0b0712";
      c.lineWidth = 14;
      c.stroke();
    } else if (h.type === "spring") {
      const sy = h.y - 12;
      c.beginPath();
      c.moveTo(h.x - 36, sy + 16);
      c.lineTo(h.x, sy - 22);
      c.lineTo(h.x + 36, sy + 16);
      c.strokeStyle = "#0b0712";
      c.lineWidth = 30;
      c.stroke();
      c.strokeStyle = "#ecc664";
      c.lineWidth = 16;
      c.stroke();
    } else if (h.type === "updraft") {
      const uw = h.w ?? 140;
      c.fillStyle = "#6ec4cf2e";
      c.fillRect(h.x - uw / 2, h.y - h.h, uw, h.h);
      c.strokeStyle = "#6ec4cf55";
      c.lineWidth = 8;
      c.strokeRect(h.x - uw / 2, h.y - h.h, uw, h.h);
    } else if (h.type === "soar") {
      const sw = h.w ?? 140;
      c.fillStyle = "#e6c46e42";
      c.fillRect(h.x - sw / 2, h.y - h.h, sw, h.h);
      c.strokeStyle = "#e6c46e77";
      c.lineWidth = 8;
      c.strokeRect(h.x - sw / 2, h.y - h.h, sw, h.h);
    }
  }

  for (let i = 0; i < RADAR_ITEMS.length; i++) {
    const it = RADAR_ITEMS[i];
    if ((it.type !== "cell" && !g.activeItem(it)) || it.x < vx || it.x > vx + WIN_W || it.y < vy || it.y > vy + WIN_H) continue;
    const cx = it.x, cy = it.y - 26;
    c.fillStyle = itemColor(it);
    c.strokeStyle = "#0b0712";
    c.lineWidth = 14;
    if (it.type === "cell") {
      const r = g.cell === it.id ? 48 : 38;
      c.beginPath();
      c.moveTo(cx, cy - r);
      c.lineTo(cx + r, cy);
      c.lineTo(cx, cy + r);
      c.lineTo(cx - r, cy);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (it.type === "switch") {
      c.fillRect(cx - 32, cy - 32, 64, 64);
      c.strokeRect(cx - 32, cy - 32, 64, 64);
    } else {
      c.beginPath();
      c.arc(cx, cy, 34, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }

  if (hazardY !== null && hazardY <= vy + WIN_H) {
    const top = Math.max(vy, hazardY);
    c.fillStyle = risingAbyss ? "#9e2434d9" : "#6b238fd9";
    c.fillRect(vx, top, WIN_W, Math.max(0, vy + WIN_H - top));
    c.strokeStyle = risingAbyss ? "#ecc366" : "#d993eb";
    c.lineWidth = 20;
    c.beginPath();
    for (let j = 0; j < 16; j++) {
      const x0 = vx + (j * WIN_W) / 15;
      const y0 = top + (j % 2 ? -24 : 8);
      if (j === 0) c.moveTo(x0, y0);
      else c.lineTo(x0, y0);
    }
    c.stroke();
  }

  // Live player facing arrow
  const px = g.x, py = g.y - 30;
  c.setLineDash([36, 28]);
  c.beginPath();
  c.arc(px, py, 74, 0, Math.PI * 2);
  c.strokeStyle = "#0b0712";
  c.lineWidth = 20;
  c.stroke();
  c.strokeStyle = bc.stroke;
  c.lineWidth = 10;
  c.stroke();
  c.setLineDash([]);

  const dir = g.face >= 0 ? 1 : -1;
  c.beginPath();
  c.moveTo(px + dir * 58, py);
  c.lineTo(px - dir * 34, py - 40);
  c.lineTo(px - dir * 14, py);
  c.lineTo(px - dir * 34, py + 40);
  c.closePath();
  c.fillStyle = "#f0cc6e";
  c.fill();
  c.strokeStyle = "#0b0712";
  c.lineWidth = 14;
  c.stroke();
  c.restore();
}

/** The corner radar, drawn on a cached 180x120 canvas at most 5 Hz and only when what it shows changes. */
export const MiniMap = memo(function MiniMap({
  g,
  onOpenMap,
  tabKey = "TAB",
  tickRef,
}: {
  g: Run;
  onOpenMap?: () => void;
  tabKey?: string;
  tickRef?: MutableRefObject<((ms: number) => void) | null>;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floorRef = useRef<HTMLSpanElement>(null);
  const metaRef = useRef<HTMLElement>(null);
  const stateRef = useRef({ key: "", lastMs: -1e9, tabKey, alert: false, floor: "", meta: "", zone: "" });
  stateRef.current.tabKey = tabKey;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const c = el.getContext("2d");
    if (!c) return;
    const sync = (ms: number, force = false) => {
      const st = stateRef.current;
      if (!force && ms - st.lastMs < RADAR_MS) return;
      // The window may have moved to a sharper screen
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(RADAR_W * dpr), ch = Math.round(RADAR_H * dpr);
      if (el.width !== cw || el.height !== ch) (el.width = cw), (el.height = ch), (force = true);
      const key = miniMapKey(g);
      if (!force && key === st.key) return;
      st.key = key;
      st.lastMs = ms;
      drawMiniMap(c, g, cw, ch);
      const { risingAbyss, risingVenom } = risingHazard(g);
      const alert = risingAbyss || risingVenom;
      const floorText = alert ? "▲ ALERT" : g.zone.floor >= 8 ? "ALERT" : `L${floorNumber[g.zone.floor]}`;
      const metaText = `${g.depthMeters === 0 ? "0m" : `${g.depthMeters}m`} · ${st.tabKey.toUpperCase()}`;
      if (btnRef.current) {
        if (st.alert !== alert) {
          st.alert = alert;
          if (alert) btnRef.current.setAttribute("data-alert", "true");
          else btnRef.current.removeAttribute("data-alert");
        }
        if (st.zone !== g.zone.name) {
          st.zone = g.zone.name;
          btnRef.current.setAttribute(
            "aria-label",
            `Mini-map radar: ${g.zone.name}. Click or press M to open full chart, Tab to toggle.`,
          );
        }
      }
      if (floorRef.current && st.floor !== floorText) {
        st.floor = floorText;
        floorRef.current.textContent = floorText;
      }
      if (metaRef.current && st.meta !== metaText) {
        st.meta = metaText;
        metaRef.current.textContent = metaText;
      }
    };

    sync(performance.now(), true);
    if (tickRef) tickRef.current = (ms) => sync(ms, false);
    return () => {
      if (tickRef) tickRef.current = null;
    };
  }, [g, tabKey, tickRef]);

  const { risingAbyss, risingVenom } = risingHazard(g);
  return (
    <button
      ref={btnRef}
      type="button"
      className={s.miniMap}
      data-alert={risingAbyss || risingVenom || undefined}
      onClick={onOpenMap}
      aria-label={`Mini-map radar: ${g.zone.name}. Click or press M to open full chart, Tab to toggle.`}
      title="Open full chart (M) · Toggle radar (Tab)"
    >
      <canvas ref={canvasRef} width={RADAR_W} height={RADAR_H} aria-hidden="true" />
      <div className={s.miniMapBar}>
        <span ref={floorRef}>
          {risingAbyss || risingVenom ? "▲ ALERT" : g.zone.floor >= 8 ? "ALERT" : `L${floorNumber[g.zone.floor]}`}
        </span>
        <small ref={metaRef}>
          {g.depthMeters === 0 ? "0m" : `${g.depthMeters}m`} · {tabKey.toUpperCase()}
        </small>
      </div>
    </button>
  );
});
