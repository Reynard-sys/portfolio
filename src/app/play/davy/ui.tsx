"use client";
import { useEffect, useRef, useState } from "react";
import { props, type PropName } from "./core/cels";
import { cast } from "./core/cast";
import type { Trial } from "./bouts/roster";
import { colors, pirates, stats, type Stat } from "./tournament";
import { Portrait } from "./Portrait";
import s from "./davy.module.css";

const sheetWidth = 1536;

/** The same articulated actor as the arena, with a stable layout box and no React updates per frame. */
export function Figure({id,height,pose="idle0",flip,still}:{id:number;height:number;pose?:"idle0"|"win"|"down"|"hurt";flip?:boolean;still?:boolean}){
  const [failed,setFailed]=useState<number>();
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext("2d")!;
    let closed=false,frame=0;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    function draw(t:number){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      cast.draw(ctx,id,pose,canvas.width/2,height*2.28,height*2,{time:t/1000});
      if(!still&&!reduce.matches&&pose!=="down")frame=requestAnimationFrame(draw);
    }
    cast.load([id]).then(()=>{if(!closed)draw(performance.now())}).catch(()=>{if(!closed)setFailed(id)});
    return ()=>{closed=true;cancelAnimationFrame(frame)};
  },[id,height,pose,still]);
  return <span className={s.figure} style={{height,width:height*(pose==="down"?1.14:.79),scale:flip?"-1 1":undefined}} aria-hidden="true">
    {failed===id&&<Portrait id={id}/>}
    <canvas ref={ref} width={Math.round(height*2.8)} height={Math.round(height*2.5)} style={{position:"absolute",left:"50%",top:"-14%",transform:"translateX(-50%)",width:height*1.4,height:height*1.25,maxWidth:"none"}}/>
  </span>
}

export function Prop({ name, size }: { name: PropName; size: number }) {
  const at = props[name];
  if (!at) return <span style={{ width: size, height: size, display: "block" }} />;
  const [sheet, x, y, w, h] = at,
    k = size / Math.max(w, h);
  return (
    <span className={s.prop} style={{ width: size, height: size }} aria-hidden="true">
      <span
        style={{
          width: w * k,
          height: h * k,
          background: `url("/arcade/davy/${sheet}.webp") ${-x * k}px ${-y * k}px / ${sheetWidth * k}px auto`,
        }}
      />
    </span>
  );
}

export const emblem: Record<Trial, PropName> = {
  ring: "iRing", race: "dinghyRed", barrel: "barrel", planks: "iPlank", feast: "meat", tug: "anchor", grip: "iArms", joust: "iLance", loot: "goblet", dodge: "iSpar",
  blades: "iSwords", rally: "keg", draw: "iPistols", knives: "knife", hotbomb: "bomb", slice: "ball", climb: "rope", harpoon: "harpoon", gulls: "gull", drums: "drum",
  broadside: "cannon", bluff: "cup", shells: "pearl", cards: "card", glyphs: "iTablet", traps: "iTrap", dig: "shovel", fuse: "iFuse", flags: "flagBlue", stars: "iStars",
};

export function Medals({ count }: { count: number }) {
  return (
    <span className={s.medals} role="img" aria-label={["No medals yet", "Beat a Rookie", "Beat a Rival", "Beat a Captain"][count]}>
      {[1, 2, 3].map((n) => <i key={n} data-on={count >= n} />)}
    </span>
  );
}

export function Stats({ id, focus, bonus = 0 }: { id: number; focus?: Stat; bonus?: number }) {
  return (
    <span className={s.stats}>
      {([2, 3, 4] as const).map((k) => (
        <span key={k} data-focus={focus === k} style={{ "--tone": colors[k] } as React.CSSProperties}>
          <small>{stats[k]}</small>
          <b>{pirates[id][k] + (focus === k ? bonus : 0)}</b>
        </span>
      ))}
    </span>
  );
}

export function Card({ id, chosen, disabled, focus, bonus, tag, onClick }: {
  id: number;
  chosen?: boolean;
  disabled?: boolean;
  focus?: Stat;
  bonus?: number;
  tag?: string;
  onClick: () => void;
}) {
  return (
    <button className={s.card} aria-pressed={chosen} disabled={disabled} onClick={onClick}>
      <Portrait id={id} className={s.cardFace} />
      <strong>{pirates[id][0]}</strong>
      <small className={s.trade}>{tag ?? pirates[id][1]}</small>
      <Stats id={id} focus={focus} bonus={bonus} />
    </button>
  );
}
