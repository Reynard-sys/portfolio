"use client";

import { useDominion, type DominionWave } from "./useDominion";

export function DominionOverlay({
  enabled,
  wave,
}: {
  enabled: boolean;
  wave: DominionWave | null;
}) {
  const { fieldRef, trailRef } = useDominion(enabled, wave);

  if (!enabled) return null;

  return (
    <>
      <canvas ref={fieldRef} aria-hidden="true" className="dominion-field" />
      <canvas ref={trailRef} aria-hidden="true" className="dominion-trail" />
    </>
  );
}
