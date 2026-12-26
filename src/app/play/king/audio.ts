import type { Sea } from "./sim/sea";
import type { SeaEvent } from "./sim/types";

/** All sound effects are made here from noise and oscillators, so nothing has to download. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private effects!: GainNode;
  private drums!: GainNode;
  private noise!: AudioBuffer;
  private music: Record<"calm" | "boss", HTMLAudioElement> | null = null;
  private last = new Map<string, number>();
  private beat = 0;
  private nextBeat = 0;
  private heat = 0;
  private paused = false;
  private primed = false;
  constructor(public volume = 0.8, public musicVolume = 0.6) {}

  /** Browsers only allow sound after a key or a click. */
  wake() {
    if (this.ctx) {
      if (this.paused) return;
      if (this.ctx.state === "suspended") void this.ctx.resume();
      // Phones only let a track start from a touch, so both are opened on the first one
      if (this.music && !this.primed && navigator.userActivation?.isActive !== false) {
        this.primed = true;
        for (const m of Object.values(this.music)) void m.play().catch(() => { this.primed = false; });
      }
      return;
    }
    if (typeof AudioContext === "undefined") return;
    const ctx = (this.ctx = new AudioContext());
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 6;
    this.out = ctx.createGain();
    this.out.connect(squash).connect(ctx.destination);
    this.effects = ctx.createGain();
    this.drums = ctx.createGain();
    this.drums.gain.value = 0;
    this.effects.connect(this.out);
    this.drums.connect(this.out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const track = (name: string) => {
      const a = new Audio();
      a.src = a.canPlayType("audio/mp4") ? `/audio/${name}.m4a` : `/audio/${name}.ogg`;
      a.loop = true;
      a.volume = 0;
      a.preload = "auto";
      return a;
    };
    this.music = { calm: track("grand-line-lofi"), boss: track("drums-of-liberation") };
    if (this.paused) void ctx.suspend();
    else void this.music.calm.play().catch(() => {});
    this.setVolume(this.volume, this.musicVolume);
  }
  setVolume(volume: number, music: number) {
    this.volume = volume;
    this.musicVolume = music;
    if (this.ctx) this.out.gain.value = volume;
  }
  pause(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    if (!this.ctx || !this.music) return;
    if (on) {
      for (const m of Object.values(this.music)) m.pause();
      void this.ctx.suspend();
    } else {
      void this.ctx.resume();
    }
  }

  /* --------------------------------------------------------------- Voices */
  private env(at: number, peak: number, length: number, attack = 0.003, to: AudioNode = this.effects) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + length);
    g.connect(to);
    return g;
  }
  private hiss(peak: number, length: number, from: number, to: number, options: { q?: number; type?: BiquadFilterType; delay?: number; attack?: number; out?: AudioNode } = {}) {
    const t = this.ctx!.currentTime + (options.delay ?? 0);
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx!.createBiquadFilter();
    f.type = options.type ?? "lowpass";
    f.Q.value = options.q ?? 0.8;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + length);
    s.connect(f).connect(this.env(t, peak, length, options.attack, options.out));
    s.start(t, Math.random());
    s.stop(t + length + (options.attack ?? 0) + 0.05);
  }
  private tone(peak: number, length: number, from: number, to: number, options: { type?: OscillatorType; delay?: number; attack?: number; out?: AudioNode } = {}) {
    const t = this.ctx!.currentTime + (options.delay ?? 0);
    const o = this.ctx!.createOscillator();
    o.type = options.type ?? "sine";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    o.connect(this.env(t, peak, length, options.attack, options.out));
    o.start(t);
    o.stop(t + length + (options.attack ?? 0) + 0.05);
  }
  /** At most one of a kind every `gap` seconds, so volleys do not pile up into a roar. */
  private ready(key: string, gap: number) {
    const t = this.ctx!.currentTime;
    if (t - (this.last.get(key) ?? -9) < gap) return false;
    this.last.set(key, t);
    return true;
  }
  event(e: SeaEvent, sea: Sea) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const far = Math.min(1, Math.hypot(e.x - sea.hero.x, e.y - sea.hero.y) / 75);
    const v = 1 - far * 0.75;
    const r = 0.92 + Math.random() * 0.16;
    switch (e.type) {
      case "muzzle":
        if (e.shot === "player") {
          if (!this.ready("own", 0.03)) return;
          this.tone(0.5, 0.2, 150 * r, 38);
          this.hiss(0.36, 0.17, 3400 * r, 240);
          this.hiss(0.1, 0.5, 500, 90, { delay: 0.05 });
        } else if (this.ready("foe", 0.05)) {
          this.tone(0.24 * v, 0.17, 210 * r, 55);
          this.hiss(0.18 * v, 0.14, 1900 * r, 260);
        }
        break;
      case "hit":
        if (!this.ready("hit", 0.03)) return;
        if (e.heavy) {
          this.tone(0.18 * v, 0.24, 1250 * r, 900, { type: "triangle" });
          this.tone(0.1 * v, 0.3, 1870 * r, 1700);
        } else {
          this.hiss(0.32 * v, 0.1, 2600 * r, 500, { type: "bandpass", q: 1.4 });
          this.tone(0.2 * v, 0.08, 300 * r, 90, { type: "square" });
          if (e.critical) this.tone(0.2, 0.3, 880 * r, 1320, { type: "triangle" });
        }
        break;
      case "hurt":
        this.tone(0.7, 0.32, 120, 32);
        this.hiss(0.6, 0.35, 2200, 130);
        this.tone(0.16, 0.4, 330, 82, { type: "sawtooth" });
        break;
      case "splash":
        if (this.ready("splash", 0.06)) this.hiss(0.09 * v * e.size, 0.26 + e.size * 0.1, 1500 * r, 500, { type: "bandpass", attack: 0.03 });
        break;
      case "blast":
      case "sink": {
        if (!this.ready("blast", 0.05)) return;
        const n = Math.min(3, e.size);
        this.tone(0.5 * v, 0.35 + n * 0.12, 95 * r, 26);
        this.hiss(0.45 * v, 0.4 + n * 0.2, 1500, 70);
        if (e.type === "sink") for (let i = 0; i < 4; i++) this.hiss(0.16 * v, 0.05, 1700 * r + i * 260, 700, { delay: 0.1 + i * 0.075 * r, type: "bandpass", q: 3 });
        break;
      }
      case "dash":
        this.hiss(0.32, 0.26, 700, 3800, { type: "bandpass", q: 0.9, attack: 0.03 });
        break;
      case "perfect":
        this.tone(0.24, 0.6, 1320, 1318, { type: "triangle" });
        this.tone(0.17, 0.75, 1980, 1976, { type: "triangle", delay: 0.05 });
        this.hiss(0.2, 0.5, 5200, 400, { type: "bandpass", q: 2 });
        break;
      case "guard":
        this.tone(0.14, 0.12, 170, 260, { type: "square" });
        break;
      case "parry":
        if (!this.ready("parry", 0.05)) return;
        this.tone(0.38, 0.5, 1046, 1040, { type: "triangle" });
        this.tone(0.24, 0.65, 1568, 1560, { type: "triangle" });
        this.tone(0.14, 0.4, 2637, 2620);
        this.hiss(0.42, 0.07, 7000, 2500, { type: "highpass" });
        this.tone(0.4, 0.18, 130, 50);
        break;
      case "fruit": {
        this.tone(0.55, 0.6, 85, 30);
        if (e.fruit === "rubber") this.tone(0.3, 0.3, 160, 640, { type: "triangle" });
        if (e.fruit === "flame") this.hiss(0.6, 1, 900, 3000, { attack: 0.1 });
        if (e.fruit === "frost") for (let i = 0; i < 6; i++) this.tone(0.11, 0.35, 1900 + i * 340, 2600 + i * 300, { type: "triangle", delay: i * 0.035 });
        if (e.fruit === "thunder") for (let i = 0; i < 4; i++) this.hiss(0.5, 0.12, 7000, 900, { delay: i * 0.06 });
        if (e.fruit === "quake") { this.tone(0.8, 1.2, 60, 24); this.hiss(0.5, 0.9, 420, 60, { delay: 0.05 }); }
        break;
      }
      case "coin":
        if (this.ready("coin", 0.045)) {
          this.tone(0.09, 0.09, 1318 * r, 1318 * r, { type: "square" });
          this.tone(0.09, 0.2, 1760 * r, 1760 * r, { type: "square", delay: 0.06 });
        }
        break;
      case "heal":
        [523, 659, 784].forEach((f, i) => this.tone(0.15, 0.3, f, f, { type: "triangle", delay: i * 0.07 }));
        break;
      case "bump":
        if (this.ready("bump", 0.3)) {
          this.tone(0.3, 0.15, 90, 45);
          this.hiss(0.22, 0.2, 900, 200, { type: "bandpass" });
        }
        break;
      case "warn":
        if (!this.ready("warn-" + e.tone, 0.08)) return;
        if (e.tone === "red") {
          this.tone((e.mine ? 0.34 : 0.16) * v, 0.13, 190, 118, { type: "square" });
          if (e.mine) this.tone(0.22, 0.1, 190, 118, { type: "square", delay: 0.15 });
        } else this.tone((e.mine ? 0.15 : 0.09) * v, 0.09, 1200, 1190, { type: "triangle" });
        break;
      case "charge":
        this.tone(0.18 * v, 0.6, 110, 330, { type: "sawtooth", attack: 0.25 });
        break;
      case "phase":
      case "roar": {
        const low = e.foe === "seaking" ? 95 : 70;
        this.tone(0.5 * v, 1.1, low, low * 0.5, { type: "sawtooth", attack: 0.12 });
        this.tone(0.3 * v, 1.1, low * 1.51, low * 0.7, { type: "square", attack: 0.12 });
        this.hiss(0.45 * v, 1.1, 700, 150, { attack: 0.1 });
        break;
      }
      case "gate":
        for (let i = 0; i < 12; i++) this.tone(0.13, 0.08, 320 + Math.random() * 260, 180, { type: "square", delay: i * 0.1 });
        this.tone(0.5, 1.4, 60, 30, { delay: 0.2 });
        break;
      case "capture":
        [392, 523, 659, 784, 1046].forEach((f, i) => { this.tone(0.2, 0.45, f, f, { type: "square", delay: i * 0.12 }); this.tone(0.16, 0.5, f / 2, f / 2, { type: "sawtooth", delay: i * 0.12 }); });
        break;
      case "dock":
        [880, 660].forEach((f, i) => this.tone(0.2, 0.9, f, f, { delay: i * 0.22 }));
        break;
      case "chain":
        if (this.ready("chain", 0.04)) this.hiss(0.24 * v, 0.09, 6500, 1500, { type: "highpass" });
        break;
      case "crack":
        this.hiss(0.5 * v, 0.4, 2800, 130);
        this.tone(0.4 * v, 0.4, 75, 30);
        break;
      case "bolt":
        this.hiss(0.7 * v, 0.14, 8000, 800);
        this.hiss(0.45 * v, 1.4, 400, 50, { delay: 0.06 });
    }
  }
  click() {
    if (this.ctx) this.tone(0.12, 0.07, 620, 880, { type: "triangle" });
  }
  private was = { dashes: 1 };
  /** Small signals for things the eye misses in a fight. */
  private signals(sea: Sea) {
    const { was } = this;
    if (sea.dashes > was.dashes && sea.inCombat) this.tone(0.07, 0.07, 700, 1050, { type: "triangle" });
    if (sea.hero.hp <= 2 && sea.hero.hp > 0 && sea.phase === "sail" && this.ready("low", 1.1)) {
      this.tone(0.2, 0.12, 74, 50);
      this.tone(0.15, 0.12, 70, 46, { delay: 0.17 });
    }
    was.dashes = sea.dashes;
  }
  /** Follows the fight: calm music at sea, war drums on top in combat, the boss theme for captains. */
  update(sea: Sea, dt: number) {
    if (this.paused || !this.ctx || !this.music || this.ctx.state !== "running") return;
    this.signals(sea);
    const boss = !!sea.boss && sea.phase !== "sunk";
    const fight = sea.inCombat && !boss && sea.phase === "sail";
    this.heat += ((fight ? 1 : 0) - this.heat) * Math.min(1, dt * (fight ? 3 : 0.8));
    const level = this.volume * this.musicVolume;
    const fade = (m: HTMLAudioElement, to: number) => {
      const next = m.volume + (to - m.volume) * Math.min(1, dt * 2.2);
      m.volume = Math.max(0, Math.min(1, next));
      if (to > 0.01 && m.paused) void m.play().catch(() => {});
      if (to < 0.01 && m.volume < 0.012 && !m.paused) m.pause();
    };
    fade(this.music.calm, boss ? 0 : level * (0.55 - this.heat * 0.2) * (sea.phase === "sunk" ? 0.4 : 1));
    fade(this.music.boss, boss ? level * 0.75 : 0);
    this.drums.gain.value = this.heat * this.musicVolume;
    if (this.heat < 0.04) {
      this.nextBeat = 0;
      return;
    }
    // Sixteenth notes at 132 beats a minute, scheduled a little ahead
    const now = this.ctx.currentTime;
    if (!this.nextBeat || this.nextBeat < now - 0.3) this.nextBeat = now + 0.02;
    while (this.nextBeat < now + 0.09) {
      const i = this.beat++ % 32;
      const delay = this.nextBeat - now;
      const out = this.drums;
      if ("x..x..x.x..x..xxx..x..x.x.xxx.x."[i] === "x") {
        this.tone(0.32, 0.24, 98, 44, { delay, out });
        this.hiss(0.07, 0.05, 900, 200, { delay, out });
      }
      if ("....o.......o.......o.......o.oo"[i] === "o") this.hiss(0.13, 0.09, 3300, 1300, { delay, out, type: "bandpass" });
      if (i % 2 === 0) this.hiss(0.022, 0.03, 8000, 7000, { delay, out, type: "highpass" });
      const root = [55, 55, 65.4, 49][Math.floor(i / 8)];
      if (i % 4 === 0 || i % 8 === 3) this.tone(0.13, 0.19, root, root, { delay, out, type: "sawtooth" });
      this.nextBeat += 60 / 132 / 4;
    }
  }
  dispose() {
    if (this.music) for (const m of Object.values(this.music)) { m.pause(); m.removeAttribute("src"); }
    void this.ctx?.close();
    this.ctx = null;
  }
}
