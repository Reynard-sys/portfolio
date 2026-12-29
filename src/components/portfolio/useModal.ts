import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

/** How a dialog's content comes from the thing on the page it was opened from. */
interface Flight {
  paper: RefObject<HTMLElement | null>;
  /** What it lifts from. It leaves the page while the dialog is open, unless `stays`. */
  from?: Element | null;
  stays?: boolean;
  /** The part of the paper that matches `from`; the whole paper when left out. */
  match?: string;
  /** Extra first and last frames, such as an opening clip. */
  first?: Keyframe;
  last?: Keyframe;
  /** A frame on the way, for the weight of the thing. */
  swing?: string;
  /** Played when `from` is missing or off screen. */
  otherwise?: Keyframe[];
  duration?: number;
}

const LIFT = "cubic-bezier(0.2, 0.85, 0.25, 1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let locks = 0;
let free = "";
/**
 * Holds the page still. Shared by every dialog, since they stack and can leave in any
 * order: the page scrolls again once the last one lets go.
 */
export function lockScroll() {
  const { style } = document.documentElement;
  if (!locks++) {
    free = style.overflow;
    style.overflow = "hidden";
  }
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (!--locks) style.overflow = free;
  };
}

/** Transform that lays the paper over the thing it came from, or null when that cannot be seen. */
function laidOver({ paper, from, match }: Flight) {
  const el = paper.current;
  if (!el || !from?.isConnected) return null;
  const to = from.getBoundingClientRect();
  if (!to.width || to.bottom < 0 || to.top > innerHeight || to.right < 0 || to.left > innerWidth) return null;
  const box = el.getBoundingClientRect();
  const part = (match && el.querySelector(match)?.getBoundingClientRect()) || box;
  // Scrolled away inside the paper, so there is nothing to match up
  if (part.top < box.top - 60) return null;
  const scale = to.width / part.width;
  const x = to.left - box.left - (part.left - box.left) * scale;
  const y = to.top - box.top - (part.top - box.top) * scale;
  return `translate(${x}px, ${y}px) scale(${scale})`;
}

/**
 * Native modal dialog that opens on mount, holds the page still behind it and
 * plays its closing animation (`[data-closing]` in CSS) before it goes.
 * With a flight, its content lifts off the page and is put back afterwards.
 */
export function useModal(onClosed: () => void, flight?: Flight) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const done = useRef(onClosed);
  done.current = onClosed;
  const flying = useRef(flight);
  flying.current = flight;
  const closing = useRef(false);
  const finished = useRef(false);
  const lifting = useRef<Animation | null>(null);
  const timers = useRef<number[]>([]);
  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (finished.current) return;
    finished.current = true;
    done.current();
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const unlock = lockScroll();
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();

    const f = flying.current;
    let lift: Animation | undefined;
    if (f?.paper.current && !still()) {
      const over = laidOver(f);
      if (over) {
        lift = f.paper.current.animate(
          [
            { transformOrigin: "0 0", transform: over, ...f.first },
            ...(f.swing ? [{ offset: 0.62, transformOrigin: "0 0", transform: f.swing }] : []),
            { transformOrigin: "0 0", transform: "none", ...f.last },
          ],
          { duration: f.duration ?? 460, easing: LIFT }
        );
        if (!f.stays) f.from?.setAttribute("data-taken", "");
      } else if (f.otherwise) {
        lift = f.paper.current.animate(f.otherwise, { duration: f.duration ?? 460, easing: LIFT });
      }
    }
    lifting.current = lift ?? null;
    return () => {
      unlock();
      timers.current.forEach(clearTimeout);
      timers.current = [];
      lift?.cancel();
      // Back on the page first, so focus can return to a button inside it
      f?.from?.removeAttribute("data-taken");
      dialog.close();
      // A dialog the browser closed itself tried to return focus while its opener was still away
      if (document.activeElement === document.body && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (closing.current) return;
    closing.current = true;
    if (!dialog) return finish();
    const f = flying.current;
    const lift = lifting.current;
    // Closed while still lifting off: it turns round from where it is
    const midway = lift?.playState === "running";
    const over = f && !still() && !midway ? laidOver(f) : null;
    dialog.dataset.closing = over || midway ? "home" : "";
    const running = dialog.getAnimations().map((a) => a.finished);
    if (midway && lift) {
      lift.effect?.updateTiming({ fill: "both" });
      lift.updatePlaybackRate(-1.6);
      running.push(lift.finished);
    }
    if (f?.paper.current && over) {
      const land = f.paper.current.animate(
        [
          { transformOrigin: "0 0", transform: "none", opacity: 1, ...f.last },
          { offset: 0.7, opacity: 1 },
          { transformOrigin: "0 0", transform: over, opacity: 0, ...f.first },
        ],
        { duration: 300, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }
      );
      timers.current.push(window.setTimeout(() => f.from?.removeAttribute("data-taken"), 190));
      running.push(land.finished);
    }
    // Never held up by an animation that is not being drawn
    const enough = new Promise((resolve) => timers.current.push(window.setTimeout(resolve, 450)));
    void Promise.race([Promise.allSettled(running), enough]).then(finish);
  }, [finish]);

  return {
    dialogRef,
    close,
    dialogProps: {
      onCancel: (e: React.SyntheticEvent) => {
        e.preventDefault();
        close();
      },
      onClose: (e: React.SyntheticEvent<HTMLDialogElement>) => {
        // Some browsers close it whatever onCancel says, e.g. on Android back
        if (!e.currentTarget.open) finish();
      },
      onClick: (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) close();
      },
    },
  };
}
