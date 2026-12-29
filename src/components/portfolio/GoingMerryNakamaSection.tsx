"use client";

import { calm } from "@/lib/calm";
import { useContent } from "@/lib/content/ContentProvider";
import { bold, useWording } from "@/lib/content/wording";
import type { CrewFriend } from "@/lib/content/types";
import { useStage } from "@/lib/stages";
import { ArrowUpRight, ChevronLeft, ChevronRight, Github } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { getAmbientFrameIntervalMs } from "@/lib/perfProfile";
import { CrewFlag } from "./CrewFlag";
import { crewIndex, layoutRing, placesFrom, ringPose, ringTransform, settle, type RingView } from "./nakamaRing";
import type { NakamaSea } from "./nakamaSeaScene";
import s from "./Nakama.module.css";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const NakamaSail = memo(function NakamaSail({
  friend,
  i,
  isFront,
  onPick,
  setRef,
}: {
  friend: CrewFriend;
  i: number;
  isFront: boolean;
  onPick: (index: number) => void;
  setRef: (index: number, el: HTMLButtonElement | null) => void;
}) {
  return (
    <button
      ref={(el) => setRef(i, el)}
      type="button"
      aria-label={
        isFront ? `Visit ${friend.domainLabel} (opens in a new tab)` : `Show ${friend.name}, ${friend.crewRole}`
      }
      className={s.sail}
      style={{ "--accent": friend.accentHex } as CSSProperties}
      onClick={() => onPick(i)}
    >
      <span data-dominion="" className={`rubber-card power-rim ${s.cloth}`}>
        <span className={s.print}>
          <span className={s.page}>
            {friend.previewImageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={friend.previewImageUrl} alt={`${friend.name} portfolio preview`} className="h-full w-full object-cover object-top" />
            ) : (
              <span className="grid h-full w-full place-content-center justify-items-center gap-2 bg-[#1a1328] font-display text-lg font-extrabold text-white">
                <CrewFlag friend={friend} className="w-28" />
                {friend.domainLabel}
              </span>
            )}
          </span>
        </span>
        <span className={s.name}>
          <CrewFlag friend={friend} />
          <span>
            <strong>{friend.name}</strong>
            <span>{friend.crewRole}</span>
          </span>
        </span>
      </span>
    </button>
  );
});

interface SectionProps {
  sectionId?: string;
  isDark: boolean;
  onHoverReadout?: (text: string) => void;
}

/**
 * Sail With My Nakama: aboard the Going Merry on an open sea. Every friend has a
 * post in the crew, a flag of their own and a sail that shows their site. The sails
 * hang on lines from the Merry's yard, and the front one is lowered to the card.
 */
export function GoingMerryNakamaSection(props: SectionProps) {
  const { nakama } = useContent();
  if (!nakama.length) return null;
  // The ring is laid out once for its crew, so a different crew starts a new one
  return <NakamaRing key={nakama.map((friend) => friend.id).join()} crew={nakama} {...props} />;
}

