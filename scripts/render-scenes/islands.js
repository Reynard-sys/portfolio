// Every island the Straw Hats have set foot on, ready for the Voyage Sea Chart.
// Each entry is [build, seed, height] and gives a day, night and surf picture.
import { picture, surf } from "./isle-kit.js";
import { EAST_BLUE } from "./isles-east-blue.js";
import { FIRST_VOYAGE } from "./isles-first-voyage.js";
import { NEW_WORLD } from "./isles-new-world.js";
import { PARADISE } from "./isles-paradise.js";
import { TRAINING } from "./isles-training.js";

const PORTS = { ...FIRST_VOYAGE, ...EAST_BLUE, ...PARADISE, ...NEW_WORLD, ...TRAINING };
/** Islands the Log Pose points at, also drawn from sea level. */
const LOG_POSE = ["logue", "skypiea", "twincape", "alabasta", "sabaody"];

export const ISLES = Object.fromEntries(
  Object.entries(PORTS).flatMap(([name, [build, seed, h]]) => [
    [`isle-${name}`, picture(build, seed, false)],
    [`isle-${name}-night`, picture(build, seed, true)],
    [`isle-${name}-surf`, surf(h)],
    ...(LOG_POSE.includes(name)
      ? [[`sea-${name}`, picture(build, seed, false, true)], [`sea-${name}-night`, picture(build, seed, true, true)]]
      : []),
  ])
);
