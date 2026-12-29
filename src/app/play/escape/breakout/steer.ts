/** Which ways a thumb is leaning, from the middle of the pad. Two at once on the diagonals. */
export function leaning(dx: number, dy: number) {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (Math.hypot(x, y) < 0.2) return [];
  const out: ("left" | "right" | "up" | "down")[] = [];
  if (x > y * 0.45) out.push(dx < 0 ? "left" : "right");
  // A shallow thumb drift while running should not disable a spring or wind
  // up a soar. Keep deliberate diagonals available for a travelling pogo.
  if (y > x * 0.8) out.push(dy < 0 ? "up" : "down");
  return out;
}
