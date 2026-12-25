/** Which ways a thumb is leaning, from the middle of the pad. Two at once on the diagonals. */
export function leaning(dx: number, dy: number) {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (Math.hypot(x, y) < 0.2) return [];
  const out: ("left" | "right" | "up" | "down")[] = [];
  if (x > y * 0.45) out.push(dx < 0 ? "left" : "right");
  if (y > x * 0.6) out.push(dy < 0 ? "up" : "down");
  return out;
}
