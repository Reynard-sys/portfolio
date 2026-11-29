"use client";

import React from "react";

interface ArtProps {
  className?: string;
  isDark?: boolean;
}

/**
 * Iconic Straw Hat crowned inside swirling Gear 5 Hagoromo clouds + Haki sparks.
 * Uses crisp two-tone cel shading and thick manga ink outlines.
 */
export function StrawHatNikaCrest({ className = "w-44 h-44", isDark = false }: ArtProps) {
  const ink = isDark ? "#F5F2FF" : "#1B1136";
  const cloudFill = isDark ? "#1C1230" : "#FFFFFF";
  const cloudShade = isDark ? "#4C1D95" : "#D8CCF8";
  const cloudStroke = isDark ? "#A855F7" : "#1B1136";
  const spark = isDark ? "#F59E0B" : "#D91B7A";
  const bolt = isDark ? "#E0F2FE" : "#6D28D9";

  return (
    <svg
      viewBox="0 0 260 220"
      fill="none"
      className={className}
      role="img"
      aria-label="Luffy Straw Hat surrounded by Gear 5 Hagoromo Awakening clouds"
    >
      {/* Conqueror's Haki / Gear 5 lightning bolts */}
      <path
        d="M34 42 L58 64 L44 70 L72 96"
        stroke={spark}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M228 38 L202 64 L216 70 L188 94"
        stroke={bolt}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Swirling Gear 5 Hagoromo cloud collar behind hat */}
      <path
        d="M36 146C18 134 18 104 38 92C36 66 60 44 88 52C102 26 154 24 170 50C198 40 226 64 222 92C244 104 244 138 220 148C228 174 200 198 172 186C152 204 108 204 88 186C60 198 30 174 36 146Z"
        fill={cloudShade}
        stroke={cloudStroke}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M44 138C28 128 28 102 46 92C44 68 66 50 92 56C106 34 152 32 166 56C192 48 216 68 214 92C232 102 232 132 212 140C218 164 194 184 168 174C150 190 110 190 92 174C66 184 40 162 44 138Z"
        fill={cloudFill}
        stroke={cloudStroke}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Classic Gear 5 curly cloud spirals */}
      <path
        d="M52 104C58 94 72 96 72 106C72 114 62 116 60 109"
        stroke={cloudStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M208 104C202 94 188 96 188 106C188 114 198 116 200 109"
        stroke={cloudStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Straw Hat brim shadow */}
      <ellipse cx="130" cy="144" rx="82" ry="22" fill={cloudShade} />

      {/* Straw Hat wide brim */}
      <ellipse
        cx="130"
        cy="138"
        rx="80"
        ry="21"
        fill="#FBBF24"
        stroke="#1B1136"
        strokeWidth="4.5"
      />
      {/* Brim underside cel highlight */}
      <path
        d="M62 140C84 152 176 152 198 140"
        stroke="#D97706"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Straw Hat dome */}
      <path
        d="M78 130C78 86 100 66 130 66C160 66 182 86 182 130C162 138 98 138 78 130Z"
        fill="#FCD34D"
        stroke="#1B1136"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      {/* Cel-shaded dome shadow */}
      <path
        d="M148 70C166 78 178 96 179 128C168 132 154 134 142 135C154 114 156 90 148 70Z"
        fill="#F59E0B"
      />
      {/* Dome straw weave marks + Shanks's iconic stitch marks */}
      <path
        d="M112 78L116 90M124 74L126 87M136 74L135 88"
        stroke="#B45309"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M103 88C118 82 140 82 154 88"
        stroke="#1B1136"
        strokeWidth="2.4"
        strokeDasharray="4 6"
        strokeLinecap="round"
      />

      {/* Iconic Crimson Ribbon */}
      <path
        d="M78 118C104 128 156 128 182 118L182 131C156 141 104 141 78 131Z"
        fill="#DC2626"
        stroke="#1B1136"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M90 124C108 129 124 130 138 129"
        stroke="#FCA5A5"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Floating comic star glints */}
      <path
        d="M214 166L218 176L228 180L218 184L214 194L210 184L200 180L210 176Z"
        fill={spark}
        stroke={ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M44 166L47 173L54 176L47 179L44 186L41 179L34 176L41 173Z"
        fill={bolt}
        stroke={ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Straw Hat Pirates Jolly Roger (crisp flat cel-shaded vector mark)
 */
export function StrawHatJollyRoger({ className = "w-11 h-11", isDark = false }: ArtProps) {
  const boneFill = isDark ? "#F5F2FF" : "#FFFFFF";
  const stroke = "#1B1136";

  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      {/* Crossbones */}
      <path
        d="M16 24L64 62M64 24L16 62"
        stroke={stroke}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M16 24L64 62M64 24L16 62"
        stroke={boneFill}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Skull cranium */}
      <circle cx="40" cy="44" r="18" fill={boneFill} stroke={stroke} strokeWidth="3.5" />
      {/* Jaw & grin */}
      <rect
        x="29"
        y="52"
        width="22"
        height="14"
        rx="5"
        fill={boneFill}
        stroke={stroke}
        strokeWidth="3.2"
      />
      <path d="M29 59H51M35 52V66M40 52V66M45 52V66" stroke={stroke} strokeWidth="2.2" />
      {/* Eye sockets */}
      <circle cx="33.5" cy="44" r="4.2" fill={stroke} />
      <circle cx="46.5" cy="44" r="4.2" fill={stroke} />
      {/* Nose */}
      <circle cx="40" cy="50" r="1.8" fill={stroke} />
      {/* Straw Hat */}
      <path
        d="M21 31C23 18 30 13 40 13C50 13 57 18 59 31Z"
        fill="#FCD34D"
        stroke={stroke}
        strokeWidth="3.2"
      />
      <path
        d="M21 27C32 31 48 31 59 27V32C48 36 32 36 21 32Z"
        fill="#DC2626"
        stroke={stroke}
        strokeWidth="2.8"
      />
      <ellipse cx="40" cy="33" rx="26" ry="5.5" fill="#FBBF24" stroke={stroke} strokeWidth="3.2" />
    </svg>
  );
}

