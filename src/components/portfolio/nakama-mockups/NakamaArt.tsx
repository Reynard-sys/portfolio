"use client";

import React from "react";
import type { NakamaEmblemKind, NakamaFriend } from "./nakamaMockData";

/**
 * Flat two-tone cel-shaded crew emblem matching OnePieceArt.tsx linework.
 */
export function NakamaEmblem({
  kind,
  accent,
  isDark = false,
  className = "h-8 w-8",
}: {
  kind: NakamaEmblemKind;
  accent: string;
  isDark?: boolean;
  className?: string;
}) {
  const stroke = isDark ? "#F5F2FF" : "#1B1136";
  const paper = isDark ? "#1C1230" : "#FFFFFF";
  const gold = "#FBBF24";

  switch (kind) {
    case "compass":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill={paper} stroke={stroke} strokeWidth="3" />
          <circle cx="24" cy="24" r="13" fill={accent} fillOpacity="0.2" />
          <path d="M24 9L29 24L24 39L19 24L24 9Z" fill={accent} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M24 9L29 24H19L24 9Z" fill={gold} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="3" fill={paper} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case "katana":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 38L36 12" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
          <path d="M10 38L36 12" stroke={paper} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M38 38L12 12" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
          <path d="M38 38L12 12" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="24" r="5" fill={gold} stroke={stroke} strokeWidth="2.5" />
        </svg>
      );
    case "scroll":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="9" width="26" height="30" rx="5" fill={paper} stroke={stroke} strokeWidth="3" />
          <path d="M17 17H31M17 24H28M17 31H25" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="32" cy="31" r="4.5" fill={gold} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case "wrench":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M31 11A9 9 0 0 0 20 22L11 31A4 4 0 1 0 17 37L26 28A9 9 0 0 0 37 17L32 22L26 16L31 11Z"
            fill={accent}
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="14.5" cy="33.5" r="2" fill={gold} />
        </svg>
      );
    case "crosshair":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill={paper} stroke={stroke} strokeWidth="3" />
          <circle cx="24" cy="24" r="7" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2.6" />
          <path d="M24 5V14M24 34V43M5 24H14M34 24H43" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="24" r="2.8" fill={gold} />
        </svg>
      );
    case "flame":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M25 7C26 15 36 19 36 29C36 36 30.8 41 24 41C17.2 41 12 36 12 29C12 23 16 18 19 15C19 20 22 21 22 21C20 15 22 10 25 7Z"
            fill={accent}
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M24 23C27 26 29 29 29 32.5C29 35.5 26.8 38 24 38C21.2 38 19 35.5 19 32.5C19 29.5 21 26.5 24 23Z"
            fill={gold}
          />
        </svg>
      );
    case "note":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M20 33V13L36 9V29" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 19L36 15" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <circle cx="15" cy="34" r="5.5" fill={accent} stroke={stroke} strokeWidth="2.8" />
          <circle cx="31" cy="30" r="5.5" fill={gold} stroke={stroke} strokeWidth="2.8" />
        </svg>
      );
    case "cross":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 7L39 13V24C39 33 32.5 39 24 42C15.5 39 9 33 9 24V13L24 7Z"
            fill={paper}
            stroke={stroke}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M24 16V32M16 24H32" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * Stylized cel-shaded anime character silhouette / bust portrait for each One Piece archetype.
 * Designed so real friend photos can drop directly into this exact frame later.
 */
