import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getDetailTier } from "@/lib/perfProfile";
import { merryCanvas } from "./merryCanvas";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

function tierScale(): number {
  const tier = getDetailTier();
  return tier === "high" ? 1 : tier === "medium" ? 0.7 : 0.5;
}

function seg(n: number, min = 4): number {
  return Math.max(min, Math.round(n * tierScale()));
}

const { sin, cos, PI } = Math;
const { lerp } = THREE.MathUtils;
export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
export const white = 0xfffdf2;
const ink = 0x211a24;
export const iron = 0x4b4847;
export const oak = 0x98502a;
const bronze = 0xa8946a;
export const pine = 0xd59553;
export const rope = 0x4b3228;
const sides = [-1, 1];

/** A parametric patch with the texture origin at the upper left. */
export function patch(cols: number, rows: number, point: (u: number, v: number) => THREE.Vector3) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = point((i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows);
    p.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Turn a patch so its front faces `out`; shadow bias relies on true normals. */
export function facing(geo: THREE.BufferGeometry, out: (p: THREE.Vector3) => THREE.Vector3) {
  const { position, normal } = geo.attributes;
  const p = V(0,0), n = V(0,0);
  let agree = 0;
  for (let i = 0; i < position.count; i++) {
    agree += n.fromBufferAttribute(normal, i).dot(out(p.fromBufferAttribute(position, i)));
  }
  if (agree >= 0) return geo;
  const index = geo.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Bake the small fittings into a single indexed, vertex-coloured mesh. */
export class Fittings {
  private parts: { geo: THREE.BufferGeometry; tint: number }[] = [];

  get empty() {
    return this.parts.length === 0;
  }

  add(g: THREE.BufferGeometry, tint: number) {
    const c = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", colors);
    this.parts.push({ geo: g, tint });
  }

  ball(p: THREE.Vector3, color: number, x: number, y = x, z = x, segments = 10) {
    const s = seg(segments, 6);
    this.add(new THREE.SphereGeometry(1, s, Math.max(5, Math.round(s / 2)))
      .scale(x, y, z).translate(p.x, p.y, p.z), color);
  }

  box(p: THREE.Vector3, color: number, x: number, y: number, z: number) {
    this.add(new THREE.BoxGeometry(x, y, z).translate(p.x, p.y, p.z), color);
  }

  rod(a: THREE.Vector3, b: THREE.Vector3, color: number, r: number, end = r, n = 8) {
    const mid = a.clone().lerp(b, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize());
    this.add(new THREE.CylinderGeometry(end, r, a.distanceTo(b), seg(n, 5))
      .applyQuaternion(q).translate(mid.x, mid.y, mid.z), color);
  }

  curve(points: THREE.Vector3[], color: number, radius: number, segments = 24) {
    const radial = getDetailTier() === "low" ? 5 : getDetailTier() === "medium" ? 6 : 8;
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg(segments, 8), radius, radial), color);
  }

  /** Merge and release every part, or only the ones `pick` accepts by colour. */
  bake(pick: (tint: number) => boolean = () => true) {
    const picked = this.parts.filter(p => pick(p.tint));
    this.parts = this.parts.filter(p => !pick(p.tint));
    const geo = mergeGeometries(picked.map(p => p.geo));
    picked.forEach(p => p.geo.dispose());
    return geo;
  }
}

// Bow is +X. Each level follows the same oval from the stem to the stern.
// The short, high fore and after decks leave a cut-down waist amidships.
const HALF = 4.6;
const BEAM = 1.82;
const fore = 1.27;
const aft = 1.98;
function hull(a: number, y: number, side: number, outset = 0) {
  const shape = Math.sqrt(Math.max(0, 1 - ((y - 1.75) / 3) ** 2));
  return V((HALF * shape + outset) * cos(a), y,
    (BEAM * shape + outset) * sin(a) * side);
}

const outboard = (p: THREE.Vector3) => V(p.x / HALF ** 2, 0, p.z / BEAM ** 2);
const upward = () => V(0, 1);