/**
 * Gear 5 Sun God Nika Moon-Jump Silhouette & Radial Burst
 */
export function NikaMoonCrest({ className = "w-full h-full", isDark = false }: ArtProps) {
  const moonFill = isDark ? "#1C1230" : "#FFFFFF";
  const moonStroke = isDark ? "#A855F7" : "#1B1136";
  const accent = isDark ? "#F59E0B" : "#6D28D9";
  const punch = isDark ? "#A855F7" : "#D91B7A";
  const sil = isDark ? "#F5F2FF" : "#1B1136";

  return (
    <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
      {/* Spiky sunburst rays */}
      <g stroke={accent} strokeWidth="3.5" strokeLinecap="round">
        <line x1="160" y1="14" x2="160" y2="38" />
        <line x1="160" y1="282" x2="160" y2="306" />
        <line x1="14" y1="160" x2="38" y2="160" />
        <line x1="282" y1="160" x2="306" y2="160" />
        <line x1="56" y1="56" x2="74" y2="74" />
        <line x1="246" y1="246" x2="264" y2="264" />
        <line x1="264" y1="56" x2="246" y2="74" />
        <line x1="74" y1="246" x2="56" y2="264" />
      </g>

      {/* Giant Full Moon */}
      <circle
        cx="160"
        cy="160"
        r="110"
        fill={moonFill}
        stroke={moonStroke}
        strokeWidth="5"
      />
      <circle
        cx="160"
        cy="160"
        r="96"
        stroke={accent}
        strokeWidth="2.5"
        strokeDasharray="10 8"
      />

      {/* Flowing Hagoromo Cloud Scarf looping behind Nika */}
      <path
        d="M72 186C58 144 82 94 134 86C184 78 232 100 244 148C252 180 232 212 204 206C218 186 218 148 194 128C166 106 116 112 100 144C90 164 96 184 106 196C92 202 78 198 72 186Z"
        fill={isDark ? "#4C1D95" : "#E9DFFC"}
        stroke={moonStroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Joyful leaping Nika silhouette (stylized, unmistakable pose) */}
      <g fill={sil}>
        {/* Head + Gear 5 flame-curl hair */}
        <path d="M158 108C166 96 182 98 184 112C194 114 196 128 186 134C186 144 174 150 164 146C152 146 146 134 150 124C146 116 150 108 158 108Z" />
        {/* Curved leaping torso */}
        <path d="M164 146C150 154 140 172 146 194L168 190C166 174 172 162 180 152Z" />
        {/* Raised laughing arm */}
        <path d="M172 150C190 134 206 122 220 126C226 128 224 138 216 140C202 142 190 150 178 162Z" />
        {/* Extended opposite arm */}
        <path d="M154 154C132 148 112 154 98 168C94 172 100 180 108 176C122 168 136 164 152 166Z" />
        {/* Bent jumping leg */}
        <path d="M148 190C132 204 122 222 134 236C140 242 148 236 146 228C142 218 148 208 160 198Z" />
        {/* Kicked-back leg */}
        <path d="M164 188C184 196 202 208 210 226C214 234 204 240 198 232C190 218 176 208 160 202Z" />
      </g>

      {/* Tiny Straw Hat slung on Nika's back */}
      <ellipse cx="144" cy="148" rx="14" ry="7" transform="rotate(-24 144 148)" fill="#FBBF24" stroke="#1B1136" strokeWidth="2.5" />
      <path d="M137 146C141 143 148 142 152 144" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />

      {/* Gear 5 Eyes / Grin sparkle accent */}
      <circle cx="230" cy="112" r="6" fill={punch} />
      <circle cx="94" cy="118" r="5" fill={accent} />
    </svg>
  );
}

