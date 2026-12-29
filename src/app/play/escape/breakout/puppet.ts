import { bandsOf, closeBands, keep, type Band } from "./sheets";
import { EDGE, MIST, type Room } from "./ink";
import type { Pen } from "../cel";
import type { Part, Spot } from "./joints";

/**
 * Drawings that bend. Each cel is a 16×16 sheet of rubber pinned to a few joints,
 * so a guard breathes, swings from the shoulder and wobbles when struck.
 * One WebGL canvas bends every visible character, and the 2D scene copies them in.
 */

/** Joints in cel pixels. A limb is a path from its root to its tip. */
export type Joint = readonly [number, number];
export type Rig = {
  feet: number;
  hip: Joint;
  chest: Joint;
  /** Neck, then crown. */
  head?: readonly [Joint, Joint];
  /** Shoulder, hand, then weapon tip. */
  arm?: readonly Joint[];
  off?: readonly Joint[];
  tail?: readonly Joint[];
  wingA?: readonly Joint[];
  wingB?: readonly Joint[];
  /** Hem of a coat, or the ends of dripping venom. */
  hem?: Joint;
  /** Lower jaw. */
  jaw?: Joint;
  footA?: Joint;
  footB?: Joint;
};

/** How a pose is bent. Angles in radians, distances in cel pixels, all zero at rest. */
export type Bend = {
  /** Whole body, about the feet. */
  x: number; y: number; rot: number; sx: number; sy: number;
  /** The spine curves forward (+) or back (−). */
  lean: number;
  head: number; jaw: number; arm: number; off: number; tail: number; wing: number; hem: number;
  /** Chest swells with breath. */
  chest: number;
  /** Feet lift and swing for a walk. */
  stepA: number; stepB: number; liftA: number; liftB: number;
};
export const REST: Bend = {
  x: 0, y: 0, rot: 0, sx: 1, sy: 1, lean: 0, head: 0, jaw: 0, arm: 0, off: 0, tail: 0, wing: 0, hem: 0,
  chest: 0, stepA: 0, stepB: 0, liftA: 0, liftB: 0,
};
export const bendKeys = Object.keys(REST) as (keyof Bend)[];

/** Colour that washes over a character: a hit, frost, fire, the light of the room. */
export type Wash = {
  /** The room he stands in, whose ink and colour he takes. */
  room?: Room;
  flash: number;
  tint: readonly [number, number, number];
  amount: number;
  rim: readonly [number, number, number];
  /** 0 is whole, 1 is gone. */
  burn: number;
  shade: number;
};

const N = 15;
/** Atlases kept on the graphics card at once. More kinds than this never share a screen. */
const HELD = 9;
const VERTS = (N + 1) * (N + 1);
/** Room around the cel for a raised axe or a thrown-back head. */
const PAD = 0.42;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Which mesh corners have ink under them, so a fallen body can be laid on what is really drawn. */
const inked = new Map<string, Uint8Array>();
let inkBuf: HTMLCanvasElement | null = null;
let inkCtx: CanvasRenderingContext2D | null = null;
function ink(p: Puppet) {
  const key = `${p.sheet.src}:${p.sx}:${p.sy}`;
  let found = inked.get(key);
  if (found) return found;
  // Crop only the single p.size x p.size cel instead of copying an entire multi-megapixel atlas.
  inkBuf ??= document.createElement("canvas");
  if (inkBuf.width !== p.size || inkBuf.height !== p.size) {
    inkBuf.width = inkBuf.height = p.size;
    inkCtx = inkBuf.getContext("2d", { willReadFrequently: true })!;
  }
  const c = inkCtx!;
  c.clearRect(0, 0, p.size, p.size);
  c.drawImage(p.sheet, p.sx, p.sy, p.size, p.size, 0, 0, p.size, p.size);
  const { data } = c.getImageData(0, 0, p.size, p.size);
  inked.set(key, (found = new Uint8Array(VERTS)));
  for (let r = 0, i = 0; r <= N; r++)
    for (let q = 0; q <= N; q++, i++) {
      let hits = 0;
      for (let dy = -6; dy <= 6; dy += 3)
        for (let dx = -6; dx <= 6; dx += 3) {
          const x = Math.round((q / N) * p.size) + dx;
          const y = Math.round((r / N) * p.size) + dy;
          if (x >= 0 && y >= 0 && x < p.size && y < p.size && data[(y * p.size + x) * 4 + 3] > 120) hits++;
        }
      if (hits > 6) found[i] = 1;
    }
  return found;
}