function NakamaRing({ crew: CREW, sectionId = "gl-nakama", isDark, onHoverReadout }: SectionProps & { crew: CrewFriend[] }) {
  const words = useWording("nakama");
  const COUNT = CREW.length;
  const [index, setIndex] = useState(0);
  const [spoken, setSpoken] = useState(false);
  const [ready, setReady] = useState(false);
  const front = CREW[index];

  const rootRef = useRef<HTMLElement>(null);
  const { near, settled } = useStage(rootRef);
  const hostRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const visitRef = useRef<HTMLAnchorElement>(null);
  const sails = useRef<(HTMLButtonElement | null)[]>([]);
  const cloths = useRef<(HTMLSpanElement | null)[]>([]);
  const sailNames = useRef<(HTMLSpanElement | null)[]>([]);
  const lines = useRef<(SVGPathElement | null)[]>([]);

  const dark = useRef(isDark);
  dark.current = isDark;
  const view = useRef<RingView | null>(null);
  const sea = useRef<NakamaSea | null>(null);
  const still = useRef<MediaQueryList | null>(null);
  const winWidth = useRef(1280);
  // The cursor keeps counting past the end of the crew, so the ring never rewinds
  const move = useRef({
    cursor: 0,
    velocity: 0,
    target: 0,
    mode: "rest" as "rest" | "drag" | "spring",
    time: 6,
    look: 0,
    /** 0 while the sails are furled at the yard, 1 once they are all out. */
    open: 0,
    canOpen: false,
    settled: false,
  });
  const loop = useRef({
    raf: 0,
    lastDraw: 0,
    visible: true,
    painted: false,
    announcedReady: false,
    wasMoving: false,
    lastDark: isDark,
  });

  const place = useCallback(() => {
    const v = view.current;
    if (!v) return;
    const m = move.current;
    const yard = loop.current.painted ? sea.current?.yardarms() : undefined;
    for (let i = 0; i < COUNT; i++) {
      const el = sails.current[i];
      if (!el) continue;
      const rel = placesFrom(i, m.cursor, COUNT);
      const pose = ringPose(rel, COUNT, v);
      const out = Math.min(1, Math.abs(rel));
      const tip = yard?.[rel < 0 ? 0 : 1];
      // Each sail runs out along its line, the nearest to the card first
      const t = clamp(m.open * 1.6 - Math.abs(rel) * 0.13, 0, 1);
      const run = 1 - (1 - t) ** 3;
      if (run < 1 && out > 0.5) {
        const from = tip ?? v.behind;
        pose.x = from.x + (pose.x - from.x) * run;
        pose.y = from.y + (pose.y - from.y) * run;
        pose.scale *= 0.25 + 0.75 * run;
        pose.opacity *= clamp(run * 3, 0, 1);
      }

      const line = lines.current[i];
      if (pose.opacity <= 0.01) {
        if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
        if (line && line.style.opacity !== "0") line.style.opacity = "0";
        continue;
      }

      const bob = Math.sin(m.time * 1.1 + i * 1.9) * 4 * out;
      if (el.style.visibility !== "visible") el.style.visibility = "visible";
      const opStr = pose.opacity < 1 ? pose.opacity.toFixed(3) : "";
      if (el.style.opacity !== opStr) el.style.opacity = opStr;
      const zStr = String(20 - Math.round(Math.abs(rel) * 2));
      if (el.style.zIndex !== zStr) el.style.zIndex = zStr;
      // Loose sails ride the swell; the docked one holds still so it can be read
      const trStr = ringTransform(pose, v, bob);
      if (el.style.transform !== trStr) el.style.transform = trStr;
      // Write directly to leaf/child elements instead of inherited CSS vars on .sail
      // to avoid cascading style recalculation through every PortfolioSitePreview descendant.
      const outVal = clamp(out * 1.6 - 0.3, 0, 1);
      const outStr = outVal.toFixed(2);
      const nameEl = sailNames.current[i];
      if (nameEl && nameEl.style.opacity !== outStr) {
        nameEl.style.opacity = outStr;
      }
      const isOut = outVal > 0.35;
      if (el.dataset.out !== (isOut ? "1" : "0")) {
        el.dataset.out = isOut ? "1" : "0";
      }
      // Cloth on a rope: it swings with the ship, and trails behind when the ring turns
      const swing = Math.sin(m.time * 0.83 + i * 2.3) * 1.3 + clamp(m.velocity * 1.6, -7, 7);
      const swingStr = `${(swing * out).toFixed(1)}deg`;
      const clothEl = cloths.current[i];
      if (clothEl && clothEl.style.rotate !== swingStr) {
        clothEl.style.rotate = swingStr;
      }

      if (!line) continue;
      const slack = tip && Math.abs(rel) < 4.6 ? pose.opacity * clamp(out * 2 - 1, 0, 1) : 0;
      const lineOp = slack.toFixed(2);
      if (line.style.opacity !== lineOp) line.style.opacity = lineOp;
      if (!tip || !slack) continue;
      const w = v.w * pose.scale * 0.36 * Math.cos((pose.yaw * Math.PI) / 180);
      const top = pose.y + bob - (v.h * pose.scale) / 2 - 2;
      const ring = top - Math.min(16, w * 0.35);
      const sag = Math.hypot(pose.x - tip.x, ring - tip.y) * 0.09;
      const pathD = `M${tip.x.toFixed(1)} ${tip.y.toFixed(1)}Q${((tip.x + pose.x) / 2).toFixed(1)} ${((tip.y + ring) / 2 + sag).toFixed(1)} ${pose.x.toFixed(1)} ${ring.toFixed(1)}L${(pose.x - w).toFixed(1)} ${top.toFixed(1)}M${pose.x.toFixed(1)} ${ring.toFixed(1)}L${(pose.x + w).toFixed(1)} ${top.toFixed(1)}`;
      if (line.dataset.prevD !== pathD) {
        line.dataset.prevD = pathD;
        line.setAttribute("d", pathD);
      }
    }
  }, []);

  const tick = useCallback(
    (now: number) => {
      const l = loop.current;
      const m = move.current;
      l.raf = 0;
      if ((!l.visible && (l.painted || !sea.current)) || document.hidden || !view.current) return;

      const calm = Boolean(still.current?.matches);
      const moving = m.mode !== "rest" || (m.settled && m.open < 1);
      if (moving !== l.wasMoving) {
        l.wasMoving = moving;
        rootRef.current?.toggleAttribute("data-moving", moving);
      }

      const interactive = moving || !l.painted || l.lastDark !== dark.current;
      const ambientInterval = interactive ? 0 : getAmbientFrameIntervalMs();
      if (ambientInterval > 0 && now - l.lastDraw < ambientInterval) {
        const flowing = sea.current && (!calm || !l.painted);
        if (flowing || moving) l.raf = requestAnimationFrame(tick);
        return;
      }

      const dt = clamp((now - l.lastDraw) / 1000, 0.001, ambientInterval > 0 ? 0.06 : 0.045);
      l.lastDraw = now;
      l.lastDark = dark.current;
      if (!calm) m.time += dt;

      if (m.mode === "spring") {
        if (calm) {
          m.cursor = m.target;
          m.velocity = 0;
        }
        const steps = Math.ceil(dt / 0.004);
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          m.velocity += (-90 * (m.cursor - m.target) - 18 * m.velocity) * h;
          m.cursor += m.velocity * h;
        }
        if (Math.abs(m.cursor - m.target) < 0.0015 && Math.abs(m.velocity) < 0.02) {
          m.cursor = m.target;
          m.velocity = 0;
          m.mode = "rest";
        }
      }

      // The crew runs out its sails once the ship can be seen (driven by IntersectionObserver, zero rAF layout reads)
      if (m.open < 1 && m.settled && (l.painted || !sea.current) && (m.open > 0 || m.canOpen)) {
        m.open = calm ? 1 : Math.min(1, m.open + dt / 1.5);
      }

      place();
      if (sea.current) {
        l.painted = sea.current.draw({
          dt,
          time: m.time,
          still: calm,
          dark: dark.current,
          lean: calm ? 0 : clamp(m.velocity * 0.22, -1, 1),
          look: calm ? 0 : m.look,
        });
        if (l.painted && !l.announcedReady) {
          l.announcedReady = true;
          setReady(true);
          settled();
        }
      }
      // Water never rests, but a still scene draws only when something changes
      const flowing = sea.current && (!calm || !l.painted);
      if (flowing || m.mode !== "rest" || (m.settled && m.open < 1)) l.raf = requestAnimationFrame(tick);
    },
    [place]
  );

  const wake = useCallback(() => {
    const l = loop.current;
    if (l.raf || (!l.visible && (l.painted || !sea.current)) || document.hidden) return;
    l.lastDraw = performance.now();
    l.raf = requestAnimationFrame(tick);
  }, [tick]);

  const goTo = useCallback(
    (to: number) => {
      const m = move.current;
      m.target = to;
      m.mode = "spring";
      setIndex(crewIndex(to, COUNT));
      wake();
    },
    [wake]
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      setSpoken(true);
      goTo(move.current.target + dir);
    },
    [goTo]
  );

  const pick = useCallback(
    (i: number) => {
      const places = Math.round(placesFrom(i, move.current.target, COUNT));
      if (places === 0) {
        visitRef.current?.click();
        return;
      }
      setSpoken(true);
      goTo(move.current.target + places);
    },
    [goTo]
  );

  const setSailRef = useCallback((i: number, el: HTMLButtonElement | null) => {
    sails.current[i] = el;
    cloths.current[i] = el ? el.querySelector<HTMLSpanElement>(`.${s.cloth}`) : null;
    sailNames.current[i] = el ? el.querySelector<HTMLSpanElement>(`.${s.name}`) : null;
  }, []);

  /* ---- Size and visibility ---- */
  useEffect(() => {
    const root = rootRef.current;
    const title = titleRef.current;
    const panel = panelRef.current;
    const frame = frameRef.current;
    if (!root || !title || !panel || !frame) return;
    const l = loop.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    still.current = motion;
    const layout = () => {
      winWidth.current = window.innerWidth || 1280;
      const a = root.getBoundingClientRect();
      if (!a.width || !a.height) return;
      const box = (el: HTMLElement) => {
        const b = el.getBoundingClientRect();
        return { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height };
      };
      const v = layoutRing(a.width, a.height, box(frame), box(panel), box(title), COUNT);
      view.current = v;
      root.style.setProperty("--sail-w", `${v.w}px`);
      root.style.setProperty("--sail-h", `${v.h}px`);
      root.style.setProperty("--print", (v.w / 240).toFixed(4));
      root.toggleAttribute("data-named", v.named);
      sea.current?.resize(v);
      l.painted = false;
      place();
      wake();
    };
    layout();
    const resize = new ResizeObserver(layout);
    [root, title, panel, frame].forEach((el) => resize.observe(el));
    const seen = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        l.visible = Boolean(entry?.isIntersecting);
        if (
          entry?.isIntersecting &&
          (entry.intersectionRatio >= 0.35 || entry.boundingClientRect.top < window.innerHeight * 0.55)
        ) {
          move.current.canOpen = true;
        }
        wake();
      },
      { threshold: [0, 0.2, 0.35, 0.5] }
    );
    seen.observe(root);
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(l.raf);
      l.raf = 0;
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
    };
  }, [place, wake]);

  /* ---- The sea: loaded when close, freed when far ---- */
  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    let cancelled = false;
    Promise.all([import("./nakamaSeaScene"), calm()])
      .then(([{ mountNakamaSea }]) => {
        if (cancelled || !view.current) return;
        sea.current = mountNakamaSea(host, {
          dark: dark.current,
          wide: view.current.width >= 960,
          onLost: () => {
            loop.current.announcedReady = false;
            setReady(false);
          },
          onRestored: () => {
            loop.current.painted = false;
            loop.current.announcedReady = false;
            wake();
          },
        });
        if (!sea.current) settled();
        sea.current?.resize(view.current);
        move.current.settled = true;
        loop.current.painted = false;
        loop.current.announcedReady = false;
        wake();
      })
      // The CSS sea underneath is a complete fallback
      .catch((error) => {
        console.error("Nakama sea failed to start", error);
        sea.current = null;
        host.replaceChildren();
        settled();
        move.current.settled = true;
        wake();
      });
    return () => {
      cancelled = true;
      sea.current?.dispose();
      sea.current = null;
      loop.current.announcedReady = false;
      setReady(false);
    };
  }, [near, wake, settled]);

  useEffect(wake, [isDark, wake]);

  /* ---- Pointer: sideways turns the ring, vertical scrolls the page ---- */
  const drag = useRef({ id: -1, x: 0, y: 0, from: 0, start: 0, moved: false, lastX: 0, lastT: 0, v: 0 });
  const perPlace = () => clamp((view.current?.width ?? 1200) * 0.42, 130, 260);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    Object.assign(drag.current, {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: move.current.target,
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
      v: 0,
    });
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const m = move.current;
    if (e.pointerType === "mouse") m.look = (e.clientX / winWidth.current) * 2 - 1;
    if (e.pointerId !== d.id) return;
    if (!d.moved) {
      const dx = Math.abs(e.clientX - d.x);
      const dy = Math.abs(e.clientY - d.y);
      if (Math.hypot(dx, dy) < 8) return;
      if (e.pointerType !== "mouse" && dy > dx) {
        d.id = -1;
        return;
      }
      d.moved = true;
      d.x = e.clientX;
      d.from = m.cursor;
      m.mode = "drag";
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.dragging = "";
    }
    const dt = Math.max(1, e.timeStamp - d.lastT) / 1000;
    d.v += (-(e.clientX - d.lastX) / perPlace() / dt - d.v) * 0.5;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    m.cursor = d.from - (e.clientX - d.x) / perPlace();
    m.velocity = d.v;
    m.target = Math.round(m.cursor);
    setIndex(crewIndex(m.target, COUNT));
    wake();
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    d.id = -1;
    if (!d.moved) return;
    delete e.currentTarget.dataset.dragging;
    const m = move.current;
    const resting = e.type !== "pointerup" || e.timeStamp - d.lastT > 90;
    m.velocity = resting ? 0 : clamp(d.v, -9, 9);
    goTo(settle(m.cursor, m.velocity, d.start));
  };

  return (
    <section
      ref={rootRef}
      id={sectionId}
      aria-labelledby="nakama-title"
      className={s.section}
      onMouseEnter={() => onHoverReadout?.("OBSERVATION · SAIL WITH MY NAKAMA")}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        // Letting go of a drag over a button is not a click
        if (!drag.current.moved) return;
        drag.current.moved = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div ref={hostRef} aria-hidden="true" data-ready={ready || undefined} className={s.sea} />

      <div className={`voyage-content ${s.content}`}>
        <div ref={titleRef} className={s.title}>
          <h2 id="nakama-title">{words.heading}</h2>
          <p className="gear-scalable-copy">
            {bold(words.intro)}
          </p>
        </div>

        <div ref={panelRef} data-dominion="" className={`gear-reactive-frame ${s.panel}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/voyage-scroll-top.png"
            alt=""
            aria-hidden="true"
            width={960}
            height={48}
            decoding="async"
            draggable={false}
            className={s.scrollRod}
          />
          <div className={s.panelBody}>
            <div ref={frameRef} className={s.frame} />
            <div key={front.id} className={s.who}>
              <div className={s.mate}>
                <CrewFlag friend={front} className={s.flag} />
                <div>
                  <h3>{front.name}</h3>
                  <p className={s.craft}>{front.crewRole}</p>
                </div>
              </div>
              <p className={s.trade}>{front.discipline}</p>
            </div>
            <p key={`${front.id}-note`} className={s.note}>
              {front.collabNote}
            </p>
            <div className={s.links}>
              <a
                ref={visitRef}
                href={front.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className={`rubber-pill ${s.visit}`}
              >
                <span>Visit website</span>
                <ArrowUpRight aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
              {front.githubUrl ? (
                <a
                  href={front.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${front.name} on GitHub (opens in a new tab)`}
                  className={`rubber-pill ${s.github}`}
                >
                  <Github aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/voyage-scroll-bottom.png"
            alt=""
            aria-hidden="true"
            width={960}
            height={48}
            decoding="async"
            draggable={false}
            className={s.scrollRod}
          />
        </div>

        <div className={s.stepper}>
          <button type="button" aria-label="Previous friend" onClick={() => step(-1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-hidden="true">
            {index + 1} of {COUNT}
          </span>
          <button type="button" aria-label="Next friend" onClick={() => step(1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          {spoken ? `${index + 1} of ${COUNT}: ${front.name}, ${front.crewRole}, ${front.discipline}. ${front.collabNote}` : ""}
        </p>
      </div>

      <div className={s.fleet}>
        <svg aria-hidden="true" className={s.lines}>
          {CREW.map((friend, i) => (
            <path
              key={friend.id}
              ref={(el) => {
                lines.current[i] = el;
              }}
            />
          ))}
        </svg>
        {CREW.map((friend, i) => (
          <NakamaSail
            key={friend.id}
            friend={friend}
            i={i}
            isFront={i === index}
            onPick={pick}
            setRef={setSailRef}
          />
        ))}
      </div>
    </section>
  );
}