/**
 * Hito Hito no Mi, Model: Nika / Gomu Gomu Devil Fruit Spiral Emblem
 */
export function DevilFruitSwirl({ className = "w-10 h-10", isDark = false }: ArtProps) {
  const fill = isDark ? "#261842" : "#F3EEFF";
  const stroke = isDark ? "#A855F7" : "#6D28D9";
  const stem = isDark ? "#F59E0B" : "#D91B7A";

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Curly Devil Fruit stem */}
      <path
        d="M32 14C32 8 38 4 44 6C48 8 48 14 43 15"
        stroke={stem}
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Fruit body */}
      <circle cx="32" cy="36" r="22" fill={fill} stroke={stroke} strokeWidth="3.5" />
      {/* Iconic Devil Fruit S-swirls */}
      <path
        d="M21 31C21 25 29 24 30 30C31 35 25 38 22 35"
        stroke={stroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M43 32C43 26 35 25 34 31C33 36 39 39 42 36"
        stroke={stroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M26 46C28 41 36 41 38 46C39 49 34 52 31 50"
        stroke={stroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Cel-shaded Den Den Mushi Snail wearing Luffy's Straw Hat!
 */
export function StrawHatDenDenMushi({
  className = "w-36 h-32",
  isDark = false,
  ringing = false,
}: ArtProps & { ringing?: boolean }) {
  const ink = isDark ? "#F5F2FF" : "#1B1136";
  const body = isDark ? "#261842" : "#F3EEFF";
  const shell = isDark ? "#A855F7" : "#6D28D9";
  const shellShade = isDark ? "#4C1D95" : "#4C1D95";
  const accent = isDark ? "#F59E0B" : "#D91B7A";

  return (
    <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
      {/* Sound rings when ringing */}
      {ringing && (
        <g stroke={accent} strokeWidth="3.5" strokeLinecap="round">
          <path d="M18 44C12 52 12 64 18 72" />
          <path d="M8 38C0 50 0 66 8 78" />
          <path d="M162 44C168 52 168 64 162 72" />
        </g>
      )}

      {/* Snail Shell */}
      <circle cx="116" cy="86" r="40" fill={shell} stroke="#1B1136" strokeWidth="4" />
      <path
        d="M116 48C138 48 154 64 154 86C154 108 138 124 116 124"
        fill={shellShade}
        opacity="0.45"
      />
      {/* Shell spiral */}
      <path
        d="M116 86C116 78 126 76 128 84C130 94 116 102 106 94C96 86 100 68 116 66C132 64 142 78 138 96"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Receiver handset resting on shell */}
      <path
        d="M90 50C106 38 134 40 148 54"
        stroke={accent}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M90 50C106 38 134 40 148 54"
        stroke="#1B1136"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Snail soft body */}
      <path
        d="M34 124C30 96 42 76 66 76C86 76 92 94 102 110C118 118 148 118 156 126C158 130 152 134 142 134H42C36 134 34 130 34 124Z"
        fill={body}
        stroke="#1B1136"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Eyestalks (wiggle when ringing!) */}
      <g className={ringing ? "animate-g5-wiggle" : ""} style={{ transformOrigin: "58px 80px" }}>
        <path d="M52 78L44 48" stroke="#1B1136" strokeWidth="5" strokeLinecap="round" />
        <path d="M68 78L72 48" stroke="#1B1136" strokeWidth="5" strokeLinecap="round" />
        <circle cx="43" cy="44" r="10" fill="#FFFFFF" stroke="#1B1136" strokeWidth="3.5" />
        <circle cx="72" cy="44" r="10" fill="#FFFFFF" stroke="#1B1136" strokeWidth="3.5" />
        {/* Half-lidded classic Den Den Mushi eyes */}
        <path d="M34 41H52M63 41H81" stroke="#1B1136" strokeWidth="2.8" />
        <circle cx="44" cy="46" r="3" fill="#1B1136" />
        <circle cx="72" cy="46" r="3" fill="#1B1136" />
      </g>

      {/* Big Luffy Grin + Scar under eye */}
      <path
        d="M46 102C54 110 70 110 78 102"
        stroke={ink === "#F5F2FF" ? "#F5F2FF" : "#1B1136"}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M40 94L46 96" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />

      {/* Mini Straw Hat perched on top of the Den Den Mushi! */}
      <path
        d="M96 36C98 20 107 14 118 14C129 14 138 20 140 36Z"
        fill="#FCD34D"
        stroke="#1B1136"
        strokeWidth="3.5"
      />
      <path
        d="M96 31C110 35 126 35 140 31V37C126 41 110 41 96 37Z"
        fill="#DC2626"
        stroke="#1B1136"
        strokeWidth="3"
      />
      <ellipse cx="118" cy="38" rx="30" ry="6.5" fill="#FBBF24" stroke="#1B1136" strokeWidth="3.5" />
    </svg>
  );
}

