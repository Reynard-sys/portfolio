// Seconds from input. The contact drawing and its gameplay event share one beat.
export const ACTION_TIMING = {
  starGun: { contact: 0.16, duration: 0.49 },
  clawline: { contact: 0.11, reel: 0.18, duration: 0.55 },
  conquerorBlast: { contact: 0.11, duration: 0.72 },
  groundPeel: { contact: 0.18, slam: 0.42, duration: 0.84 },
  cymbal: { contact: 0.24, duration: 0.62 },
} as const;
