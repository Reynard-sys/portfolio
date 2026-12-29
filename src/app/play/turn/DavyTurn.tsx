"use client";
import Link from "next/link";
import { useTurn } from "./LandscapeGate";
import s from "./davy-turn.module.css";

export function DavyTurn() {
  const { leaving, help } = useTurn();

  return (
    <div className={s.root} data-leaving={leaving}>
      {/* Oversized rotating sunburst layer behind the upright screen */}
      <div className={s.backdrop} aria-hidden="true">
        <div className={s.sunburst} />
      </div>

      <div className={s.inner}>
        <div className={s.wordmark} aria-hidden="true" />

        <div className={s.stage} aria-hidden="true">
          {/* Comic ink impact burst that pops behind the phone on the shove */}
          <svg className={s.impactStar} viewBox="-160 -160 320 320" focusable="false">
            <polygon
              className={s.starOuter}
              points="0,-150 25,-86 78,-132 68,-68 138,-82 94,-28 154,8 92,34 132,96 64,74 72,144 18,92 -22,150 -36,84 -102,126 -78,62 -148,72 -96,18 -152,-26 -86,-42 -124,-108 -58,-76 -64,-144 -14,-90"
            />
            <polygon
              className={s.starInner}
              points="0,-116 20,-66 62,-102 52,-52 108,-64 74,-20 120,6 72,26 102,74 48,58 56,112 14,72 -18,116 -28,64 -80,98 -60,48 -114,56 -74,14 -118,-20 -66,-32 -96,-84 -44,-58 -50,-112 -10,-68"
            />
            <polygon
              className={s.starCore}
              points="0,-78 14,-44 44,-68 36,-34 74,-42 50,-14 82,4 48,18 68,50 32,38 38,74 10,48 -12,78 -20,44 -54,66 -40,32 -76,38 -50,10 -78,-14 -44,-22 -64,-56 -30,-38 -34,-74 -8,-46"
            />
          </svg>

          {/* Reduced-motion upright ghost reference */}
          <div className={s.ghost}>
            <span className={s.ghostSlot} />
          </div>

          {/* Counter-clockwise curved comic direction cue */}
          <svg className={s.arrow} viewBox="-150 -150 300 300" focusable="false">
            <g className={s.arrowGroup}>
              {/* Hard comic ink drop shadow */}
              <path
                className={s.arrowShadow}
                d="M -22,-143 A 145,145 0 0,0 -106,-97 L -118,-103 L -117,-74 L -87,-82 L -97,-88 A 132,132 0 0,1 -20,-130 Z"
                transform="translate(-3 5)"
              />
              {/* Tapered comic curved arrow with thick ink stroke */}
              <path
                className={s.arrowBody}
                d="M -22,-143 A 145,145 0 0,0 -106,-97 L -118,-103 L -117,-74 L -87,-82 L -97,-88 A 132,132 0 0,1 -20,-130 Z"
              />
              {/* Trail motion ticks */}
              <path
                className={s.arrowTicks}
                d="M -9,-143 L 3,-144 M -8,-131 L 3,-132"
              />
            </g>
          </svg>

          {/* Outer rig handles shudder & comic squash/stretch; inner phone & world cancel rotation exactly */}
          <div className={s.phoneRig}>
            <div className={s.phone}>
              <span className={s.btnVolUp} />
              <span className={s.btnVolDown} />
              <span className={s.btnPower} />

              <div className={s.bezelTop}>
                <span className={s.speaker} />
                <span className={s.camera} />
              </div>

              <div className={s.glass}>
                <div className={s.world}>
                  {/* Wide landscape arena revealed after the impact flash */}
                  <div className={s.wideArt}>
                    <div className={s.clashSparks}>
                      <svg className={s.sparkBurst} viewBox="-100 -100 200 200" focusable="false">
                        <polygon
                          className={s.sparkRays}
                          points="0,-90 12,-26 52,-70 26,-16 86,-28 30,0 78,36 22,18 48,78 8,28 -22,82 -14,22 -72,54 -28,10 -88,-10 -26,-12 -68,-62 -14,-22"
                        />
                        <polygon
                          className={s.sparkCore}
                          points="0,-42 10,-14 34,-34 14,-8 44,-4 14,10 34,32 8,16 -6,44 -10,14 -38,30 -14,4 -42,-12 -12,-12 -30,-38 -6,-16"
                        />
                      </svg>
                      {/* Two bold ink "whack" ticks bursting from the fists on each hit */}
                      <svg className={s.whackTickA} viewBox="-120 -120 240 240" focusable="false">
                        <polygon className={s.whackInk} points="-30,-22 -106,-96 -74,-110 -18,-34" />
                        <polygon className={s.whackInk} points="-14,-36 -50,-114 -28,-118 -6,-40" />
                        <polygon className={s.whackFill} points="-28,-28 -92,-92 -75,-101 -22,-37" />
                      </svg>
                      <svg className={s.whackTickB} viewBox="-120 -120 240 240" focusable="false">
                        <polygon className={s.whackInk} points="30,-22 106,-96 74,-110 18,-34" />
                        <polygon className={s.whackInk} points="14,-36 50,-114 28,-118 6,-40" />
                        <polygon className={s.whackFill} points="28,-28 92,-92 75,-101 22,-37" />
                      </svg>
                    </div>
                  </div>

                  {/* Upright cramped duel: oversized rivals crushed cheek-to-cheek and cropped by the glass */}
                  <div className={s.cramped}>
                    <div className={s.crampedBg}>
                      <div className={s.crampedHalfL} />
                      <div className={s.crampedHalfR} />
                      <div className={s.crampedSeam} />
                    </div>
                    <div className={s.headWrapL}>
                      <div className={s.headL} />
                    </div>
                    <div className={s.headWrapR}>
                      <div className={s.headR} />
                    </div>
                    <svg className={s.strain} viewBox="0 0 100 173" preserveAspectRatio="xMidYMid slice" focusable="false">
                      {/* Sweat drops popping off both brows and chins under pressure */}
                      <g className={s.sweatL}>
                        <path className={s.sweatDrop} d="M 14,16 C 14,16 7,26 11,31 C 14,34 19,32 19,28 C 19,23 14,16 14,16 Z" />
                        <path className={s.sweatDrop} d="M 33,8 C 33,8 28,16 31,20 C 33,22 37,21 37,18 C 37,14 33,8 33,8 Z" />
                        <path className={s.sweatDrop} d="M 21,148 C 21,148 15,157 18,161 C 20,163 25,162 25,158 C 25,154 21,148 21,148 Z" />
                      </g>
                      <g className={s.sweatR}>
                        <path className={s.sweatDrop} d="M 86,15 C 86,15 93,25 89,30 C 86,33 81,31 81,27 C 81,22 86,15 86,15 Z" />
                        <path className={s.sweatDrop} d="M 67,8 C 67,8 72,16 69,20 C 67,22 63,21 63,18 C 63,14 67,8 67,8 Z" />
                        <path className={s.sweatDrop} d="M 79,149 C 79,149 85,158 82,162 C 80,164 75,163 75,159 C 75,155 79,149 79,149 Z" />
                      </g>
                      {/* Small ink strain marks at the center pinch and glass edges */}
                      <g className={s.strainMarks}>
                        <path
                          className={s.strainInk}
                          d="M 50,12 L 50,26 M 41,17 L 46,28 M 59,17 L 54,28 M 50,147 L 50,161 M 41,156 L 46,145 M 59,156 L 54,145"
                        />
                        <path
                          className={s.strainGold}
                          d="M 50,15 L 50,23 M 43,19 L 46,26 M 57,19 L 54,26 M 50,150 L 50,158"
                        />
                        {/* Glass-edge squeeze arcs */}
                        <path
                          className={s.strainInk}
                          d="M 4,44 Q 11,51 4,58 M 4,116 Q 11,123 4,130 M 96,44 Q 89,51 96,58 M 96,116 Q 89,123 96,130"
                        />
                        {/* Comic pressure cross-vein above the crushed foreheads */}
                        <path
                          className={s.veinBg}
                          d="M 43,32 Q 48,37 43,42 M 57,32 Q 52,37 57,42 M 45,30 Q 50,35 55,30 M 45,44 Q 50,39 55,44"
                        />
                        <path
                          className={s.vein}
                          d="M 43,32 Q 48,37 43,42 M 57,32 Q 52,37 57,42 M 45,30 Q 50,35 55,30 M 45,44 Q 50,39 55,44"
                        />
                      </g>
                    </svg>
                  </div>
                </div>

                {/* Opaque 2-frame white-gold comic flash shape hiding the heads <-> wide swap */}
                <div className={s.swapFlash}>
                  <svg className={s.swapFlashArt} viewBox="0 0 100 173" preserveAspectRatio="none" focusable="false">
                    <rect x="0" y="0" width="100" height="173" fill="#ffdc4b" />
                    <polygon
                      fill="#fff9dc"
                      points="50,0 59,46 95,12 69,60 100,64 73,86 100,114 69,110 93,160 59,126 50,173 41,126 7,160 31,110 0,114 27,86 0,64 31,60 5,12 41,46"
                    />
                    <polygon
                      fill="#ffffff"
                      points="50,20 56,64 78,38 63,76 88,86 63,96 78,134 56,108 50,152 44,108 22,134 37,96 12,86 37,76 22,38 44,64"
                    />
                  </svg>
                </div>

                <div className={s.glare} />
              </div>

              <div className={s.bezelBottom}>
                <span className={s.homeBar} />
              </div>
            </div>
          </div>
        </div>

        <div className={s.copy}>
          <h1 id="turn-title" className={s.title}>
            Turn your phone sideways
          </h1>
          <p id="turn-why" className={s.why}>
            There is no room for two pirates in here. Lay your phone on its side and fight properly.
          </p>
          <Link prefetch={false} href="/#gl-arcade" className={s.back}>
            Back to the arcade
          </Link>
          <p role="status" className={s.help}>
            {help}
          </p>
        </div>
      </div>

      {/* Landscape way-out: jagged comic split with Luffy (red) and Reynard (blue) flying apart */}
      <div className={s.split} aria-hidden="true">
        <div className={s.splitL}>
          <svg className={s.splitArt} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <polygon points="0,0 59.5,0 50.5,24 56.5,30 46.5,56 53.5,62 41.5,100 0,100" fill="#e8301f" />
            <polygon points="0,0 44,0 24,100 0,100" fill="#ff5a45" />
            <polygon points="0,34 52,18 48,38 0,62" fill="#d42215" />
            <polyline
              points="59.5,0 50.5,24 56.5,30 46.5,56 53.5,62 41.5,100"
              fill="none"
              stroke="#12162f"
              strokeWidth="6"
              strokeLinejoin="miter"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className={s.splitBadgeL}>
            <svg className={s.splitBurst} viewBox="-60 -60 120 120" focusable="false">
              <polygon
                fill="#ffdc4b"
                stroke="#12162f"
                strokeWidth="4"
                strokeLinejoin="round"
                points="0,-54 11,-24 38,-44 24,-14 54,-12 26,6 46,32 16,22 14,54 -4,26 -30,46 -22,16 -54,14 -26,-4 -46,-32 -16,-22"
              />
            </svg>
            <div className={s.splitHeadL} />
          </div>
        </div>

        <div className={s.splitR}>
          <svg className={s.splitArt} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <polygon points="58.5,0 100,0 100,100 40.5,100 52.5,62 45.5,56 55.5,30 49.5,24" fill="#1a75d6" />
            <polygon points="74,0 100,0 100,100 58,100" fill="#2f8df5" />
            <polygon points="51,48 100,26 100,58 50,74" fill="#145eb3" />
            <polyline
              points="58.5,0 49.5,24 55.5,30 45.5,56 52.5,62 40.5,100"
              fill="none"
              stroke="#12162f"
              strokeWidth="6"
              strokeLinejoin="miter"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className={s.splitBadgeR}>
            <svg className={s.splitBurst} viewBox="-60 -60 120 120" focusable="false">
              <polygon
                fill="#ffdc4b"
                stroke="#12162f"
                strokeWidth="4"
                strokeLinejoin="round"
                points="0,-54 11,-24 38,-44 24,-14 54,-12 26,6 46,32 16,22 14,54 -4,26 -30,46 -22,16 -54,14 -26,-4 -46,-32 -16,-22"
              />
            </svg>
            <div className={s.splitHeadR} />
          </div>
        </div>

        {/* Comic lightning flash right along the jagged split seam */}
        <svg className={s.splitBolt} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <polyline
            points="59,0 50,24 56,30 46,56 53,62 41,100"
            fill="none"
            stroke="#12162f"
            strokeWidth="14"
            strokeLinejoin="miter"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points="59,0 50,24 56,30 46,56 53,62 41,100"
            fill="none"
            stroke="#fff9dc"
            strokeWidth="6"
            strokeLinejoin="miter"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}
