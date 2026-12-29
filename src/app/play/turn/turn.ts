/** A phone or tablet held upright, or a window as narrow as one. gate.module.css repeats this query; keep the two the same. */
export const UPRIGHT = "(orientation: portrait) and (pointer: coarse), (orientation: portrait) and (max-width: 700px)";

let query: MediaQueryList | undefined;
const media = () => (query ??= typeof matchMedia === "function" ? matchMedia(UPRIGHT) : undefined);

/** True while the rotate screen covers the game, so nothing behind it may move or make a sound. */
export const upright = () => media()?.matches ?? false;

/** Calls back whenever the device is stood up or laid sideways. Returns the way to stop listening. */
export function onTurn(call: (up: boolean) => void) {
  const m = media();
  if (!m) return () => {};
  const view = typeof window === "undefined" ? undefined : window;
  let up = m.matches;
  // Resize can precede change. A cached page can also return at a different size.
  const check = () => {
    if (up === m.matches) return;
    up = m.matches;
    call(up);
  };
  m.addEventListener("change", check);
  view?.addEventListener("resize", check);
  view?.addEventListener("pageshow", check);
  return () => {
    m.removeEventListener("change", check);
    view?.removeEventListener("resize", check);
    view?.removeEventListener("pageshow", check);
  };
}

/** Count only time spent in landscape, including across repeated turns. */
export function afterLandscapeTime(ms: number, done: () => void) {
  let since = 0, timer = 0;
  const turn = (up: boolean) => {
    if (up) {
      clearTimeout(timer);
      if (timer) ms -= performance.now() - since;
      timer = 0;
    } else {
      since = performance.now();
      timer = window.setTimeout(() => {
        if (upright()) return;
        stop();
        done();
      }, ms);
    }
  };
  const stop = onTurn(turn);
  turn(upright());
  return () => { stop(); clearTimeout(timer); };
}
