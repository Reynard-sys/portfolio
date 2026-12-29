"use client";
import Link from "next/link";
import { useTurn } from "./LandscapeGate";
import s from "./escape-turn.module.css";

/** Heavy wrought-iron phone bezel hardware with crisp lit steel bevel and bold brass trim. */
function PhoneFrame() {
  return (
    <svg className={s.frameSvg} viewBox="0 0 224 400" fill="none" aria-hidden="true">
      {/* Top shackle loop where the hanging chain attaches */}
      <path d="M98 10V4C98 1 126 1 126 4V10" stroke="#0b0712" strokeWidth="9.5" strokeLinecap="round" />
      <path d="M98 10V4C98 1 126 1 126 4V10" stroke="#7d6e99" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M101 5.2C104 2.8 118 2.8 122 4.6" stroke="#b9abc9" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="91" y="6" width="42" height="10" rx="3.2" fill="#3a2f52" stroke="#0b0712" strokeWidth="2.8" />
      <line x1="94" y1="8.2" x2="130" y2="8.2" stroke="#8575a3" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="101" cy="11" r="2.2" fill="#ecc264" stroke="#0b0712" strokeWidth="1.1" />
      <circle cx="123" cy="11" r="2.2" fill="#ecc264" stroke="#0b0712" strokeWidth="1.1" />

      {/* Left side volume buttons */}
      <rect x="1.5" y="92" width="8" height="36" rx="3" fill="#3d3154" stroke="#0b0712" strokeWidth="2.8" />
      <path d="M4.3 95V124" stroke="#e0b65c" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="1.5" y="138" width="8" height="36" rx="3" fill="#3d3154" stroke="#0b0712" strokeWidth="2.8" />
      <path d="M4.3 141V170" stroke="#e0b65c" strokeWidth="1.6" strokeLinecap="round" />

      {/* Right side power button */}
      <rect x="214.5" y="114" width="8" height="48" rx="3" fill="#3d3154" stroke="#0b0712" strokeWidth="2.8" />
      <path d="M219.2 118V158" stroke="#ecc264" strokeWidth="1.6" strokeLinecap="round" />

      {/* Main wrought-iron phone slab (lighter steel-iron body for clean silhouette pop) */}
      <rect x="9" y="12" width="206" height="380" rx="32" fill="#332948" stroke="#0b0712" strokeWidth="5" />

      {/* Wide lit upper-left steel bevel highlight & deep lower-right forged shadow */}
      <path
        d="M15 358V42C15 26.5 27 16 42 16H184C193 16 200 20 205 26"
        stroke="#786996"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M16.5 344V43C16.5 28 28 17.5 42 17.5H181"
        stroke="#a597c2"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M209.5 44V358C209.5 374 197.5 386.5 182 386.5H39"
        stroke="#150f22"
        strokeWidth="4.6"
        strokeLinecap="round"
      />

      {/* Bold brass outer trim frame + bright gold top-left catchlight */}
      <rect x="17.5" y="20.5" width="189" height="363" rx="24.5" stroke="#dfb55c" strokeWidth="2.5" />
      <path
        d="M20.5 348V45C20.5 31 30.5 20.5 44 20.5H180"
        stroke="#fae29e"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Forged brass corner reinforcement bands */}
      <path d="M18 54V44C18 30 29 20 43 20H54" stroke="#ecc264" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M170 20H181C195 20 206 30 206 44V54" stroke="#d5a84f" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M18 350V360C18 374 29 384 43 384H54" stroke="#d5a84f" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M170 384H181C195 384 206 374 206 360V350" stroke="#b98a3b" strokeWidth="4.2" strokeLinecap="round" />

      {/* Corner & midpoint brass rivets */}
      {[
        [27, 29], [197, 29],
        [27, 375], [197, 375],
        [15, 202], [209, 202],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="4.8" fill="#0b0712" />
          <circle cx={cx} cy={cy} r="3.1" fill="#ecc264" />
          <circle cx={cx - 0.9} cy={cy - 0.9} r="1.2" fill="#fff0be" />
        </g>
      ))}

      {/* Top bezel phone hardware: speaker slot + front camera porthole */}
      <rect x="85" y="27" width="44" height="7.5" rx="3.75" fill="#0b0712" stroke="#dfb55c" strokeWidth="1.6" />
      <line x1="90" y1="30.8" x2="124" y2="30.8" stroke="#473a61" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="144" cy="30.8" r="5.8" fill="#0b0712" stroke="#ecc264" strokeWidth="1.8" />
      <circle cx="144" cy="30.8" r="2.8" fill="#2c2345" />
      <circle cx="142.6" cy="29.4" r="1.2" fill="#9be8df" />

      {/* Bottom bezel phone chin latch / home bar */}
      <rect x="76" y="369.5" width="72" height="7" rx="3.5" fill="#44375e" stroke="#0b0712" strokeWidth="2.2" />
      <line x1="82" y1="372" x2="142" y2="372" stroke="#f5dc93" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Curved brass-and-ink Impel Down direction cue arrow (counter-clockwise). */
