import { brass, cel, dot, ink, joint, paper, type Pen } from "./cel";
import type { Escape } from "./engine";
import { arenas, dock, vessel } from "./world";

// The same derrick carries the grates at all three waterlines.
function drawRigging(c: Pen, g: Escape) {
  if (Math.abs(g.player.x - dock.x) > 1400 || g.player.y < 900) return;
  joint(c, dock.x, 1950);
  c.globalAlpha = .42;
  cel(c,"#111c2c","M-18 -172L-10 -207H10L18 -172L35 2010H-35Z",5);
  cel(c,"#5a5751","M-16 -166H-12L-19 2010H-32ZM1 -160H4L11 2010H-3Z",0);
  for (const y of [-100, 405, 898, 1380, 1840]) {
    joint(c,0,y);
    cel(c,"#121a2c","M-304 0L-302 -14H304V0L48 9L29 43H-29L-48 9Z",3);
    cel(c,"","M-299 -11H301M-24 31H23",2,"#bc9b6d");
    cel(c,"","M-286 0L-15 286M286 0L15 286M-260 0V482M260 0V482",5,ink);
    cel(c,"","M-286 0L-15 286M286 0L15 286M-260 0V482M260 0V482",1,"#c8ac80");
    for (const x of [-260,260]) {
      dot(c,x,-3,17,ink);
      dot(c,x,-3,12,"#a88a55");
      dot(c,x,-3,7,ink);
    }
    c.restore();
  }
  c.restore();
}

function drawWinch(c: Pen, x: number, y: number, released: boolean) {
  joint(c,x,y);
  c.globalAlpha = .74;
  const tint = released ? "#6ef1d2" : "#ffbe59";
  cel(c,"#131e32","M-29 -7L-32 124H32L29 -7Z",4);
  dot(c,0,0,43,ink);
  dot(c,0,0,39,"#86634a");
  dot(c,0,0,32,"#161c2b");
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    cel(c,"#765644","M-4 -54H4L2 -9H-2Z",1);
    dot(c,0,-37,2,tint);
  }
  dot(c,0,0,17,ink);
  dot(c,0,0,12,tint);
  cel(c,"",released ? "M-7 0L-2 5L7 -6" : "M0 -7V7M-7 0H7",3,ink);
  c.restore();
}

