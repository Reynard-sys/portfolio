"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Cloud, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import type { GearLevel, HakiKind } from "@/components/portfolio/portfolioData";
import type { CompanionActionName } from "./types";
import { getWorldBounds, scanDomPlatforms } from "./domTerrain";
import { RubberDomController } from "./rubberDom";
import { Gear5VfxLayer } from "./vfx";
import { RubberDomBreaker } from "./domBreaker";
import { Gear5SfxAudio } from "./sfxAudio";
import { Gear5PhysicsActor, type InputSnapshot } from "./physics";
import {
  drawLuffyActor,
  drawLuffyDawnCymbalSprite,
  drawLuffyStretchPunchSprite,
  loadCompanionAtlas,
  type LoadedCompanionAtlas,
} from "./companionAtlas";

export function Gear5CompanionHeaderToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <sakuga-tooltip
      wrap="true"
      placement="bottom"
      text={enabled ? "Dismiss Gear 5 Luffy" : "Play as Gear 5 Luffy"}
      className="inline-flex shrink-0"
    >
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={
          enabled
            ? "Gear 5 Luffy active — click to turn off"
            : "Gear 5 Luffy off — click to summon playable Luffy"
        }
        onClick={onToggle}
        className={`rubber-pill inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 px-2.5 py-1 font-mono text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-punch ${
          enabled
            ? "border-border-ink bg-gradient-to-r from-[#6D28D9] to-[#D91B7A] text-white shadow-[3px_3px_0_var(--color-shadow-cel)]"
            : "border-border-ink bg-surface text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
        }`}
      >
        <Cloud
          className={`h-3.5 w-3.5 ${
            enabled ? "text-[#FDE047] animate-g5-boing" : "text-accent"
          }`}
        />
        <span className="hidden xl:inline">
          {enabled ? "LUFFY · ON" : "PLAY LUFFY"}
        </span>
      </button>
    </sakuga-tooltip>
  );
}