/** Centre line of the yoke as (hull angle, height). */
const yoke = new THREE.CatmullRomCurve3([
  V(0,2.02),V(0.13,1.95),V(0.26,1.7),V(0.37,1.38),V(0.52,1.17),V(0.7,1.2),V(0.84,1.45),V(0.92,1.76),V(0.96,2.02),
]);

/** Bulkheads, railings and stairs where the raised decks drop to the waist. */
function buildWaist(f: Fittings) {
  for (const [angle, dir] of [[fore, 1], [aft, -1]]) {
    const edge = hull(angle, 2, 1);
    const width = hull(angle, 1.2, 1).z;
    f.box(V(edge.x + dir*0.05,1.54),0x7d4425,0.06,0.9,width*2);
    for (let i=-6;i<=6;i++) f.box(V(edge.x + dir*0.012,1.54,i*width/6.6),0x4a2718,0.02,0.88,0.022);
    f.box(V(edge.x,2.02),white,0.13,0.1,edge.z*2);
    for (const s of sides) {
      for (let i=0;i<5;i++) {
        const top = 1.27 + i*0.17;
        const x = edge.x - dir*(0.78 - i*0.17);
        f.box(V(x,(1.1+top)/2,s*1.08),oak,0.18,top-1.1,0.7);
        f.box(V(x - dir*0.02,top,s*1.08),pine,0.22,0.045,0.76);
      }
      const foot = V(edge.x - dir*0.84,1.1,s*0.68), head = V(edge.x,2.02,s*0.68);
      const lift = V(0,0.5);
      f.rod(foot.clone().add(lift),head.clone().add(lift),white,0.042);
      for (const t of [0,0.33,0.67,1]) {
        const p = foot.clone().lerp(head,t);
        f.rod(p,p.clone().add(lift),white,0.032);
      }
    }
    f.rod(V(edge.x,2.52,-0.68),V(edge.x,2.52,0.68),white,0.045);
    for (let i=-2;i<=2;i++) f.rod(V(edge.x,2.02,i*0.22),V(edge.x,2.52,i*0.22),white,0.03);
  }
  // Cargo hatch
  f.box(V(-0.5,1.15),0x6e3a20,0.86,0.12,1.02);
  for (let i=-2;i<=2;i++) f.box(V(-0.5+i*0.15,1.215),pine,0.07,0.03,0.9);
}

