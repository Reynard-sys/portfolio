"use client";

import React from "react";

interface IntroAssetProps {
  className?: string;
  isDark?: boolean;
}

const ART = "/images/player-one";

/**
 * Rey's Jolly Roger. Once Luffy has snatched the hat, the bare-headed flag takes its place.
 * Both are drawn to the same measure and loaded together, so the swap lands on one frame.
 */
export const CrewEmblem = React.memo(function CrewEmblem({
  className = "",
  hatRemoved = false,
}: {
  className?: string;
  hatRemoved?: boolean;
}) {
  return (
    <div role="img" aria-label="Reynard's Jolly Roger" className={`relative ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${ART}/flag-hat.webp`}
        alt=""
        fetchPriority="high"
        draggable={false}
        className={`absolute inset-0 h-full w-full ${hatRemoved ? "invisible" : ""}`}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${ART}/flag.webp`}
        alt=""
        draggable={false}
        className={`absolute inset-0 h-full w-full ${hatRemoved ? "" : "invisible"}`}
      />
    </div>
  );
});

/** The same hat on its own, for the flight from the skull to Luffy's head. */
export const FlyingStrawHat = React.memo(function FlyingStrawHat({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${ART}/hat.webp`} alt="" draggable={false} className={`max-w-none ${className}`} />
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
