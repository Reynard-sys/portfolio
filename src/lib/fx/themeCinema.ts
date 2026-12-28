import type { ThemeMode } from "@/lib/theme";
import type { SiteCue } from "@/lib/siteAudio";
import { createKurouzu, rehearseKurouzu } from "./kurouzuCinema";
import { createDawn, rehearseDawn } from "./dawnCinema";
import { animateLayer, canSnapshot, nameVisiblePieces, type Piece } from "./pageSnapshot";

export interface CinemaLayers {
  host: HTMLElement;
  /** WebGL. Sits behind the page in the light cut, in front of it in the dark one. */
  stage: HTMLCanvasElement;
  /** Hand-drawn 2D layer over everything. */
  ink: HTMLCanvasElement;
  word: HTMLElement;
  letters: HTMLElement[];
  moon: HTMLElement | null;
  nika: HTMLElement | null;
}

export interface Cinema {
  /** When the drawing takes hold of the page and its snapshot starts to move. */
  grabAt: number;
  /** While the page is hidden or a drawing is held: React re-renders here, unseen. */
  stateAt: number;
  /** Without snapshots, when the drawing covers the page and the theme can flip unseen. */
  commitAt: number;
  end: number;
  /** Whether cards are cut out of the outgoing page (true) or the incoming one. */
  namesOld: boolean;
  backdrop: string;
  resize: (w: number, h: number) => void;
  onSnapshot: (pieces: Piece[]) => void;
  frame: (t: number, dt: number, snapped: boolean) => void;
  destroy: () => void;
}

export interface CinemaHooks {
  cue?: SiteCue;
  applyDom: () => void;
  commitState: () => void;
  done: () => void;
}

/** Builds each cinematic's shaders once, off screen, so the first real run starts at once. */
export function rehearse(target: ThemeMode) {
  if (target === "blackbeard") rehearseKurouzu();
  else rehearseDawn();
}

export function playThemeCinema(target: ThemeMode, layers: CinemaLayers, hooks: CinemaHooks): () => void {
  const cinema = target === "blackbeard" ? createKurouzu(layers) : createDawn(layers);
  let flipped = false;
  let stated = false;
  let over = false;
  const flip = () => {
    if (flipped) return;
    flipped = true;
    hooks.applyDom();
  };
  const state = () => {
    if (stated) return;
    stated = true;
    hooks.commitState();
  };

  const root = document.documentElement;
  let transition: ViewTransition | null = null;
  let cut: ReturnType<typeof nameVisiblePieces> | null = null;
  let raf = 0;

  const cleanUp = () => {
    if (cinema && clock < cinema.end) hooks.cue?.cancel();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pointerdown", onSkip);
    cut?.release();
    // React may unmount the overlay a frame later. Never paint a lost WebGL
    // context (or a skipped cut's last drawing) over the finished page.
    layers.stage.style.display = "none";
    layers.host.style.display = "none";
    cinema?.destroy();
    delete root.dataset.themeCinema;
    root.style.removeProperty("--cinema-backdrop");
    transition?.skipTransition();
  };
  const finish = () => {
    if (over) return;
    over = true;
    flip();
    state();
    cleanUp();
    hooks.done();
  };

  let clock = 0;
  let last = 0;
  let mode: "live" | "held" | "snapped" = "live";
  let zero = 0;

  function onResize() {
    // A snapshot is the size it was taken at; a turned phone gets the finished page instead.
    if (mode === "snapped" || mode === "held") finish();
    else cinema?.resize(window.innerWidth, window.innerHeight);
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") skip();
  }
  function skip() {
    hooks.cue?.cancel();
    finish();
  }
  function onSkip() {
    if (clock > 420) skip();
  }
  // No WebGL: the new page opens through a hard-edged circle instead.
  function iris() {
    if (!canSnapshot()) return finish();
    root.dataset.themeCinema = target;
    mode = "held";
    clock = 1000;
    transition = document.startViewTransition(flip);
    transition.finished.catch(() => {});
    transition.ready.then(() => {
      if (over) return;
      const reach = Math.hypot(window.innerWidth, window.innerHeight) / 2;
      const open = animateLayer(
        "new(root)",
        { clipPath: ["circle(0px at 50% 50%)", `circle(${Math.ceil(reach) + 4}px at 50% 50%)`] },
        { duration: 620, easing: "cubic-bezier(0.7, 0, 0.2, 1)" }
      );
      open.finished.then(finish, finish);
    }, finish);
  }
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", onSkip);

  if (!cinema) {
    hooks.cue?.play();
    iris();
    return () => {
      over = true;
      cleanUp();
    };
  }
  const show = cinema;

  // Start once the page snapshot is ready. The suction and cartoon foley
  // follow the full cut, including the opening movement of the cards.
  function begin() {
    last = zero = performance.now();
    hooks.cue?.play();
    raf = requestAnimationFrame(frame);
  }

  /**
   * The page is photographed and the theme flips on the click itself, before anything
   * has moved. That work stops the screen for a moment, and only a still page can hide it.
   */
  const snapshot = () => {
    mode = "held";
    root.dataset.themeCinema = target;
    root.style.setProperty("--cinema-backdrop", show.backdrop);
    if (show.namesOld) cut = nameVisiblePieces("piece");
    transition = document.startViewTransition(() => {
      if (over) return;
      if (show.namesOld) cut?.release();
      flip();
      if (!show.namesOld) cut = nameVisiblePieces("piece");
    });
    transition.finished.catch(() => {});
    transition.ready.then(
      () => {
        if (over) return;
        show.onSnapshot(cut?.pieces ?? []);
        // The cuts are timed from the grab, and the photograph lies still until then.
        for (const { effect } of document.getAnimations()) {
          if (!(effect instanceof KeyframeEffect) || !effect.pseudoElement?.startsWith("::view-transition")) continue;
          effect.updateTiming({ delay: (effect.getTiming().delay ?? 0) + show.grabAt });
        }
        mode = "snapped";
        begin();
      },
      () => {
        // The browser declined the snapshot; carry on over the live page.
        cut?.release();
        cut = null;
        transition = null;
        delete root.dataset.themeCinema;
        if (over) return;
        mode = "live";
        begin();
      }
    );
  };

  function frame(now: number) {
    if (over) return;
    const real = Math.max(0, now - last);
    last = now;
    if (mode === "snapped") {
      // Follow the wall clock so the drawing stays locked to the compositor's animations.
      const next = Math.max(0, now - zero);
      show.frame(next, Math.min(next - clock, 60), next >= show.grabAt);
      clock = next;
      if (clock >= show.stateAt) state();
    } else {
      const dt = document.hidden ? 0 : real;
      clock += dt;
      if (clock >= show.commitAt) {
        if (flipped) state();
        flip();
      }
      show.frame(clock, Math.min(dt, 40), false);
    }
    if (clock >= show.end) finish();
    else raf = requestAnimationFrame(frame);
  }
  if (canSnapshot()) {
    show.frame(0, 0, false);
    snapshot();
  } else begin();

  return () => {
    if (over) return;
    over = true;
    cleanUp();
  };
}