export function NakamaCharacterBust({
  friend,
  isDark = false,
  monochrome = false,
  className = "h-full w-full",
}: {
  friend: NakamaFriend;
  isDark?: boolean;
  monochrome?: boolean;
  className?: string;
}) {
  const ink = isDark ? "#08050E" : "#1B1136";
  const line = monochrome ? (isDark ? "#E2DDF5" : "#1B1136") : ink;
  const fillMain = monochrome ? (isDark ? "#231B36" : "#E5E2EE") : friend.accentHex;
  const fillLight = monochrome ? (isDark ? "#33284D" : "#F8F7FC") : friend.accentSoft;
  const coat = monochrome ? (isDark ? "#151024" : "#2D2640") : "#1B1136";
  const gold = monochrome ? (isDark ? "#B4A7D6" : "#64748B") : "#FBBF24";
  const skin = monochrome ? (isDark ? "#CFC7E4" : "#FAF8FF") : "#FDE7D4";

  return (
    <svg
      viewBox="0 0 220 260"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Dramatic manga aura circle behind bust */}
      <circle
        cx="110"
        cy="112"
        r="76"
        fill={fillLight}
        fillOpacity={monochrome ? "0.22" : "0.35"}
      />
      <circle
        cx="110"
        cy="112"
        r="62"
        stroke={fillMain}
        strokeWidth="3"
        strokeDasharray="10 7"
        opacity="0.55"
      />

      {/* Archetype-specific iconic background silhouette prop */}
      {friend.emblem === "katana" && (
        <g>
          <path d="M36 226L184 54" stroke={line} strokeWidth="12" strokeLinecap="round" />
          <path d="M36 226L184 54" stroke="#F8FAFC" strokeWidth="5" strokeLinecap="round" />
          <path d="M52 240L198 78" stroke={line} strokeWidth="10" strokeLinecap="round" />
          <path d="M52 240L198 78" stroke={gold} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {friend.emblem === "compass" && (
        <g opacity="0.85">
          <circle cx="164" cy="68" r="24" fill={fillLight} stroke={line} strokeWidth="3.5" />
          <path d="M164 49L170 68L164 87L158 68Z" fill={fillMain} stroke={line} strokeWidth="2.5" />
        </g>
      )}
      {friend.emblem === "scroll" && (
        <g>
          <rect x="148" y="42" width="42" height="54" rx="6" transform="rotate(10 148 42)" fill="#FFFBEB" stroke={line} strokeWidth="3.5" />
          <path d="M154 58H178M152 70H174M150 82H168" stroke={fillMain} strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}
      {friend.emblem === "wrench" && (
        <path
          d="M172 44A18 18 0 0 0 150 66L134 84L148 96L164 78A18 18 0 0 0 184 56L174 66L162 54L172 44Z"
          fill={gold}
          stroke={line}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {friend.emblem === "crosshair" && (
        <g>
          <circle cx="164" cy="66" r="23" stroke={fillMain} strokeWidth="3.5" />
          <path d="M164 36V96M134 66H194" stroke={line} strokeWidth="3" />
        </g>
      )}
      {friend.emblem === "flame" && (
        <path
          d="M164 34C172 56 190 66 190 88C190 105 178 118 162 118C146 118 136 105 136 88C136 72 148 58 156 48C156 62 162 64 164 34Z"
          fill={gold}
          stroke={line}
          strokeWidth="3.5"
        />
      )}
      {friend.emblem === "note" && (
        <g>
          <path d="M158 92V44L188 36V82" stroke={line} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="150" cy="94" r="9" fill={fillMain} stroke={line} strokeWidth="3.2" />
          <circle cx="180" cy="84" r="9" fill={gold} stroke={line} strokeWidth="3.2" />
        </g>
      )}
      {friend.emblem === "cross" && (
        <g>
          <rect x="148" y="48" width="38" height="38" rx="9" fill="#FFFFFF" stroke={line} strokeWidth="3.5" />
          <path d="M167 56V78M156 67H178" stroke={fillMain} strokeWidth="7" strokeLinecap="round" />
        </g>
      )}

      {/* Billowing Pirate Captain's Coat & Shoulders */}
      <path
        d="M28 258 C34 192 58 164 110 164 C162 164 186 192 192 258 Z"
        fill={coat}
        stroke={line}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      {/* Vibrant Collar / Cape Mantle */}
      <path
        d="M52 178 C72 158 148 158 168 178 L184 218 C154 204 134 212 110 212 C86 212 66 204 36 218 Z"
        fill={fillMain}
        stroke={line}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Gold Captain's Epaulettes */}
      <rect x="46" y="168" width="24" height="12" rx="6" transform="rotate(-14 46 168)" fill={gold} stroke={line} strokeWidth="3" />
      <rect x="150" y="162" width="24" height="12" rx="6" transform="rotate(14 150 162)" fill={gold} stroke={line} strokeWidth="3" />

      {/* Neck & Chin */}
      <rect x="97" y="138" width="26" height="30" rx="8" fill={skin} stroke={line} strokeWidth="3.8" />
      {/* Dynamic Anime Head Silhouette */}
      <path
        d="M72 96 C72 64 148 64 148 96 C148 124 132 146 110 148 C88 146 72 124 72 96 Z"
        fill={skin}
        stroke={line}
        strokeWidth="4"
      />
      {/* Hair / Headgear Silhouette by Role */}
      {friend.emblem === "crosshair" ? (
        <>
          {/* Sniper goggles on forehead */}
          <path d="M68 88 C74 52 146 52 152 88 Z" fill={coat} stroke={line} strokeWidth="4" />
          <rect x="70" y="72" width="80" height="16" rx="8" fill={fillMain} stroke={line} strokeWidth="3.2" />
          <circle cx="94" cy="80" r="10" fill={gold} stroke={line} strokeWidth="3" />
          <circle cx="126" cy="80" r="10" fill={gold} stroke={line} strokeWidth="3" />
        </>
      ) : friend.emblem === "scroll" ? (
        <>
          {/* Wide-brim Archaeologist Hat */}
          <ellipse cx="110" cy="74" rx="64" ry="13" fill={fillMain} stroke={line} strokeWidth="4" />
          <path d="M76 72 C80 42 140 42 144 72 Z" fill={fillMain} stroke={line} strokeWidth="4" />
          <path d="M77 66 C98 72 122 72 143 66" stroke={gold} strokeWidth="5" />
        </>
      ) : friend.emblem === "katana" ? (
        <>
          {/* Tied Swordsman Bandana + Spiky Hair */}
          <path d="M68 92 L78 52 L96 66 L112 46 L128 66 L146 54 L152 92 Z" fill={fillMain} stroke={line} strokeWidth="4" strokeLinejoin="round" />
          <rect x="70" y="78" width="80" height="13" rx="4" fill={coat} stroke={line} strokeWidth="3" />
          <path d="M148 84 L170 76 M148 88 L172 92" stroke={coat} strokeWidth="5" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Expressive Shonen Hair + Signature Bandana/Crest */}
          <path
            d="M66 98 C66 56 90 46 112 48 C134 46 154 62 154 98 C142 82 128 76 110 78 C92 76 78 82 66 98 Z"
            fill={coat}
            stroke={line}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M72 82 C96 74 124 74 148 82"
            stroke={fillMain}
            strokeWidth="7"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Confident Shonen Eyes + Determined Grin */}
      <path d="M88 106 L101 109" stroke={line} strokeWidth="3.8" strokeLinecap="round" />
      <path d="M132 106 L119 109" stroke={line} strokeWidth="3.8" strokeLinecap="round" />
      <circle cx="95" cy="113" r="3.4" fill={line} />
      <circle cx="125" cy="113" r="3.4" fill={line} />
      <path
        d="M96 129 C104 136 116 136 126 127"
        stroke={line}
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Big Chest Monogram Crest */}
      <circle cx="110" cy="222" r="22" fill="#FFFFFF" stroke={line} strokeWidth="3.5" />
      <text
        x="110"
        y="229"
        textAnchor="middle"
        fill={ink}
        fontSize="17"
        fontWeight="900"
        fontFamily="var(--font-bricolage), system-ui, sans-serif"
      >
        {friend.initials}
      </text>
    </svg>
  );
}

/**
 * Stylized avatar medallion with cel-shaded ring, friend initials, and personal emblem.
 */
export function NakamaAvatar({
  friend,
  size = "md",
  isDark = false,
  active = false,
}: {
  friend: NakamaFriend;
  size?: "sm" | "md" | "lg";
  isDark?: boolean;
  active?: boolean;
}) {
  const dims =
    size === "lg"
      ? "h-16 w-16 text-xl"
      : size === "sm"
        ? "h-10 w-10 text-xs"
        : "h-12 w-12 text-sm";

  return (
    <div
      className={`relative grid shrink-0 place-items-center rounded-full border-[2.5px] font-display font-extrabold tracking-tight select-none transition-transform duration-200 ${dims} ${
        active ? "scale-105" : ""
      }`}
      style={{
        backgroundColor: friend.accentHex,
        borderColor: isDark ? "#F5F2FF" : "#1B1136",
        color: "#FFFFFF",
        boxShadow: active
          ? `0 0 0 3px ${isDark ? "#F59E0B" : "#1B1136"}, 4px 4px 0 ${isDark ? "#4C1D95" : "#C4B5FD"}`
          : `3px 3px 0 ${isDark ? "#08050E" : "#1B1136"}`,
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1.5 h-2 w-4 -rotate-25 rounded-full bg-white/35"
      />
      <span>{friend.initials}</span>
      <span
        aria-hidden="true"
        className={`absolute -right-1 -bottom-1 grid place-items-center rounded-full border-2 ${
          size === "sm" ? "h-5 w-5" : "h-6 w-6"
        } ${isDark ? "border-[#F5F2FF] bg-[#120C1F]" : "border-[#1B1136] bg-white"}`}
      >
        <NakamaEmblem
          kind={friend.emblem}
          accent={friend.accentHex}
          isDark={isDark}
          className={size === "sm" ? "h-3 w-3" : "h-4 w-4"}
        />
      </span>
    </div>
  );
}

/**
 * Monumental Cel-Shaded Going Merry Oak Barrel with live oath boot-stamp slots
 * & storm rain wet sheen for Mockup 01 (The Barrel Oath Deck).
 */
export function GoingMerryBarrelSvg({
  isDark = false,
  accentColor = "#F59E0B",
  pledgedColors = [],
  stomping = false,
  className = "w-56 h-60",
}: {
  isDark?: boolean;
  accentColor?: string;
  pledgedColors?: string[];
  stomping?: boolean;
  className?: string;
}) {
  const ink = "#0B0714";
  const woodLight = isDark ? "#87532D" : "#AD6F3F";
  const woodMid = isDark ? "#61381C" : "#844F28";
  const woodDark = isDark ? "#3D210E" : "#5A3317";
  const hoop = isDark ? "#334155" : "#475569";
  const hoopSheen = isDark ? "#94A3B8" : "#E2E8F0";

  return (
    <svg
      viewBox="0 0 260 275"
      fill="none"
      className={`${className} transition-transform duration-150 ${
        stomping ? "scale-x-[1.07] scale-y-[0.92] translate-y-1.5" : ""
      }`}
      aria-hidden="true"
    >
      {/* Wet deck puddle reflection & outer oath shockwave ring */}
      <ellipse cx="130" cy="248" rx="104" ry="18" fill="#06040D" fillOpacity="0.58" />
      <ellipse
        cx="130"
        cy="248"
        rx="118"
        ry="22"
        stroke={accentColor}
        strokeWidth={stomping ? "4" : "2.5"}
        strokeDasharray="12 8"
        opacity={stomping ? "0.95" : "0.65"}
      />

      {/* Main curved oak barrel silhouette */}
      <path
        d="M58 58 C30 112 30 176 60 236 C92 250 168 250 200 236 C230 176 230 112 202 58 Z"
        fill={woodMid}
        stroke={ink}
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      {/* Left warm rain-hit oak highlight */}
      <path
        d="M65 62 C42 114 42 174 68 232 C84 239 98 242 110 244 C94 180 94 116 104 65 Z"
        fill={woodLight}
      />
      {/* Right deep cel-shadow */}
      <path
        d="M166 64 C178 118 178 178 162 244 C178 242 190 239 198 234 C224 176 224 114 198 62 Z"
        fill={woodDark}
      />

      {/* Vertical oak staves + wood knot details */}
      <path
        d="M84 64 C68 120 68 180 86 240 M112 68 C105 124 105 184 112 245 M148 68 C155 124 155 184 148 245 M176 64 C192 120 192 180 174 240"
        stroke={ink}
        strokeWidth="3.2"
        strokeOpacity="0.65"
      />
      {/* Wet specular rain glints on staves */}
      <path d="M74 112 V154 M96 122 V168" stroke="#FFFBEB" strokeWidth="2.5" strokeLinecap="round" opacity="0.22" />

      {/* Upper Forged Iron Hoop */}
      <path
        d="M48 86 C88 102 172 102 212 86 L217 106 C174 122 86 122 43 106 Z"
        fill={hoop}
        stroke={ink}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M54 92 C90 106 170 106 206 92"
        stroke={hoopSheen}
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Lower Forged Iron Hoop */}
      <path
        d="M44 190 C88 206 172 206 216 190 L210 210 C170 226 90 226 50 210 Z"
        fill={hoop}
        stroke={ink}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M52 197 C90 211 170 211 208 197"
        stroke={hoopSheen}
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Iron Rivet Studs */}
      {[68, 108, 152, 192].map((rx) => {
        const dip = rx === 108 || rx === 152 ? 5 : 0;
        return (
          <React.Fragment key={rx}>
            <circle cx={rx} cy={101 + dip} r="3.8" fill={hoopSheen} stroke={ink} strokeWidth="2" />
            <circle cx={rx} cy={205 + dip} r="3.8" fill={hoopSheen} stroke={ink} strokeWidth="2" />
          </React.Fragment>
        );
      })}

      {/* Barrel Top Oak Lid (Oath Ceremony Surface) */}
      <ellipse cx="130" cy="58" rx="74" ry="25" fill={woodLight} stroke={ink} strokeWidth="5.2" />
      <ellipse cx="130" cy="58" rx="60" ry="18.5" fill={woodMid} stroke={ink} strokeWidth="2.8" />
      <path d="M80 51 H180 M76 63 H184" stroke={ink} strokeWidth="2.2" strokeOpacity="0.55" />

      {/* Crew Oath Footstep / Pledge Gems Arranged Around the Barrel Rim */}
      {pledgedColors.slice(0, 8).map((color, idx, arr) => {
        const angle = (idx / Math.max(arr.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const gx = 130 + Math.cos(angle) * 42;
        const gy = 58 + Math.sin(angle) * 12;
        return (
          <circle
            key={`${color}-${idx}`}
            cx={gx}
            cy={gy}
            r="5.2"
            fill={color}
            stroke={ink}
            strokeWidth="2"
          />
        );
      })}

      {/* Center Active Oath Energy Seal on Top Lid */}
      <ellipse
        cx="130"
        cy="58"
        rx="24"
        ry="8"
        fill={accentColor}
        fillOpacity="0.48"
        stroke="#FFFBEB"
        strokeWidth="2.4"
      />

      {/* Dynamic Anime Impact Rays Bursting Off the Barrel Lid */}
      <g stroke={accentColor} strokeWidth={stomping ? "4.2" : "3.2"} strokeLinecap="round">
        <path d="M130 8 V24" />
        <path d="M84 18 L94 31" />
        <path d="M176 18 L166 31" />
        <path d="M56 38 L70 44" />
        <path d="M204 38 L190 44" />
      </g>
    </svg>
  );
}

/**
 * Iconic Alabasta "X" Mark on a crisp linen bandage strip for Mockup 04 (Manga Roll Call).
 */
export function AlabastaXMarkSvg({
  isDark = false,
  flashing = false,
  className = "h-16 w-16",
}: {
  isDark?: boolean;
  flashing?: boolean;
  className?: string;
}) {
  const bandage = isDark ? "#F5F2FF" : "#FFFFFF";
  const ink = "#1B1136";
  const accent = isDark ? "#F59E0B" : "#D91B7A";

  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      className={`${className} transition-transform duration-200 ${
        flashing ? "scale-115 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
      {/* Manga Burst Halo behind bandage */}
      {flashing && (
        <path
          d="M44 2L52 16L68 8L64 24L82 26L70 40L84 52L68 56L72 74L54 68L44 86L34 68L16 74L20 56L4 52L18 40L6 26L24 24L20 8L36 16Z"
          fill={accent}
          stroke={ink}
          strokeWidth="2.5"
        />
      )}
      <rect
        x="10"
        y="18"
        width="68"
        height="52"
        rx="11"
        transform="rotate(-8 44 44)"
        fill={bandage}
        stroke={ink}
        strokeWidth="3.8"
      />
      <path
        d="M16 32L72 24M18 62L74 54"
        stroke={isDark ? "#C4B5FD" : "#DDD4F8"}
        strokeWidth="2.6"
        strokeDasharray="6 4"
      />
      <path d="M28 28L60 60M60 28L28 60" stroke={ink} strokeWidth="9.5" strokeLinecap="round" />
      <path
        d="M28 28L60 60M60 28L28 60"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2 13"
      />
    </svg>
  );
}

/**
 * Oda SBS-Inspired Pirate Ship Cross-Section SVG for Mockup 05 (Ship Deck Stations).
 * Supports TWO visual modes:
 *  - cutawayOpen = false: Full exterior cel-shaded ship with timber hull planking & portholes
 *  - cutawayOpen = true : Hull outer wall peels away cleanly to reveal 4 richly illustrated
 *                         interior rooms (Sickbay · Library · Galley · Workshop) + lit active room!
 */
export function ShipCrossSectionSvg({
  isDark = false,
  cutawayOpen = true,
  activeStation = "Crow's Nest",
  activeAccent = "#6D28D9",
  className = "w-full h-full",
}: {
  isDark?: boolean;
  cutawayOpen?: boolean;
  activeStation?: string;
  activeAccent?: string;
  className?: string;
}) {
  const ink = isDark ? "#08050E" : "#1B1136";
  const line = isDark ? "#EDE9FE" : "#1B1136";
  const hullOuter = isDark ? "#432515" : "#8F5A2E";
  const hullDark = isDark ? "#28140A" : "#663C1B";
  const deckWood = isDark ? "#5C361E" : "#CC9255";
  const sailMain = isDark ? "#1E1436" : "#FFFFFF";
  const sailShade = isDark ? "#312056" : "#E9DFFC";
  const gold = "#F59E0B";
  const roomBg = isDark ? "#1B132B" : "#FFF9EB";
  const roomLit = isDark ? "#2E1C47" : "#FEF3C7";

  const isRoom = (name: string) => activeStation === name;

  return (
    <svg
      viewBox="0 0 960 420"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      {/* Distant Sea Sky Clouds (Gear 5) or Stars & Crescent Moon (Blackbeard) */}
      {isDark ? (
        <g opacity="0.85">
          <path
            d="M845 48 A26 26 0 1 0 878 82 A20 20 0 1 1 845 48 Z"
            fill="#FDE047"
            stroke="#A855F7"
            strokeWidth="2"
          />
          {[
            [95, 52], [175, 86], [288, 44], [670, 56], [760, 96], [890, 128], [62, 134],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={idx % 2 === 0 ? 2.5 : 1.6} fill="#E9DFFC" />
          ))}
        </g>
      ) : (
        <g opacity="0.85">
          {/* Two-tone cel-shaded Gear 5 cumulus clouds */}
          <path
            d="M72 96 C72 80 86 70 102 74 C112 60 138 60 148 76 C164 74 176 84 176 96 Z"
            fill="#FFFFFF"
            stroke="#C4B5FD"
            strokeWidth="3"
          />
          <path
            d="M748 84 C748 68 764 58 782 64 C794 46 826 48 836 66 C856 64 872 74 872 84 Z"
            fill="#FFFFFF"
            stroke="#C4B5FD"
            strokeWidth="3"
          />
        </g>
      )}

      {/* Rigging & Shroud Ropes */}
      <g stroke={line} strokeWidth="2.2" strokeDasharray="5 4" opacity="0.45">
        <line x1="488" y1="68" x2="215" y2="218" />
        <line x1="488" y1="68" x2="778" y2="214" />
        <line x1="488" y1="92" x2="368" y2="232" />
        <line x1="488" y1="92" x2="624" y2="232" />
      </g>

      {/* Main Mast & Fore-Yardarm */}
      <rect x="479" y="32" width="18" height="206" rx="4" fill={hullOuter} stroke={line} strokeWidth="3.5" />
      {/* Crow's Nest Lookout Basket */}
      <g>
        {isRoom("Crow's Nest") && (
          <ellipse cx="488" cy="68" rx="60" ry="28" fill={activeAccent} fillOpacity="0.28" />
        )}
        <path
          d="M442 58 H534 L524 88 H452 Z"
          fill={isRoom("Crow's Nest") ? "#FDE047" : deckWood}
          stroke={line}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <line x1="464" y1="58" x2="466" y2="88" stroke={ink} strokeWidth="2.5" />
        <line x1="488" y1="58" x2="488" y2="88" stroke={ink} strokeWidth="2.5" />
        <line x1="512" y1="58" x2="510" y2="88" stroke={ink} strokeWidth="2.5" />
      </g>
      {/* Fluttering Jolly Roger Masthead Pennant */}
      <path
        d="M490 22 L560 33 L490 45 Z"
        fill={isDark ? "#F59E0B" : "#D91B7A"}
        stroke={line}
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Billowing Main Sail with Straw Hat Crest */}
      <path
        d="M366 102 C440 88 536 88 610 102 C632 148 626 194 600 224 C528 210 448 210 376 224 C350 194 344 148 366 102 Z"
        fill={sailMain}
        stroke={line}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M532 95 C564 96 588 99 610 102 C632 148 626 194 600 224 C574 219 552 216 526 215 C550 176 552 134 532 95 Z"
        fill={sailShade}
      />
      {/* Straw Hat Sail Emblem */}
      <ellipse cx="488" cy="162" rx="40" ry="9.5" fill={gold} stroke={ink} strokeWidth="3" />
      <path d="M460 159 C464 138 512 138 516 159 Z" fill="#FCD34D" stroke={ink} strokeWidth="3" />
      <path d="M462 153 C478 158 498 158 514 153" stroke="#DC2626" strokeWidth="4.5" />

      {/* Rear Quarterdeck + Helm Steering House */}
      <g>
        {isRoom("Helm") && (
          <rect x="172" y="152" width="144" height="84" rx="14" fill={activeAccent} fillOpacity="0.24" />
        )}
        <path
          d="M140 182 H304 L322 234 H122 Z"
          fill={deckWood}
          stroke={line}
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <path d="M132 182 H312" stroke={gold} strokeWidth="6" strokeLinecap="round" />
        {/* Ship's Helm Wheel Silhouette */}
        <circle cx="242" cy="164" r="18" stroke={isRoom("Helm") ? "#FDE047" : line} strokeWidth="3.5" fill={hullOuter} />
        <path d="M242 142 V186 M220 164 H264 M227 149 L257 179 M257 149 L227 179" stroke={isRoom("Helm") ? "#FDE047" : line} strokeWidth="2.8" />
        {/* Warm Lantern Portholes */}
        <circle cx="176" cy="208" r="10" fill={isDark ? "#FBBF24" : "#FEF3C7"} stroke={ink} strokeWidth="2.8" />
        <circle cx="232" cy="208" r="10" fill={isDark ? "#FBBF24" : "#FEF3C7"} stroke={ink} strokeWidth="2.8" />
        <circle cx="282" cy="208" r="10" fill={isDark ? "#FBBF24" : "#FEF3C7"} stroke={ink} strokeWidth="2.8" />
      </g>

      {/* Main Upper Deck Railing & Foredeck */}
      <path d="M322 218 H750" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
      {[356, 404, 452, 536, 588, 640, 692, 736].map((px) => (
        <line key={px} x1={px} y1="218" x2={px} y2="236" stroke={line} strokeWidth="3" />
      ))}

      {/* Bow Lion/Sun Figurehead + Bowsprit */}
      <path d="M812 204 L910 166" stroke={hullOuter} strokeWidth="10" strokeLinecap="round" />
      <path d="M812 204 L910 166" stroke={line} strokeWidth="3" strokeLinecap="round" />
      <circle cx="798" cy="214" r="32" fill={gold} stroke={line} strokeWidth="4" />
      <circle cx="798" cy="214" r="19" fill="#FEF3C7" stroke={ink} strokeWidth="3" />
      <circle cx="792" cy="211" r="2.6" fill={ink} />
      <circle cx="805" cy="211" r="2.6" fill={ink} />
      <path d="M793 220 C796 224 801 224 804 220" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />

      {/* Main Ship Hull Base Shell */}
      <path
        d="M108 234 H786 C772 308 724 358 638 366 H232 C152 360 118 310 108 234 Z"
        fill={hullOuter}
        stroke={line}
        strokeWidth="4.8"
        strokeLinejoin="round"
      />
      {/* Lower Waterline Timber Band */}
      <path
        d="M148 326 H744 C720 350 684 364 638 366 H232 C188 363 162 348 148 326 Z"
        fill={hullDark}
      />
      {/* Upper Gold Gunwale Trim */}
      <path d="M114 242 H780" stroke={gold} strokeWidth="5.5" />

      {/* =======================================================
          INTERIOR ODA SBS CROSS-SECTION CABINS (Cutaway Mode!)
          ======================================================= */}
      <g
        style={{
          opacity: cutawayOpen ? 1 : 0,
          transition: "opacity 280ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      >
        {/* Cutaway Interior Backing */}
        <path
          d="M150 254 H722 C706 306 672 332 618 336 H248 C194 332 162 304 150 254 Z"
          fill={ink}
        />

        {/* Room 1: SICKBAY (x: 158..236) */}
        <rect
          x="160"
          y="258"
          width="84"
          height="72"
          rx="6"
          fill={isRoom("Sickbay") ? roomLit : roomBg}
          stroke={isRoom("Sickbay") ? activeAccent : line}
          strokeWidth={isRoom("Sickbay") ? "3.5" : "2.4"}
        />
        {/* Sickbay interior props: medicine shelf + medical cross */}
        <rect x="172" y="272" width="26" height="22" rx="4" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
        <path d="M185 276V290M178 283H192" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="206" y="302" width="28" height="20" rx="3" fill="#99F6E4" stroke={ink} strokeWidth="2" />

        {/* Room 2: OHARA LIBRARY (x: 252..386) */}
        <rect
          x="252"
          y="258"
          width="136"
          height="72"
          rx="6"
          fill={isRoom("Library") ? roomLit : roomBg}
          stroke={isRoom("Library") ? activeAccent : line}
          strokeWidth={isRoom("Library") ? "3.5" : "2.4"}
        />
        {/* Library props: tall bookshelves + glowing desk lamp */}
        <rect x="262" y="268" width="44" height="54" rx="3" fill={deckWood} stroke={ink} strokeWidth="2" />
        <path d="M268 280H300M268 294H300M268 308H300" stroke={ink} strokeWidth="2.2" />
        <rect x="322" y="298" width="54" height="24" rx="3" fill={hullOuter} stroke={ink} strokeWidth="2" />
        <circle cx="364" cy="284" r="7" fill="#FBBF24" stroke={ink} strokeWidth="2" />

        {/* Room 3: ALL BLUE GALLEY (x: 396..534) */}
        <rect
          x="396"
          y="258"
          width="138"
          height="72"
          rx="6"
          fill={isRoom("Galley") ? roomLit : roomBg}
          stroke={isRoom("Galley") ? activeAccent : line}
          strokeWidth={isRoom("Galley") ? "3.5" : "2.4"}
        />
        {/* Galley props: warm hearth stove + hanging pans + dining counter */}
        <rect x="408" y="284" width="40" height="38" rx="4" fill="#DC2626" stroke={ink} strokeWidth="2" />
        <circle cx="428" cy="304" r="9" fill="#FBBF24" stroke={ink} strokeWidth="2" />
        <path d="M464 268 H520" stroke={ink} strokeWidth="2.5" />
        <circle cx="478" cy="278" r="5" fill="#94A3B8" stroke={ink} strokeWidth="1.8" />
        <circle cx="498" cy="278" r="5" fill="#94A3B8" stroke={ink} strokeWidth="1.8" />
        <rect x="462" y="302" width="60" height="20" rx="3" fill={deckWood} stroke={ink} strokeWidth="2" />

        {/* Room 4: SHIPWRIGHT WORKSHOP (x: 542..706) */}
        <rect
          x="542"
          y="258"
          width="164"
          height="72"
          rx="6"
          fill={isRoom("Workshop") ? roomLit : roomBg}
          stroke={isRoom("Workshop") ? activeAccent : line}
          strokeWidth={isRoom("Workshop") ? "3.5" : "2.4"}
        />
        {/* Workshop props: gears, cola barrels, workbench */}
        <circle cx="578" cy="286" r="14" fill="#F59E0B" stroke={ink} strokeWidth="2.4" />
        <circle cx="578" cy="286" r="5" fill={roomBg} stroke={ink} strokeWidth="2" />
        <rect x="612" y="294" width="80" height="28" rx="4" fill={deckWood} stroke={ink} strokeWidth="2" />
        <rect x="626" y="274" width="16" height="20" rx="3" fill="#0284C7" stroke={ink} strokeWidth="2" />
        <rect x="650" y="274" width="16" height="20" rx="3" fill="#0284C7" stroke={ink} strokeWidth="2" />
      </g>

      {/* EXTERIOR CLOSED TIMBER HULL COVER (Peels open smoothly when cutawayOpen = true!) */}
      <g
        style={{
          clipPath: cutawayOpen ? "inset(0 0 0 100%)" : "inset(0 0 0 0)",
          transition: "clip-path 420ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      >
        <path
          d="M144 252 H730 C714 310 676 336 620 340 H244 C190 336 156 308 144 252 Z"
          fill={hullOuter}
        />
        <path d="M152 276 H720 M162 302 H706" stroke={ink} strokeWidth="2.5" strokeOpacity="0.45" />
        {/* Brass Cannon / Cabin Portholes along Exterior Hull */}
        {[214, 326, 438, 550, 654].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="290" r="14" fill={gold} stroke={ink} strokeWidth="3" />
            <circle cx={cx} cy="290" r="8" fill={isDark ? "#FDE047" : "#1E293B"} />
          </g>
        ))}
      </g>

      {/* Foreground Ocean Wave Crest */}
      <path
        d="M0 364 Q 75 344, 150 364 T 300 364 T 450 364 T 600 364 T 750 364 T 900 364 T 1050 364 V420 H0 Z"
        fill={isDark ? "#1B1136" : "#DDD6FE"}
        fillOpacity="0.92"
      />
      <path
        d="M0 364 Q 75 344, 150 364 T 300 364 T 450 364 T 600 364 T 750 364 T 900 364 T 1050 364"
        stroke={isDark ? "#A855F7" : "#6D28D9"}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
