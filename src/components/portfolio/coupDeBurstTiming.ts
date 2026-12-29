/** Beats of Coup de Burst, shared by the 3D scene, its sound and the clock that runs them. */
export const BEAT = {
  /** Two little toots of warning, then the big one. Seconds from the start. */
  warnings: [0.14, 0.38],
  ignite: 0.72,
  /** Clouds start to close in, and hold the whole screen. */
  mist: 1.26,
  cover: 1.7,
  /** The landing: its length in seconds, and when the keel meets the water as a share of it. */
  land: 1.7,
  hit: 0.42,
  /** Shares of the landing at which she brakes with a toot. */
  brakes: [0.13, 0.27],
} as const;

/** Where the ship comes down on the page, in CSS pixels. */
export interface Landfall {
  x: number;
  y: number;
  /** Height of the ship's picture there, and the way she points. */
  height: number;
  heading: number;
}
