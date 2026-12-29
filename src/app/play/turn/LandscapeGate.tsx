"use client";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { onTurn, upright } from "./turn";
import s from "./gate.module.css";

type Turn = {
  /** The device has just been laid sideways: play the way out, then the game is there. */
  leaving: boolean;
  /** What to do when the picture stays upright. Empty until it is likely to be needed. */
  help: string;
};
const Context = createContext<Turn>({ leaving: false, help: "" });
export const useTurn = () => useContext(Context);

/** Every way out has to finish inside this. */
const LEAVE_MS = 700;
const HELP_MS = 6000;

const mouse = () => !matchMedia("(pointer: coarse)").matches;

function advice() {
  if (mouse()) return "On a computer? Make this window wider than it is tall.";
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return apple
    ? "Screen not turning? Open Control Center and turn off the rotation lock."
    : "Screen not turning? Swipe down from the top and turn on Auto-rotate.";
}

/** Keeps a game out of reach while a phone is upright. The scene is the game's own picture of turning it. */
export function LandscapeGate({ scene, children }: { scene: ReactNode; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [help, setHelp] = useState("");

  useLayoutEffect(() => {
    const gate = dialog.current!;
    const content = game.current!;
    let exit = 0,
      hint = 0;
    const raise = () => {
      // A dialog the game opened later would sit on top and leave the gate dead.
      if (gate.open) gate.close();
      gate.showModal();
      // The message is read out first, and no button looks chosen.
      gate.focus({ preventScroll: true });
    };
    // showModal sets open on a connected dialog. The gate is outside this subtree.
    const watch = new MutationObserver((changes) => {
      if (changes.some(({ target }) => target instanceof HTMLDialogElement && target.open)) raise();
    });
    const face = (up: boolean) => {
      clearTimeout(exit);
      clearTimeout(hint);
      if (up) {
        setLeaving(false);
        watch.observe(content, { subtree: true, attributeFilter: ["open"] });
        raise();
        hint = window.setTimeout(() => setHelp(advice()), mouse() ? 0 : HELP_MS);
      } else {
        watch.disconnect();
        setHelp("");
        if (!gate.open) return;
        setLeaving(true);
        exit = window.setTimeout(() => {
          if (upright()) return;
          gate.close();
          setLeaving(false);
          // A menu mounted behind the gate couldn't focus its default button.
          const panel = content.querySelector('dialog[open], [role="dialog"]:not([inert])');
          if (panel && !panel.contains(document.activeElement)) {
            const target = panel.querySelector<HTMLElement>("[data-main], [data-first]") ??
              panel.querySelector<HTMLElement>("button:not(:disabled)");
            target?.focus({ preventScroll: true });
          }
        }, LEAVE_MS);
      }
    };
    // Keys must not reach the game, but a key let go still counts as let go.
    const keys = (e: KeyboardEvent) => {
      if (gate.open || upright()) {
        if (e.key === "Escape") e.preventDefault();
        e.stopPropagation();
      }
    };
    const stay = (e: Event) => e.preventDefault();
    const closed = () => upright() && !gate.open && raise();
    window.addEventListener("keydown", keys, true);
    gate.addEventListener("cancel", stay);
    gate.addEventListener("close", closed);
    if (upright()) face(true);
    const stop = onTurn(face);
    return () => {
      stop();
      watch.disconnect();
      clearTimeout(exit);
      clearTimeout(hint);
      window.removeEventListener("keydown", keys, true);
      gate.removeEventListener("cancel", stay);
      gate.removeEventListener("close", closed);
      if (gate.open) gate.close();
    };
  }, []);

  return (
    <Context.Provider value={{ leaving, help }}>
      <div ref={game} className={s.game}>{children}</div>
      <dialog ref={dialog} className={s.gate} closedby="none" data-leaving={leaving} aria-labelledby="turn-title" aria-describedby="turn-why" tabIndex={-1}>
        {scene}
      </dialog>
    </Context.Provider>
  );
}