function buildHull(f: Fittings) {
  const hullCols = seg(44, 20);
  const deckCols = seg(36, 16);
  const yokeCols = seg(56, 22);
  const strake = (lo: number, hi: number, color: number, out = 0, start = 0, end = PI) => {
    for (const s of sides) {
      f.add(facing(patch(hullCols, 2, (u, v) => hull(lerp(start, end, u), lerp(hi, lo, v), s, out)), outboard), color);
    }
  };
  const boards = (low: number, high: number, count: number, start = 0, end = PI) => {
    strake(low, high, 0x46251c, -0.012, start, end);
    for (let i = 0; i < count; i++) {
      strake(lerp(low, high, i / count), lerp(low, high, (i + 1) / count) - 0.017,
        [0xb87347,0xc78555,0xbc7545,0xd28e5d][i % 4], 0, start, end);
    }
  };
  boards(-1.25, 0.56, 10);
  strake(0.53, 1.09, ink, 0.025);
  strake(0.57, 1.06, iron, 0.04);
  boards(1.08, 2, 5, 0, fore);
  boards(1.08, 2, 5, aft, PI);

  for (const [start,end,y] of [[0, fore, 2], [fore, aft, 1.1], [aft, PI, 2]]) {
    f.add(facing(patch(deckCols, 1, (u, v) => hull(lerp(start, end, u), y, 2*v-1)), upward), pine);
    strake(y-0.045,y+0.14,white,0.04,start,end);
    for (const s of sides) {
      const rail = (height: number, radius: number) => f.curve(
        Array.from({length:17},(_,i)=>hull(lerp(start,end,i/16),height,s)),white,radius,32);
      rail(y+0.12,0.065);
      if (y < 2) continue;
      rail(y+0.57,0.057);
      for (let i = 0; i <= 16; i++) {
        const a = lerp(start, end, i/16);
        f.rod(hull(a,2.11,s),hull(a,2.57,s),white,0.033);
      }
    }
  }

  for (const s of sides) {
    for (let i = 1; i < 24; i++) f.ball(hull(i*PI/24,0.87,s,0.05),ink,0.046);
    for (const a of [1.08, 2.03, 2.53]) {
      f.add(facing(patch(1, seg(12, 6), (u,v)=>hull(a+(u-0.5)*0.037,lerp(0.36,2.1,v),s,0.072)),outboard),white);
    }
    // Paired white scrolls and the smaller volutes on the top rails.
    for (const dir of sides) {
      const edge = dir > 0 ? fore : aft;
      for (const [y,r] of [[1.65,0.39],[2.42,0.16]]) {
        const center = hull(edge,y,s,0.048);
        const p = (a: number, z: number) => center.clone().add(V(dir*cos(a),sin(a),z*s).multiplyScalar(r));
        f.rod(p(0,0).sub(V(dir*r,0)),center.clone().add(V(0,0,s*0.12)),white,r,r,24);
        const spiral = Array.from({length:24},(_,i)=>{
          const a = 1.5 + i*0.36;
          return center.clone().add(V(dir*cos(a),sin(a)).multiplyScalar(r*(1-i/25))).add(V(0,0,s*0.122));
        });
        f.curve(spiral,0x866958,0.014,20);
      }
    }
    // The figurehead's carved yoke: over the cannon, down, then up to the rail.
    const spine = (u: number) => {
      const q = yoke.getPoint(u);
      return hull(q.x, q.y, s, 0.03);
    };
    const section = (u: number, across: number, out: number) => {
      const p = spine(u);
      const along = spine(Math.min(1, u + 0.01)).sub(spine(Math.max(0, u - 0.01))).normalize();
      const normal = V(p.x / HALF ** 2, 0, p.z / BEAM ** 2).normalize();
      const edge = normal.clone().cross(along).normalize();
      return p.addScaledVector(edge, across * lerp(0.23, 0.13, u)).addScaledVector(normal, out);
    };
    const thick = (u: number) => lerp(0.24, 0.11, u);
    f.add(facing(patch(yokeCols, 4, (u,v)=>section(u, 2*v-1, thick(u) * (1 - 0.18*(2*v-1)**4))),outboard),white);
    for (const edge of sides) {
      const across = section(0.5, edge, 0).sub(section(0.5, 0, 0));
      f.add(facing(patch(yokeCols, 1, (u,v)=>section(u, edge, thick(u)*0.82*v - 0.05*(1-v))),()=>across),white);
    }
    const hawse = hull(0.66,1.6,s,0.04);
    f.rod(hawse.clone().add(V(-0.1,0,-0.1*s)),hawse,iron,0.145,0.145,16);
    const anchor = hull(1.06,1.85,s,0.14);
    f.curve([hawse,hull(0.85,1.31,s,0.24),anchor],rope,0.022);
    f.rod(anchor.clone().add(V(-0.32,-0.15)),anchor.clone().add(V(0.28,0.18)),iron,0.045);
    f.rod(anchor.clone().add(V(-0.19,0.16)),anchor.clone().add(V(0.13,-0.19)),oak,0.055);
    const port = hull(2.28,1.56,s,0.025);
    f.rod(port.clone().add(V(0.11,0,-s*0.25)),port.clone().add(V(-0.07,0,s*0.12)),0xc7995c,0.25,0.22,20);
    f.rod(port,port.clone().add(V(-0.09,0,s*0.14)),ink,0.147,0.147,20);
  }
  f.add(facing(patch(1,16,(u,v)=>hull((u-0.5)*0.16,lerp(1.09,-1.13,v),1,0.055)),outboard),white);
  // Cannon bay under the arch, with its white sill
  f.add(facing(patch(20,6,(u,v)=>hull((u-0.5)*0.62,lerp(1.92,1.12,v),1,0.022)),outboard),ink);
  strake(1.06,1.2,white,0.13,0,0.4);
  for (const y of [1.06,1.2]) for (const s of sides) {
    f.add(facing(patch(20,1,(u,v)=>hull(u*0.4,y,s,0.13*v)),()=>V(0,y-1.13)),white);
  }
  f.rod(V(4.4,1.53),V(5.24,1.53),bronze,0.26,0.19,28);
  for(const [x,r] of [[4.72,0.265],[4.92,0.25],[5.15,0.235]]) f.rod(V(x,1.53),V(x+0.1,1.53),0xc4b083,r,r,28);
  f.rod(V(5.24,1.53),V(5.256,1.53),ink,0.14,0.14,24);
}

