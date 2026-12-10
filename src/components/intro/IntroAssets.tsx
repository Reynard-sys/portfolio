"use client";

import React from "react";

interface IntroAssetProps {
  className?: string;
  isDark?: boolean;
  /** When true, Luffy has snatched the Straw Hat off — leaving the Jolly Roger hilariously BALD! */
  hatRemoved?: boolean;
}

/**
 * Pixel-measured 1:1 faithful chunky vector copy of the classic Straw Hat Pirates Jolly Roger
 * (matching Image 1's exact full width, thick crossbones, wide skull cranium, 3 vertical teeth
 * dividers / 4 teeth per row, rounded chin, extra-wide yellow pill brim, red ribbon band, and
 * 5 dome straw hatch marks — ZERO added cartoon face/eyes on the skull).
 *
 * When `hatRemoved` is true, the Straw Hat layer detaches cleanly revealing a complete, smooth,
 * shiny BALD skull dome while retaining the classic original black eye sockets!
 */
export const ExactStrawHatLogo = React.memo(function ExactStrawHatLogo({
  className = "w-52 h-44",
  hatRemoved = false,
}: IntroAssetProps) {
  return (
    <svg
      viewBox="0 0 520 456"
      fill="none"
      className={className}
      role="img"
      aria-label={
        hatRemoved
          ? "Bald Straw Hat Pirates Jolly Roger skull after Luffy snatched the hat"
          : "Straw Hat Pirates Jolly Roger"
      }
    >
      {/* Flat cel shadow behind emblem over the Sunny wheel (avoids per-frame CSS drop-shadow rasterization) */}
      <ellipse cx="260" cy="248" rx="146" ry="136" fill="rgba(27, 17, 54, 0.18)" />

      {/* Thick Chunky Crossbones behind skull */}
      <g
        stroke="#000000"
        strokeWidth="9.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="#FFFFFF"
      >
        <path d="M 155 112 L 106 68 C 115 44 102 18 78 14 C 55 10 34 26 34 50 C 12 56 3 79 12 100 C 21 122 48 128 68 114 L 122 162 L 352 364 L 396 402 C 388 422 400 442 421 446 C 442 450 462 434 462 412 C 483 406 492 384 483 364 C 474 344 450 338 430 350 L 386 312 L 155 112 Z" />
        <path d="M 365 112 L 414 68 C 405 44 418 18 442 14 C 465 10 486 26 486 50 C 508 56 517 79 508 100 C 499 122 472 128 452 114 L 398 162 L 168 364 L 124 402 C 132 422 120 442 99 446 C 78 450 58 434 58 412 C 37 406 28 384 37 364 C 46 344 70 338 90 350 L 134 312 L 365 112 Z" />
      </g>

      {/* Chunky Lower Jaw & Rounded Chin */}
      <path
        d="M 176 284 C 166 324 166 356 174 384 C 185 424 218 442 260 442 C 302 442 335 424 346 384 C 354 356 354 324 344 284 Z"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="9.5"
        strokeLinejoin="round"
      />

      {/* Exact Teeth Grid (2 horizontal curves + 3 vertical dividers = 4 teeth per row) */}
      <g
        stroke="#000000"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d="M 171 324 Q 260 364 349 324" />
        <path d="M 173 358 Q 260 398 347 358" />
        <path d="M 218 302 L 207 372" />
        <path d="M 260 308 L 260 378" />
        <path d="M 302 302 L 313 372" />
      </g>

      {/* Full Chunky Skull Cranium — complete round dome so removing the hat leaves it cleanly BALD! */}
      {hatRemoved ? (
        <g>
          <ellipse
            cx="260"
            cy="202"
            rx="136"
            ry="112"
            fill="#FFFFFF"
            stroke="#000000"
            strokeWidth="9.5"
          />
          {/* Clean Monochrome Manga Bald-Head Shine Arc (no yellow/purple shock FX) */}
          <path
            d="M 186 144 C 204 116 236 106 266 110"
            stroke="#E5E7EB"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M 184 140 C 200 118 224 110 248 112"
            stroke="#000000"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="282" cy="115" r="4.5" fill="#000000" />
        </g>
      ) : (
        <path
          d="M 124 186 C 124 256 174 312 260 312 C 346 312 396 256 396 186 Z"
          fill="#FFFFFF"
          stroke="#000000"
          strokeWidth="9.5"
          strokeLinejoin="round"
        />
      )}

      {/* Classic Solid Black Eye Sockets — always retained */}
      <circle cx="206" cy="232" r="36.5" fill="#000000" />
      <circle cx="314" cy="232" r="36.5" fill="#000000" />

      {/* Classic Oval Nose Cavity */}
      <ellipse cx="260" cy="283" rx="14.5" ry="10.5" fill="#000000" />

      {/* Straw Hat (only rendered while still sitting on the skull!) */}
      {!hatRemoved && <StrawHatLayers />}
    </svg>
  );
});