function TurnArrow() {
  return (
    <svg className={s.arrowSvg} viewBox="0 0 110 116" fill="none" aria-hidden="true">
      {/* Bold dark ink backing for high readability over tower art */}
      <path
        d="M92 14C50 18 26 44 25 84"
        stroke="#0b0712"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <path
        d="M8 72L26 106L49 76Z"
        fill="#0b0712"
        stroke="#0b0712"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {/* Warm brass-gold main stroke */}
      <path
        d="M92 14C50 18 26 44 25 84"
        stroke="#e8bd54"
        strokeWidth="8.5"
        strokeLinecap="round"
      />
      {/* Top cel highlight & lower brass bevel */}
      <path
        d="M90 11.5C50 15.5 24 41 22.5 79"
        stroke="#f7dc92"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M13 75L26 100L44 77Z"
        fill="#e8bd54"
        stroke="#0b0712"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M17 77L26 95L27 77Z" fill="#f7dc92" />
      {/* Tail brass rivet */}
      <circle cx="92" cy="14" r="3.4" fill="#0b0712" />
      <circle cx="91.6" cy="13.6" r="1.8" fill="#f7dc92" />
    </svg>
  );
}

/** Ratcheting brass-and-iron ceiling pulley wheel with asymmetric spokes so every notch reads clearly. */
function PulleyGear() {
  return (
    <svg className={s.pulleyWheel} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      {/* Outer 10-tooth brass gear rim */}
      <path
        d="M24.5 2.5H31.5L33.2 8.4A20 20 0 0 1 39 10.8L44.2 7.5L49 12.3L45.7 17.5A20 20 0 0 1 48.1 23.3L54 25V32L48.1 33.7A20 20 0 0 1 45.7 39.5L49 44.7L44.2 49.5L39 46.2A20 20 0 0 1 33.2 48.6L31.5 54.5H24.5L22.8 48.6A20 20 0 0 1 17 46.2L11.8 49.5L7 44.7L10.3 39.5A20 20 0 0 1 7.9 33.7L2 32V25L7.9 23.3A20 20 0 0 1 10.3 17.5L7 12.3L11.8 7.5L17 10.8A20 20 0 0 1 22.8 8.4Z"
        fill="#dfb55c"
        stroke="#0b0712"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Lit brass rim highlight */}
      <circle cx="28" cy="28" r="18" stroke="#fae29e" strokeWidth="1.6" strokeDasharray="34 80" strokeLinecap="round" />
      {/* Dark iron spoked drum */}
      <circle cx="28" cy="28" r="14.5" fill="#2c2340" stroke="#0b0712" strokeWidth="2.6" />
      {/* Four iron-and-brass spokes */}
      <line x1="28" y1="14" x2="28" y2="42" stroke="#0b0712" strokeWidth="6" />
      <line x1="14" y1="28" x2="42" y2="28" stroke="#0b0712" strokeWidth="6" />
      <line x1="28" y1="14.5" x2="28" y2="41.5" stroke="#5b4d78" strokeWidth="3" />
      <line x1="14.5" y1="28" x2="41.5" y2="28" stroke="#5b4d78" strokeWidth="3" />
      {/* Bright directional brass marker lug at 12 o'clock so rotation is unmistakable */}
      <rect x="25" y="13.5" width="6" height="9" rx="2" fill="#f7dc92" stroke="#0b0712" strokeWidth="1.8" />
      <circle cx="28" cy="40" r="2.6" fill="#c9a45c" stroke="#0b0712" strokeWidth="1.4" />
      <circle cx="16" cy="28" r="2.4" fill="#8b7aa8" stroke="#0b0712" strokeWidth="1.4" />
      <circle cx="40" cy="28" r="2.4" fill="#8b7aa8" stroke="#0b0712" strokeWidth="1.4" />
      {/* Center brass axle cap */}
      <circle cx="28" cy="28" r="6.2" fill="#ecc264" stroke="#0b0712" strokeWidth="2.4" />
      <circle cx="26.6" cy="26.6" r="2.1" fill="#fff0be" />
    </svg>
  );
}