function buildFigurehead(f: Fittings) {
  // The neck flares at its foot, where it splits into the yoke.
  const line = new THREE.CatmullRomCurve3([V(4.66,1.86),V(4.72,2.16),V(4.84,2.55),V(5.04,2.86),V(5.35,3.06)]);
  f.add(facing(patch(seg(28, 14), seg(24, 12), (u,v)=>{
    const p = line.getPoint(1-v), t = line.getTangent(1-v);
    const flare = Math.max(0,(v-0.6)/0.4) ** 2;
    const a = u*PI*2;
    return p.add(V(-t.y,t.x).multiplyScalar(0.2*cos(a))).add(V(0,0,-(0.215+0.17*flare)*sin(a)));
  }),p=>V(0,0,p.z)),white);
  const head = V(5.45,3.08);
  const face = (x: number, y: number, z = 0) => head.clone().add(V(x,y,z));
  f.ball(head,white,0.63,0.55,0.55,40);
  for (const s of sides) {
    // Spiral ram horns, curled back towards the neck.
    const points = [face(-0.23,0.32,0.29*s),face(-0.45,0.48,0.39*s)];
    for (let i=0;i<=28;i++) {
      const a = i*0.235;
      const r = 0.271-0.008*i;
      points.push(face(-0.57-r*sin(a),0.22+r*cos(a),(0.47+i*0.004)*s));
    }
    f.curve(points,0x966659,0.139,40);
    f.curve(points.slice(3).map(p=>p.clone().add(V(0,0,0.137*s))),0x4c2c2a,0.017);
    f.ball(points[points.length-1],0x966659,0.139);
    const eye = face(0.274,0.186,s*0.451);
    const normal = V(0.44,0.34,0.83*s);
    const disk = (radius:number, distance:number, color:number) =>
      f.rod(eye.clone().addScaledVector(normal,-0.045), eye.clone().addScaledVector(normal,distance),color,radius,radius,28);
    disk(0.171,0.009,ink);
    disk(0.153,0.016,white);
    disk(0.101,0.022,0x110f16);
    f.curve([face(0.622,-0.1),face(0.586,-0.16,0.145*s),face(0.526,-0.15,0.28*s),face(0.497,-0.092,0.335*s)],ink,0.015);
    f.rod(face(0.632,0.005),face(0.618,0.054,0.112*s),ink,0.016);
  }
  f.rod(face(0.632,0.005),face(0.622,-0.1),ink,0.016);
}

