import { ACTION_TIMING } from "./actionTiming";
import type { CompanionActionName, DomPlatform, LuffyPose } from "./types";
import type { RubberDomController } from "./rubberDom";
import type { Gear5VfxLayer } from "./vfx";
import type { RubberDomBreaker } from "./domBreaker";
import type { Gear5SfxAudio } from "./sfxAudio";
import type { HakiKind } from "@/components/portfolio/portfolioData";

const FIXED_DT = 1 / 120;
const GRAVITY = 1860;
const MAX_FALL = 1140;
const BALLOON_FALL = 155;
const RUN_SPEED = 370;
const WHEEL_RUN_SPEED = 780;
const JUMP_SPEED = 805;
const DOUBLE_JUMP_SPEED = 740;
const WALL_SLIDE_SPEED = 175;
const WALL_CLIMB_SPEED = -290;
const BODY_RADIUS = 24;
const BODY_HEIGHT = 96;

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  wheelRunHeld: boolean;
}

type Aim = { tx: number; ty: number; platform: DomPlatform | null };

export type ActiveAction = { elapsed: number; face: 1 | -1 } & (
  | ({ kind: "starGun"; armament: boolean } & Aim)
  | ({ kind: "clawline" } & Aim)
  | { kind: "conquerorBlast" }
  | { kind: "cymbal"; platform: DomPlatform }
  | { kind: "groundPeel"; platform: DomPlatform | null }
);

export class Gear5PhysicsActor {
  x = 240;
  y = 140;
  vx = 0;
  vy = 0;
  face: 1 | -1 = 1;

  grounded = false;
  standPlatform: DomPlatform | null = null;
  wallSide: -1 | 0 | 1 = 0;
  wallPlatform: DomPlatform | null = null;

  coyoteTimer = 0;
  jumpBuffer = 0;
  jumpsLeft = 2;
  wallJumpLock = 0;

  private movement: LuffyPose = "fall";
  private movementTime = 0;
  stride = 0;
  action: ActiveAction | null = null;

  get pose() {
    return this.action?.kind ?? this.movement;
  }

  get poseTimer() {
    return this.action?.elapsed ?? this.movementTime;
  }

  private move(pose: LuffyPose, dt: number) {
    const restartingIdle = this.action && pose === "idle";
    this.movementTime = pose === this.movement && !restartingIdle ? this.movementTime + dt : 0;
    this.movement = pose;
  }

  landSquashTimer = 0;
  squashX = 1;
  squashY = 1;
  contactFreezeFrames = 0;
  skidCooldown = 0;

  mantle: { startX: number; startY: number; endX: number; endY: number; elapsed: number } | null = null;

  private accumulator = 0;

  spawnInViewport() {
    this.x = window.scrollX + Math.min(window.innerWidth * 0.42, 460);
    this.y = window.scrollY + 96;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.wallSide = 0;
    this.standPlatform = null;
    this.wallPlatform = null;
    this.action = null;
    this.movement = "fall";
    this.movementTime = 0;
    this.stride = 0;
    this.contactFreezeFrames = 0;
    this.landSquashTimer = 0;
    this.mantle = null;
    this.squashX = 0.84;
    this.squashY = 1.22;
  }

  queueJump() {
    this.jumpBuffer = 0.085;
  }

  releaseJump() {
    if (this.vy < -240) {
      this.vy *= 0.54;
    }
  }

  private findPlatformAtPoint(platforms: DomPlatform[], x: number, y: number): DomPlatform | null {
    for (const p of platforms) {
      if (p.kind === "footer") continue;
      if (x >= p.left - 20 && x <= p.right + 20 && y >= p.top - 20 && y <= p.bottom + 20) {
        return p;
      }
    }
    return null;
  }