/** Weight of a point on a limb: 1 along it, fading to 0 off it and at its root. */
function grip(px: number, py: number, path: readonly Joint[], reach: number, steel = 0) {
  let best = 1e9;
  let along = 0;
  let run = 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const dx = path[i][0] - ax;
    const dy = path[i][1] - ay;
    const len = Math.hypot(dx, dy) || 1;
    const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (len * len)));
    const d = Math.hypot(px - ax - dx * u, py - ay - dy * u);
    if (d < best) {
      best = d;
      along = (run + u * len) / (total || 1);
    }
    run += len;
  }
  // An axe head is wider than the arm that swings it, and it is steel: it turns as one piece
  const wide = reach + steel * smooth(0.55, 0.85, along);
  return (1 - smooth(wide * (steel && along > 0.6 ? 0.8 : 0.45), wide, best)) * smooth(0, 0.34, along);
}

type Weights = {
  arm: Float32Array; off: Float32Array; tail: Float32Array; wingA: Float32Array; wingB: Float32Array;
  head: Float32Array; jaw: Float32Array; hem: Float32Array; chest: Float32Array;
  footA: Float32Array; footB: Float32Array; spine: Float32Array;
};
const weighed = new WeakMap<Rig, Weights>();

/** Skinning weights never change, so each pose is weighed once. */
function weigh(rig: Rig, size: number): Weights {
  const known = weighed.get(rig);
  if (known) return known;
  const make = () => new Float32Array(VERTS);
  const w: Weights = {
    arm: make(), off: make(), tail: make(), wingA: make(), wingB: make(), head: make(), jaw: make(),
    hem: make(), chest: make(), footA: make(), footB: make(), spine: make(),
  };
  const unit = size / 288;
  for (let r = 0, i = 0; r <= N; r++)
    for (let q = 0; q <= N; q++, i++) {
      const px = (q / N) * size;
      const py = (r / N) * size;
      if (rig.arm) w.arm[i] = grip(px, py, rig.arm, 46 * unit, rig.arm.length > 2 ? 34 * unit : 0);
      if (rig.off) w.off[i] = grip(px, py, rig.off, 40 * unit) * (1 - w.arm[i]);
      if (rig.tail) w.tail[i] = grip(px, py, rig.tail, 44 * unit);
      if (rig.wingA) w.wingA[i] = grip(px, py, rig.wingA, 62 * unit);
      if (rig.wingB) w.wingB[i] = grip(px, py, rig.wingB, 62 * unit);
      const limb = Math.max(w.arm[i], w.off[i], w.tail[i], w.wingA[i], w.wingB[i]);
      if (rig.head) {
        const [[nx, ny], [cx, cy]] = rig.head;
        const reach = Math.max(34 * unit, Math.hypot(cx - nx, cy - ny) * 0.92);
        const d = Math.hypot(px - (nx + cx) / 2, py - (ny + cy) / 2);
        w.head[i] = (1 - smooth(reach * 0.55, reach * 1.15, d)) * (1 - limb);
      }
      if (rig.jaw) w.jaw[i] = 1 - smooth(8 * unit, 34 * unit, Math.hypot(px - rig.jaw[0], py - rig.jaw[1]));
      if (rig.hem)
        w.hem[i] = smooth(rig.chest[1], rig.hem[1], py) * (1 - smooth(20 * unit, 84 * unit, Math.abs(px - rig.hem[0]))) * (1 - w.arm[i]);
      const cd = Math.hypot(px - rig.chest[0], py - rig.chest[1]);
      w.chest[i] = (1 - smooth(24 * unit, 82 * unit, cd)) * (1 - limb * 0.7);
      // Legs start at the hip and are strongest at the sole
      const low = smooth(rig.hip[1] + 4 * unit, rig.feet, py);
      if (rig.footA && rig.footB) {
        const a = Math.hypot(px - rig.footA[0], (py - rig.footA[1]) * 0.55);
        const b = Math.hypot(px - rig.footB[0], (py - rig.footB[1]) * 0.55);
        const share = b / (a + b || 1);
        w.footA[i] = low * smooth(0.36, 0.64, share) * (1 - w.arm[i]);
        w.footB[i] = low * smooth(0.36, 0.64, 1 - share) * (1 - w.arm[i]);
      }
      w.spine[i] = Math.max(0, (rig.hip[1] - py) / Math.max(1, rig.hip[1]));
    }
  weighed.set(rig, w);
  return w;
}

