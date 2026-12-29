export interface Drift {
  /** How far the page has been scrolled, for parallax. */
  scrolled: (px: number) => void;
  /** On the way up they rise out of the town behind the goals: 0 is still below the screen, 1 is all there. */
  rise: (k: number, climbed: number) => void;
  stop: () => void;
}

/** One small far-off lantern, drawn once and stamped many times. */
function sprite() {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 112;
  const g = c.getContext("2d")!;
  const halo = g.createRadialGradient(48, 58, 6, 48, 58, 48);
  halo.addColorStop(0, "rgba(255, 176, 74, 0.55)");
  halo.addColorStop(1, "rgba(255, 150, 50, 0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, 96, 112);
  const paper = g.createLinearGradient(0, 30, 0, 82);
  paper.addColorStop(0, "#ffb95e");
  paper.addColorStop(0.7, "#ffdf9c");
  paper.addColorStop(1, "#fff6d6");
  g.fillStyle = paper;
  g.beginPath();
  g.moveTo(31, 40);
  g.quadraticCurveTo(31, 30, 48, 30);
  g.quadraticCurveTo(65, 30, 65, 40);
  g.lineTo(60, 80);
  g.quadraticCurveTo(48, 84, 36, 80);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(110, 46, 16, 0.55)";
  g.lineWidth = 2;
  g.stroke();
  return c;
}

/** The rest of the festival's lanterns, far behind the goals and rising slowly. */
export function driftingLanterns(canvas: HTMLCanvasElement, still: boolean): Drift {
  const g = canvas.getContext("2d");
  if (!g) return { scrolled() {}, rise() {}, stop() {} };
  const stamp = sprite();
  const crowd = Array.from({ length: innerWidth < 700 ? 26 : 54 }, (_, i) => {
    const near = ((i * 0.618) % 1) ** 2;
    return { x: (i * 0.7548) % 1, y: (i * 0.5698) % 1, near, size: 16 + near * 46, phase: i * 1.7 };
  }).sort((a, b) => a.near - b.near);
  let scroll = 0;
  let climbed = 0;
  let risen = still ? 1 : 0;
  let raf = 0;
  let w = 0;
  let h = 0;
  const fit = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const draw = (now: number) => {
    const t = still ? 0 : now / 1000;
    g.clearRect(0, 0, w, h);
    for (const l of crowd) {
      const depth = 0.12 + l.near * 0.4;
      const tall = h + 160;
      const y = l.y * tall - t * (5 + l.near * 13) - scroll * depth + climbed * depth;
      const x = l.x * w + Math.sin(t * 0.35 + l.phase) * (6 + l.near * 12);
      g.globalAlpha = 0.5 + l.near * 0.45;
      g.drawImage(stamp, x - l.size / 2, (((y % tall) + tall) % tall) - 80 + (1 - risen) * tall * (1.05 + l.near * 0.5), l.size, l.size * 1.17);
    }
  };
  const loop = (now: number) => {
    draw(now);
    raf = requestAnimationFrame(loop);
  };
  const resize = () => {
    fit();
    draw(performance.now());
  };
  window.addEventListener("resize", resize);
  fit();
  if (still) draw(0);
  else raf = requestAnimationFrame(loop);
  return {
    scrolled(px) {
      scroll = px;
      if (still) draw(0);
    },
    rise(k, px) {
      risen = k;
      climbed = px;
    },
    stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    },
  };
}
