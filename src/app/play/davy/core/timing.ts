import { Stage, gold, ink, lettering, paper, poly, red, sat, shape } from "./stage";

type TimingWindow = { good: number; perfect: number };
export type TimingBar = {
  marker: number;
  target: number;
  good: number;
  perfect: number;
  prompt?: "Hold" | "Release" | "Wait" | "Pull" | "Hit";
};

/** Project the simulation's signed timing error onto one left-to-right pass.
 * Keep room beyond the target so late hits stay on the same pass as early ones. */
export function sweep(off: number, lead: number, tail: number, window: TimingWindow): TimingBar {
  const span = lead + tail;
  return {
    marker: sat((lead + off) / span),
    target: lead / span,
    good: window.good / span,
    perfect: window.perfect / span,
  };
}

/** Whole phases are beats. A fixed amount of time after each beat stays visible,
 * so the zone shifts left and widens as the player picks up speed. */
export function beatBar(phase: number, period: number, used: number, tail: number, window: TimingWindow) {
  const beat = Math.max(1, Math.ceil(phase - tail / period));
  const bar = sweep((phase - beat) * period, beat === 1 ? period : period - tail, tail, window);
  if (used >= beat) bar.prompt = "Hit";
  return bar;
}

export function timingHeight(stage: Stage) {
  const h = stage.h - stage.inset.bottom;
  return h < 400 ? 30 : Math.min(86, Math.max(44, h * 0.09));
}

/** Screen space keeps the marker steady through camera pans and impacts. */
export function drawTimingBar(stage: Stage, bar: TimingBar) {
  const { pen: c, w, h, inset, names } = stage;
  const { left: start, right: end } = stage.bottomControls;
  const space = w - start - end - 20;
  const scale = h - inset.bottom < 400 || space < 280 ? 0.78 : 1;
  const width = Math.min(472, space / scale);
  if (width < 100) return;
  const x = Math.max(start + 10, Math.min((w - width * scale) / 2, w - end - 10 - width * scale));
  const y = h - inset.bottom - timingHeight(stage);
  const key = names.a === "J" ? "Click / J" : names.a === "Red" ? "Tap" : "A";
  const left = width < 210 ? 12 : 90, track = width - left - 12;
  const target = left + bar.target * track, marker = left + bar.marker * track;
  const ready = !bar.prompt || bar.prompt === "Release";
  const hot = ready && Math.abs(bar.marker - bar.target) <= bar.good;
  const label = bar.prompt === "Release" && !hot ? "Hold" : bar.prompt ?? key;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  shape(c, ink, 4, () => c.roundRect(0, -21, width, 44, 12));
  if (left === 90) {
    const lit = hot || bar.prompt === "Hit";
    const button = ready || bar.prompt === "Pull" ? red : "#474e71";
    shape(c, lit ? gold : button, 0, () => c.roundRect(5, -16, 73, 34, 8));
    lettering(c, label, 42, 1, 14, lit ? ink : paper, { rim: 0, bold: false });
  }

  shape(c, "#40496b", 2, () => c.roundRect(left - 4, -14, track + 8, 30, 6), paper);
  c.fillStyle = "#828cad";
  for (let i = 1; i < 20; i++) {
    const tick = i % 5 ? 5 : 10;
    c.fillRect(left + track * i / 20 - 1, 14 - tick, 2, tick);
  }
  const good = bar.good * track, perfect = bar.perfect * track;
  const showZone = ready || bar.prompt === "Hold";
  shape(c, showZone ? "#ffac28" : "#8890a8", 2, () => c.rect(target - good, -14, good * 2, 30));
  c.fillStyle = showZone ? gold : "#b9c0d0";
  c.fillRect(target - perfect, -13, perfect * 2, 28);
  shape(c, ink, 0, () => poly(c, [[target, -7], [target + 5, 1], [target, 9], [target - 5, 1]]));

  shape(c, paper, 3, () => c.roundRect(marker - 3, -17, 6, 36, 3));
  shape(c, hot ? gold : paper, 3, () => poly(c, [[marker - 10, -31], [marker + 10, -31], [marker, -17]]));
  c.restore();
}
