"use client";
import Link from "next/link";
import { useTurn } from "./LandscapeGate";
import s from "./king-turn.module.css";

/** Full-screen portrait gate for King of the Seas: a ship-plank phone rolled sideways by a breaking wave. */
export function KingTurn() {
  const { leaving, help } = useTurn();

  return (
    <div className={s.root} data-leaving={leaving}>
      {/* Unified backdrop curtain swept off left behind one towering breaking wave when leaving */}
      <div className={s.curtain} aria-hidden="true">
        <div className={s.backdrop}>
          <div className={s.sky}>
            {/* Night stars & full moon (:root[data-theme="blackbeard"]) */}
            <div className={s.nightSky}>
              <svg className={s.stars} viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice">
                <g>
                  <circle cx="28" cy="34" r="1.5" fill="#fff8df" />
                  <circle cx="64" cy="72" r="1.1" fill="#dcd4ff" />
                  <circle cx="98" cy="24" r="1.8" fill="#fff8df" />
                  <circle cx="136" cy="56" r="1.2" fill="#dcd4ff" />
                  <circle cx="174" cy="18" r="1.4" fill="#fff8df" />
                  <circle cx="218" cy="42" r="1.9" fill="#fff8df" />
                  <circle cx="256" cy="22" r="1.3" fill="#dcd4ff" />
                  <circle cx="364" cy="36" r="1.6" fill="#fff8df" />
                  <circle cx="384" cy="86" r="1.2" fill="#dcd4ff" />
                  <circle cx="44" cy="124" r="1.3" fill="#dcd4ff" />
                  <circle cx="116" cy="108" r="1.5" fill="#fff8df" />
                  <circle cx="192" cy="94" r="1.1" fill="#dcd4ff" />
                  <circle cx="268" cy="112" r="1.4" fill="#fff8df" />
                  <circle cx="348" cy="144" r="1.2" fill="#dcd4ff" />
                  <circle cx="78" cy="162" r="1.1" fill="#fff8df" />
                  <circle cx="154" cy="148" r="1.2" fill="#dcd4ff" />
                  <circle cx="236" cy="158" r="1.1" fill="#fff8df" />
                  {/* Two small 4-point star sparkles */}
                  <path d="M52 46l1.4 4.2 4.2 1.4-4.2 1.4-1.4 4.2-1.4-4.2-4.2-1.4 4.2-1.4Z" fill="#fff8df" />
                  <path d="M244 68l1.2 3.4 3.4 1.2-3.4 1.2-1.2 3.4-1.2-3.4-3.4-1.2 3.4-1.2Z" fill="#ece5ff" />
                </g>
                {/* Luminous full moon matching title-night.webp */}
                <circle cx="322" cy="84" r="44" fill="#f6ecb9" opacity="0.08" />
                <circle cx="322" cy="84" r="32" fill="#f6ecb9" opacity="0.16" />
                <circle cx="322" cy="84" r="22" fill="#f7eebc" />
                <path d="M332 65a21 21 0 0 1-18 39 19 19 0 0 0 18-39Z" fill="#e9da96" opacity="0.55" />
              </svg>
            </div>

            {/* High translucent cel wisps in upper sky (ink-free, period-400 seamless) */}
            <div className={s.skyWisps}>
              <svg className={s.cloudStrip} viewBox="0 0 800 160" preserveAspectRatio="none">
                <g className={s.wispGroup}>
                  <path d="M28 68c-12 0-16-5-10-10 6-5 20-7 34-6 10-14 32-20 52-12 12-13 38-15 54-2 16-2 32 6 32 16 10 2 14 8 6 12-8 3-24 2-36 2H28Z" />
                  <path d="M236 42c-10 0-14-4-8-9 6-4 18-6 28-5 8-11 26-16 42-9 10-9 30-9 40 4 12 0 22 6 20 13-4 5-16 6-26 6h-96Z" />
                  <path d="M166 112c-8 0-12-3-7-7 5-4 14-5 24-4 7-8 20-11 30-4 10-2 20 4 18 11-3 4-12 4-22 4h-43Z" />
                </g>
                <g className={s.wispGroup} transform="translate(400 0)">
                  <path d="M28 68c-12 0-16-5-10-10 6-5 20-7 34-6 10-14 32-20 52-12 12-13 38-15 54-2 16-2 32 6 32 16 10 2 14 8 6 12-8 3-24 2-36 2H28Z" />
                  <path d="M236 42c-10 0-14-4-8-9 6-4 18-6 28-5 8-11 26-16 42-9 10-9 30-9 40 4 12 0 22 6 20 13-4 5-16 6-26 6h-96Z" />
                  <path d="M166 112c-8 0-12-3-7-7 5-4 14-5 24-4 7-8 20-11 30-4 10-2 20 4 18 11-3 4-12 4-22 4h-43Z" />
                </g>
              </svg>
            </div>

            {/* Tall stacked cel cumulus towers rising behind the phone (ink-free soft edges + shaded undersides) */}
            <div className={s.cumulus}>
              <svg className={s.cloudStrip} viewBox="0 0 800 300" preserveAspectRatio="none">
                {/* Back towering cumulus silhouettes (brightest lit tops, exact period-400 at y=196) */}
                <path
                  className={s.cumulusHi}
                  d="M0 196C16 170 42 162 66 176 78 124 118 96 160 108 182 50 246 34 294 74 328 66 362 96 368 144 382 146 394 170 400 196 416 170 442 162 466 176 478 124 518 96 560 108 582 50 646 34 694 74 728 66 762 96 768 144 782 146 794 170 800 196V300H0V196Z"
                />
                {/* Mid cumulus billowing domes (exact period-400 at y=218) */}
                <path
                  className={s.cumulusMid}
                  d="M0 218C20 194 48 188 76 200 92 152 134 128 174 140 198 84 260 72 304 112 338 106 368 134 376 176 388 180 396 198 400 218 420 194 448 188 476 200 492 152 534 128 574 140 598 84 660 72 704 112 738 106 768 134 776 176 788 180 796 198 800 218V300H0V218Z"
                />
                {/* Sculpted shaded undersides & lower puffs (exact period-400 at y=246) */}
                <path
                  className={s.cumulusShade}
                  d="M0 246C26 226 62 224 92 238 118 202 162 190 204 206 234 170 286 168 326 196 354 192 382 214 400 246 426 226 462 224 492 238 518 202 562 190 604 206 634 170 686 168 726 196 754 192 782 214 800 246V300H0V246Z"
                />
              </svg>
            </div>

            {/* Far rounded cloud-bank isles along the horizon matching title.webp */}
            <div className={s.cloudIsles}>
              <svg className={s.cloudStrip} viewBox="0 0 800 120" preserveAspectRatio="none">
                {/* Seamless fill-only cloud-isle hills (zero vertical seam strokes) */}
                <path
                  className={s.isleFill}
                  d="M0 78c28-36 74-46 116-24 20-16 54-16 74 4 24-24 66-26 94-4 22-14 54-12 72 8 16-8 32-4 44 16 28-36 74-46 116-24 20-16 54-16 74 4 24-24 66-26 94-4 22-14 54-12 72 8 16-8 32-4 44 16V120H0V78Z"
                />
                <path
                  className={s.isleShade}
                  d="M0 92c34-22 76-24 114-6 26-14 60-12 86 6 28-18 66-18 96 0 24-12 56-10 80 6 8-4 16-4 24-6 34-22 76-24 114-6 26-14 60-12 86 6 28-18 66-18 96 0 24-12 56-10 80 6 8-4 16-4 24-6V120H0V92Z"
                />
                {/* Soft atmospheric contour arcs (open strokes only, matching title.webp horizon mounds) */}
                <path
                  className={s.isleLine}
                  d="M0 78c28-36 74-46 116-24 20-16 54-16 74 4 24-24 66-26 94-4 22-14 54-12 72 8 16-8 32-4 44 16 28-36 74-46 116-24 20-16 54-16 74 4 24-24 66-26 94-4 22-14 54-12 72 8 16-8 32-4 44 16"
                />
                <path
                  className={s.isleInnerLine}
                  d="M18 98c24-20 58-22 86-6M116 54c18 12 30 28 36 46M206 96c24-18 56-18 82-2M284 54c16 12 26 28 30 44M418 98c24-20 58-22 86-6M516 54c18 12 30 28 36 46M606 96c24-18 56-18 82-2M684 54c16 12 26 28 30 44"
                />
              </svg>
            </div>
          </div>

          <div className={s.seaBed} />
        </div>

        {/* One towering breaking wave front curling at the top, extending past top & bottom, with droplets flung ahead */}
        <svg className={s.washWave} viewBox="0 0 360 520" preserveAspectRatio="none">
          {/* Towering solid wave body bridging seamlessly from the curtain's right edge */}
          <path
            className={s.washBody}
            d="M0-24h164c46 14 96 42 126 92 14 24 14 52-4 72-18-16-42-22-66-12-32 14-46 56-40 100 6 46 28 96 52 150 22 50 32 106 24 166H0V-24Z"
          />
          {/* Translucent teal sheen racing up the rising wave wall into the curl */}
          <path
            className={s.washSheen}
            d="M42-24h108c44 16 86 44 110 88-34-18-76-18-108 4-38 26-52 82-46 148 6 60 28 122 50 186 14 44 22 92 18 142H78c-18-56-34-120-42-186-10-86-16-182-10-264 4-44 10-84 16-118Z"
          />
          {/* Deep shadowed hollow tucked inside the curling barrel */}
          <path
            className={s.washShadow}
            d="M0 104c42-24 94-26 134 2-32 28-44 82-36 144 8 62 34 128 58 194 12 34 20 68 20 100H0V104Z"
          />
          {/* Continuous curling white foam crest extending past top (-24) and bottom (544) with zero flat cut */}
          <path
            className={s.washFoam}
            d="M126-24h58c44 18 90 48 116 94 16 28 18 64-2 88-10 12-24 16-34 8 6-14 2-28-10-36-18-12-44-6-58 12-18 22-22 58-16 92 8 44 30 92 54 142 22 46 36 102 32 168h-58c2-54-10-104-32-154-24-54-48-106-56-160-8-52 4-104 34-136 16-18 42-28 66-24-22-34-54-64-94-82v-12Z"
          />
          {/* Hand-drawn anime ink curls inside the foaming crest */}
          <path
            className={s.washCurlLine}
            d="M214 48c28 12 52 34 62 62M158 224c8 36 22 72 40 112M188 378c16 38 26 82 24 134"
          />
          {/* Spray droplets flung ahead of the curling crest */}
          <path className={s.washDrop} d="M326 64c8-2 15 4 13 12-2 7-11 10-17 6-6-4-4-16 4-18Z" />
          <circle className={s.washDrop} cx="344" cy="112" r="7.5" />
          <path className={s.washDrop} d="M316 146c9-3 17 5 14 14-3 8-13 11-20 6-6-5-3-17 6-20Z" />
          <circle className={s.washDrop} cx="348" cy="186" r="5.5" />
          <circle className={s.washDrop} cx="268" cy="242" r="6.5" />
          <path className={s.washDrop} d="M294 318c8-3 16 4 13 12-2 8-12 10-18 5-5-4-3-14 5-17Z" />
          <circle className={s.washDrop} cx="316" cy="404" r="7" />
          <circle className={s.washDrop} cx="304" cy="472" r="5.5" />
        </svg>
      </div>

      {/* Foreground interactive layout */}
      <div className={s.chrome}>
        {/* Real King of the Seas tilted/skewed two-line title treatment */}
        <header className={s.brand}>
          <div className={s.brandTitle}>
            <span className={s.brandTop}>King of</span>
            <span className={s.brandBottom}>the Seas</span>
          </div>
        </header>

        {/* Hero animated scene: ship-plank spyglass phone floating in layered hand-drawn waves */}
        <div className={s.stage} aria-hidden="true">
          {/* Far sea swell behind the phone (fill-only + open crest stroke = zero vertical seams) */}
          <div className={s.waveBackWrap}>
            <svg className={s.waveStrip} viewBox="0 0 800 150" preserveAspectRatio="none">
              <path
                className={s.waveBackFill}
                d="M0 34C24 26 46 14 72 14c30 0 56 18 90 22 24 2 38-16 62-16 24 0 42 16 72 18 24 2 36-21 62-21 20 0 30 13 42 17 24-8 46-20 72-20 30 0 56 18 90 22 24 2 38-16 62-16 24 0 42 16 72 18 24 2 36-21 62-21 20 0 30 13 42 17V150H0V34Z"
              />
              <path
                className={s.waveBackSheen}
                d="M36 26c16-7 34-8 54-2M198 28c14-5 28-5 44 0M336 26c14-6 28-6 42 0M436 26c16-7 34-8 54-2M598 28c14-5 28-5 44 0M736 26c14-6 28-6 42 0"
              />
              <path
                className={s.waveBackStroke}
                d="M-10 34H0C24 26 46 14 72 14c30 0 56 18 90 22 24 2 38-16 62-16 24 0 42 16 72 18 24 2 36-21 62-21 20 0 30 13 42 17 24-8 46-20 72-20 30 0 56 18 90 22 24 2 38-16 62-16 24 0 42 16 72 18 24 2 36-21 62-21 20 0 30 13 42 17h10"
              />
            </svg>
          </div>

          {/* Mid sea swells with varied asymmetric crests & hand-drawn foam curls */}
          <div className={s.waveMidWrap}>
            <svg className={s.waveStrip} viewBox="0 0 800 150" preserveAspectRatio="none">
              <path
                className={s.waveMidFill}
                d="M0 44C22 44 48 16 78 14c32-2 56 24 96 30 28 4 40-22 64-24 26-2 44 20 78 24 22 2 30-18 50-18 18 0 24 18 34 18 22 0 48-28 78-30 32-2 56 24 96 30 28 4 40-22 64-24 26-2 44 20 78 24 22 2 30-18 50-18 18 0 24 18 34 18V150H0V44Z"
              />
              <path
                className={s.waveMidStroke}
                d="M-10 44H0C22 44 48 16 78 14c32-2 56 24 96 30 28 4 40-22 64-24 26-2 44 20 78 24 22 2 30-18 50-18 18 0 24 18 34 18 22 0 48-28 78-30 32-2 56 24 96 30 28 4 40-22 64-24 26-2 44 20 78 24 22 2 30-18 50-18 18 0 24 18 34 18h10"
              />
              {/* Hand-drawn foam curls riding the mid crests */}
              <g className={s.waveMidFoam}>
                <path d="M52 24c10-10 26-14 40-8 10 4 16 12 24 18-10-2-20-10-32-11-12-1-22 3-32 1Z" />
                <path d="M218 28c8-9 20-12 32-7 8 3 12 9 18 14-8-2-16-8-26-8-9 0-16 3-24 1Z" />
                <path d="M350 31c6-6 14-8 24-4 6 2 10 6 14 10-6-2-12-5-20-5-7 0-12 2-18-1Z" />
                <path d="M452 24c10-10 26-14 40-8 10 4 16 12 24 18-10-2-20-10-32-11-12-1-22 3-32 1Z" />
                <path d="M618 28c8-9 20-12 32-7 8 3 12 9 18 14-8-2-16-8-26-8-9 0-16 3-24 1Z" />
                <path d="M750 31c6-6 14-8 24-4 6 2 10 6 14 10-6-2-12-5-20-5-7 0-12 2-18-1Z" />
              </g>
            </svg>
          </div>

          {/* Reduced-motion upright ghost reference outline */}
          <div className={s.ghost} />

          {/* Curved counter-clockwise nautical direction cue */}
          <svg className={s.cue} viewBox="0 0 140 130">
            <path
              className={s.cueTrail}
              d="M118 18A94 94 0 0 0 26 76"
              fill="none"
              strokeDasharray="7 8"
              strokeLinecap="round"
            />
            <path
              className={s.cueShaft}
              d="M108 26A82 82 0 0 0 38 78"
              fill="none"
              strokeLinecap="round"
            />
            <path
              className={s.cueHighlight}
              d="M108 26A82 82 0 0 0 38 78"
              fill="none"
              strokeLinecap="round"
            />
            <path
              className={s.cueHead}
              d="M22 61 28 97 59 77 41 75Z"
              strokeLinejoin="round"
            />
          </svg>

          {/* Buoyancy wrapper handles float while .phone handles pure rotation */}
          <div className={s.buoy}>
            <div className={s.phone}>
              {/* Physical brass phone buttons */}
              <span className={s.btnVolUp} />
              <span className={s.btnVolDown} />
              <span className={s.btnPower} />

              {/* Riveted brass corner brackets strictly on the outer wooden bezel (nothing crosses the glass) */}
              <svg className={s.frameArt} viewBox="0 0 200 352" preserveAspectRatio="none">
                <g className={s.brackets}>
                  <path d="M2 44V30C2 14 14 2 30 2h16v11H30c-10 0-17 7-17 17v14H2Z" />
                  <path d="M198 44V30c0-16-12-28-28-28h-16v11h16c10 0 17 7 17 17v14h11Z" />
                  <path d="M2 308v14c0 16 12 28 28 28h16v-11H30c-10 0-17-7-17-17v-14H2Z" />
                  <path d="M198 308v14c0 16-12 28-28 28h-16v-11h16c10 0 17-7 17-17v-14h11Z" />
                </g>
                <g className={s.rivets}>
                  <circle cx="13" cy="13" r="2.8" />
                  <circle cx="187" cy="13" r="2.8" />
                  <circle cx="13" cy="339" r="2.8" />
                  <circle cx="187" cy="339" r="2.8" />
                </g>
              </svg>

              {/* Top speaker slot + spyglass camera lens, bottom brass home bar */}
              <span className={s.speaker} />
              <span className={s.camera} />
              <span className={s.homeBar} />

              {/* Recessed spyglass viewport showing the level game world */}
              <div className={s.glass}>
                <div className={s.world}>
                  <div className={s.cam} />
                </div>
                {/* Single small cel glint tucked cleanly near a corner */}
                <svg className={s.glint} viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M10 26L28 8h13L10 39Z" fill="#ffffff" opacity="0.34" />
                </svg>
              </div>
            </div>
          </div>

          {/* Towering breaking wave (as tall as half the phone) that rolls in and tips the phone sideways */}
          <svg className={s.pusherWave} viewBox="0 0 280 180">
            <path
              className={s.pusherBody}
              d="M274 176H18c18-30 28-64 62-84 18-10 34-10 48-4-24-4-44 6-54 22-8-38 22-82 72-92 48-10 92 14 114 58 12 24 16 60 14 100Z"
            />
            <path
              className={s.pusherSheen}
              d="M150 24c42-4 80 18 98 58 8 18 12 44 12 72h-36c-2-36-10-66-26-88-14-20-32-34-48-42Z"
            />
            <path
              className={s.pusherShadow}
              d="M18 176c16-28 28-56 58-74 22-14 48-14 70-2-18 12-28 32-32 54l-4 22H18Z"
            />
            <path
              className={s.pusherFoam}
              d="M148 16c-48 4-82 40-78 86 12-18 30-26 52-24-20 10-30 28-24 44 14-16 32-22 52-18-10 12-14 26-8 38 18-16 42-16 62-2 6-26-4-56-24-82-10-16-20-30-32-42Z"
            />
            <path className={s.pusherCurlLine} d="M146 34c-26 6-46 22-54 44" />
            <path className={s.pusherSpray} d="M44 46c-8-2-14 4-12 11 2 7 10 9 16 5 5-4 3-14-4-16Z" />
            <circle className={s.pusherSpray} cx="24" cy="74" r="6" />
            <circle className={s.pusherSpray} cx="64" cy="22" r="5" />
            <circle className={s.pusherSpray} cx="88" cy="12" r="4" />
            <circle className={s.pusherSpray} cx="16" cy="100" r="4.5" />
          </svg>

          {/* Drawn cel splash crowns erupting around both ends right as the phone lands flat */}
          <svg className={s.splash} viewBox="0 0 380 150">
            <g>
              <path d="M126 132c-28-24-62-34-98-18 18-26 48-38 80-28-18-22-16-50 8-68 6 28 18 52 36 72Z" />
              <path d="M58 92c-16-6-32-4-44 6 10-14 24-22 40-20Z" />
              <circle cx="20" cy="70" r="7.5" />
              <circle cx="46" cy="40" r="6" />
              <circle cx="82" cy="18" r="5" />
              <circle cx="106" cy="34" r="4" />
            </g>
            <g>
              <path d="M254 132c28-22 60-32 94-16-16-24-44-36-74-26 16-20 14-46-8-62-6 26-18 48-34 66Z" />
              <path d="M322 94c14-5 28-3 40 6-9-12-22-20-36-18Z" />
              <circle cx="358" cy="74" r="7" />
              <circle cx="332" cy="44" r="5.5" />
              <circle cx="296" cy="22" r="4.5" />
            </g>
          </svg>

          {/* Front deep-sea wave REALLY overlapping the bottom edge of the phone (fill-only + open crest stroke) */}
          <div className={s.waveFrontWrap}>
            <svg className={s.waveStrip} viewBox="0 0 800 130" preserveAspectRatio="none">
              <path
                className={s.waveFrontFill}
                d="M0 46C26 46 48 14 84 12c34-2 62 26 104 34 30 6 44-26 70-28 26-2 46 24 80 28 16 2 22-18 38-18 14 0 16 18 24 18 26 0 48-32 84-34 34-2 62 26 104 34 30 6 44-26 70-28 26-2 46 24 80 28 16 2 22-18 38-18 14 0 16 18 24 18V130H0V46Z"
              />
              {/* Subtle deep-blue swell sheen tucked beneath the foam crests */}
              <path
                className={s.waveFrontSheen}
                d="M28 46c20-16 40-26 62-24 22 2 42 18 68 28-26-4-48-16-70-16-20 0-38 8-60 12ZM218 46c16-14 32-20 48-18 18 2 34 14 54 22-20-3-36-12-54-12-16 0-30 5-48 8ZM428 46c20-16 40-26 62-24 22 2 42 18 68 28-26-4-48-16-70-16-20 0-38 8-60 12ZM618 46c16-14 32-20 48-18 18 2 34 14 54 22-20-3-36-12-54-12-16 0-30 5-48 8Z"
              />
              <path
                className={s.waveFrontStroke}
                d="M-10 46H0C26 46 48 14 84 12c34-2 62 26 104 34 30 6 44-26 70-28 26-2 46 24 80 28 16 2 22-18 38-18 14 0 16 18 24 18 26 0 48-32 84-34 34-2 62 26 104 34 30 6 44-26 70-28 26-2 46 24 80 28 16 2 22-18 38-18 14 0 16 18 24 18h10"
              />
              {/* Hand-drawn white foam curls & spray beads on the front crests */}
              <g className={s.waveFrontFoam}>
                <path d="M46 28c14-14 34-20 52-12 14 6 24 16 36 24-14-4-28-14-46-14-14 0-28 5-42 2Z" />
                <circle cx="34" cy="24" r="3.5" />
                <path d="M230 30c10-12 24-16 38-10 10 4 18 12 26 18-10-3-20-10-32-10-12 0-22 4-32 2Z" />
                <circle cx="220" cy="27" r="3" />
                <path d="M358 34c8-7 16-9 26-5 6 3 10 8 14 12-6-3-12-6-20-6-8 0-14 2-20-1Z" />
                <path d="M446 28c14-14 34-20 52-12 14 6 24 16 36 24-14-4-28-14-46-14-14 0-28 5-42 2Z" />
                <circle cx="434" cy="24" r="3.5" />
                <path d="M630 30c10-12 24-16 38-10 10 4 18 12 26 18-10-3-20-10-32-10-12 0-22 4-32 2Z" />
                <circle cx="620" cy="27" r="3" />
                <path d="M758 34c8-7 16-9 26-5 6 3 10 8 14 12-6-3-12-6-20-6-8 0-14 2-20-1Z" />
              </g>
            </svg>
          </div>
        </div>

        {/* Deep-sea dock with quiet underwater details, headline, sentence, back link, and status help */}
        <div className={s.dock}>
          {/* Quiet drawn underwater details (bubbles, small fish silhouettes, subtle currents) */}
          <svg className={s.deepDetails} viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {/* Soft underwater current ribbons */}
            <path className={s.deepCurrent} d="M-12 184c42-16 82 12 126-4M274 206c44-14 88 10 138-6" />
            {/* Small fish silhouettes tucked cleanly near left & right margins */}
            <g className={s.deepFish}>
              {/* Left pair swimming right-upward */}
              <path d="M64 134c-11-9-26-10-38-1-6-5-11-7-15-8 2 5 3 9 3 12 0 3-1 7-3 11 4-1 9-3 15-8 12 8 27 6 38-6Z" />
              <path d="M46 126c-4-4-9-5-14-4 3 3 5 5 8 7Z" />
              <path d="M72 172c-8-6-18-7-26-1-4-3-8-5-10-5 1 3 2 6 2 8 0 2-1 5-2 7 3-1 6-2 10-5 8 5 18 4 26-4Z" />
              {/* Right fish swimming left-upward */}
              <path d="M324 142c12-10 28-11 41-2 6-5 12-8 17-9-2 5-3 9-3 12 0 3 1 7 3 12-5-1-11-4-17-9-13 9-29 8-41-4Z" />
              <path d="M344 133c4-4 10-6 15-4-3 3-6 5-8 7Z" />
            </g>
            {/* Quiet rising bubbles */}
            <g className={s.deepBubbles}>
              <circle cx="38" cy="84" r="5.5" />
              <circle cx="52" cy="64" r="3.4" />
              <circle cx="30" cy="48" r="2.6" />
              <circle cx="62" cy="112" r="2.8" />
              <circle cx="358" cy="108" r="6" />
              <circle cx="344" cy="84" r="3.6" />
              <circle cx="368" cy="66" r="2.8" />
              <circle cx="336" cy="54" r="2.2" />
              <circle cx="378" cy="134" r="3.2" />
            </g>
          </svg>

          <h1 id="turn-title" className={s.title}>
            Turn your phone sideways
          </h1>
          <p id="turn-why" className={s.why}>
            The sea is wide, and so is this game. Lay your phone on its side to set sail.
          </p>
          <div className={s.actions}>
            <Link prefetch={false} href="/#gl-arcade" className={s.back}>
              <svg className={s.backArrow} viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M12.5 4.5 7 10l5.5 5.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Back to the arcade
            </Link>
          </div>
          <p className={s.help} role="status">
            {help}
          </p>
        </div>
      </div>
    </div>
  );
}
