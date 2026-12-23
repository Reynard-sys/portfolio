import type { HakiKind } from "@/components/portfolio/portfolioData";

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
  dizzyMs?: number;
  eyesMs?: number;
  jawMs?: number;
  cymbalMs?: number;
  peelMs?: number;
  jellyMs?: number;
  hakiMs?: number;
  hitCountBump?: boolean;
}

export interface RubberCardState {
  el: HTMLElement;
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
  dizzyUntil: number;
  eyesUntil: number;
  jawUntil: number;
  cymbalUntil: number;
  peelUntil: number;
  jellyUntil: number;
  hakiUntil: number;
  peelDir: number;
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