// The launch is a landmark behind the walkable rigging. The six hawsers
// are drawn in world coordinates so they lead back to the actual keepers.
export function drawDock(c: Pen, g: Escape, t: number) {
  drawRigging(c, g);
  const campaign = g.campaign!;
  const ship = vessel(campaign.cleared.size);
  const y = ship.y - 104 + Math.sin(t * 1.5) * 3;
  c.save();
  c.globalAlpha = g.arenaState === "locked" ? .14 : .6;
  for (const [i,a] of arenas.entries()) {
    if (i === 6) continue;
    const west = a.enterFrom === "right";
    const x1 = ship.x + (west ? -123 : 133);
    const x2 = west ? a.x + a.w : a.x;
    const y2 = a.floorY - 133;
    const released = campaign.cleared.has(i);
    c.setLineDash([]);
    if (g.arenaState !== "locked" && Math.abs(g.player.x - x2) < 1200 && Math.abs(g.player.y - y2) < 1250)
      drawWinch(c, x2, y2, released);
    if (released) continue;
    c.beginPath();
    c.moveTo(x1,y);
    c.quadraticCurveTo((x1+x2)*.5, (y+y2)*.5+210, x2,y2);
    c.setLineDash([14,3]);
    c.strokeStyle = ink;
    c.lineWidth = 8;
    c.stroke();
    c.strokeStyle = "#b79869";
    c.lineWidth = 1.8;
    c.stroke();
  }
  c.restore();
  if (Math.abs(g.player.x - ship.x) > 1800 || Math.abs(g.player.y - ship.y) > 1450) return;
  joint(c,ship.x,y,.012*Math.sin(t));
  c.scale(.73,.73);
  const light = c.createRadialGradient(0,-70,16,0,-70,335);
  light.addColorStop(0,"#80e6f771");
  light.addColorStop(1,"#4ab0de00");
  c.fillStyle=light;
  c.fillRect(-340,-410,680,680);
  c.lineJoin = "round";
  // Shrouds, boom, split pennant and canvas.
  cel(c,"","M-162 0L-28 -215L167 -6M-92 -4L-28 -215L92 -4M-124 -142L77 -142",2,"#151f34");
  cel(c,"#764334","M-33 -234H-24L-17 -5H-31ZM-145 -151L84 -157L82 -149L-143 -144Z",3);
  cel(c,"#de4d46","M-28 -232Q-67 -243 -83 -222L-115 -223L-97 -214L-119 -201Q-83 -198 -64 -211L-28 -209Z",2);
  cel(c,"#ffb767","M-31 -230Q-67 -239 -84 -219Q-64 -231 -31 -222Z",0);
  cel(c,"#c68f56","M-125 -144L65 -149Q31 -94 86 -36Q-44 -70 -134 -30Q-88 -83 -125 -144Z",3);
  cel(c,"#eed7a2","M-121 -142L60 -147Q23 -104 63 -58Q-20 -83 -110 -52Q-88 -97 -121 -142Z",0);
  cel(c,"#ffefbf","M-116 -137L46 -142L-110 -127ZM-97 -117L-79 -134L-84 -75L-99 -64Z",0);
  cel(c,"#8a3f3b","M-59 -108Q-28 -141 5 -104L-26 -115L-34 -90L-45 -113ZM-32 -77Q-8 -76 9 -89Q-15 -59 -68 -78Q-43 -75 -32 -77Z",0);
  cel(c,"#a26845","M-85 -95L-67 -99L-61 -81L-79 -77Z",1,"#674332");
  cel(c,"#d8be87","M82 -122L169 -31L96 -41Q76 -83 82 -122Z",3);
  cel(c,"#f8e2ad","M89 -104L152 -39L106 -51Z",0);
  cel(c,"#401f29","M-167 -46L-84 -31L-69 -12Q48 7 135 -25L181 -49L218 -60L165 -13L136 33Q18 69 -126 37L-155 16Z",4);
  cel(c,"#95503b","M-161 -33L-96 -24L-81 -4Q48 15 150 -21L131 11Q24 45 -128 16Z",0);
  cel(c,"#df9751","M-173 -49L-83 -36L-65 -16Q46 -2 134 -30L182 -53L222 -63L219 -56L139 -17Q38 14 -74 -5L-93 -26L-173 -39Z",2);
  cel(c,"","M-143 17Q0 49 129 15M-119 32Q0 56 126 26",2,"#be7547");
  for (let n=0;n<6;n++) {
    const x=n*39-95, py=16-x*x*.001;
    dot(c,x,py,8,ink);
    dot(c,x,py,4.5,campaign.cleared.has(n)?"#74fff4":"#f9ac52");
  }
  for (const x of [-144,142]) {
    celLamp(c,x,-43);
  }
  for (let i=0;i<g.saved.length;i++) {
    joint(c, -97+g.saved[i]*32, -17, Math.sin(t*2+i)*.08);
    cel(c, "#131d31","M-8 0Q-8 -13 0 -13Q8 -12 8 0Z",1);
    dot(c,0,-15,6,ink);
    dot(c,1,-15,4,"#e4a366");
    cel(c, ["#e56765","#5dc7e2","#f8e480","#8bb272","#cf84e1","#fd8a44"][g.saved[i]],"M-7 -15Q-6 -26 6 -19L8 -16Z",1);
    c.restore();
  }
  c.restore();
}

function celLamp(c: Pen, x:number, y:number) {
  joint(c,x,y);
  const halo = c.createRadialGradient(0,0,1,0,0,46);
  halo.addColorStop(0,"#ffbc5099");
  halo.addColorStop(1,"#ff8c3000");
  c.fillStyle=halo;
  c.fillRect(-46,-46,92,92);
  cel(c,brass,"M-6 -6L0 -14L6 -6L4 5H-4Z",2);
  dot(c,0,-2,3,paper);
  c.restore();
}

// Only the duel perimeter is closed. Rising spray marks its exact edge.
export function drawUndertow(c: Pen, g: Escape, t: number) {
  const a = g.activeArena!;
  const x = a.enterFrom === "right" ? a.x+a.w : a.x;
  joint(c,x,a.floorY);
  c.globalAlpha = g.shutterProgress;
  const glow = c.createLinearGradient(-25,0,25,0);
  glow.addColorStop(0,"#73ecfc00");
  glow.addColorStop(.5,"#73ecfc66");
  glow.addColorStop(1,"#73ecfc00");
  c.fillStyle=glow;
  c.fillRect(-25,-420,50,420);
  for(let i=0;i<27;i++){
    const h = (i*67+t*165)%420;
    dot(c,Math.sin(h*.06+i)*11,-h,1.1+i%3,"#b7f9ff");
  }
  c.restore();
}