export function Gear5CompanionHost({
  enabled,
  isDark,
  gearMode,
  activeHaki,
  soundOn = true,
  onToggleEnabled,
}: {
  enabled: boolean;
  isDark: boolean;
  gearMode: GearLevel;
  activeHaki: HakiKind | null;
  soundOn?: boolean;
  onToggleEnabled: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxRef = useRef<HTMLButtonElement | null>(null);

  const actorRef = useRef<Gear5PhysicsActor | null>(null);
  const rubberRef = useRef<RubberDomController | null>(null);
  const vfxRef = useRef<Gear5VfxLayer | null>(null);
  const breakerRef = useRef<RubberDomBreaker | null>(null);
  const audioRef = useRef<Gear5SfxAudio | null>(null);
  const atlasRef = useRef<LoadedCompanionAtlas>({});
  const platformsRef = useRef<ReturnType<typeof scanDomPlatforms>>([]);
  const terrainDirtyRef = useRef(true);
  const pointerViewRef = useRef({ x: 420, y: 260 });
  const pointerActiveRef = useRef(false);
  const keysRef = useRef<Record<string, boolean>>({});
  const touchInputRef = useRef<InputSnapshot>({
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    wheelRunHeld: false,
  });

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const activeHakiRef = useRef(activeHaki);
  activeHakiRef.current = activeHaki;

  const [showHud, setShowHud] = useState(true);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [isCoarse, setIsCoarse] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsCoarse(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(sfxMuted || !soundOn);
  }, [sfxMuted, soundOn]);

  const getCursorDoc = () => ({
    x: pointerViewRef.current.x + window.scrollX,
    y: pointerViewRef.current.y + window.scrollY,
  });

  const fireAction = useCallback((action: CompanionActionName) => {
    const actor = actorRef.current;
    const rubber = rubberRef.current;
    const vfx = vfxRef.current;
    const breaker = breakerRef.current;
    const audio = audioRef.current;
    if (!actor || !rubber || !vfx || !breaker || !audio) return;
    actor.triggerAction(
      action,
      platformsRef.current,
      rubber,
      vfx,
      breaker,
      audio,
      activeHakiRef.current,
      getCursorDoc()
    );
  }, []);

  const handleReset = useCallback(() => {
    breakerRef.current?.restoreAll();
    rubberRef.current?.resetAll();
    vfxRef.current?.clear();
    actorRef.current?.spawnInViewport();
    terrainDirtyRef.current = true;
  }, []);

  useEffect(() => {
    if (!enabled) {
      breakerRef.current?.restoreAll();
      rubberRef.current?.resetAll();
      vfxRef.current?.clear();
      return;
    }

    setShowHud(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const actor = new Gear5PhysicsActor();
    const rubber = new RubberDomController();
    const vfx = new Gear5VfxLayer();
    const breaker = new RubberDomBreaker();
    const audio = new Gear5SfxAudio();
    audio.setMuted(sfxMuted || !soundOn);

    actorRef.current = actor;
    rubberRef.current = rubber;
    vfxRef.current = vfx;
    breakerRef.current = breaker;
    audioRef.current = audio;

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncReduced = () => {
      rubber.setReducedMotion(reducedMq.matches);
      vfx.setReducedMotion(reducedMq.matches);
      breaker.setReducedMotion(reducedMq.matches);
    };
    syncReduced();
    reducedMq.addEventListener("change", syncReduced);

    actor.spawnInViewport();
    vfx.addSfx("GEAR 5!!", actor.x, actor.y - 32, "#FBBF24", 26);
    vfx.addRing(actor.x, actor.y, 130, "#FBBF24", 6);
    audio.playBoing(1.05, 0.14);

    let alive = true;
    loadCompanionAtlas().then((loaded) => {
      if (alive) atlasRef.current = loaded;
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      terrainDirtyRef.current = true;
    };
    resize();

    const markDirty = () => {
      terrainDirtyRef.current = true;
    };

    const ro = new ResizeObserver(markDirty);
    ro.observe(document.documentElement);
    const mainEl = document.getElementById("main-content");
    if (mainEl) ro.observe(mainEl);

    const mo = new MutationObserver(markDirty);
    if (mainEl) {
      mo.observe(mainEl, {
        childList: true,
        subtree: false,
        attributes: true,
        attributeFilter: ["class", "open", "hidden"],
      });
    }

    const onPointerMove = (e: PointerEvent) => {
      pointerViewRef.current = { x: e.clientX, y: e.clientY };
      pointerActiveRef.current = true;
    };

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(
        target.closest("input, textarea, select, [contenteditable='true'], sakuga-input")
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      const controlKeys = [
        "a", "d", "w", "s",
        "arrowleft", "arrowright", "arrowup",
        " ", "shift", "j", "e", "b", "c",
      ];
      if (!controlKeys.includes(k)) return;

      if (["arrowup", "arrowleft", "arrowright", " "].includes(k)) {
        e.preventDefault();
      }

      const fresh = !keysRef.current[k];
      keysRef.current[k] = true;
      if (!fresh) return;

      const cursorDoc = {
        x: pointerViewRef.current.x + window.scrollX,
        y: pointerViewRef.current.y + window.scrollY,
      };

      if (k === " ") {
        actor.queueJump();
      } else if (k === "j") {
        actor.triggerAction("starGun", platformsRef.current, rubber, vfx, breaker, audio, activeHakiRef.current, cursorDoc);
      } else if (k === "e") {
        actor.triggerAction("clawline", platformsRef.current, rubber, vfx, breaker, audio, activeHakiRef.current, cursorDoc);
      } else if (k === "b") {
        actor.triggerAction("conquerorBlast", platformsRef.current, rubber, vfx, breaker, audio, activeHakiRef.current, cursorDoc);
      } else if (k === "s") {
        actor.triggerAction("groundPeel", platformsRef.current, rubber, vfx, breaker, audio, activeHakiRef.current, cursorDoc);
      } else if (k === "c") {
        actor.triggerAction("cymbal", platformsRef.current, rubber, vfx, breaker, audio, activeHakiRef.current, cursorDoc);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = false;
      if (k === " ") {
        actor.releaseJump();
      }
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let rafId = 0;
    let lastNow = performance.now();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const nowSec = now / 1000;

      if (terrainDirtyRef.current) {
        platformsRef.current = scanDomPlatforms((el) => rubber.getOffset(el));
        terrainDirtyRef.current = false;
      }

      const k = keysRef.current;
      const t = touchInputRef.current;
      const input: InputSnapshot = {
        left: Boolean(k["a"] || k["arrowleft"] || t.left),
        right: Boolean(k["d"] || k["arrowright"] || t.right),
        up: Boolean(k["w"] || k["arrowup"] || t.up),
        down: Boolean(k["s"] || t.down),
        jumpHeld: Boolean(k[" "] || t.jumpHeld),
        wheelRunHeld: Boolean(k["shift"] || t.wheelRunHeld),
      };

      const world = getWorldBounds();
      actor.step(dt, input, platformsRef.current, world.width, world.height, rubber, vfx, breaker, audio);
      rubber.step(dt, now);
      breaker.step(dt, platformsRef.current, world.width, world.height, vfx, audio);
      vfx.step(dt);

      // Smooth Hornet-style camera auto-follow only while moving
      const moving =
        Math.abs(actor.vx) > 25 || Math.abs(actor.vy) > 25 || Boolean(actor.clawline);
      if (moving) {
        const viewY = actor.y - window.scrollY;
        const marginTop = 145;
        const marginBot = window.innerHeight - 130;
        if (viewY < marginTop) {
          window.scrollTo({ top: Math.max(0, actor.y - marginTop), behavior: "instant" });
        } else if (viewY > marginBot) {
          window.scrollTo({ top: actor.y - marginBot, behavior: "instant" });
        }
      }

      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const screenX = actor.x - scrollX;
      const screenY = actor.y - scrollY;
      if (hitboxRef.current) {
        hitboxRef.current.style.transform = `translate3d(${(screenX - 42).toFixed(1)}px, ${(screenY - 96).toFixed(1)}px, 0)`;
      }

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const shake = vfx.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);

      vfx.drawImpactBackdrop(ctx, scrollX, scrollY);
      vfx.drawCardOverlays(
        ctx,
        rubber,
        now,
        pointerViewRef.current.x,
        pointerViewRef.current.y
      );

      // Subtle Clawline aim reticle at mouse cursor
      if (pointerActiveRef.current && !isCoarse) {
        vfx.drawCursorReticle(ctx, pointerViewRef.current.x, pointerViewRef.current.y, nowSec);
      }

      const armamentOn = activeHakiRef.current === "armament";
      const conquerorGlow =
        activeHakiRef.current === "conqueror" || actor.pose === "conquerorBlast";
      const sharedActorOpts = {
        x: screenX,
        y: screenY,
        squashX: actor.squashX,
        squashY: actor.squashY,
        grounded: actor.grounded,
        isDark: isDarkRef.current,
        conquerorGlow,
        armamentGlow: armamentOn,
      };

      // Render Luffy seamlessly — using TRUE SPRITE-SPLICED limbs for Star Gun, Clawline & Dawn Cymbal
      // so arms & hands come directly from Luffy's own sprite sleeves with ZERO duplicate overlay limbs!
      if (actor.starGun && actor.starGun.elapsed >= 0.07) {
        const sg = actor.starGun;
        const tx = sg.tx - scrollX;
        const ty = sg.ty - scrollY;
        let reach = 0;
        let fistScale = 1.05;
        if (sg.elapsed < 0.14) {
          const p = (sg.elapsed - 0.07) / 0.07;
          reach = p;
          fistScale = 1.15 + p * 0.7;
        } else if (sg.elapsed < 0.34) {
          const pulse = 1 + Math.sin((sg.elapsed - 0.14) * 38) * 0.09;
          reach = 1;
          fistScale = 1.95 * pulse;
        } else {
          const p = Math.max(0, 1 - (sg.elapsed - 0.34) / 0.12);
          reach = p;
          fistScale = 1.0 + p * 0.55;
        }
        drawLuffyStretchPunchSprite(ctx, atlasRef.current, {
          ...sharedActorOpts,
          face: actor.face,
          targetX: tx,
          targetY: ty,
          reach,
          fistScale,
          handKind: sg.armament ? "armament" : "fist",
          coil: sg.elapsed < 0.36,
        });
      } else if (actor.clawline) {
        const cl = actor.clawline;
        const reach = cl.phase === "extend" ? Math.min(1, cl.elapsed / 0.065) : 1;
        drawLuffyStretchPunchSprite(ctx, atlasRef.current, {
          ...sharedActorOpts,
          face: actor.face,
          targetX: cl.tx - scrollX,
          targetY: cl.ty - scrollY,
          reach,
          fistScale: cl.phase === "extend" ? 1.05 : 1.15,
          handKind: cl.phase === "extend" ? "grab-open" : "grab-closed",
          coil: false,
        });
      } else if (
        actor.cymbal &&
        actor.cymbal.platform.el.isConnected &&
        actor.cymbal.elapsed < 0.44
      ) {
        const cy = actor.cymbal;
        const r = cy.platform.el.getBoundingClientRect();
        const midY = r.top + r.height * 0.5;
        let gap = 0;
        let spread = 1;
        let handScale = 1.8;
        if (cy.elapsed < 0.08) {
          const p = cy.elapsed / 0.08;
          spread = 0.45 + p * 0.55;
          gap = 110 * (1 - p * 0.45);
          handScale = 1.3 + p * 0.6;
        } else if (cy.elapsed < 0.13) {
          const p = (cy.elapsed - 0.08) / 0.05;
          gap = 60 * (1 - p);
          handScale = 1.9 + p * 0.45;
        } else {
          gap = 0;
          handScale = 2.35;
        }
        drawLuffyDawnCymbalSprite(ctx, atlasRef.current, {
          ...sharedActorOpts,
          leftTargetX: r.left - gap,
          rightTargetX: r.right + gap,
          targetMidY: midY,
          spread,
          handScale,
        });
      } else {
        drawLuffyActor(ctx, atlasRef.current, {
          ...sharedActorOpts,
          face: actor.face,
          pose: actor.pose,
          poseTimer: actor.poseTimer,
          animTime: actor.animTime,
          wallSide: actor.wallSide,
        });
      }

      // Turbo Roadrunner figure-8 motion arcs & speed lines when wheel-running!
      if (actor.pose === "wheelRun") {
        vfx.drawWheelRunSmear(ctx, screenX, screenY, actor.face, nowSec);
      }

      vfx.drawWorldVfx(ctx, scrollX, scrollY);

      ctx.restore();
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      reducedMq.removeEventListener("change", syncReduced);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      breaker.restoreAll();
      rubber.resetAll();
      vfx.clear();
      actorRef.current = null;
      rubberRef.current = null;
      vfxRef.current = null;
      breakerRef.current = null;
      audioRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const id = window.setTimeout(() => {
      terrainDirtyRef.current = true;
    }, 180);
    return () => window.clearTimeout(id);
  }, [enabled, gearMode, activeHaki]);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[72] h-screen w-screen"
      />

      <button
        ref={hitboxRef}
        type="button"
        onClick={() => setShowHud((prev) => !prev)}
        aria-label="Gear 5 Luffy — click to show or hide controls"
        title="Click Luffy to show/hide controls"
        className="fixed top-0 left-0 z-[73] h-[96px] w-[84px] cursor-pointer border-none bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-punch"
      />

      {showHud && (
        <div className="fixed bottom-4 left-4 z-[74] flex max-w-[calc(100vw-32px)] flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-2xl border-[2.5px] border-border-ink bg-surface/92 px-3 py-2 font-mono text-[10px] font-bold text-muted shadow-[4px_4px_0_var(--color-shadow-cel)] backdrop-blur-md">
          <span className="inline-flex items-center gap-1 rounded-full border border-border-ink bg-accent px-2 py-0.5 text-[10px] font-extrabold text-on-accent">
            <Cloud className="h-3 w-3" />
            GEAR 5
          </span>
          {!isCoarse && (
            <>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">A/D</kbd> Move</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">W</kbd> Climb</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">SHIFT</kbd> Wheel-Run</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">SPACE</kbd> Jump / Float</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">J</kbd> Star Gun</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">E</kbd> Clawline (Cursor)</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">B</kbd> Conqueror&apos;s Haki</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">S</kbd> Ground Peel</span>
              <span><kbd className="rounded border border-border-ink bg-surface-alt px-1 text-ink">C</kbd> Cymbals</span>
            </>
          )}
          <div className="ml-auto inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSfxMuted((m) => !m)}
              title={sfxMuted ? "Unmute Toon SFX" : "Mute Toon SFX"}
              aria-label={sfxMuted ? "Unmute Toon SFX" : "Mute Toon SFX"}
              className="inline-flex cursor-pointer items-center rounded-full border border-border-ink bg-surface-alt p-1 text-ink hover:bg-accent hover:text-on-accent"
            >
              {sfxMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Restore broken text/images & reset Luffy"
              aria-label="Restore page & reset Luffy"
              className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-border-ink bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-ink hover:bg-accent hover:text-on-accent"
            >
              <RotateCcw className="h-3 w-3" />
              Restore
            </button>
            <button
              type="button"
              onClick={onToggleEnabled}
              title="Turn off Gear 5 Luffy & restore page"
              aria-label="Turn off Gear 5 Luffy"
              className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-border-ink bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-ink hover:bg-[#DC2626] hover:text-white"
            >
              <X className="h-3 w-3" />
              Off
            </button>
          </div>
        </div>
      )}

      {isCoarse && (
        <div className="fixed right-4 bottom-20 z-[74] flex items-center gap-1.5 rounded-2xl border-2 border-border-ink bg-surface/92 p-2 shadow-[3px_3px_0_var(--color-shadow-cel)] backdrop-blur-md">
          <button
            type="button"
            onPointerDown={() => (touchInputRef.current.left = true)}
            onPointerUp={() => (touchInputRef.current.left = false)}
            onPointerLeave={() => (touchInputRef.current.left = false)}
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt font-mono text-sm font-extrabold"
            aria-label="Move left"
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={() => (touchInputRef.current.right = true)}
            onPointerUp={() => (touchInputRef.current.right = false)}
            onPointerLeave={() => (touchInputRef.current.right = false)}
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt font-mono text-sm font-extrabold"
            aria-label="Move right"
          >
            ▶
          </button>
          <button
            type="button"
            onPointerDown={() => {
              touchInputRef.current.jumpHeld = true;
              actorRef.current?.queueJump();
            }}
            onPointerUp={() => {
              touchInputRef.current.jumpHeld = false;
              actorRef.current?.releaseJump();
            }}
            className="grid h-10 place-items-center rounded-xl border-2 border-border-ink bg-accent px-2.5 font-mono text-xs font-extrabold text-on-accent"
          >
            JUMP
          </button>
          <button
            type="button"
            onClick={() => fireAction("starGun")}
            className="grid h-10 place-items-center rounded-xl border-2 border-border-ink bg-[#D91B7A] px-2.5 font-mono text-xs font-extrabold text-white"
          >
            STAR
          </button>
          <button
            type="button"
            onClick={() => fireAction("conquerorBlast")}
            className="grid h-10 place-items-center rounded-xl border-2 border-border-ink bg-[#DC2626] px-2.5 font-mono text-xs font-extrabold text-white"
          >
            HAKI
          </button>
        </div>
      )}
    </>
  );
}