function StrawHatLayers() {
  return (
    <g>
      {/* Wide Chunky Straw Hat Dome */}
      <path
        d="M 126 164 C 130 82 186 34 260 34 C 334 34 390 82 394 164 Z"
        fill="#FFD400"
        stroke="#000000"
        strokeWidth="9.5"
        strokeLinejoin="round"
      />

      {/* Exact Straw Texture Hatch Marks (3 left, 2 right) */}
      <g stroke="#000000" strokeWidth="8.5" strokeLinecap="round">
        <path d="M 189 74 C 181 83 175 93 170 103" />
        <path d="M 205 83 C 199 91 195 98 192 106" />
        <path d="M 220 94 C 218 98 216 102 214 106" />
        <path d="M 314 88 C 317 95 319 101 321 108" />
        <path d="M 332 78 C 339 87 345 97 349 107" />
      </g>

      {/* Bold Red Hat Ribbon Band */}
      <path
        d="M 134 118 L 386 118 C 391 132 394 148 394 164 L 126 164 C 126 148 129 132 134 118 Z"
        fill="#FF1A1A"
        stroke="#000000"
        strokeWidth="9.5"
        strokeLinejoin="round"
      />

      {/* Extra-Wide Chunky Straw Hat Pill Brim */}
      <rect
        x="56"
        y="162"
        width="408"
        height="27"
        rx="13.5"
        fill="#FFD400"
        stroke="#000000"
        strokeWidth="9.5"
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * Standalone flying Straw Hat prop (same exact geometry as the logo's hat)
 * for animating Luffy snatching it off the skull and morphing it into his Red 56 Helmet!
 */
export const DetachableStrawHat = React.memo(function DetachableStrawHat({
  className = "w-52 h-24",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="46 24 428 176" fill="none" className={className} aria-hidden="true">
      <StrawHatLayers />
    </svg>
  );
});

/**
 * Glossy Crimson Red "56" Baseball Batting Helmet prop (matching Image 2!)
 * for the morph pop when Luffy transforms the snatched Straw Hat into his Egghead baseball cap.
 */
export const Red56HelmetProp = React.memo(function Red56HelmetProp({
  className = "w-32 h-28",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 220 180" fill="none" className={className} aria-hidden="true">
      {/* Curved glossy red batting helmet dome + ear flap */}
      <path
        d="M 46 118 C 42 54 84 18 134 22 C 180 26 202 68 196 120 C 194 142 182 158 164 158 C 148 158 142 142 146 124 L 46 118 Z"
        fill="#D91E36"
        stroke="#1B1136"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      {/* Deep cel shadow on helmet right/bottom */}
      <path
        d="M 142 26 C 176 34 196 72 192 120 C 190 138 180 152 164 152 C 154 152 150 140 152 124 C 166 96 164 56 142 26 Z"
        fill="#9E1128"
      />
      {/* Glossy white cel reflection arcs */}
      <path
        d="M 74 44 C 90 30 116 26 138 32"
        stroke="#FFD4DC"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <ellipse cx="164" cy="56" rx="10" ry="18" transform="rotate(-24 164 56)" fill="#FFD4DC" />
      {/* Helmet Bill / Visor */}
      <path
        d="M 16 116 C 46 92 108 92 148 112 C 132 132 68 136 16 116 Z"
        fill="#E11D48"
        stroke="#1B1136"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path
        d="M 38 114 C 66 102 104 102 128 110"
        stroke="#FFD4DC"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Ear-flap inner hole */}
      <ellipse cx="168" cy="128" rx="9" ry="13" fill="#1B1136" />
      {/* Bold White "56" (Go-Mu!) Emblem */}
      <text
        x="110"
        y="86"
        textAnchor="middle"
        fill="#FFFFFF"
        stroke="#1B1136"
        strokeWidth="5"
        paintOrder="stroke"
        fontFamily="var(--font-bricolage), system-ui, sans-serif"
        fontWeight="900"
        fontSize="40"
        letterSpacing="-1"
      >
        56
      </text>
    </svg>
  );
});

/**
 * Custom Two-Tone Cel-Shaded Ship Steering Wheel (inspired by the 8-spoke wheel reference,
 * styled in Thousand Sunny Golden Oak + Brass Gold + Awakening Violet inlay track).
 */
export const SunnyShipWheel = React.memo(function SunnyShipWheel({
  className = "w-72 h-72",
  isDark = false,
}: IntroAssetProps) {
  const ink = isDark ? "#08050E" : "#1B1136";
  const rimHighlight = isDark ? "#A855F7" : "#1B1136";
  const woodLight = isDark ? "#C27834" : "#DF8F41";
  const woodShade = isDark ? "#7C3E18" : "#A65A1E";
  const trackFill = isDark ? "#4C1D95" : "#6D28D9";
  const brass = "#FBBF24";
  const brassShade = "#D97706";
  const rivetFill = isDark ? "#FEF3C7" : "#FFFFFF";

  const angles = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <svg
      viewBox="0 0 500 500"
      fill="none"
      className={className}
      role="img"
      aria-label="Spinning Thousand Sunny Ship Wheel"
    >
      <g stroke={ink} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
        {angles.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 250 250)`}>
            <path
              d="M 241 80 L 236 38 C 235 20 242 12 250 12 C 258 12 265 20 264 38 L 259 80 Z"
              fill={woodLight}
            />
            <path
              d="M 250 15 C 256 15 262 22 261 38 L 257 77 L 250 77 Z"
              fill={woodShade}
              stroke="none"
            />
            <path
              d="M 241 80 L 236 38 C 235 20 242 12 250 12 C 258 12 265 20 264 38 L 259 80 Z"
              fill="none"
            />
            <path
              d="M 234 94 C 234 80 241 75 250 75 C 259 75 266 80 266 94 Z"
              fill={brass}
            />
            <path
              d="M 241 130 L 245 216 L 255 216 L 259 130 Z"
              fill={woodLight}
            />
            <path
              d="M 250 132 L 250 214 L 254 214 L 257 132 Z"
              fill={woodShade}
              stroke="none"
            />
            <path
              d="M 241 130 L 245 216 L 255 216 L 259 130 Z"
              fill="none"
            />
          </g>
        ))}
      </g>

      <circle cx="250" cy="250" r="144" stroke={ink} strokeWidth="50" fill="none" />
      <circle cx="250" cy="250" r="144" stroke={woodShade} strokeWidth="36" fill="none" />
      <circle cx="250" cy="250" r="148" stroke={woodLight} strokeWidth="24" fill="none" />

      <circle cx="250" cy="250" r="132" stroke={ink} strokeWidth="18" fill="none" />
      <circle cx="250" cy="250" r="132" stroke={trackFill} strokeWidth="11" fill="none" />

      {angles.map((deg) => (
        <g key={`inlay-${deg}`} transform={`rotate(${deg} 250 250)`}>
          <rect
            x="242"
            y="109"
            width="16"
            height="16"
            rx="2"
            fill={brass}
            stroke={ink}
            strokeWidth="3.5"
          />
          <circle
            cx="250"
            cy="117"
            r="6"
            transform="rotate(22.5 250 250)"
            fill={rivetFill}
            stroke={ink}
            strokeWidth="3.5"
          />
        </g>
      ))}

      <circle cx="250" cy="250" r="167" stroke={rimHighlight} strokeWidth="5.5" fill="none" />
      <circle cx="250" cy="250" r="121" stroke={ink} strokeWidth="5.5" fill="none" />

      <circle cx="250" cy="250" r="40" fill={brassShade} stroke={ink} strokeWidth="7" />
      <circle cx="250" cy="250" r="28" fill={brass} stroke={ink} strokeWidth="5" />
      <circle cx="250" cy="250" r="12" fill={trackFill} stroke={ink} strokeWidth="4" />
    </svg>
  );
});

export type LuffyPose = "run" | "helmet" | "windup" | "swing";

const LUFFY_SPRITE_SRC: Record<LuffyPose, string> = {
  run: "/images/luffy-g5-run.png",
  helmet: "/images/luffy-g5-helmet.png",
  windup: "/images/luffy-g5-windup.png",
  swing: "/images/luffy-g5-swing.png",
};

/**
 * Full-Body Gear 5 Luffy Anime Sprite Actor!
 * Renders all 4 poses pre-mounted (opacity toggle = 0ms pose-swap flicker) so Looney Tunes
 * keyframe transitions between Roadrunner Dash -> 56 Helmet Tip -> Batter Wind-Up -> Home Run Laugh
 * snap instantaneously at 60fps.
 */
export function Gear5LuffyActor({
  pose,
  className = "h-56 w-56 sm:h-72 sm:w-72",
  flipX = false,
}: {
  pose: LuffyPose;
  className?: string;
  flipX?: boolean;
}) {
  return (
    <div
      className={`relative select-none ${className}`}
      style={flipX ? { transform: "scaleX(-1)" } : undefined}
    >
      {(["run", "helmet", "windup", "swing"] as LuffyPose[]).map((key) => (
        <img
          key={key}
          src={LUFFY_SPRITE_SRC[key]}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${
            pose === key ? "opacity-100" : "opacity-0"
          }`}
          style={{
            filter: "drop-shadow(0 6px 0 rgba(27, 17, 54, 0.24))",
          }}
        />
      ))}
    </div>
  );
}