function buildGalley(f: Fittings, windows: Fittings) {
  // Rounded end of the cabin, with vertical planks, a door and brass portholes.
  const center = -3.07;
  const radius = 1.05;
  f.rod(V(center,1.97),V(center,3.08),oak,radius,radius,36);
  for(let i=0;i<32;i++) {
    const a=i*PI/16;
    const x=center+radius*cos(a), z=radius*sin(a);
    f.rod(V(x,2,z),V(x,3.08,z),0x582f1e,0.014);
  }
  f.rod(V(center,3.05),V(center,3.19),0x6e331e,radius+0.1,radius+0.1,36);
  f.box(V(-2.0,2.46),white,0.09,0.95,0.61);
  f.box(V(-1.95,2.44),0x6b341d,0.05,0.91,0.51);
  f.ball(V(-1.911,2.43,0.18),0xe7b349,0.045);
  for(const a of [-1.83,-1.25,-0.67,0.67,1.25,1.83,PI]) {
    const p=(r:number)=>V(center+r*cos(a),2.64,r*sin(a));
    f.rod(p(radius-0.06),p(radius+0.05),0xffbf49,0.178,0.178,18);
    windows.rod(p(radius+0.02),p(radius+0.06),white,0.126,0.126,18);
  }
  // Nami's three tangerine trees.
  for (const z of [-0.7,0,0.7]) {
    const x = center + (z === 0 ? -0.36 : 0.18);
    const y = z === 0 ? 3.91 : 3.69;
    f.rod(V(x,3.14,z),V(x,y,z),oak,0.074);
    f.ball(V(x,y,z),0x52872e,0.53,0.57,0.51,14);
    for(let i=0;i<12;i++) {
      const a=i*2.4;
      const leaf=V(x+0.36*cos(a),y+(i%3-1)*0.23,z+0.35*sin(a));
      f.ball(leaf,[0x396d2e,0x639932,0x86b740][i%3],0.235,0.26,0.24);
      if(i%2===0)f.ball(leaf.add(V(0.21*cos(a),0.02,0.21*sin(a))),0xff9415,0.078);
    }
  }
}

const mastX = 0.46;
const yardY = 8.4;
const yard = (z: number) => V(mastX + 0.24 - 0.21*z, yardY,z);
const mizzen = -4.22;
const gaff = (t: number) => V(lerp(-1.83,-6.31,t),lerp(4.34,6.51,t),0.12);
function mainSail(u:number,v:number) {
  const w = 2*u-1;
  const z = -w*4.18*(1-0.025*v-0.37*v**4);
  const p = yard(z);
  const belly = Math.sin(v*PI);
  p.x += 0.08 + 1.49*belly*(1-0.34*w*w) + 0.44*v*(1-w*w);
  p.x += 0.022*cos(u*28*PI)*(1-0.73*belly)*(1-v**4);
  p.y -= 0.15 + 5.47*v - 0.72*(1-w*w)*v**3;
  return p;
}

/** Where a mast meets the ship that carries it. */
interface MastFit {
  /** Height of the deck the mast stands on. */
  foot: number;
  /** Deck end of a sail's lower corner. */
  sheet: (side: number) => THREE.Vector3;
  /** Deck end of shroud `i`, counted from the bow. */
  shroud: (i: number, side: number) => THREE.Vector3;
}

/** The main mast: pole, yard, crow's nest, shrouds and ratlines. */
function buildMast(f: Fittings, fit: MastFit) {
  f.rod(V(mastX,fit.foot),V(mastX,9.19),pine,0.217,0.108,20);
  for(const y of [1.32,1.56,2.33,3.15,4.7,6,7.66,8.21]) {
    const r = 0.25-y*0.013;
    f.rod(V(mastX,y),V(mastX,y+0.068),rope,r,r,18);
  }
  f.rod(yard(-4.66),yard(4.66),pine,0.098,0.098,14);
  for(let i=0;i<=14;i++) {
    const z = (i/14-0.5)*8.36;
    f.rod(yard(z-0.033),yard(z+0.033),rope,0.113);
    f.rod(yard(z),mainSail(0.5-z/8.36,0.007),rope,0.025);
  }

  // Open crow's nest, staves, hoops and stays.
  f.rod(V(mastX,8.76),V(mastX,9.36),oak,0.5,0.68,24);
  for (let i=0;i<20;i++) {
    const a=i*PI/10;
    const p=(r:number,y:number)=>V(mastX+r*cos(a),y,r*sin(a));
    f.rod(p(0.5,8.76),p(0.68,9.36),0x4d2e21,0.012);
    if(i%5===0) f.rod(p(0.68,9.36),V(mastX,9.91),rope,0.022);
  }
  for(const [y,r] of [[8.75,0.53],[9.33,0.71]]) f.rod(V(mastX,y),V(mastX,y+0.066),0x5a3525,r,r,28);
  f.rod(V(mastX,9.38),V(mastX,10.87),pine,0.07,0.054);
  for (const s of sides) {
    f.rod(mainSail(s>0?0:1,1),fit.sheet(s),rope,0.022);
    const top = V(mastX,8.68,s*0.13);
    const foot = (i:number) => fit.shroud(i,s);
    for(let i=0;i<4;i++) {
      f.rod(foot(i),top,rope,0.019);
      f.ball(foot(i),iron,0.084);
    }
    for(let i=1;i<16;i++) f.rod(foot(0).lerp(top,i/20),foot(3).lerp(top,i/20),rope,0.012);
  }
}

