import { Bout, Side, TICK, idlePad } from "./bout";
import type { Cast } from "./cast";
import type { Hands } from "./input";
import type { Mind } from "./mind";
import type { Hud, Players, Scene } from "./scene";
import type { Sound } from "./sound";
import { Stage, ease, gold, ink, lettering, paper } from "./stage";

export type RunnerHooks = {
  hud: (hud: Hud, score: [number, number]) => void;
  /** Bout is decided and the closing beat has played. */
  done: (won: boolean, reason: string) => void;
};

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
  ) {}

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

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (this.paused || !real) {
      if (!this.paused) this.paint(0);
      return;
    }
    this.advance(real);
    this.paint(real);
  };

  private say(word: string) {
    this.word = word;
    this.wordAt = this.scene.now;
  }
  private advance(real: number) {
    const { bout, scene } = this;
    this.clock += real;
    if (this.phase === "count") {
      const beat = Math.floor(this.clock / 0.45);
      if (beat !== this.called) {
        this.called = beat;
        if (beat < 3) {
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
      if (t > 2.15) {
        this.phase = "over";
        this.hooks.done(bout.verdict!.winner === 0, bout.verdict!.reason);
      }
    }
    this.debt += real * this.speed;
    let guard = 0;
    while (this.debt >= TICK && guard++ < 24) {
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
    scene.draw();
    stage.close();
    const age = scene.now - this.wordAt;
    if (this.word && age < 0.62) {
      const { pen: c } = stage,
        k = age < 0.09 ? 0.5 + (age / 0.09) * 0.75 : Math.max(1, 1.25 - (age - 0.09) * 3);
      const size = Math.min(stage.w * 0.2, stage.h * 0.24, 150) * k * (age > 0.5 ? (0.62 - age) / 0.12 : 1);
      if (size > 1) lettering(c, this.word, stage.w / 2, stage.inset.top + (stage.h - stage.inset.top - stage.inset.bottom) * 0.42, size, this.word === "FIGHT!" ? gold : paper, { edge: ink, tilt: -0.05 });
    }
    this.hooks.hud(scene.hud(), this.bout.score);
  }
}

export type { Players };