/** Outline width matching the hero's bold cel contour, with room around the cel. */
const PEN = 2.05;
const LIP = PEN + 1.5;
const BARE = [0, 0, 0] as const, FULL = [1, 1, 1] as const;
const VS = `attribute vec2 p;attribute vec2 t;varying vec2 v;void main(){v=t;gl_Position=vec4(p,0.,1.);}`;
// The sheet is read everywhere and masked after. Reading it only inside a drawing, or only where a pixel is
// see-through, leaves the GPU to guess how blurred a copy to use along the border, and it drew a faint box there.
const FS = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 cell;uniform vec2 px;
uniform float flash,amount,burn,shade,mist,fx,share;uniform vec2 line,rimPx;uniform vec3 tint,rim,ink,amb,haze,deep;
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec4 at(vec2 q){vec2 k=step(cell.xy,q)*step(q,cell.zw);return texture2D(s,q)*k.x*k.y;}
void main(){vec4 c=at(v);
float vy=clamp((v.y-cell.y)/max(1e-4,cell.w-cell.y),0.,1.);
vec3 q=c.rgb*shade;
if(share>0.){
  vec3 vc=mix(haze,deep,vy);
  float va=mix(.06,.34,vy)*share;
  q=mix(q*amb,vc*c.a,va);
  float up=at(v+vec2(-fx,-1.)*rimPx).a;
  float edge=c.a*(1.-up);
  q=mix(q,rim*c.a,edge*.48);
}else{
  q=mix(q*amb,haze*c.a,mist);
}
float l=dot(q,vec3(.3,.59,.11));
q=mix(q,tint*(l*1.5+.16*c.a),amount);
if(flash>0.)q=mix(q,vec3(.953,.929,.878)*c.a,flash);
else if(flash<0.)q=mix(q,max(ink,vec3(.043,.027,.086))*c.a,-flash);
float k=1.;
if(burn>0.){
  float sb=floor(burn*8.+.5)/8.;
  vec2 wp=(v-cell.xy)/max(vec2(1e-4),rimPx);
  float d=n(wp*.11)*.72+n(wp*.24)*.28;
  float cut=sb*1.08;
  k=step(cut,d);
  float charBand=step(cut,d)*(1.-step(cut+.09,d));
  q=mix(q,max(ink,vec3(.04,.025,.07))*c.a,charBand*.85);
}
float o=0.;
if(line.x>0.){vec2 d=line*.7071,h=line*.55;
o=max(max(max(at(v+vec2(line.x,0.)).a,at(v-vec2(line.x,0.)).a),max(at(v+vec2(0.,line.y)).a,at(v-vec2(0.,line.y)).a)),
max(max(at(v+d).a,at(v-d).a),max(at(v+vec2(d.x,-d.y)).a,at(v+vec2(-d.x,d.y)).a)));
o=max(o,max(max(at(v+vec2(h.x,0.)).a,at(v-vec2(h.x,0.)).a),max(at(v+vec2(0.,h.y)).a,at(v-vec2(0.,h.y)).a)));
o=smoothstep(.08,.45,o);}
q+=ink*o*(1.-c.a);
float a=c.a+o*(1.-c.a);
gl_FragColor=vec4(q*k,a*k);}`;

/** One finished drawing in an atlas. The foot point is measured from its top left corner. */
export type Cel = { x: number; y: number; w: number; h: number; ax: number; ay: number; /** World units to one atlas pixel. */ k: number };
type Slot = { x: number; y: number; w: number; h: number };
export type Puppet = {
  sheet: HTMLImageElement;
  /** Cel rectangle in the sheet. */
  sx: number; sy: number; size: number;
  rig: Rig;
  bend: Bend;
  wash: Wash;
  /** Height the full cel is drawn at. */
  height: number;
  /** A frame of drawn animation, shown exactly as it was drawn. The joints and the bend are then ignored. */
  cel?: Cel;
  slot?: Slot;
  /** Where the weapon (or the snout) really is after bending, from the feet, facing right. */
  tip: [number, number];
  /** The same for the mouth, hands, shoulders and so on. */
  at?: Partial<Record<Part, Spot>>;
  /** How far under the floor the feet are, for someone sinking or rising. */
  sunk?: number;
  /** A body on its way down or lying there. Whatever part hangs lowest rests on the floor. */
  lies?: boolean;
  /** Facing direction on screen (+1 right, -1 left) so upper-left rim stays world-aligned. */
  face?: number;
};

type TexInfo = { tex: WebGLTexture; w: number; h: number };
type UploadJob = { size: number; w?: number; h?: number; nw?: number; nh?: number; bands?: Band[]; tex?: WebGLTexture };
type SheetHint = { ppw: number; drawScale: number; onUploaded?: () => void };
const hints = new WeakMap<HTMLImageElement, SheetHint>();

/** Registers display scale metadata and an optional post-upload release callback for a sheet. */
export function hintSheet(img: HTMLImageElement, ppw: number, drawScale = 1, onUploaded?: () => void) {
  hints.set(img, { ppw, drawScale, onUploaded });
}

class Stage {
  canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private lost = false;
  private at: Record<string, WebGLUniformLocation | null> = {};
  /** Oldest first. An atlas nobody has used for a while gives its memory back. */
  private textures = new Map<HTMLImageElement, TexInfo>();
  private verts = new Float32Array(VERTS * 4);
  private packedH = 0;
  private prevPackedH = 0;
  private smallFrames = 0;
  private lastDensity = 1;
  private stripCanvas: HTMLCanvasElement | null = null;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 1024;
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.lost = false;
      this.textures.clear();
      for (const job of this.jobs.values()) closeBands(job.bands);
      this.jobs.clear();
      this.prevPackedH = this.canvas.height;
      this.boot();
    });
    this.boot();
  }

  get ready() {
    return !!this.gl && !this.lost;
  }

  has(img?: HTMLImageElement) {
    return !!img && this.textures.has(img);
  }

  private boot() {
    const gl = (this.gl =
      this.gl ?? this.canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false }) as WebGLRenderingContext | null);
    if (!gl) return;
    const make = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, "p");
    gl.bindAttribLocation(prog, 1, "t");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.gl = null;
      return;
    }
    gl.useProgram(prog);
    for (const u of ["s", "cell", "px", "flash", "amount", "burn", "shade", "tint", "rim", "mist", "line", "rimPx", "ink", "amb", "haze", "deep", "fx", "share"])
      this.at[u] = gl.getUniformLocation(prog, u);
    const index = new Uint16Array(N * N * 6);
    for (let r = 0, i = 0; r < N; r++)
      for (let q = 0; q < N; q++) {
        const a = r * (N + 1) + q;
        index.set([a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1], i);
        i += 6;
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST);
  }

  private texture(img: HTMLImageElement) {
    const gl = this.gl!, info = this.textures.get(img);
    if (!info) return;
    this.textures.delete(img);
    this.textures.set(img, info);
    gl.bindTexture(gl.TEXTURE_2D, info.tex);
  }

  private dims(img: HTMLImageElement): [number, number] {
    const info = this.textures.get(img);
    return info ? [info.w, info.h] : [img.naturalWidth, img.naturalHeight];
  }

  private smooth() {
    const gl = this.gl!;
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private jobs = new Map<HTMLImageElement, UploadJob>();
  /** When each sheet was last wanted, so nothing near is thrown out to make room. */
  private wanted = new WeakMap<HTMLImageElement, number>();
  private awaiting = new WeakSet<HTMLImageElement>();

  private targetScale(img: HTMLImageElement) {
    const most = this.gl!.getParameter(this.gl!.MAX_TEXTURE_SIZE) as number;
    const h = hints.get(img);
    const base = h ? keep(h.ppw, h.drawScale, this.lastDensity) : keep();
    const fit = Math.max(img.naturalWidth, img.naturalHeight) > most ? most / Math.max(img.naturalWidth, img.naturalHeight) : 1;
    return Math.min(base, fit);
  }

  private finish(img: HTMLImageElement, tex: WebGLTexture, nw: number, nh: number) {
    this.smooth();
    this.jobs.delete(img);
    this.textures.set(img, { tex, w: nw, h: nh });
    hints.get(img)?.onUploaded?.();
  }

  /** Uploads a ready sheet immediately when an on-screen character needs it this frame. */
  private uploadNow(img: HTMLImageElement): boolean {
    const gl = this.gl!;
    const existing = this.jobs.get(img);
    if (existing?.bands) {
      if (!existing.tex) {
        existing.tex = this.room();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, existing.w!, existing.h!, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      } else gl.bindTexture(gl.TEXTURE_2D, existing.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      while (existing.bands.length) {
        const band = existing.bands.shift()!;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, band.dy, gl.RGBA, gl.UNSIGNED_BYTE, band.bits);
        band.bits.close();
      }
      this.finish(img, existing.tex, existing.nw!, existing.nh!);
      return true;
    }
    if (!img.complete || !img.naturalWidth) return false;
    // Cancel any pending async job (its resolution will close any bitmaps it creates).
    if (existing) {
      if (existing.tex) gl.deleteTexture(existing.tex);
      this.jobs.delete(img);
    }
    const nw = img.naturalWidth, nh = img.naturalHeight;
    const s = this.targetScale(img);
    const tex = this.room();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    if (s >= 0.999) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    } else {
      const destW = Math.max(1, Math.round(nw * s));
      const destH = Math.max(1, Math.round(nh * s));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, destW, destH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const strip = (this.stripCanvas ??= document.createElement("canvas"));
      const step = 512;
      for (let y = 0; y < nh; y += step) {
        const h = Math.min(step, nh - y);
        const dy = Math.round(y * s);
        const dh = Math.max(1, Math.min(destH - dy, Math.round((y + h) * s) - dy));
        if (strip.width !== destW || strip.height !== dh) {
          strip.width = destW;
          strip.height = dh;
        }
        const ctx = strip.getContext("2d")!;
        ctx.clearRect(0, 0, destW, dh);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, y, nw, h, 0, 0, destW, dh);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, dy, gl.RGBA, gl.UNSIGNED_BYTE, strip);
      }
      strip.width = strip.height = 0;
    }
    this.finish(img, tex, nw, nh);
    return true;
  }

  /** Asks for a sheet, and says whether it is all here. */
  bring(img: HTMLImageElement, urgent = false) {
    this.wanted.set(img, performance.now());
    if (this.textures.has(img)) return true;
    if (urgent && this.uploadNow(img)) return true;
    if (!this.jobs.has(img)) {
      if (img.complete && img.naturalWidth) {
        const job: UploadJob = { size: this.targetScale(img) };
        this.jobs.set(img, job);
        bandsOf(img, undefined, job.size).then((pack) => {
          if (this.jobs.get(img) !== job) {
            closeBands(pack?.bands);
            return;
          }
          if (pack) {
            job.w = pack.w;
            job.h = pack.h;
            job.nw = pack.nw;
            job.nh = pack.nh;
            job.bands = pack.bands;
            return;
          }
          // Fallback when createImageBitmap is unavailable: decode and upload directly.
          img.decode().then(() => {
            if (!this.ready || this.jobs.get(img) !== job) return;
            this.uploadNow(img);
          }, () => this.jobs.delete(img));
        });
      } else if (img.getAttribute("src") && !this.awaiting.has(img)) {
        this.awaiting.add(img);
        const start = () => {
          this.awaiting.delete(img);
          if (this.ready && !this.textures.has(img) && img.complete && img.naturalWidth) this.bring(img);
        };
        if (typeof img.decode === "function") img.decode().then(start, () => this.awaiting.delete(img));
        else img.addEventListener("load", start, { once: true });
      }
    }
    return false;
  }

  /** Frees a sheet's GPU texture and closes any pending ImageBitmap bands. */
  evict(img: HTMLImageElement) {
    const gl = this.gl;
    const job = this.jobs.get(img);
    if (job) {
      this.jobs.delete(img);
      closeBands(job.bands);
      if (gl && job.tex) gl.deleteTexture(job.tex);
    }
    const info = this.textures.get(img);
    if (info) {
      this.textures.delete(img);
      if (gl) gl.deleteTexture(info.tex);
    }
  }

  /** A fresh texture, after giving back whatever has been out of sight for a while. */
  private room() {
    const gl = this.gl!, now = performance.now();
    for (const [old, spent] of this.textures) {
      if (this.textures.size < HELD) break;
      if (now - (this.wanted.get(old) ?? 0) < 4000) continue;
      this.textures.delete(old);
      gl.deleteTexture(spent.tex);
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    return tex;
  }

  /** One band a frame, for whichever sheet has waited longest. */
  feed() {
    const gl = this.gl!;
    for (const [img, job] of this.jobs) {
      if (!job.bands) continue;
      if (!job.tex) {
        job.tex = this.room();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, job.w!, job.h!, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      } else gl.bindTexture(gl.TEXTURE_2D, job.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      const band = job.bands.shift();
      if (band) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, band.dy, gl.RGBA, gl.UNSIGNED_BYTE, band.bits);
        band.bits.close();
      }
      if (!job.bands.length) this.finish(img, job.tex, job.nw!, job.nh!);
      return;
    }
  }

  /** Packs the cast onto shelves, growing to 2048 when crowded and shrinking back to 1024 when sparse. */
  private pack(cast: Puppet[], density: number) {
    const lay = (wide: number, limit: number, commit: boolean) => {
      let x = 0;
      let y = 0;
      let row = 0;
      for (const p of cast) {
        // Resolve the fine linework on the large hand-drawn cels before compositing at screen size.
        const scale = p.cel && p.height >= 145 ? Math.max(1.7, density) : density;
        const side = p.cel ? Math.min(1000, Math.ceil((p.cel.w * p.cel.k + LIP * 2) * scale)) : Math.min(1000, Math.ceil(p.height * (1 + PAD * 2) * density));
        const tall = p.cel ? Math.min(1000, Math.ceil((p.cel.h * p.cel.k + LIP * 2) * scale)) : side;
        if (x + side > wide) {
          x = 0;
          y += row + 2;
          row = 0;
        }
        if (y + tall > limit) return -1;
        if (commit) p.slot = { x, y, w: side, h: tall };
        x += side + 2;
        row = Math.max(row, tall);
      }
      return y + row;
    };
    if (this.canvas.width > 1024) {
      if (lay(1024, 1024, false) >= 0) {
        if (++this.smallFrames >= 120) {
          this.canvas.width = this.canvas.height = 1024;
          this.prevPackedH = 1024;
          this.smallFrames = 0;
        }
      } else this.smallFrames = 0;
    }
    const h = lay(this.canvas.width, this.canvas.height, true);
    if (h >= 0) {
      this.packedH = h;
      return;
    }
    this.canvas.width = this.canvas.height = 2048;
    this.prevPackedH = 2048;
    this.smallFrames = 0;
    const h2 = lay(2048, 2048, true);
    if (h2 >= 0) this.packedH = h2;
    else {
      this.packedH = 2048;
      for (const p of cast) if (p.slot && p.slot.y + p.slot.h > 2048) p.slot = undefined;
    }
  }

  noteEmpty() {
    if (this.canvas.width > 1024 && ++this.smallFrames >= 120) {
      this.canvas.width = this.canvas.height = 1024;
      this.prevPackedH = 1024;
      this.packedH = 0;
      this.smallFrames = 0;
    }
  }

  setDensity(density: number) {
    this.lastDensity = Math.max(0.5, density);
  }

  render(cast: Puppet[], density: number) {
    const gl = this.gl!;
    for (const p of cast) p.slot = undefined;
    this.pack(cast, density);
    // Scissor-clear only the band touched this frame or last frame, never the unused bottom of a 2048 buffer.
    const clearH = Math.min(this.canvas.height, Math.max(this.prevPackedH, this.packedH) + 2);
    if (clearH > 0) {
      gl.scissor(0, this.canvas.height - clearH, this.canvas.width, clearH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.prevPackedH = this.packedH;
    for (const p of cast) {
      if (!p.slot) continue;
      const { slot, size } = p;
      gl.viewport(slot.x, this.canvas.height - slot.y - slot.h, slot.w, slot.h);
      gl.scissor(slot.x, this.canvas.height - slot.y - slot.h, slot.w, slot.h);
      this.texture(p.sheet);
      if (p.cel) this.layFlat(p, p.cel);
      else this.bendMesh(p);
      gl.bufferData(gl.ARRAY_BUFFER, this.verts, gl.DYNAMIC_DRAW);
      const [tw, th] = this.dims(p.sheet);
      if (p.cel) gl.uniform4f(this.at.cell, p.cel.x / tw, p.cel.y / th, (p.cel.x + p.cel.w) / tw, (p.cel.y + p.cel.h) / th);
      else gl.uniform4f(this.at.cell, (p.sx + 1) / tw, (p.sy + 1) / th, (p.sx + size - 1) / tw, (p.sy + size - 1) / th);
      gl.uniform2f(this.at.px, 1 / tw, 1 / th);
      // The line keeps one width on screen however large its wearer was drawn, matching the hero.
      const pen = p.cel ? PEN / p.cel.k : PEN * (p.size / Math.max(1, p.height)), rimSpan = p.cel ? 1.5 / p.cel.k : 2.5, room = p.wash.room;
      gl.uniform2f(this.at.line, pen / tw, pen / th);
      gl.uniform2f(this.at.rimPx, rimSpan / tw, rimSpan / th);
      gl.uniform1f(this.at.mist, room ? MIST : 0);
      gl.uniform1f(this.at.share, room ? 0.65 : 0);
      gl.uniform1f(this.at.fx, p.face ?? 1);
      gl.uniform3f(this.at.ink, ...((room?.ink ?? BARE) as [number, number, number]));
      gl.uniform3f(this.at.amb, ...((room?.amb ?? FULL) as [number, number, number]));
      gl.uniform3f(this.at.haze, ...((room?.haze ?? BARE) as [number, number, number]));
      gl.uniform3f(this.at.deep, ...((room?.deep ?? BARE) as [number, number, number]));
      gl.uniform1f(this.at.flash, p.wash.flash);
      gl.uniform1f(this.at.amount, p.wash.amount);
      gl.uniform1f(this.at.burn, p.wash.burn);
      gl.uniform1f(this.at.shade, p.wash.shade);
      gl.uniform3f(this.at.tint, ...(p.wash.tint as [number, number, number]));
      gl.uniform3f(this.at.rim, ...(p.wash.rim as [number, number, number]));
      gl.drawElements(gl.TRIANGLES, N * N * 6, gl.UNSIGNED_SHORT, 0);
    }
    gl.flush();
  }

  /** A drawn frame fills its slot corner to corner. */
  private layFlat(p: Puppet, cel: Cel) {
    const [tw, th] = this.dims(p.sheet);
    const lip = LIP / cel.k;
    for (let r = 0, o = 0; r <= N; r++)
      for (let q = 0; q <= N; q++) {
        this.verts[o++] = (q / N) * 2 - 1;
        this.verts[o++] = 1 - (r / N) * 2;
        this.verts[o++] = (cel.x - lip + (q / N) * (cel.w + lip * 2)) / tw;
        this.verts[o++] = (cel.y - lip + (r / N) * (cel.h + lip * 2)) / th;
      }
  }

  private bendMesh(p: Puppet) {
    const { rig, size, bend: b } = p;
    const w = weigh(rig, size);
    const unit = size / 288;
    const [tw, th] = this.dims(p.sheet);
    const span = size * (1 + PAD * 2);
    const cosR = Math.cos(b.rot);
    const sinR = Math.sin(b.rot);
    // Rotation about a joint by a share of an angle, added to whatever else pulls there
    let dx = 0;
    let dy = 0;
    const turn = (x: number, y: number, jx: number, jy: number, angle: number) => {
      const c = Math.cos(angle) - 1;
      const s = Math.sin(angle);
      dx += (x - jx) * c - (y - jy) * s;
      dy += (x - jx) * s + (y - jy) * c;
    };
    const solid = p.lies ? ink(p) : undefined;
    let lowest = -1e9;
    for (let r = 0, i = 0, o = 0; r <= N; r++)
      for (let q = 0; q <= N; q++, i++) {
        const px = (q / N) * size;
        const py = (r / N) * size;
        dx = dy = 0;
        if (b.arm && w.arm[i]) turn(px, py, rig.arm![0][0], rig.arm![0][1], b.arm * w.arm[i]);
        if (b.off && w.off[i]) turn(px, py, rig.off![0][0], rig.off![0][1], b.off * w.off[i]);
        if (b.tail && w.tail[i]) turn(px, py, rig.tail![0][0], rig.tail![0][1], b.tail * w.tail[i] * w.tail[i]);
        if (b.wing && w.wingA[i]) turn(px, py, rig.wingA![0][0], rig.wingA![0][1], b.wing * w.wingA[i]);
        if (b.wing && w.wingB[i]) turn(px, py, rig.wingB![0][0], rig.wingB![0][1], -b.wing * w.wingB[i]);
        if (b.head && w.head[i]) turn(px, py, rig.head![0][0], rig.head![0][1], b.head * w.head[i]);
        dy += b.jaw * w.jaw[i] * unit;
        dx += b.hem * w.hem[i] * unit;
        if (b.chest) {
          dx += (px - rig.chest[0]) * b.chest * w.chest[i];
          dy += (py - rig.chest[1]) * b.chest * w.chest[i] * 1.25;
        }
        dx += (b.stepA * w.footA[i] + b.stepB * w.footB[i]) * unit;
        dy -= (b.liftA * w.footA[i] + b.liftB * w.footB[i]) * unit;
        const sp = w.spine[i];
        if (b.lean && sp) {
          const curve = sp ** 1.45;
          dx += b.lean * curve * size * 0.42;
          dy += Math.abs(b.lean) * curve * size * 0.07;
        }
        // Whole body: stretch and turn about the point between the feet
        const lx = (px + dx - size / 2) * b.sx;
        const ly = (py + dy - rig.feet) * b.sy;
        const fx = lx * cosR - ly * sinR + size / 2 + b.x * unit;
        const fy = lx * sinR + ly * cosR + rig.feet + b.y * unit;
        if (solid?.[i]) lowest = Math.max(lowest, fy);
        this.verts[o++] = ((fx + size * PAD) / span) * 2 - 1;
        this.verts[o++] = 1 - ((fy + size * PAD * 1.5) / span) * 2;
        this.verts[o++] = (p.sx + px) / tw;
        this.verts[o++] = (p.sy + py) / th;
      }
    if (lowest > -1e9) {
      const drop = ((rig.feet - lowest + Math.min(0, b.y) * unit) / span) * 2;
      for (let o = 1; o < this.verts.length; o += 4) this.verts[o] -= drop;
    }
    // Follow the vertex beside the weapon's tip to find where the bend has carried it
    const k = p.height / size;
    const follow = ([ax, ay]: Joint): Spot => {
      const q = Math.max(0, Math.min(N, Math.round((ax / size) * N)));
      const r = Math.max(0, Math.min(N, Math.round((ay / size) * N)));
      const v = (r * (N + 1) + q) * 4;
      return [
        (((this.verts[v] + 1) / 2) * span - size * PAD + ax - (q / N) * size - size / 2) * k,
        (((1 - this.verts[v + 1]) / 2) * span - size * PAD * 1.5 + ay - (r / N) * size - rig.feet) * k,
      ];
    };
    p.tip = follow(rig.arm?.at(-1) ?? rig.head?.[1] ?? rig.chest);
    p.at = {
      hand: p.tip, grip: follow(rig.arm?.[1] ?? rig.chest), jaw: follow(rig.jaw ?? rig.head?.[1] ?? rig.chest),
      back: follow(rig.wingA?.[0] ?? rig.chest), chest: follow(rig.chest), crown: follow(rig.head?.[1] ?? rig.chest),
    };
  }
}

let stage: Stage | null | undefined;
function ensureStage() {
  if (stage === undefined) stage = typeof document === "undefined" ? null : new Stage();
  return stage;
}

/** Gets a sheet ready ahead of whoever wears it. */
export function bringSheet(img: HTMLImageElement) {
  const s = ensureStage();
  if (s?.ready) s.bring(img, false);
}

/** Releases a sheet's GPU texture and any queued ImageBitmap bands. */
export function evictSheet(img: HTMLImageElement) {
  stage?.evict(img);
}

/** True when a sheet is already resident on the WebGL stage. */
export function hasSheetTexture(img: HTMLImageElement) {
  // A lost graphics context holds nothing, whatever the list says
  return Boolean(stage?.ready && stage.has(img));
}

/** Bends the whole cast in one pass. Call once a frame, then `putPuppet` each in order. */
export function bendCast(cast: Puppet[], density: number) {
  const s = ensureStage();
  for (const p of cast) p.slot = undefined;
  if (!s?.ready) return;
  s.setDensity(density);
  s.feed();
  const ready = cast.filter((p) => s.bring(p.sheet, true));
  if (ready.length) s.render(ready, density);
  else s.noteEmpty();
}

/** True only when `putPuppet` will actually draw a loaded, uploaded body this frame. */
export function puppetVisible(p: Puppet) {
  if (!p.sheet) return false;
  if (p.cel) return stage?.ready ? Boolean(p.slot) : Boolean(p.sheet.naturalWidth);
  return Boolean(p.sheet.naturalWidth || stage?.has(p.sheet));
}

/** Copies a bent character in with its feet at the origin, facing right. */
export function putPuppet(c: Pen, p: Puppet) {
  if (p.cel) {
    const { x, y, w, h, ax, ay, k } = p.cel;
    const lit = stage?.ready ? p.slot : undefined;
    if (lit) c.drawImage(stage!.canvas, lit.x, lit.y, lit.w, lit.h, -ax * k - LIP, -ay * k - LIP, w * k + LIP * 2, h * k + LIP * 2);
    // Still on its way: a blink of nobody is better than a frozen game
    else if (!stage?.ready && p.sheet.naturalWidth) {
      c.save();
      c.globalAlpha *= 1 - p.wash.burn;
      c.drawImage(p.sheet, x, y, w, h, -ax * k, -ay * k, w * k, h * k);
      c.restore();
    }
    return;
  }
  if (!p.sheet.naturalWidth && !stage?.has(p.sheet)) return;
  const k = p.height / p.size;
  if (stage?.ready && p.slot) {
    const side = p.height * (1 + PAD * 2);
    const { x, y, w, h } = p.slot;
    c.drawImage(stage.canvas, x, y, w, h, -side / 2, -p.rig.feet * k - p.height * PAD * 1.5, side, side);
    return;
  }
  if (!p.sheet.naturalWidth) return;
  // Without WebGL the drawing still stretches, leans and turns as a whole
  c.save();
  c.translate(p.bend.x * k, p.bend.y * k);
  c.rotate(p.bend.rot);
  c.transform(p.bend.sx, 0, -p.bend.lean * 0.42, p.bend.sy, 0, 0);
  c.globalAlpha *= 1 - p.wash.burn;
  c.drawImage(p.sheet, p.sx, p.sy, p.size, p.size, -p.height / 2, -p.rig.feet * k, p.height, p.height);
  c.restore();
}

/** Every bend is chased by a spring, so poses overshoot, settle and carry follow-through. */
export class Springs {
  now: Bend = { ...REST };
  private speed: Bend = Object.fromEntries(bendKeys.map((k) => [k, 0])) as Bend;

  /** `stiff` is how hard it chases, `loose` how long it rings (1 never rings). */
  chase(goal: Partial<Bend>, dt: number, stiff = 420, loose = 0.52) {
    const step = Math.min(dt, 1 / 30) / 2;
    for (const key of bendKeys) {
      const soft = key === "tail" || key === "hem" || key === "wing" ? 0.45 : 1;
      const k = stiff * soft;
      const damp = 2 * loose * Math.sqrt(k);
      const target = goal[key] ?? REST[key];
      for (let i = 0; i < 2; i++) {
        this.speed[key] += ((target - this.now[key]) * k - this.speed[key] * damp) * step;
        this.now[key] += this.speed[key] * step;
      }
    }
  }
  kick(push: Partial<Bend>) {
    for (const key of bendKeys) this.speed[key] += push[key] ?? 0;
  }
  snap(to: Partial<Bend>) {
    for (const key of bendKeys) if (to[key] !== undefined) this.now[key] = to[key]!;
  }
}