function buildRigging(f: Fittings, forestay: boolean) {
  buildMast(f,{
    foot:1.1,
    sheet:s=>hull(1.08,2.1,s),
    shroud:(i,s)=>hull(1.99+i*0.066,2.15,s,0.08),
  });
  f.rod(V(mizzen,2),V(mizzen,6.85),pine,0.102,0.061,14);
  f.rod(gaff(-0.03),gaff(1.03),pine,0.067,0.067,12);
  for(let i=0;i<=14;i++) f.rod(gaff(i/14-0.006),gaff(i/14+0.006),rope,0.078);
  // The forestay runs from above the yard, tangent to the full sail.
  if(forestay) f.rod(V(mastX+0.57,9.37),V(4.76,2.52),rope,0.018);
  f.rod(V(mastX,8.78),V(mizzen,6.81),rope,0.017);
  f.rod(V(mizzen,6.81),gaff(1),rope,0.018);
  f.rod(gaff(1),V(mizzen,2.32),rope,0.015);
}

function cloth(tracker: RenderTracker, kind: Parameters<typeof merryCanvas>[1], matte = false) {
  const map = merryCanvas(tracker,kind);
  return createSurface(tracker,"cloth",{
    map,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:map,emissiveIntensity:0.18,
    detailBump:0.004,detailScale:0.4,matte,
  });
}

/** Point on a flag flying aft from (x, y). */
const flagPoint = (x: number, y: number, w: number, phase = 0) => (u: number, v: number) => V(
  x-w*u*(1-0.14*u**4*sin(v*PI)),
  y-w*(0.59*v+0.047*sin(u*6-phase)),
  w*(0.058*sin(u*PI*2.2-phase)-0.22*u)
);

/** White carvings are smooth paint; everything else shows its grain. */
export function merryPaints(tracker: RenderTracker) {
  return {
    wood: createSurface(tracker,"paintedWood",{
      vertexColors:true,side:THREE.DoubleSide,grain:"x",detailBump:0.005,roughness:0.74,
    }),
    paint: createSurface(tracker,"skin",{
      vertexColors:true,side:THREE.DoubleSide,detailBump:0.001,roughness:0.6,
    }),
  };
}

