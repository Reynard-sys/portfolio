import { memo, type ReactNode } from "react";

/* Scenery behind a whole section. Decorative only, so it is hidden from
   assistive tech and ignores the pointer. Town and deck are 3D renders
   (scripts/render-scenes); the glade is painted (scripts/generate-glade.mjs) */

function Scene({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      style={{ contain: "layout style paint" }}
      className={`op-scene op-scene-${name} pointer-events-none absolute inset-0 -z-10 overflow-hidden`}
    >
      {children}
    </div>
  );
}

/** Sunlit clearing around the Road Poneglyphs, seen from behind the undergrowth. */
export const JungleGlade = memo(function JungleGlade() {
  return (
    <Scene name="glade">
      <div className="op-glade-fronds left-0" />
      <div className="op-glade-fronds right-0 -scale-x-100" />
    </Scene>
  );
});

/** Old town street where the bounty board stands. Windows light up at night. */
export const TownSquare = memo(function TownSquare() {
  return (
    <Scene name="town">
      <div className="op-scene-view" />
      <div className="op-scene-prop op-town-planter" />
      <div className="op-scene-prop op-town-sign" />
    </Scene>
  );
});

/** Ship's deck the treasure chest has been hauled onto. */
export const ShipDeck = memo(function ShipDeck() {
  return (
    <Scene name="deck">
      <div className="op-scene-view" />
      <div className="op-scene-prop op-deck-barrels left-0" />
      <div className="op-scene-prop op-deck-barrels right-0 -scale-x-100" />
    </Scene>
  );
});
