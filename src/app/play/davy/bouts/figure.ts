import type { CelName } from "../core/cast";
import { cels } from "../core/cels";
import { castNames } from "../core/cast";

/** The first of these drawings this pirate actually has. Travel cels arrived later than fighting ones. */
export function posed(id: number, ...names: CelName[]): CelName {
  const have = cels[castNames[id]]?.frames;
  return names.find((n) => have?.[n]) ?? "idle0";
}
