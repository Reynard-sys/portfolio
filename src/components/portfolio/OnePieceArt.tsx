"use client";

import React, { memo } from "react";

const SUNNY_PETALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface ArtProps {
  className?: string;
  isDark?: boolean;
}

/**
 * Straw Hat Pirates Jolly Roger (crisp flat cel-shaded vector mark)
 */
export const StrawHatJollyRoger = memo(function StrawHatJollyRoger({
  className = "w-11 h-11",
  isDark = false,
}: ArtProps) {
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
});

/**
 * Cel-shaded Den Den Mushi Snail wearing Luffy's Straw Hat!
 */
export const StrawHatDenDenMushi = memo(function StrawHatDenDenMushi({
  className = "w-36 h-32",
  isDark = false,
  ringing = false,
}: ArtProps & { ringing?: boolean }) {
  const stroke = isDark ? "#EDE9FE" : "#1B1136";
  const eyeInk = "#1B1136";
  const body = isDark ? "#432D6B" : "#F3EEFF";
  const shell = isDark ? "#9333EA" : "#6D28D9";
  const shellShade = isDark ? "#581C87" : "#4C1D95";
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
      <circle cx="116" cy="86" r="40" fill={shell} stroke={stroke} strokeWidth="4" />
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
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Snail soft body */}
      <path
        d="M34 124C30 96 42 76 66 76C86 76 92 94 102 110C118 118 148 118 156 126C158 130 152 134 142 134H42C36 134 34 130 34 124Z"
        fill={body}
        stroke={stroke}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Eyestalks (wiggle when ringing!) */}
      <g className={ringing ? "animate-g5-wiggle" : ""} style={{ transformOrigin: "58px 80px" }}>
        <path d="M52 78L44 48" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
        <path d="M68 78L72 48" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
        <circle cx="43" cy="44" r="10" fill="#FFFFFF" stroke={stroke} strokeWidth="3.5" />
        <circle cx="72" cy="44" r="10" fill="#FFFFFF" stroke={stroke} strokeWidth="3.5" />
        {/* Half-lidded classic Den Den Mushi eyes */}
        <path d="M34 41H52M63 41H81" stroke={eyeInk} strokeWidth="2.8" />
        <circle cx="44" cy="46" r="3" fill={eyeInk} />
        <circle cx="72" cy="46" r="3" fill={eyeInk} />
      </g>

      {/* Big Luffy Grin + Scar under eye */}
      <path
        d="M46 102C54 110 70 110 78 102"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M40 94L46 96" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />

      {/* Mini Straw Hat perched on top of the Den Den Mushi! */}
      <path
        d="M96 36C98 20 107 14 118 14C129 14 138 20 140 36Z"
        fill="#FCD34D"
        stroke={stroke}
        strokeWidth="3.5"
      />
      <path
        d="M96 31C110 35 126 35 140 31V37C126 41 110 41 96 37Z"
        fill="#DC2626"
        stroke={stroke}
        strokeWidth="3"
      />
      <ellipse cx="118" cy="38" rx="30" ry="6.5" fill="#FBBF24" stroke={stroke} strokeWidth="3.5" />
    </svg>
  );
});

/**
 * Project mini emblems (Thousand Sunny, Log Pose, Poneglyph, Grand Line)
 */
export const ProjectOnePieceIcon = memo(function ProjectOnePieceIcon({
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
        {SUNNY_PETALS.map((i) => (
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
});
