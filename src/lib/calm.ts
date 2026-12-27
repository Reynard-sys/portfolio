"use client";

/**
 * Turn-taking for heavy one-off work, such as building a 3D stage. Each caller gets
 * its own slot, and slots open only while the page is not being scrolled and no
 * full-screen cinematic is playing, so set-up cost never lands in a moving frame.
 */

const STILL_MS = 130;
const GAP_MS = 90;

const waiting: (() => void)[] = [];
let timer = 0;
let movedAt = 0;
let listening = false;

const moved = () => {
  movedAt = performance.now();
};

function busy() {
  const root = document.documentElement.dataset;
  return (
    performance.now() - movedAt < STILL_MS ||
    (root.introOpaque === "true" && root.introPerf === "true") ||
    root.themeCinema !== undefined ||
    document.hidden
  );
}

function pump() {
  timer = 0;
  if (!busy()) waiting.shift()?.();
  if (waiting.length) timer = window.setTimeout(pump, GAP_MS);
}

/** Resolves when it is this caller's turn. */
export function calm(): Promise<void> {
  if (!listening) {
    listening = true;
    for (const type of ["scroll", "wheel", "touchmove"] as const)
      window.addEventListener(type, moved, { passive: true, capture: true });
  }
  return new Promise((resolve) => {
    waiting.push(resolve);
    if (!timer) timer = window.setTimeout(pump, 30);
  });
}

/** True when the visitor asked for less data, so nothing should be fetched ahead of need. */
export const saveData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Runs once the page has loaded and has nothing better to do. Returns a cancel. */
export function whenIdle(job: () => void, afterMs = 1200): () => void {
  let handle = 0;
  const ask = window.requestIdleCallback;
  const start = window.setTimeout(() => {
    if (!ask) job();
    else handle = ask(job, { timeout: 4000 });
  }, afterMs);
  return () => {
    window.clearTimeout(start);
    if (handle) window.cancelIdleCallback(handle);
  };
}

/** How far ahead of the reader a stage may be built: further when there is memory to spare. */
export const stageMargin = (low: boolean) => (low ? "360px 0px" : "760px 0px");
