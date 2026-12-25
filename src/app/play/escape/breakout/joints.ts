/**
 * Where the parts of a bent body are on screen this frame. The drawing code writes them down, and whatever
 * leaves that body (venom, breath, a thrown stone) starts from there instead of from a fixed point in the air.
 */
export type Part = "jaw" | "hand" | "grip" | "back" | "chest" | "crown";
export type Spot = [number, number];
const known = new WeakMap<object, Partial<Record<Part, Spot>>>();

/** World positions of a body's parts, from puppet space (feet at the origin, facing right). */
export function noteJoints(body: object, x: number, y: number, face: number, at: Partial<Record<Part, Spot>>) {
  let o = known.get(body);
  if (!o) known.set(body, (o = {}));
  for (const k in at) {
    const p = at[k as Part]!;
    const to = (o[k as Part] ??= [0, 0]);
    to[0] = x + face * p[0];
    to[1] = y + p[1];
  }
}
export const jointOf = (body: object | undefined, part: Part): Spot | undefined => (body ? known.get(body)?.[part] : undefined);
