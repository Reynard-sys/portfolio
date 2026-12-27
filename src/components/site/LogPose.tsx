"use client";

import { calm } from "@/lib/calm";
import { useStage } from "@/lib/stages";
import { prepareVoyage } from "./SeaCrossing";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import s from "./LogPose.module.css";
import type { LogPoseHandle } from "./logPoseScene";
import { useContent } from "@/lib/content/ContentProvider";
import { useShown } from "@/lib/content/wording";
import { nextPorts } from "./siteNav";
import { useSite } from "./SiteShell";

/** The mouse has to settle on an island, so crossing one on the way to a picture leaves the view alone. */
const SETTLE_MS = 90;
/** How long the view zooms toward the island before the deck of the Merry takes over. */
const LEAP_MS = 520;

/**
 * Where to go next, the way the Straw Hats find out: a New World Log Pose whose three
 * needles are each drawn to an island, and every island is a page.
 * The islands are ordinary links, so it works without WebGL, a mouse or motion.
 */
export function LogPose() {
  const pathname = usePathname();
  const { isDark, setSail, setHoverReadout } = useSite();
  const { certificates } = useContent();
  const shown = useShown();
  const ports = useMemo(() => nextPorts(pathname), [pathname]);
  const home = pathname === "/";

  const [index, setIndex] = useState(1);
  const [live, setLive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const host = useRef<HTMLDivElement | null>(null);
  const { near, settled } = useStage(host);
  const portEls = useRef<(HTMLElement | null)[]>([]);
  const dialEls = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<LogPoseHandle | null>(null);
  const latest = useRef({ isDark, index });
  latest.current = { isDark, index };
  const swipe = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  const swallow = useRef(false);
  const settle = useRef(0);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  useEffect(() => scene.current?.wake(), [isDark]);

  useEffect(() => {
    const el = host.current;
    if (!near || !el) return;
    let cancelled = false;
    Promise.all([import("./logPoseScene"), calm()])
      .then(([{ mountLogPose }]) => {
        if (cancelled) return;
        scene.current = mountLogPose(el, {
          islands: ports.map((port) => port.island),
          index: latest.current.index,
          isDark: () => latest.current.isDark,
          ports: (i) => portEls.current[i],
          dials: (i) => dialEls.current[i],
          onReady: () => {
            setLive(true);
            settled();
          },
          onLost: () => {
            setLive(false);
            settled();
          },
        });
        if (!scene.current) settled();
      })
      // The drawn islands underneath are a complete way to travel
      .catch(settled);
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
      setLive(false);
    };
  }, [near, ports, settled]);

  const steer = (next: number) => {
    if (leaving) return;
    setIndex(next);
    scene.current?.select(next);
    setHoverReadout(`LOG POSE · ${ports[next].islandName.toUpperCase()}`);
  };

  useEffect(() => {
    if (live) prepareVoyage();
  }, [live]);

  const depart = (event: MouseEvent<HTMLAnchorElement>, i: number, to = ports[i].href) => {
    if (swallow.current) {
      swallow.current = false;
      event.preventDefault();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    if (leaving) return;
    window.clearTimeout(settle.current);
    setLeaving(true);
    setIndex(i);
    if (!live || !scene.current) {
      setSail(ports[i], to);
      return;
    }
    scene.current.launch(i);
    window.setTimeout(() => setSail(ports[i], to), LEAP_MS);
  };

  const onDown = (e: PointerEvent) => {
    swallow.current = false;
    if (!live || leaving || (e.pointerType === "mouse" && e.button !== 0)) return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  };
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const from = swipe.current;
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x;
    if (!from.moved) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - from.y)) return;
      from.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const turn = -dx / Math.min(420, e.currentTarget.clientWidth * 0.8);
    const past = (index === 0 && turn < 0) || (index === ports.length - 1 && turn > 0);
    scene.current?.drag(past ? turn * 0.25 : Math.max(-1, Math.min(1, turn)));
  };
  const onUp = (e: PointerEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from?.moved) return;
    swallow.current = e.type === "pointerup";
    // A click follows on the same task when the finger lifts over a link
    window.setTimeout(() => (swallow.current = false), 60);
    const dx = e.clientX - from.x;
    const step = e.type === "pointerup" && Math.abs(dx) > 44 ? -Math.sign(dx) : 0;
    steer(Math.max(0, Math.min(ports.length - 1, index + step)));
  };

  return (
    <section
      id="gl-logpose"
      aria-labelledby="logpose-title"
      className={s.section}
      data-live={live || undefined}
      data-leaving={leaving || undefined}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div ref={host} aria-hidden="true" className={s.stage} />
      <div className={s.head}>
        <h2 id="logpose-title">{home ? "Where to next?" : "The Log Pose has reset"}</h2>
        <p>Every island is a page. Look through the pictures, then set sail.</p>
      </div>

      <ul key={live ? "live" : "fallback"} className={s.ports}>
        {ports.map((port, i) => (
          <li key={port.href} ref={(el) => { portEls.current[i] = el; }} data-active={i === index || undefined}>
            <Link
              href={port.href}
              draggable={false}
              onClick={(event) => depart(event, i)}
              onPointerMove={(event) => {
                window.clearTimeout(settle.current);
                if (event.pointerType !== "mouse" || i === index || swipe.current?.moved) return;
                settle.current = window.setTimeout(() => steer(i), SETTLE_MS);
              }}
              onPointerLeave={() => window.clearTimeout(settle.current)}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && steer(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/textures/scene-sea-${port.island}${isDark ? "-night" : ""}.webp`}
                alt=""
                width={1120}
                height={1040}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
              <span className={s.name}>
                <span className={s.verb}>Sail to </span>
                {port.label}
              </span>
              <span className={s.inside}>{port.inside}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className={s.dials} role="group" aria-label="Log Pose needles">
        {ports.map((port, i) => (
          <button
            key={port.href}
            ref={(el) => { dialEls.current[i] = el; }}
            type="button"
            aria-pressed={i === index}
            aria-label={`Turn to ${port.label}`}
            onClick={() => {
              if (swallow.current) return;
              steer(i);
            }}
          >
            <span aria-hidden="true">{port.label}</span>
          </button>
        ))}
      </div>

      {/* What is ashore: one pair of pictures for each island, the steered-for pair on show */}
      {near && live && ports.map((port, i) => (
        <ul key={port.href} className={s.ashore} data-on={i === index || undefined} aria-label={`Inside ${port.label}`}>
          {port.ashore.filter(({ href }) => shown(href.split("#")[1])).map(({ shot, title, detail, href }) => (
            <li key={shot}>
              <Link href={href} draggable={false} data-dominion="" className="rubber-card gear-reactive-frame power-frame" onClick={(event) => depart(event, i, href)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/ashore/${shot}${isDark ? "-night" : ""}.webp`} alt="" width={560} height={315} loading="lazy" decoding="async" draggable={false} />
                <strong>{shot === "certificates" ? `${certificates.length} certificates` : title}</strong>
                <span>{detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}