/** The Merry's main mast by itself, for a scene set on deck. Bow is +X, the mast stands at x = 0. */
export function createMerryMast(tracker: RenderTracker, fit: MastFit) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  const rig = new THREE.Group();
  rig.position.x = -mastX;
  group.add(rig);
  const f = new Fittings();
  const shift = (p: THREE.Vector3) => p.add(V(mastX,0));
  buildMast(f,{ foot:fit.foot, sheet:s=>shift(fit.sheet(s)), shroud:(i,s)=>shift(fit.shroud(i,s)) });
  rig.add(new THREE.Mesh(tracker.trackGeo(f.bake()),merryPaints(tracker).wood));

  const sailCols = tier === "high" ? 84 : tier === "medium" ? 56 : 42;
  const sailRows = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const sail = new THREE.Mesh(tracker.trackGeo(patch(sailCols, sailRows, mainSail)),cloth(tracker,"main",true));
  // Full sun on white cloth would pass the bloom threshold and fog the emblem
  sail.material.color.setScalar(0.74);
  rig.add(sail);

  const cols = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const rows = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  const flag = new THREE.Mesh(tracker.trackGeo(patch(cols,rows,flagPoint(0,10.74,1.98))),cloth(tracker,"flag"));
  // Turned across the wind so the emblem can be read from the deck
  flag.rotation.y = -1.05;
  group.add(flag);

  return {
    group,
    flag,
    /** Fills the sail and flies the flag. */
    update(time: number) {
      sail.scale.x = 1 + 0.045*sin(time*0.9) + 0.02*sin(time*2.3+1);
      sail.position.x = mastX*(1-sail.scale.x);
      const phase = time * 4.4;
      const w = 1.98;
      const p = flag.geometry.attributes.position;
      const stride = cols + 1;
      for (let i = 0; i < p.count; i++) {
        const u = (i % stride) / cols;
        const v = Math.floor(i / stride) / rows;
        const u2 = u * u;
        const fx = -w * u * (1 - 0.14 * u2 * u2 * sin(v * PI));
        const fy = 10.74 - w * (0.59 * v + 0.047 * sin(u * 6 - phase));
        const fz = w * (0.058 * sin(u * PI * 2.2 - phase) - 0.22 * u);
        p.setXYZ(i, fx, fy, fz);
      }
      p.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    },
    setNight(night: number) {
      sail.material.emissiveIntensity = lerp(0.2,0.24,night);
    },
  };
}

/**
 * Going Merry, in the original East Blue configuration with the orchard.
 * `forestay: false` leaves out the line down to the bow, for a view from the foredeck.
 */
export function createGoingMerry(tracker: RenderTracker, { forestay = true } = {}) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  group.name = "Going Merry";
  const fittings = new Fittings();
  const windows = new Fittings();
  buildHull(fittings);
  buildWaist(fittings);
  buildFigurehead(fittings);
  buildGalley(fittings,windows);
  buildRigging(fittings,forestay);

  const { wood, paint } = merryPaints(tracker);
  const glass = tracker.trackMat(new THREE.MeshStandardMaterial({
    color:0x6cdeec,emissive:0xffa328,roughness:0.28,
  }));
  group.add(new THREE.Mesh(tracker.trackGeo(fittings.bake(tint => tint === white)),paint));
  group.add(new THREE.Mesh(tracker.trackGeo(fittings.bake()),wood));
  group.add(new THREE.Mesh(tracker.trackGeo(windows.bake()),glass));

  const mainCols = tier === "high" ? 84 : tier === "medium" ? 56 : 42;
  const mainRows = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const main = new THREE.Mesh(tracker.trackGeo(patch(mainCols, mainRows, mainSail)),cloth(tracker,"main"));
  const lateenCols = tier === "high" ? 32 : tier === "medium" ? 24 : 18;
  const lateenRows = tier === "high" ? 12 : tier === "medium" ? 10 : 8;
  const lateen = new THREE.Mesh(tracker.trackGeo(patch(lateenCols, lateenRows,(u,v)=>{
    const p=gaff(u);
    const drop=Math.min(u*4.12,(1-u)*1.73);
    p.y-=0.04+2.3*drop*v;
    p.z+=drop*(0.6*sin(PI*v)+0.32*v);
    return p;
  })),cloth(tracker,"lateen"));
  group.add(main,lateen);

  const flag = cloth(tracker,"flag");
  const flagCols = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const flagRows = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  for(const [x,y,w] of [[mastX,10.74,1.98],[mizzen,6.72,1.17]]) {
    group.add(new THREE.Mesh(tracker.trackGeo(patch(flagCols, flagRows, flagPoint(x,y,w))),flag));
  }

  return {
    group,
    main,
    halfLength:HALF,
    halfBeam:BEAM,
    setNight(night:number) {
      glass.emissiveIntensity=lerp(0.08,4.5,night);
      main.material.emissiveIntensity=lerp(0.18,0.09,night);
      lateen.material.emissiveIntensity=main.material.emissiveIntensity;
    },
  };
}
