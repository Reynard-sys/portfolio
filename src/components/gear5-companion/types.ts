import type { HakiKind } from "@/components/portfolio/portfolioData";
import type { RubberWarp } from "./rubberWarp";

export type PlatformKind =
  | "hero"
  | "project"
  | "poneglyph"
  | "wanted"
  | "portrait"
  | "arcade"
  | "divider"
  | "footer"
  | "generic";

export interface DomPlatform {
  id: number;
  el: HTMLElement;
  kind: PlatformKind;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  climbableLeft: boolean;
  climbableRight: boolean;
}

export interface RubberBonkOptions {
  sx?: number;
  sy?: number;
  tx?: number;
  ty?: number;
  rot?: number;
  jellyMs?: number;
  hakiMs?: number;
  hitCountBump?: boolean;
}

export interface RubberCardState {
  el: HTMLElement;
  /** The card's bendable copy, while it is bent. */
  warp: RubberWarp | null;
  kind: PlatformKind;
  sx: number;
  vsx: number;
  sy: number;
  vsy: number;
  tx: number;
  vtx: number;
  ty: number;
  vty: number;
  rot: number;
  vrot: number;
  active: boolean;
  looseTilt: number;
  jellyUntil: number;
  hakiUntil: number;
}

export type LuffyPose =
  | "idle"
  | "walk"
  | "run"
  | "wheelRun"
  | "jump"
  | "doubleJump"
  | "fall"
  | "landSquash"
  | "balloon"
  | "wallCling"
  | "wallClimb"
  | "wallSlide"
  | "mantle"
  | "starGun"
  | "clawline"
  | "conquerorBlast"
  | "groundPeel"
  | "cymbal";

export type CompanionActionName =
  | "starGun"
  | "clawline"
  | "conquerorBlast"
  | "groundPeel"
  | "cymbal";

export interface Gear5CompanionProps {
  enabled: boolean;
  isDark: boolean;
  activeHaki: HakiKind | null;
  onToggleEnabled: () => void;
}
