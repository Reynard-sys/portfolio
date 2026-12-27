import { Bout, Side, TICK, idlePad } from "./bout";
import type { Cast } from "./cast";
import type { Hands } from "./input";
import type { Mind } from "./mind";
import type { Hud, Players, Scene } from "./scene";
import type { Sound } from "./sound";
import { drawTimingBar } from "./timing";
import { settings } from "./settings";
import { Stage, ease, gold, ink, lettering, paper } from "./stage";

export type RunnerHooks = {
  hud: (hud: Hud, score: [number, number]) => void;
  /** Bout is decided and the closing beat has played. */
  done: (won: boolean, reason: string) => void;
};

/**
 * Screen clocks wobble by a hair, which made one frame in twenty move one step or three instead of two.
 * A frame that is nearly a whole number of steps counts as exactly that many.
 */
export function steady(real: number) {
  const steps = Math.round(real / TICK);
  return steps && Math.abs(real - steps * TICK) < TICK * 0.15 ? steps * TICK : real;
}

/** Fixed-step loop, opening call, slow motion on the last hit, closing beat. */
export class Runner {
  private raf = 0;
  private last = 0;
  private debt = 0;
  private phase: "count" | "live" | "close" | "over" = "count";
  private clock = 0;
  private called = -1;
  private speed = 1;
  private word = "";
  private wordAt = 0;
  private goal = 0;
  paused = false;

  constructor(
    readonly bout: Bout,
    private mind: Mind<Bout>,
    private scene: Scene,
    private stage: Stage,
    private hands: Hands,
    private sound: Sound,
    private hooks: RunnerHooks,
    /** Tests and demos can drive the left side with a second mind. */
    private pilot?: Mind<Bout>,
    /** A rematch skips the three-count. */
    private quick = false,
  ) {}
  private skip = false;
  /** 0 to 1: how close the duel is to ending. The band builds with it. */
  private pressure(goal: number) {
    const [a, b] = this.bout.score;
    if (goal < 2) return 0.25 + Math.min(0.5, this.bout.time / 80);
    const top = Math.max(a, b) / Math.max(1, goal - 1),
      both = Math.min(a, b) / Math.max(1, goal - 1);
    return Math.min(1, 0.2 + 0.4 * Math.min(1, top) + 0.4 * Math.min(1, both));
  }

  start() {
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  stop() {
    cancelAnimationFrame(this.raf);
  }
  pause(on: boolean) {
    this.paused = on;
    this.last = 0;
    this.hands.clear();
  }

  /** Shake and flash switch, from the pause menu. */
  calm(on: boolean) {
    this.stage.calm = on || matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.scene.fx.calm = this.stage.calm;
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = this.last ? steady(Math.min(0.1, (now - this.last) / 1000)) : 0;
    this.last = now;
    if (real && !this.paused) this.pace(real);
    if (this.paused || !real) {
      if (!this.paused) this.paint(0);
      return;
    }
    this.advance(real);
    this.paint(real);
  };

  private slow = 0;
  /** A screen that keeps missing frames gets a slightly softer picture instead of a stutter. */
  private pace(real: number) {
    this.slow = Math.max(0, this.slow + (real > 0.022 ? 1 : -0.35));
    if (this.slow < 24) return;
    this.slow = 0;
    this.stage.soften();
  }
  private say(word: string) {
    this.word = word;
    this.wordAt = this.scene.now;
  }
  private advance(real: number) {
    const { bout, scene } = this;
    this.clock += real;
    if (this.phase === "count") {
      const beat = Math.floor(this.clock / 0.45) + (this.quick ? 2 : 0);
      if (beat !== this.called) {
        this.called = beat;
        if (beat < 3 && this.quick) this.say("");
        else if (beat < 3) {
          this.say(String(3 - beat));
          this.sound.play("count", 0.6, 1 + beat * 0.06);
        } else {
          this.say("FIGHT!");
          this.sound.play("go");
          this.phase = "live";
          bout.live = true;
          this.hands.clear();
        }
      }
    }
    // The last hit plays out slowly, then the world comes back up to speed.
    if (this.phase === "close") {
      const t = this.clock;
      this.speed = t < 0.75 ? 0.22 : ease(this.speed, 1, 6, real);
      const pad = this.hands.read(),
        down = pad.a || pad.b;
      // A fresh press skips the rest. One held over from the fight does not.
      const skip = t > 0.9 && down && !this.skip;
      if (t <= 0.9 || !down) this.skip = down;
      if (t > 2.15 || skip) {
        this.phase = "over";
        this.hooks.done(bout.verdict!.winner === 0, bout.verdict!.reason);
      }
    }
    this.debt += real * this.speed * settings.speed;
    let guard = 0;
    while (this.debt >= TICK - 1e-6 && guard++ < 24) {
      this.debt -= TICK;
      const live = this.phase === "live";
      bout.step([live ? (this.pilot?.think() ?? this.hands.read()) : idlePad(), live ? this.mind.think() : idlePad()]);
      if (bout.cues.length) {
        for (const c of bout.cues) scene.cue(c);
        bout.cues.length = 0;
      }
      if (bout.verdict && this.phase === "live") {
        this.phase = "close";
        this.clock = 0;
        this.sound.stopBand();
        this.sound.duck(1);
      }
    }
    if (guard >= 24) this.debt = 0;
    this.sound.heat = this.pressure(this.goal);
    scene.step(real * (this.phase === "close" ? Math.max(0.3, this.speed) : 1));
  }

  private paint(real: number) {
    const { stage, scene } = this;
    let focus = scene.focus();
    if (this.phase === "close" || this.phase === "over") {
      const at = scene.spot(this.bout.verdict!.winner as Side),
        w = focus.w * (stage.calm ? 0.9 : 0.62),
        h = focus.h * (stage.calm ? 0.9 : 0.62);
      focus = { x: at.x - w / 2, y: at.y - h / 2, w, h };
    }
    stage.follow(focus, real, this.phase === "close" ? 4.5 : 7);
    stage.open();
    scene.cast.frame(stage.pen, scene.now);
    scene.draw();
    stage.close();
    const age = scene.now - this.wordAt;
    if (this.word && age < 0.62) {
      const { pen: c } = stage,
        k = age < 0.09 ? 0.5 + (age / 0.09) * 0.75 : Math.max(1, 1.25 - (age - 0.09) * 3);
      const size = Math.min(stage.w * 0.2, stage.h * 0.24, 150) * k * (age > 0.5 ? (0.62 - age) / 0.12 : 1);
      if (size > 1) lettering(c, this.word, stage.w / 2, stage.inset.top + (stage.h - stage.inset.top - stage.inset.bottom) * 0.42, size, this.word === "FIGHT!" ? gold : paper, { edge: ink, tilt: -0.05 });
    }
    const hud = scene.hud();
    if (this.phase !== "live") hud.timing = undefined;
    if (hud.timing) drawTimingBar(stage, hud.timing);
    if (hud.hint) hud.hint = this.stage.keyed(hud.hint);
    this.goal = hud.goal;
    this.hooks.hud(hud, this.bout.score);
  }
}

export type { Players };
