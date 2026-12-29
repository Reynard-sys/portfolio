import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { V } from "./goingMerry";

/* ============================================================================
   LINES PLAN OF THE FOX SHIP
   Colours and the one hull surface every part of Captain Reynard's ship is
   fitted to. Bow is +X, y = 0 is the waterline, z is sideways.
   ============================================================================ */

export const PAINT = {
  crimson: 0xb8182c,
  crimsonDark: 0x7f1020,
  plum: 0x33222f,
  plumDark: 0x1d131d,
  gold: 0xf5b027,
  cream: 0xfff0d6,
  fur: 0xf0661c,
  sock: 0x2a1c26,
  teak: 0xb3713f,
  teakLight: 0xc78850,
  teakDark: 0x4a2719,
  mast: 0x6b3c26,
  rope: 0x5a3b2a,
  iron: 0x3b3540,
  ink: 0x1a1118,
} as const;

export const sides = [-1, 1] as const;
export const HALF_LENGTH = 4.4;
export const HALF_BEAM = 1.9;
/** Underside of the keel. */
export const KEEL_Y = -1.25;
export const MAST_X = 0.55;

/** Colour bands up the topsides, as fractions of the height from keel to cap rail. */
export const BAND = { plum: 0.5, gold: 0.575, crimson: 0.9, cap: 1 } as const;

/** Scales a segment count to what the device can hold. */
export function detail(n: number, min = 3): number {
  const tier = getDetailTier();
  return Math.max(min, Math.ceil(n * (tier === "high" ? 1 : tier === "medium" ? 0.7 : 0.5)));
}

/** Top of the cap rail at station `s`: -1 stern, 0 amidships, 1 bow. */
export function sheer(s: number): number {
  return 1.78 + (s > 0 ? 1.0 : 0.92) * Math.abs(s) ** 2.3;
}

/**
 * Point on the planking. `s` runs from -1 (stern) to 1 (bow), `f` from 0 (keel)
 * to 1 (top of the cap rail). `out` stands off the surface.
 * The two sides meet at s = -1 and s = 1, so the shell is closed all round.
 */
export function hullPoint(s: number, f: number, side: number, out = 0): THREE.Vector3 {
  const bilge = (1 - (1 - f) ** 2.5) ** 0.62;
  const end = Math.max(0, 1 - Math.abs(s) ** (s > 0 ? 2.5 : 3.4)) ** 0.5;
  const reach = HALF_LENGTH * THREE.MathUtils.lerp(0.68, 1, bilge ** 0.8);
  return V(
    s * reach + out * s ** 5,
    THREE.MathUtils.lerp(KEEL_Y, sheer(s), f),
    side * (HALF_BEAM * bilge * end + out * Math.sqrt(Math.max(0, 1 - s ** 6)))
  );
}

/** Station whose cap rail stands at `x`. */
export const stationAt = (x: number) => THREE.MathUtils.clamp(x / HALF_LENGTH, -1, 1);

/** Inside half-width of the deck at `x`, measured at the cap rail. */
export function deckHalfWidth(x: number): number {
  return Math.max(0, hullPoint(stationAt(x), 1, 1).z - 0.12);
}

/** The main deck is flat; the foredeck and quarterdeck are raised one step. */
export const DECK = { main: 1.42, fore: 1.95, aft: 1.95, foreX: 2.1, aftX: -1.55 } as const;

/** Height of the deck at `x`. */
export function deckY(x: number): number {
  return x > DECK.foreX ? DECK.fore : x < DECK.aftX ? DECK.aft : DECK.main;
}
