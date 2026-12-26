/** Rotation, scale and skew an element ends up with on screen, leaving out where it is. */
function linear(el: HTMLElement) {
  let m = new DOMMatrix();
  for (let at: HTMLElement | null = el; at; at = at.parentElement) {
    const css = getComputedStyle(at);
    if (css.transform === "none" && css.rotate === "none" && css.scale === "none") continue;
    const own = new DOMMatrix();
    if (css.rotate !== "none") own.rotateSelf(parseFloat(css.rotate) || 0);
    if (css.scale !== "none") {
      const [x, y = x] = css.scale.split(" ").map(Number);
      own.scaleSelf(x, y);
    }
    if (css.transform !== "none") own.multiplySelf(new DOMMatrix(css.transform));
    own.e = own.f = 0;
    m = own.multiply(m);
  }
  return m;
}

/** The outline of a card in its own box. Poneglyphs are cut stone, everything else is a sheet. */
function outline(el: HTMLElement, w: number, h: number) {
  const path = new Path2D();
  const css = getComputedStyle(el);
  const depth = el.classList.contains("op-poneglyph-frame") ? parseFloat(css.getPropertyValue("--poneglyph-depth")) || 0 : 0;
  if (!depth) {
    path.roundRect(0, 0, w, h, Math.min(parseFloat(css.borderTopLeftRadius) || 0, w / 2, h / 2));
    return path;
  }
  const points = [[0, depth * 0.5], [depth * 1.25, 0], [w, 0], [w, h - depth * 0.75], [w - depth, h], [0, h]];
  for (const [x, y] of points) path.lineTo(el.dataset.side === "left" ? w - x : x, y);
  path.closePath();
  return path;
}

/**
 * Clears a card's shape out of a drawing that covers the page, so the drawing seems to
 * pass behind that card and in front of whatever the card is pinned to.
 */
export function cutOut(c: CanvasRenderingContext2D, el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const w = el.offsetWidth || box.width;
  const h = el.offsetHeight || box.height;
  const m = linear(el);
  // Under perspective the flat matrix is only close, so fit it to the size seen on screen
  const fitX = box.width / (Math.abs(m.a) * w + Math.abs(m.c) * h || 1);
  const fitY = box.height / (Math.abs(m.b) * w + Math.abs(m.d) * h || 1);
  c.save();
  c.translate(box.left + box.width / 2, box.top + box.height / 2);
  c.scale(fitX, fitY);
  c.transform(m.a, m.b, m.c, m.d, 0, 0);
  c.translate(-w / 2, -h / 2);
  const path = outline(el, w, h);
  c.shadowColor = "#12020acc";
  c.shadowBlur = 26;
  c.shadowOffsetY = 12;
  c.fillStyle = "#12020a";
  c.fill(path);
  c.shadowColor = "transparent";
  c.globalCompositeOperation = "destination-out";
  c.fill(path);
  c.restore();
}
