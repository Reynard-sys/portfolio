"use client";

import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { calm, whenIdle } from "@/lib/calm";
import { getDetailTier } from "@/lib/perfProfile";
import { playWaves } from "@/lib/sailAudio";
import { whenStagesReady } from "@/lib/stages";
import s from "./SeaCrossing.module.css";
import type { SitePage } from "./siteNav";
import type { VoyageHandle } from "./voyageScene";

/** Long enough to pull back to the deck and ride over two waves. */
const SAIL_MS = 2700;
/** Where the scene cannot run there is a painted crossing, which has less to show. */
const PAINTED_MS = 1100;
const LAND_MS = 720;
/** Never leave anyone at sea if a page is slow to answer. */
const LOST_MS = 7000;

/** Set while the scene has a picture to show. */
let deckReady = false;
let build: (() => void) | undefined;
/** Gets the ship ready ahead of a likely voyage. Phones build her only when the Log Pose asks. */
export const prepareVoyage = () => build?.();

export interface Crossing {
  page: SitePage;
  /** The page, or one section of it. */
  to: string;
  phase: "sail" | "land";
}

export function useCrossing(pathname: string, soundOn: boolean) {
  const router = useRouter();
  const [crossing, setCrossing] = useState<Crossing | null>(null);
  const sound = useRef(soundOn);
  sound.current = soundOn;
  const began = useRef(0);
  const hush = useRef<(() => void) | undefined>(undefined);
  const [hurried, setHurried] = useState(false);

  const setSail = useCallback(
    (page: SitePage, to = page.href) => {
      began.current = performance.now();
      setHurried(false);
      if (sound.current) hush.current = playWaves();
      setCrossing({ page, to, phase: "sail" });
    },
    []
  );
  const hurry = useCallback(() => setHurried(true), []);

  const phase = crossing?.phase;
  const to = crossing?.to;
  const arrived = pathname === crossing?.page.href;

  // The page changes once the sea has covered it
  useEffect(() => {
    if (phase !== "sail" || !to) return;
    const timer = setTimeout(() => router.push(to), 260);
    return () => clearTimeout(timer);
  }, [phase, to, router]);

  useEffect(() => {
    if (!phase) return;
    let live = true;
    if (phase === "land") {
      hush.current?.();
      const timer = setTimeout(() => setCrossing(null), LAND_MS);
      return () => clearTimeout(timer);
    }
    const least = deckReady || getDetailTier() !== "low" ? SAIL_MS : PAINTED_MS;
    const left = (ms: number) => Math.max(0, ms - (performance.now() - began.current));
    const land = () => live && setCrossing((now) => now && { ...now, phase: "land" });
    const lost = setTimeout(land, left(LOST_MS));
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Sails on until the island's own scenes have drawn, so nobody lands on a half-built page
    if (arrived)
      void whenStagesReady(left(LOST_MS)).then(() => {
        if (live) timer = setTimeout(land, hurried ? 0 : left(least));
      });
    return () => {
      live = false;
      clearTimeout(lost);
      clearTimeout(timer);
    };
  }, [phase, arrived, hurried]);

  return { crossing, setSail, hurry };
}

/**
 * The way between pages: a zoom toward the island, then first person on the Going Merry,
 * riding the swell toward it from behind her figurehead. The scene is built once, while the first page
 * is idle, and kept for every voyage after.
 */
export const SeaCrossing = React.memo(function SeaCrossing({
  crossing,
  isDark,
  onHurry,
}: {
  crossing: Crossing | null;
  isDark: boolean;
  onHurry: () => void;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const scene = useRef<VoyageHandle | null>(null);
  const mounting = useRef(false);
  const dark = useRef(isDark);
  dark.current = isDark;
  const [live, setLive] = useState(false);
  const page = crossing?.page;
  const phase = crossing?.phase;
  const island = useRef<string | undefined>(undefined);
  island.current = page?.island;

  const mount = useCallback(async (now: boolean) => {
    if (mounting.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    mounting.current = true;
    try {
      const { mountVoyage } = await import("./voyageScene");
      if (!now) await calm();
      if (!host.current || !mounting.current) return;
      scene.current = mountVoyage(host.current, {
        isDark: () => dark.current,
        onReady: () => {
          deckReady = true;
          setLive(true);
        },
        onLost: () => {
          deckReady = false;
          setLive(false);
        },
      });
      if (island.current) scene.current?.depart(island.current);
    } catch {
      // The painted crossing underneath is complete on its own
    }
  }, []);

  useEffect(() => {
    let cancel: (() => void) | undefined;
    let alive = true;
    build = () => void mount(false);
    void whenStagesReady(20_000, 900).then(() => {
      if (alive && getDetailTier() !== "low") cancel = whenIdle(() => void mount(false), 600);
    });
    return () => {
      alive = false;
      cancel?.();
      build = undefined;
      deckReady = false;
      mounting.current = false;
      scene.current?.dispose();
      scene.current = null;
      setLive(false);
    };
  }, [mount]);

  const goal = page?.island;
  useEffect(() => {
    if (!goal) {
      scene.current?.rest();
      return;
    }
    if (scene.current) scene.current.depart(goal);
    else void mount(true);
  }, [goal, mount]);
  useEffect(() => {
    if (phase === "land") scene.current?.land();
  }, [phase]);

  useEffect(() => {
    if (!phase) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onHurry();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onHurry]);

  return (
    <div className={s.sea} data-phase={phase} data-live={live || undefined} onClick={onHurry}>
      {page && (
        <div className={s.painted} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/textures/scene-sea-${page.island}${isDark ? "-night" : ""}.webp`} alt="" decoding="async" />
        </div>
      )}
      <div ref={host} aria-hidden="true" className={s.view} />
      <p role="status" className={s.sign}>
        {page && (
          <>
            <span>Sailing to {page.islandName}</span>
            {page.label}
          </>
        )}
      </p>
    </div>
  );
});