  private findNearestVisiblePlatform(
    platforms: DomPlatform[],
    exclude: DomPlatform | null,
    refX: number,
    refY: number
  ): DomPlatform | null {
    const topBound = window.scrollY - 60;
    const botBound = window.scrollY + window.innerHeight + 60;
    let best: DomPlatform | null = null;
    let bestDist = Infinity;

    for (const p of platforms) {
      if (p === exclude || p.kind === "footer" || p.kind === "divider") continue;
      if (p.bottom < topBound || p.top > botBound) continue;
      const cx = (p.left + p.right) / 2;
      const cy = (p.top + p.bottom) / 2;
      const d = Math.hypot(cx - refX, cy - refY);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  triggerAction(
    action: CompanionActionName,
    platforms: DomPlatform[],
    rubber: RubberDomController,
    vfx: Gear5VfxLayer,
    breaker: RubberDomBreaker,
    audio: Gear5SfxAudio,
    activeHaki: HakiKind | null,
    cursorDoc: { x: number; y: number }
  ) {
    const armament = activeHaki === "armament";

    // J: WHITE STAR GUN — Multi-beat frame-by-frame windup -> rubber fist extension -> explosive impact -> snap-back!
    if (action === "starGun") {
      const hovered = this.findPlatformAtPoint(platforms, cursorDoc.x, cursorDoc.y);
      const target =
        hovered ??
        this.findNearestVisiblePlatform(
          platforms,
          this.standPlatform,
          this.x + this.face * 230,
          this.y - 40
        ) ??
        this.standPlatform;

      const tx = target
        ? hovered === target
          ? cursorDoc.x
          : (target.left + target.right) / 2
        : this.x + this.face * 250;
      const ty = target
        ? hovered === target
          ? cursorDoc.y
          : (target.top + target.bottom) / 2
        : this.y - 48;

      this.face = tx >= this.x ? 1 : -1;
      this.action = {
        kind: action, face: this.face, elapsed: 0, tx, ty,
        platform: target, armament,
      };
      return;
    }

    // E: CURSOR CLAWLINE — Pure traversal! Smoothly shoots cel grabbing hand -> tugs -> zips Luffy to exact cursor!
    // (Zero DOM destruction on traversal!)
    if (action === "clawline") {
      const tx = Math.max(36, Math.min(document.documentElement.clientWidth - 36, cursorDoc.x));
      const ty = Math.max(88, cursorDoc.y);
      const grabbedPlatform = this.findPlatformAtPoint(platforms, tx, ty);

      this.face = tx >= this.x ? 1 : -1;
      this.action = {
        kind: action, face: this.face, elapsed: 0, tx, ty,
        platform: grabbedPlatform,
      };
      this.grounded = false;
      this.wallSide = 0;
      this.mantle = null;
      audio.playClawline("grab");
      vfx.addDust(this.x, this.y - 24, 5);
      return;
    }

    // B: FULL BLAST OF CONQUEROR'S HAKI — Emperor detonation destroying text, images & borders across the ENTIRE viewport!
    if (action === "conquerorBlast") {
      const blast: ActiveAction = { kind: action, face: this.face, elapsed: 0 };
      this.action = blast;
      audio.playConquerorBlast();

      const cx = this.x;
      const cy = this.y - 46;
      vfx.addConquerorBlast(cx, cy, () => this.action === blast ? blast.elapsed : null, () => {
        const topBound = window.scrollY - 60;
        const botBound = window.scrollY + window.innerHeight + 60;

        // 1. Blast EVERY visible card in the viewport — shatter letters, crater images & bite multiple border edges!
        for (const p of platforms) {
          if (p.bottom < topBound || p.top > botBound || p.kind === "footer") continue;
          const px = (p.left + p.right) / 2;
          const py = (p.top + p.bottom) / 2;
          const dx = px - cx;
          const dy = py - cy;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const delay = Math.min(180, Math.round(dist * 0.14));

          window.setTimeout(() => {
            if (!p.el.isConnected) return;
            rubber.bonk(p.el, p.kind, {
              sx: 1.3,
              sy: 0.72,
              tx: (dx / dist) * 48,
              ty: (dy / dist) * 36,
              rot: (dx >= 0 ? 1 : -1) * 10.5,
              dizzyMs: 2400,
              eyesMs: 1600,
              jawMs: 1200,
              hakiMs: 1600,
              hitCountBump: true,
            });
            // Shatter text across the ENTIRE card (unlimited radius!) radially away from Luffy
            breaker.breakTextInElement(p.el, cx, cy, {
              radius: 9999,
              maxLetters: 22,
              forceX: (dx / dist) * 440,
              forceY: -460,
            });
            // Blast jagged craters into EVERY image inside the card
            breaker.fractureImagesInElement(p.el, px, py, (dx / dist) * 480, true);
            // Bite multiple border craters (top + side facing Luffy!)
            breaker.chipCardBorder(p.el, px, p.top, 6);
            breaker.chipCardBorder(p.el, dx >= 0 ? p.left : p.right, py, 5);
          }, delay);
        }

        // 2. Also shatter standalone visible section headings & subtitles outside cards!
        const headings = document.querySelectorAll<HTMLElement>(
          "main section h1, main section h2, main section h3, main section > div > p"
        );
        const vh = window.innerHeight;
        headings.forEach((h) => {
          const r = h.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh || r.width === 0) return;
          breaker.breakTextInElement(h, cx, cy, {
            radius: 9999,
            maxLetters: 14,
            forceX: (r.left + window.scrollX - cx >= 0 ? 1 : -1) * 320,
            forceY: -440,
          });
        });

        // 3. Also crater any standalone visible images in main (portraits, thumbnails, arcade art)!
        const mainEl = document.getElementById("main-content");
        if (mainEl) {
          breaker.fractureImagesInElement(mainEl, cx, cy, 360, true);
        }

        breaker.popShardsInRadius(cx, cy, 1200);
      });
      return;
    }

    // S: GROUND PEEL — Disruptive floor-flip: crouches to grip -> rips rubber wave upward & launches popcorn letters!
    if (action === "groundPeel") {
      const target =
        this.standPlatform ??
        this.findNearestVisiblePlatform(platforms, null, this.x, this.y + 40);
      this.action = { kind: action, face: this.face, elapsed: 0, platform: target };
      return;
    }

    // C: Dawn Cymbal
    if (action === "cymbal") {
      const hovered = this.findPlatformAtPoint(platforms, cursorDoc.x, cursorDoc.y);
      const target =
        hovered ??
        this.standPlatform ??
        this.findNearestVisiblePlatform(platforms, null, this.x, this.y);
      if (!target) return;

      this.action = { kind: action, face: this.face, elapsed: 0, platform: target };
    }
  }

  step(
    rawDt: number,
    input: InputSnapshot,
    platforms: DomPlatform[],
    worldWidth: number,
    worldHeight: number,
    rubber: RubberDomController,
    vfx: Gear5VfxLayer,
    breaker: RubberDomBreaker,
    audio: Gear5SfxAudio
  ) {
    if (this.contactFreezeFrames > 0) {
      this.contactFreezeFrames--;
      return;
    }

    const clampedDt = Math.min(0.05, rawDt);
    this.accumulator += clampedDt;
    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      this.fixedStep(FIXED_DT, input, platforms, worldWidth, worldHeight, rubber, vfx, breaker, audio);
    }
  }