/** Crisp cel-shaded anime dust puff + grit chips kicked off on each ratchet clunk. */
function DustPuff({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 46 34" fill="none" aria-hidden="true">
      <path
        d="M12 24C6.5 24 3 20 4.5 15C5.5 11.5 9 10 12 11C13.5 6.5 19.5 4.5 24.5 7.5C28 5.5 34 7.5 35 12C39 12.5 41.5 16.5 39.5 20.5C38 23.5 34.5 25 31 24Z"
        fill="#d6c59f"
        stroke="#0b0712"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M11 19C9 16 11 12.5 14.5 13C16.5 9.5 21.5 8.5 25 11.5C28.5 10.5 32.5 12.5 33 16"
        stroke="#f5ebd2"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <rect x="6" y="26.5" width="5" height="4.5" rx="1.2" fill="#e6d6b0" stroke="#0b0712" strokeWidth="1.6" />
      <rect x="35" y="25.5" width="4.5" height="4.5" rx="1.2" fill="#cbb689" stroke="#0b0712" strokeWidth="1.6" />
    </svg>
  );
}

/** Half of the Impel Down keyhole lock crest mounted on each leaving cell door. */
function DoorLockHalf({ side }: { side: "left" | "right" }) {
  const isLeft = side === "left";
  return (
    <svg
      className={isLeft ? s.lockLeft : s.lockRight}
      viewBox="0 0 56 120"
      fill="none"
      aria-hidden="true"
    >
      {isLeft ? (
        <>
          <path d="M56 6H22L6 24V96L22 114H56V6Z" fill="#251c36" stroke="#0b0712" strokeWidth="4" strokeLinejoin="round" />
          <path d="M56 14H26L14 28V92L26 106H56" stroke="#c9a45c" strokeWidth="2" />
          {/* Left half of the Impel Down keyhole emblem */}
          <path d="M56 38A16 16 0 0 0 46 66L41 90H56V38Z" fill="#0b0712" />
          <path d="M56 41A13 13 0 0 0 48 64L44 87H56" stroke="#ecc264" strokeWidth="2" />
          <circle cx="25" cy="27" r="4" fill="#c9a45c" stroke="#0b0712" strokeWidth="2" />
          <circle cx="25" cy="93" r="4" fill="#c9a45c" stroke="#0b0712" strokeWidth="2" />
        </>
      ) : (
        <>
          <path d="M0 6H34L50 24V96L34 114H0V6Z" fill="#251c36" stroke="#0b0712" strokeWidth="4" strokeLinejoin="round" />
          <path d="M0 14H30L42 28V92L30 106H0" stroke="#c9a45c" strokeWidth="2" />
          {/* Right half of the Impel Down keyhole emblem */}
          <path d="M0 38A16 16 0 0 1 10 66L15 90H0V38Z" fill="#0b0712" />
          <path d="M0 41A13 13 0 0 1 8 64L12 87H0" stroke="#ecc264" strokeWidth="2" />
          <circle cx="31" cy="27" r="4" fill="#c9a45c" stroke="#0b0712" strokeWidth="2" />
          <circle cx="31" cy="93" r="4" fill="#c9a45c" stroke="#0b0712" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

export function EscapeTurn() {
  const { leaving, help } = useTurn();

  return (
    <div className={s.root} data-leaving={leaving}>
      {/* Undersea prison tower backdrop */}
      <div className={s.backdrop} aria-hidden="true" />

      <div className={s.content}>
        <div className={s.logo} aria-hidden="true" />

        {/* Animated hero diorama: hanging iron cell-door phone + lever + chain + corridor */}
        <div className={s.stage} aria-hidden="true">
          <div className={s.scene}>
            {/* Ceiling pulley bracket + ratcheting gear */}
            <div className={s.pulleyMount}>
              <div className={s.pulleyBracket} />
              <PulleyGear />
            </div>

            {/* Vertical forged-iron chain linking pulley down to phone shackle */}
            <svg className={s.dropChain} viewBox="0 0 24 88" fill="none">
              {[4, 20, 36, 52, 68].map((y, i) => (
                <g key={i}>
                  <rect
                    x={i % 2 === 0 ? 5 : 8}
                    y={y}
                    width={i % 2 === 0 ? 14 : 8}
                    height="18"
                    rx="4"
                    fill="#554770"
                    stroke="#0b0712"
                    strokeWidth="2.8"
                  />
                  {i % 2 === 0 ? (
                    <>
                      <rect x="9" y={y + 4} width="6" height="10" rx="2" fill="#0b0712" />
                      <line x1="7.5" y1={y + 3} x2="7.5" y2={y + 13} stroke="#9c8cb8" strokeWidth="1.4" strokeLinecap="round" />
                    </>
                  ) : (
                    <line x1="10.5" y1={y + 3} x2="10.5" y2={y + 13} stroke="#e0b65c" strokeWidth="1.4" strokeLinecap="round" />
                  )}
                </g>
              ))}
            </svg>

            {/* Haul chain from ceiling gear center (2,5) straight into gate lever gear hub (138,18) */}
            <div className={s.haulWrap}>
              <svg className={s.haulChain} viewBox="0 0 140 36" fill="none" preserveAspectRatio="none">
                <path d="M2 5Q70 35 138 18" stroke="#0b0712" strokeWidth="10" strokeLinecap="round" />
                <path d="M2 5Q70 35 138 18" stroke="#7d6e99" strokeWidth="5.2" strokeLinecap="round" strokeDasharray="10 5" />
                <path d="M2 3.5Q70 33.5 138 16.5" stroke="#ecc264" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="4 11" />
              </svg>
            </div>

            {/* Clockwork gate lever on iron wall bracket */}
            <div className={s.leverMount}>
              <div className={s.lever} />
              <div className={s.leverShelf} />
            </div>

            {/* Crisp anime dust puffs bursting from the pulley ratchet on each of the 3 hard clunks */}
            <DustPuff className={`${s.dust} ${s.dust1}`} />
            <DustPuff className={`${s.dust} ${s.dust2}`} />
            <DustPuff className={`${s.dust} ${s.dust3}`} />

            {/* Upright silhouette shown only under prefers-reduced-motion */}
            <div className={s.ghost} />

            {/* Counter-clockwise direction cue */}
            <div className={s.arrow}>
              <TurnArrow />
            </div>

            {/* Heavy wrought-iron cell-door phone frame */}
            <div className={s.phone}>
              <div className={s.glass}>
                {/* Counter-rotating square world keeps the corridor floor level at every angle */}
                <div className={s.world}>
                  <div className={s.hallTrack}>
                    <div className={s.hallTile} />
                    <div className={s.hallTile} />
                    <div className={s.hallTile} />
                  </div>
                  <div className={s.luffyWrap}>
                    <div className={s.luffyShadow} />
                    <div className={s.luffy} />
                  </div>
                  <div className={s.bars} />
                </div>
                <div className={s.glassSheen} />
              </div>
              <PhoneFrame />
            </div>
          </div>
        </div>

        {/* High-contrast Impel Down wrought-iron plaque for headline, pitch, actions & status */}
        <section className={s.panel}>
          <h1 id="turn-title" className={s.title}>Turn your phone sideways</h1>
          <p id="turn-why" className={s.why}>
            No one breaks out through a gap this narrow. Lay your phone on its side to run.
          </p>
          <div className={s.actions}>
            <Link prefetch={false} href="/#gl-arcade" className={s.back}>
              <svg className={s.backIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M11.5 3.5L5.5 9L11.5 14.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Back to the arcade
            </Link>
          </div>
          <p role="status" className={s.help}>{help}</p>
        </section>
      </div>

      {/* Way out in landscape: two forged iron cell-door halves slamming open left & right */}
      <div className={s.doors} aria-hidden="true">
        <div className={`${s.door} ${s.doorLeft}`}>
          <div className={s.doorBars} />
          <div className={`${s.doorBeam} ${s.beamTop}`} />
          <div className={`${s.doorBeam} ${s.beamMid}`} />
          <div className={`${s.doorBeam} ${s.beamBot}`} />
          <DoorLockHalf side="left" />
        </div>
        <div className={`${s.door} ${s.doorRight}`}>
          <div className={s.doorBars} />
          <div className={`${s.doorBeam} ${s.beamTop}`} />
          <div className={`${s.doorBeam} ${s.beamMid}`} />
          <div className={`${s.doorBeam} ${s.beamBot}`} />
          <DoorLockHalf side="right" />
        </div>
      </div>
    </div>
  );
}