/**
 * Project mini emblems (Thousand Sunny, Log Pose, Poneglyph, Grand Line)
 */
export function ProjectOnePieceIcon({
  kind,
  className = "w-14 h-14",
  isDark = false,
}: ArtProps & { kind: "sunny" | "logpose" | "poneglyph" | "grandline" }) {
  const ink = isDark ? "#F5F2FF" : "#1B1136";
  const surface = isDark ? "#1C1230" : "#FFFFFF";
  const accent = isDark ? "#A855F7" : "#6D28D9";
  const punch = isDark ? "#F59E0B" : "#D91B7A";

  if (kind === "sunny") {
    return (
      <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
        {/* Sunny lion petals */}
        {Array.from({ length: 10 }).map((_, i) => (
          <ellipse
            key={i}
            cx="40"
            cy="14"
            rx="7"
            ry="11"
            fill={i % 2 === 0 ? "#F59E0B" : "#FCD34D"}
            stroke="#1B1136"
            strokeWidth="2.8"
            transform={`rotate(${i * 36} 40 40)`}
          />
        ))}
        <circle cx="40" cy="40" r="19" fill="#FEF3C7" stroke="#1B1136" strokeWidth="3.2" />
        <circle cx="33" cy="37" r="2.8" fill="#1B1136" />
        <circle cx="47" cy="37" r="2.8" fill="#1B1136" />
        <path d="M35 45C38 48 42 48 45 45" stroke="#1B1136" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "logpose") {
    return (
      <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
        <rect x="10" y="34" width="60" height="24" rx="10" fill={accent} stroke="#1B1136" strokeWidth="3.2" />
        <circle cx="24" cy="36" r="12" fill={surface} stroke="#1B1136" strokeWidth="3" />
        <circle cx="56" cy="36" r="12" fill={surface} stroke="#1B1136" strokeWidth="3" />
        <circle cx="40" cy="28" r="15" fill={surface} stroke="#1B1136" strokeWidth="3.2" />
        <path d="M40 18L44 28L40 38L36 28Z" fill={punch} />
        <path d="M20 36L28 32" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M52 38L60 32" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "poneglyph") {
    return (
      <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
        <rect
          x="16"
          y="14"
          width="48"
          height="52"
          rx="6"
          fill={isDark ? "#261842" : "#1B1136"}
          stroke={accent}
          strokeWidth="3.5"
        />
        <path
          d="M26 26H54M26 36H46M26 46H52M30 56H44"
          stroke={punch}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="50" cy="55" r="3" fill="#FCD34D" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="28" fill={surface} stroke="#1B1136" strokeWidth="3.5" />
      <path
        d="M14 44C22 36 30 36 38 44C46 52 54 52 66 42"
        stroke={accent}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M18 54C26 48 34 48 42 54C50 60 56 58 62 52"
        stroke={punch}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="48" cy="26" r="7" fill="#FBBF24" stroke="#1B1136" strokeWidth="2.8" />
    </svg>
  );
}

/**
 * Bold Gear 5 Hagoromo Cloud Divider Band (two-tone anime cel clouds)
 */
export function HagoromoCloudBand({ isDark = false, className = "w-full" }: ArtProps) {
  return (
    <svg
      viewBox="0 0 1440 160"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M0 160V96C48 44 134 38 192 84C244 24 352 22 414 78C482 14 606 18 672 82C742 18 872 20 940 84C1014 22 1138 24 1206 84C1272 34 1378 38 1440 88V160H0Z"
        fill={isDark ? "#1C1230" : "#E9DFFC"}
        stroke={isDark ? "#4C1D95" : "#6D28D9"}
        strokeWidth="4"
      />
      <path
        d="M0 160V122C66 84 150 86 218 124C294 74 406 76 482 122C566 68 688 74 764 126C852 72 970 76 1048 124C1136 74 1252 78 1336 126C1376 106 1410 104 1440 118V160H0Z"
        fill={isDark ? "#120C1F" : "#FFFFFF"}
        stroke={isDark ? "#A855F7" : "#1B1136"}
        strokeWidth="4"
      />
    </svg>
  );
}