  private fixedStep(
    dt: number,
    input: InputSnapshot,
    platforms: DomPlatform[],
    worldWidth: number,
    worldHeight: number,
    rubber: RubberDomController,
    vfx: Gear5VfxLayer,
    breaker: RubberDomBreaker,
    audio: Gear5SfxAudio
  ) {
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 13);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 13);

    if (this.landSquashTimer > 0) this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
    if (this.skidCooldown > 0) this.skidCooldown = Math.max(0, this.skidCooldown - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.wallJumpLock > 0) this.wallJumpLock = Math.max(0, this.wallJumpLock - dt);

    const action = this.action;
    const previous = action?.elapsed ?? 0;
    if (action) action.elapsed += dt;
    const contact = action ? ACTION_TIMING[action.kind].contact : 0;
    if (action && previous < contact && action.elapsed >= contact) {
      if (action.kind === "starGun") {
        const { tx, ty, platform: target } = action;
        audio.playStarGun();

        if (target && target.el.isConnected) {
          rubber.bonk(target.el, target.kind, {
            sx: 0.66,
            sy: 1.32,
            tx: action.face * 32,
            rot: action.face * 8.5,
            dizzyMs: 2400,
            eyesMs: 1650,
            jawMs: 1350,
            hakiMs: 850,
            hitCountBump: true,
          });
          rubber.rippleNeighbors(target.el, platforms, tx, ty, 520, 0.9);
          breaker.breakTextInElement(target.el, tx, ty, {
            radius: 220,
            maxLetters: 16,
            forceX: action.face * 260,
            forceY: -360,
          });
          breaker.fractureImagesInElement(target.el, tx, ty, action.face * 340);
          breaker.chipCardBorder(target.el, tx, ty, 8);
          vfx.addSfx("WHITE STAR GUN!!", tx, target.top - 22, "#FBBF24", 28);
        } else {
          vfx.addSfx("WHITE STAR GUN!!", tx, ty - 28, "#FBBF24", 24);
        }

        vfx.addRing(tx, ty, 175, "#FF2E93", 7);
        vfx.addRing(tx, ty, 115, "#FDE047", 5);
        vfx.addSparks(tx, ty, 14, "#FDE047");
        vfx.addConquerorLightning(this.x, this.y - 48, tx, ty, 3, 6);
        vfx.triggerImpactFrame(tx, ty, 2, "STAR!!");
        vfx.triggerShake(11, 0.22);
        this.contactFreezeFrames = 3;
      }
      if (action.kind === "cymbal") {
        const target = action.platform;
        if (target.el.isConnected) {
          const cx = (target.left + target.right) / 2;
          const cy = (target.top + target.bottom) / 2;
          audio.playCymbal();

          rubber.bonk(target.el, target.kind, {
            sx: 0.09,
            sy: 1.42,
            cymbalMs: 320,
            eyesMs: 1700,
            jawMs: 1450,
            dizzyMs: 1900,
            hitCountBump: true,
          });
          rubber.rippleNeighbors(target.el, platforms, cx, cy, 480, 0.8);
          breaker.breakTextInElement(target.el, cx, cy, {
            radius: 260,
            maxLetters: 14,
            squeezeUp: true,
          });
          breaker.chipCardBorder(target.el, target.left, cy, 5);
          breaker.chipCardBorder(target.el, target.right, cy, 5);

          vfx.addRing(cx, cy, 60 + target.width * 0.48, "#FBBF24", 8);
          vfx.addSparks(cx, cy, 14, "#FDE047");
          vfx.addSfx("DAWN CYMBAL!!", cx, target.top - 22, "#FBBF24", 28);
          vfx.triggerImpactFrame(cx, cy, 1, "PAN!!");
          vfx.triggerShake(10, 0.2);
          this.contactFreezeFrames = 2;
        }
      }
      if (action.kind === "groundPeel") {
        const target = action.platform;
        audio.playGroundPeel();

        if (target && target.el.isConnected) {
          const cx = (target.left + target.right) / 2;
          rubber.bonk(target.el, target.kind, {
            sy: 1.3,
            sx: 0.84,
            ty: -30,
            rot: action.face * 6.5,
            peelMs: 1050,
          });
          rubber.rippleNeighbors(target.el, platforms, cx, target.top, 650, 1.15);
          breaker.breakTextInElement(target.el, this.x, target.top + 35, {
            radius: 260,
            maxLetters: 10,
            squeezeUp: true,
          });
          breaker.popShardsInRadius(this.x, this.y, 460);
          vfx.addDust(this.x, this.y, 14);
          vfx.addRing(this.x, this.y, 145, "#6D28D9", 6);
          vfx.addSfx("GROUND PEEL!!", cx, target.top - 24, "#A855F7", 26);
          vfx.triggerShake(7, 0.16);
        } else {
          breaker.popShardsInRadius(this.x, this.y, 460);
          vfx.addDust(this.x, this.y, 10);
          vfx.addSfx("GROUND PEEL!!", this.x, this.y - 68, "#A855F7", 22);
        }
      }
    }
    if (action && action.kind !== "clawline" && action.elapsed >= ACTION_TIMING[action.kind].duration) {
      this.action = null;
    }

    if (this.mantle) {
      this.mantle.elapsed += dt;
      const p = Math.min(1, this.mantle.elapsed / 0.22);
      if (p < 0.55) {
        const upP = p / 0.55;
        this.x = this.mantle.startX;
        this.y = this.mantle.startY + (this.mantle.endY - this.mantle.startY) * upP;
      } else {
        const inP = (p - 0.55) / 0.45;
        this.x = this.mantle.startX + (this.mantle.endX - this.mantle.startX) * inP;
        this.y = this.mantle.endY;
      }
      this.move("mantle", dt);
      if (p >= 1) {
        this.mantle = null;
        this.vx = 0;
        this.vy = 0;
        this.grounded = true;
        this.jumpsLeft = 2;
      }
      return;
    }

    if (action?.kind === "clawline") {
      const timing = ACTION_TIMING.clawline;
      const dx = action.tx - this.x;
      const dy = action.ty - (this.y - 34);
      const dist = Math.hypot(dx, dy);

      if (action.elapsed < timing.contact) {
        this.vx *= 0.8;
        this.vy *= 0.8;
      } else if (action.elapsed < timing.reel) {
        if (previous < timing.contact) {
          vfx.addRing(action.tx, action.ty, 58, "#FFFFFF", 4.5, 0.24);
          vfx.addSparks(action.tx, action.ty, 6, "#FDE047");
        }

        this.vx *= 0.8;
        this.vy *= 0.8;
        if (action.platform) {
          rubber.tug(action.platform.el, action.platform.kind, -dx, -dy);
        }
      } else {
        if (previous < timing.reel) {
          audio.playClawline("reel");
        }
        // Cover even long diagonals before release, without a last-frame teleport.
        const remaining = Math.max(dt, timing.duration - previous);
        const zipSpeed = Math.max(1050, Math.min(1950, dist * 8.2), dist / remaining);
        if (dist > 1) {
          this.vx = (dx / dist) * zipSpeed;
          this.vy = (dy / dist) * zipSpeed;
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        if (Math.random() < 0.35) {
          vfx.addDust(this.x, this.y - 36, 1);
        }

        if (dist < 32 || action.elapsed >= timing.duration) {
          const hitPlat = action.platform;
          this.x = action.tx;
          this.y =
            hitPlat && Math.abs(action.ty - hitPlat.top) < 42
              ? hitPlat.top
              : action.ty + 34;
          this.vx *= 0.25;
          this.vy = -250;
          this.jumpsLeft = 2;
          if (hitPlat) {
            rubber.bonk(hitPlat.el, hitPlat.kind, {
              sy: 0.8,
              sx: 1.18,
              ty: 16,
            });
            audio.playBoing(1.15, 0.13);
          }
          vfx.addDust(this.x, this.y, 8);
          vfx.addRing(this.x, this.y - 20, 78, "#FBBF24", 4.5);
          this.action = null;
          this.move("jump", dt);
        }
      }
      return;
    }

    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    const targetSpeed = input.wheelRunHeld ? WHEEL_RUN_SPEED : RUN_SPEED;
    if (this.wallJumpLock <= 0) {
      if (moveDir !== 0) {
        this.face = moveDir > 0 ? 1 : -1;
        const accel = this.grounded ? 17 : 11;
        this.vx += (moveDir * targetSpeed - this.vx) * Math.min(1, dt * accel);
        // Pure visual juice on Wheel-Run (NO destruction!)
        if (input.wheelRunHeld && this.grounded && Math.random() < 0.34) {
          vfx.addDust(this.x - this.face * 24, this.y - 4, 1);
        }
      } else {
        if (this.grounded && Math.abs(this.vx) > 520 && this.skidCooldown <= 0) {
          this.skidCooldown = 0.45;
          this.squashX = 0.72;
          this.squashY = 1.3;
          vfx.addDust(this.x + this.face * 16, this.y, 8);
          vfx.addSfx("SKRRRRT!", this.x, this.y - 72, "#FFFFFF", 18);
        }
        const friction = this.grounded ? 0.00025 : 0.03;
        this.vx *= Math.pow(friction, dt);
        if (Math.abs(this.vx) < 4) this.vx = 0;
      }
    }

    // All Space Jump mechanics (pure rubber bounce, ZERO destruction!)
    if (this.jumpBuffer > 0) {
      if (this.wallSide !== 0 && !this.grounded) {
        this.vx = -this.wallSide * 580;
        this.vy = -JUMP_SPEED * 0.98;
        this.face = (-this.wallSide) as 1 | -1;
        if (this.wallPlatform) {
          rubber.bonk(this.wallPlatform.el, this.wallPlatform.kind, {
            tx: this.wallSide * 20,
            sx: 0.91,
            sy: 1.09,
            rot: this.wallSide * 3.5,
          });
        }
        this.wallSide = 0;
        this.wallPlatform = null;
        this.wallJumpLock = 0.14;
        this.jumpsLeft = 1;
        this.jumpBuffer = 0;
        this.squashX = 0.66;
        this.squashY = 1.42;
        audio.playBoing(1.18, 0.14);
        vfx.addDust(this.x, this.y - 38, 7);
      } else if (this.grounded || this.coyoteTimer > 0) {
        this.vy = -JUMP_SPEED;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpsLeft = 1;
        this.jumpBuffer = 0;
        this.squashX = 0.64;
        this.squashY = 1.44;
        if (this.standPlatform) {
          rubber.bonk(this.standPlatform.el, this.standPlatform.kind, {
            sy: 0.82,
            sx: 1.16,
            ty: 16,
          });
        }
        audio.playBoing(0.95, 0.15);
        vfx.addDust(this.x, this.y, 8);
        vfx.addSfx("BOING!", this.x, this.y - 34, "#FFFFFF", 18);
      } else if (this.jumpsLeft > 0) {
        this.vy = -DOUBLE_JUMP_SPEED;
        this.jumpsLeft--;
        this.jumpBuffer = 0;
        this.squashX = 0.66;
        this.squashY = 1.42;
        audio.playBoing(1.35, 0.14);
        vfx.addRing(this.x, this.y, 88, "#FFFFFF", 6);
        vfx.addRing(this.x, this.y, 54, "#FDE047", 4);
        vfx.addSparks(this.x, this.y, 6, "#FDE047");
        vfx.addDust(this.x, this.y, 7);
      }
    }

    const isBalloon = input.jumpHeld && this.vy > 40 && !this.grounded && this.wallSide === 0;
    if (this.wallSide !== 0 && !this.grounded) {
      if (input.up) {
        this.vy = WALL_CLIMB_SPEED;
      } else {
        this.vy = Math.min(this.vy + GRAVITY * 0.35 * dt, WALL_SLIDE_SPEED);
      }
    } else {
      const apexMult = Math.abs(this.vy) < 110 ? 0.62 : 1;
      this.vy += GRAVITY * apexMult * (isBalloon ? 0.2 : 1) * dt;
      const cap = isBalloon ? BALLOON_FALL : MAX_FALL;
      if (this.vy > cap) this.vy = cap;
    }

    const prevX = this.x;
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Left & right screen edges: allow smooth Hornet-style wall cling & climb (W) when pressing into edge,
    // or rubber pancake bounce if flying into wall passively without holding toward it!
    const margin = 28;
    let screenEdgeWall: -1 | 0 | 1 = 0;

    if (this.x <= margin) {
      this.x = margin;
      if (moveDir < 0 || (this.wallSide === -1 && input.up)) {
        // Latch onto the left screen edge! (Works both airborne AND grounded if pressing W!)
        if (!this.grounded || input.up) {
          this.grounded = false;
          this.standPlatform = null;
          this.vx = 0;
          screenEdgeWall = -1;
        } else {
          this.vx = 0;
        }
      } else if (Math.abs(this.vx) > 260) {
        this.vx = -this.vx * 0.74;
        this.face = 1;
        this.squashX = 0.34;
        this.squashY = 1.68;
        audio.playBoing(1.22, 0.14);
        vfx.addDust(this.x, this.y - 44, 8);
        vfx.addSparks(this.x, this.y - 48, 6, "#FDE047");
        vfx.addSfx("BOING!!", this.x + 36, this.y - 54, "#FFFFFF", 19);
      } else {
        this.vx = 0;
      }
    } else if (this.x >= worldWidth - margin) {
      this.x = worldWidth - margin;
      if (moveDir > 0 || (this.wallSide === 1 && input.up)) {
        // Latch onto the right screen edge!
        if (!this.grounded || input.up) {
          this.grounded = false;
          this.standPlatform = null;
          this.vx = 0;
          screenEdgeWall = 1;
        } else {
          this.vx = 0;
        }
      } else if (Math.abs(this.vx) > 260) {
        this.vx = -this.vx * 0.74;
        this.face = -1;
        this.squashX = 0.34;
        this.squashY = 1.68;
        audio.playBoing(1.22, 0.14);
        vfx.addDust(this.x, this.y - 44, 8);
        vfx.addSparks(this.x, this.y - 48, 6, "#FDE047");
        vfx.addSfx("BOING!!", this.x - 46, this.y - 54, "#FFFFFF", 19);
      } else {
        this.vx = 0;
      }
    }

    if (this.y < 84) {
      this.y = 84;
      if (this.vy < -220) {
        this.vy = -this.vy * 0.55;
        this.squashX = 1.55;
        this.squashY = 0.5;
        audio.playBoing(1.4, 0.11);
      } else if (this.vy < 0) {
        this.vy = 0;
      }
    }

    // One-way DOM platform landings (juicy rubber trampoline bounce, ZERO destruction!)
    let landed = false;
    if (this.vy >= 0) {
      for (const p of platforms) {
        if (this.x >= p.left - 12 && this.x <= p.right + 12) {
          if (prevY <= p.top + 14 && this.y >= p.top) {
            const impactSpeed = this.vy;
            this.y = p.top;
            this.vy = 0;
            landed = true;
            if (!this.grounded && impactSpeed > 220) {
              const isHard = impactSpeed > 620;
              this.squashX = isHard ? 1.58 : 1.38;
              this.squashY = isHard ? 0.52 : 0.65;
              this.landSquashTimer = 0.16;
              rubber.bonk(p.el, p.kind, {
                sy: isHard ? 0.74 : 0.86,
                sx: isHard ? 1.24 : 1.12,
                ty: Math.min(28, impactSpeed * 0.028),
              });
              vfx.addDust(this.x, p.top, isHard ? 10 : 6);
              if (isHard) {
                audio.playBoing(0.85, 0.16);
                vfx.addRing(this.x, p.top, 110, "#FBBF24", 5.5);
                vfx.addSfx("BOING!!", this.x, p.top - 32, "#FBBF24", 21);
              }
            }
            this.grounded = true;
            this.standPlatform = p;
            this.wallSide = 0;
            this.wallPlatform = null;
            this.jumpsLeft = 2;
            this.coyoteTimer = 0.09;
            break;
          }
        }
      }
    }

    const docFloor = worldHeight - 16;
    if (!landed && this.y >= docFloor) {
      if (!this.grounded && this.vy > 340) {
        this.squashX = 1.5;
        this.squashY = 0.56;
        this.landSquashTimer = 0.16;
        vfx.addDust(this.x, docFloor, 9);
      }
      this.y = docFloor;
      this.vy = 0;
      this.grounded = true;
      this.standPlatform = null;
      this.wallSide = 0;
      this.wallPlatform = null;
      this.jumpsLeft = 2;
      this.coyoteTimer = 0.09;
      landed = true;
    }

    if (!landed) {
      this.grounded = false;
      this.standPlatform = null;
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      let foundWall: -1 | 0 | 1 = screenEdgeWall;
      let foundWallPlat: DomPlatform | null = null;
      if (foundWall === 0) {
        for (const p of platforms) {
        if (this.y <= p.top + 8 || this.y - BODY_HEIGHT >= p.bottom - 8) continue;

        if (
          p.climbableLeft &&
          moveDir > 0 &&
          prevX <= p.left + 8 &&
          this.x + BODY_RADIUS >= p.left &&
          this.x < p.left + 20
        ) {
          if (isBalloon) {
            this.vx = -440;
            this.vy = -340;
            this.face = -1;
            this.squashX = 0.6;
            this.squashY = 1.45;
            rubber.bonk(p.el, p.kind, { tx: 22, sx: 0.88, sy: 1.12 });
            audio.playBoing(1.25, 0.14);
            vfx.addSfx("BOING!", this.x, this.y - 48, "#FFFFFF", 18);
            break;
          }
          if (this.y >= p.top + 10 && this.y <= p.top + 48 && (input.up || this.vy < 180)) {
            this.mantle = {
              startX: p.left - BODY_RADIUS * 0.6,
              startY: this.y,
              endX: p.left + 24,
              endY: p.top,
              elapsed: 0,
            };
            this.wallSide = 0;
            return;
          }
          this.x = p.left - BODY_RADIUS * 0.7;
          this.vx = 0;
          foundWall = 1;
          foundWallPlat = p;
          break;
        }

        if (
          p.climbableRight &&
          moveDir < 0 &&
          prevX >= p.right - 8 &&
          this.x - BODY_RADIUS <= p.right &&
          this.x > p.right - 20
        ) {
          if (isBalloon) {
            this.vx = 440;
            this.vy = -340;
            this.face = 1;
            this.squashX = 0.6;
            this.squashY = 1.45;
            rubber.bonk(p.el, p.kind, { tx: -22, sx: 0.88, sy: 1.12 });
            audio.playBoing(1.25, 0.14);
            vfx.addSfx("BOING!", this.x, this.y - 48, "#FFFFFF", 18);
            break;
          }
          if (this.y >= p.top + 10 && this.y <= p.top + 48 && (input.up || this.vy < 180)) {
            this.mantle = {
              startX: p.right + BODY_RADIUS * 0.6,
              startY: this.y,
              endX: p.right - 24,
              endY: p.top,
              elapsed: 0,
            };
            this.wallSide = 0;
            return;
          }
          this.x = p.right + BODY_RADIUS * 0.7;
          this.vx = 0;
          foundWall = -1;
          foundWallPlat = p;
          break;
        }
      }
      }

      this.wallSide = foundWall;
      this.wallPlatform = foundWallPlat;
      if (foundWall !== 0) {
        this.face = foundWall;
        this.jumpsLeft = 2;
      }
    }

    const speed = Math.abs(this.vx);
    const nextPose: LuffyPose = this.wallSide !== 0 && !this.grounded
      ? this.vy < -25
        ? "wallClimb"
        : this.vy > 30
        ? "wallSlide"
        : "wallCling"
      : isBalloon
      ? "balloon"
      : !this.grounded
      ? this.vy < -150
        ? this.jumpsLeft === 0
          ? "doubleJump"
          : "jump"
        : "fall"
      : this.landSquashTimer > 0
      ? "landSquash"
      : input.wheelRunHeld && speed > 180
      ? "wheelRun"
      : speed > 220
      ? "run"
      : speed > 28
      ? "walk"
      : "idle";

    // Keep the same foot in phase across the walk/run threshold.
    if (nextPose === "walk" || nextPose === "run" || nextPose === "wheelRun") {
      const cycle = nextPose === "walk" ? 118 : nextPose === "run" ? 156 : 212;
      this.stride = (this.stride + Math.abs(this.x - prevX) / cycle) % 1;
    } else if (nextPose === "wallClimb") {
      this.stride = (this.stride + Math.abs(this.y - prevY) / 94) % 1;
    } else {
      this.stride = 0;
    }
    this.move(nextPose, dt);
  }
}
