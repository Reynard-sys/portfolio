"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, BookOpen, Compass, FileText, Layers, MapPin, Radio, Users, type LucideIcon } from "lucide-react";
import type { LogbookBlock } from "../../../packages/content/src/types";
import { ContactLink } from "@/components/site/ContactLink";
import { CONTACT_HREF } from "@/components/site/siteNav";
import { safeHref } from "@/lib/content/adapt";
import { mediaUrl } from "@/lib/content/config";
import { useContent } from "@/lib/content/ContentProvider";
import { useLastSong } from "@/lib/content/music";
import { WORDING } from "@/lib/content/wording";
import type { LogbookPage } from "@/lib/content/types";
import type { LogbookSpread } from "./OnePieceContainers";

type Block<T extends LogbookBlock["type"]> = Extract<LogbookBlock, { type: T }>;

/** How a page is drawn: one page at a time on phones and tablets, two side by side on desktop. */
interface Look {
  pocket: boolean;
  armament: boolean;
  accent: string;
  ink: string;
  muted: string;
  /** A framed box. */
  card: string;
  chip: string;
  /** The dashed rule above a page's foot. */
  rule: string;
}

function lookOf(pocket: boolean, armament: boolean): Look {
  return {
    pocket,
    armament,
    accent: armament ? "text-[#FDE047]" : "text-accent",
    ink: armament ? "text-white" : "text-ink",
    muted: armament ? "text-white/75" : "text-muted",
    card: `${pocket ? "rounded-lg border sm:rounded-xl sm:border-2" : "rounded-xl border-2"} ${
      armament ? "border-[#FBBF24]/35 bg-black/55" : "border-border-subtle bg-surface/85"
    }`,
    chip: `rounded-md border ${pocket ? "px-2 py-0.5" : "px-2.5 py-1"} font-mono text-xs font-bold ${
      armament ? "border-white/20 bg-black/60 text-white" : "border-border-subtle bg-surface-alt text-ink"
    }`,
    rule: armament ? "border-white/20" : "border-border-subtle",
  };
}

/** The role colours are picked for paper; these are the same hues, readable on armament black. */
const ON_BLACK: Record<string, string> = {
  "#dc2626": "#FCA5A5",
  "#15803d": "#4ADE80",
  "#d97706": "#FBBF24",
  "#0284c7": "#38BDF8",
};

const ICONS: Partial<Record<LogbookBlock["type"], LucideIcon>> = {
  timeline: MapPin, tags: Layers, roles: Users, now: Radio, facts: Compass, progress: Compass,
};

const LABEL = "font-mono text-xs font-extrabold uppercase";

function Text({ block, look }: { block: Block<"text">; look: Look }) {
  return (
    <div>
      {block.heading ? (
        <h4 className={`mb-1 font-wanted text-lg font-extrabold tracking-[0.02em] ${look.ink}`}>{block.heading}</h4>
      ) : null}
      <p className={`gear-scalable-copy text-sm leading-relaxed whitespace-pre-line ${look.pocket ? "sm:text-base" : ""} ${look.muted}`}>
        {block.body}
      </p>
    </div>
  );
}

/** Hand-drawn ink landmark icon for each voyage stop on the sketched notebook chart. */
function SketchedLandmark({
  kind,
  armament,
  compact,
}: {
  kind: "harbor" | "lighthouse" | "peaks" | "destination";
  armament: boolean;
  compact: boolean;
}) {
  const ink = armament ? "#FAF5FF" : "#2D1E14";
  const accent = armament ? "#FDE047" : "var(--color-accent, #6D28D9)";
  const size = compact ? "h-10 w-10" : "h-14 w-14";

  if (kind === "harbor") {
    return (
      <svg
        viewBox="0 0 52 52"
        fill="none"
        aria-hidden="true"
        className={`${size} shrink-0 overflow-visible`}
      >
        {/* Rough hand-drawn double-ring island contour */}
        <path
          d="M11 33C9 24 14 14 25 12C35 10 44 18 43 28C42 36 33 41 23 40C15 39 12 37 11 33Z"
          stroke={ink}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="3 2"
          opacity="0.55"
        />
        {/* Sketched island mound */}
        <path
          d="M10 34C15 28 21 26 27 27C33 28 38 30 43 34"
          stroke={ink}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Sketched anchor */}
        <path
          d="M26 15V31M22 19H30M19 27C20 31 23 33 26 33C29 33 32 31 33 27"
          stroke={accent}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="14" r="2.2" stroke={accent} strokeWidth="1.8" />
        {/* Tiny hand-drawn wave ticks */}
        <path
          d="M11 39C14 37.5 17 37.5 20 39C23 40.5 26 40.5 29 39C32 37.5 35 37.5 39 39"
          stroke={ink}
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
    );
  }

  if (kind === "lighthouse") {
    return (
      <svg
        viewBox="0 0 52 52"
        fill="none"
        aria-hidden="true"
        className={`${size} shrink-0 overflow-visible`}
      >
        {/* Sketchy irregular chart circle */}
        <path
          d="M9 28C8 17 17 9 28 10C39 11 45 20 43 31C41 40 31 44 21 42C12 40 9 34 9 28Z"
          stroke={ink}
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeDasharray="4 2.5"
          opacity="0.52"
        />
        {/* Sketched coastal beacon / lighthouse */}
        <path
          d="M22 36L24 19H29L31 36M21 36H32M23 19L26.5 14L30 19M23.5 25H29.5M23 30.5H30"
          stroke={ink}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Radiant sketch rays from beacon */}
        <path
          d="M16 16L20 18M37 16L33 18M26.5 10V12.5M14 22L19 22M39 22L34 22"
          stroke={accent}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Cove shore ticks */}
        <path
          d="M14 39.5C19 38 24 38 28 39.5C32 41 36 40.5 39 39"
          stroke={ink}
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
    );
  }

  if (kind === "peaks") {
    return (
      <svg
        viewBox="0 0 52 52"
        fill="none"
        aria-hidden="true"
        className={`${size} shrink-0 overflow-visible`}
      >
        {/* Sketchy ring */}
        <path
          d="M10 26C11 15 20 10 31 11C41 12 45 22 42 32C39 41 28 44 19 41C11 38 9 32 10 26Z"
          stroke={ink}
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeDasharray="3 2.5"
          opacity="0.52"
        />
        {/* Twin island mountain peaks */}
        <path
          d="M11 35L20 21L27 31L33 23L41 35Z"
          stroke={ink}
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Hatching lines on mountain slope */}
        <path
          d="M18 28L21 33M22 27L24.5 31M33 28L36 33"
          stroke={ink}
          strokeWidth="1.15"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Fluttering summit flag */}
        <path
          d="M20 21V12M20 12.5C23 11.5 26 14 29 12.8L27.5 16.5C25 17.5 22.5 15.8 20 16.6"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Final destination: hand-drawn treasure X & compass star
  return (
    <svg
      viewBox="0 0 52 52"
      fill="none"
      aria-hidden="true"
      className={`${size} shrink-0 overflow-visible`}
    >
      {/* Double hand-drawn destination ring */}
      <path
        d="M8 26C8 15 17 8 27 9C38 10 45 18 44 29C43 39 34 44 23 43C13 42 8 34 8 26Z"
        stroke={accent}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M12 27C11 19 18 12 27 13C36 14 41 21 40 29C39 37 32 40 23 39"
        stroke={ink}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray="2.5 2.5"
        opacity="0.5"
      />
      {/* Bold hand-drawn treasure X */}
      <path
        d="M19 19C23 23.5 28 28.5 33 33M33.5 18.5C28.5 23.5 23.5 28.5 18.5 33.5"
        stroke={accent}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Tiny 4-point compass glint */}
      <path
        d="M42 10V15M39.5 12.5H44.5"
        stroke={ink}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

/** Winding hand-drawn dashed ink trail connecting two different map locations across the page. */
function SketchedRouteLeg({
  fromLeft,
  variant,
  armament,
  compact,
}: {
  fromLeft: boolean;
  variant: number;
  armament: boolean;
  compact: boolean;
}) {
  const ink = armament ? "#FAF5FF" : "#3B2415";
  const accent = armament ? "#FDE047" : "var(--color-accent, #6D28D9)";
  // Alternate sweeping S-curves between left (~10%) and right (~90%) waypoints
  const pathD = fromLeft
    ? variant % 2 === 0
      ? "M 32 3 C 38 42, 118 14, 178 30 C 234 46, 288 12, 326 53"
      : "M 38 3 C 64 40, 134 44, 190 26 C 248 8, 296 22, 324 53"
    : variant % 2 === 0
      ? "M 326 3 C 306 40, 232 44, 176 26 C 120 8, 66 20, 34 53"
      : "M 322 3 C 282 38, 220 14, 166 32 C 110 48, 62 20, 36 53";

  // Subtle graphite under-stroke offset slightly for hand-sketched double-pen feel
  const underD = fromLeft
    ? "M 34 6 C 42 45, 120 18, 180 33 C 236 48, 286 16, 324 54"
    : "M 324 6 C 304 43, 230 47, 174 29 C 118 11, 68 23, 36 54";

  // Small direction chevron near the midpoint of the leg
  const arrowD = fromLeft
    ? "M 176 22 L 185 29.5 L 175 36"
    : "M 182 19 L 173 27 L 182 34.5";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none flex w-full flex-1 items-center select-none ${
        compact ? "my-0.5 min-h-[28px]" : "my-1 min-h-[48px]"
      }`}
    >
      <svg
        viewBox="0 0 360 56"
        preserveAspectRatio="none"
        fill="none"
        className="h-full w-full overflow-visible"
      >
        {/* Faint pencil-sketch guide stroke */}
        <path
          d={underD}
          stroke={ink}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="2 7"
          vectorEffect="non-scaling-stroke"
          opacity="0.22"
        />
        {/* Primary hand-drawn charted voyage line */}
        <path
          d={pathD}
          stroke={accent}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="6 5 2 5"
          vectorEffect="non-scaling-stroke"
          opacity={armament ? "0.85" : "0.72"}
        />
        {/* Tiny directional sketch arrow along the route */}
        <path
          d={arrowD}
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          opacity={armament ? "0.9" : "0.82"}
        />
        {/* Tiny hand-drawn ocean wave doodles beside the trail */}
        {fromLeft ? (
          <path
            d="M 88 43 Q 93 38 98 43 Q 103 48 108 43 M 254 15 Q 259 11 264 15"
            stroke={ink}
            strokeWidth="1.25"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.32"
          />
        ) : (
          <path
            d="M 248 43 Q 253 38 258 43 Q 263 48 268 43 M 92 16 Q 97 12 102 16"
            stroke={ink}
            strokeWidth="1.25"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            opacity="0.32"
          />
        )}
      </svg>
    </div>
  );
}

const LANDMARK_CYCLE: ReadonlyArray<"harbor" | "lighthouse" | "peaks"> = [
  "harbor",
  "lighthouse",
  "peaks",
];

function Timeline({ block, look }: { block: Block<"timeline">; look: Look }) {
  const { pocket, armament } = look;
  const total = block.entries.length;
  return (
    <ol className={`relative flex flex-1 flex-col ${pocket ? "justify-between" : "justify-between pb-1"}`}>
      {block.entries.map((entry, i) => {
        const isLast = i === total - 1;
        const onRight = i % 2 === 1;
        const kind = isLast
          ? "destination"
          : LANDMARK_CYCLE[i % LANDMARK_CYCLE.length];
        // Slight horizontal variation so each stop sits at its own drawn location on the page
        const indentClass = onRight
          ? pocket
            ? "pl-1 pr-0"
            : "pl-2 pr-0.5"
          : pocket
            ? "pl-0 pr-1"
            : i === 2
              ? "pl-2 pr-1"
              : "pl-0 pr-2";

        return (
          <li
            key={i}
            className={`relative flex flex-col ${isLast ? "shrink-0" : "flex-1"}`}
          >
            <div
              className={`flex items-start ${pocket ? "gap-2.5" : "gap-3.5"} ${
                onRight ? "flex-row-reverse" : "flex-row"
              } ${indentClass}`}
            >
              <div className="relative flex shrink-0 flex-col items-center pt-0.5">
                <SketchedLandmark
                  kind={kind}
                  armament={armament}
                  compact={pocket}
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 font-mono text-[9.5px] font-extrabold tracking-widest uppercase ${
                    armament ? "text-[#FDE047]/75" : "text-muted/75"
                  }`}
                >
                  {isLast ? "NOW" : `PT.${i + 1}`}
                </span>
              </div>

              <div className={`min-w-0 flex-1 ${onRight ? "text-right" : "text-left"}`}>
                <div
                  className={`flex flex-wrap items-baseline ${
                    onRight ? "justify-end" : "justify-start"
                  } ${pocket ? "gap-x-1.5 gap-y-0.5" : "gap-x-2 gap-y-0.5"}`}
                >
                  <span className={`font-mono text-xs font-extrabold ${look.accent}`}>
                    {entry.label}
                  </span>
                  <span
                    className={`font-display font-extrabold leading-snug ${
                      pocket ? "text-sm" : "text-[15px]"
                    } ${look.ink}`}
                  >
                    {entry.title}
                  </span>
                </div>
                <p
                  className={`${
                    pocket ? "mt-0.5 text-sm leading-[1.32]" : "mt-1 text-[13px] leading-relaxed"
                  } ${look.muted}`}
                >
                  {entry.body}
                </p>
              </div>
            </div>

            {!isLast ? (
              <SketchedRouteLeg
                fromLeft={!onRight}
                variant={i}
                armament={armament}
                compact={pocket}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Tags({ block, look }: { block: Block<"tags">; look: Look }) {
  const { pocket } = look;
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${pocket ? "gap-1.5 sm:gap-3" : "gap-4"}`}>
      {block.groups.map((group, i) => (
        <div key={i} className={`${look.card} ${pocket ? "px-2.5 py-1.5 sm:p-3.5" : "p-4"}`}>
          <div className={`${LABEL} ${look.armament ? "text-[#FDE047]" : "text-ink"}`}>{group.name}</div>
          <div className={`flex flex-wrap ${pocket ? "mt-1 gap-1 sm:mt-2 sm:gap-1.5" : "mt-2.5 gap-1.5"}`}>
            {group.tags.map((tag) => (
              <span key={tag} className={look.chip}>{tag}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Maps legacy themed labels from published content to clear, informative engineering labels. */
const ROLE_LABEL_MAP: Record<string, string> = {
  "luffy · captain": "Product & Frontend",
  "zoro · swordsman": "AI & Security",
  "nami · navigator": "Backend & Data",
  "franky · shipwright": "Mobile & Web3",
};

const PAGE_COPY_MAP: Record<string, string> = {
  "crew roles & engineering focus": "Engineering Focus & Capabilities",
  "how i contribute on any crew": "How I Contribute to Engineering Teams",
};

function cleanLabel(text: string, table: Record<string, string>): string {
  return table[text.trim().toLowerCase()] ?? text;
}

function Roles({ block, look }: { block: Block<"roles">; look: Look }) {
  const { pocket, armament } = look;
  return (
    <div
      className={
        pocket
          ? `divide-y divide-dashed sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 ${armament ? "divide-white/20" : "divide-border-subtle"}`
          : "grid grid-cols-1 gap-3"
      }
    >
      {block.roles.map((role, i) => {
        const color = armament ? (ON_BLACK[role.accent?.toLowerCase()] ?? "#F59E0B") : role.accent;
        const badge = cleanLabel(role.character, ROLE_LABEL_MAP);
        return (
          <div
            key={i}
            className={
              pocket
                ? `py-1.5 first:pt-0 last:pb-0 sm:rounded-xl sm:border-2 sm:p-3.5 sm:first:pt-3.5 sm:last:pb-3.5 ${
                    armament ? "sm:border-[#FBBF24]/35 sm:bg-black/55" : "sm:border-border-subtle sm:bg-surface/85"
                  }`
                : `${look.card} p-3.5`
            }
          >
            <div className={`flex items-center justify-between gap-2 ${pocket ? "sm:flex-wrap sm:gap-y-0.5" : "flex-wrap"}`}>
              <span className={`font-display text-sm font-extrabold ${pocket ? "leading-snug" : ""} ${look.ink}`}>{role.title}</span>
              {badge ? (
                <span
                  style={{ borderColor: color, color }}
                  className={`shrink-0 rounded-md border py-0.5 font-mono font-extrabold ${
                    pocket ? "px-1.5 text-xs leading-none" : "px-2 text-[11px]"
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </div>
            <p className={`${pocket ? "mt-1 text-sm leading-[1.3]" : "mt-1.5 text-xs leading-relaxed"} ${look.muted}`}>{role.body}</p>
          </div>
        );
      })}
    </div>
  );
}

function SpotifyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <circle cx="12" cy="12" r="12" fill="#1ED760" />
      <g fill="none" stroke="#121212" strokeLinecap="round">
        <path d="M4.7 8.2c4.4-1.4 10.6-1.2 14.6 1.2" strokeWidth="2.2" />
        <path d="M5.7 12c4-1.2 8.7-1 12.4 1.2" strokeWidth="1.9" />
        <path d="M6.5 15.6c3.6-1 7.1-.8 10.1 1" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

function factCard(look: Look) {
  return `${look.card} ${look.pocket ? "px-2 py-1.5 sm:p-3" : "p-3"}`;
}

function FactContent({ label, value, strong, look }: { label: ReactNode; value: string; strong?: boolean; look: Look }) {
  return (
    <>
      <div className={`font-mono font-bold uppercase ${look.pocket ? "text-xs" : "text-[11px]"} ${look.muted}`}>{label}</div>
      <div className={`font-display text-sm font-extrabold ${look.pocket ? "mt-0.5 leading-tight" : "mt-1"} ${strong ? look.accent : look.ink}`}>
        {value}
      </div>
    </>
  );
}

function SongCard({ look }: { look: Look }) {
  const song = useLastSong();
  if (song === null) return null;
  const card = `${factCard(look)} min-w-0 odd:col-span-full`;
  const label = (
    <span className="flex items-center gap-1.5">
      <SpotifyIcon />
      {song?.label ?? "Listening To"}
      {song && <ArrowUpRight aria-hidden="true" className="ml-auto h-3.5 w-3.5 shrink-0" />}
    </span>
  );
  return song ? (
    <a
      href={song.href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${card} wrap-break-word hover:border-[#1ED760] focus-visible:outline-2 focus-visible:outline-offset-2`}
    >
      <FactContent look={look} label={label} value={song.title} />
      <span className="sr-only">Open on Spotify in a new tab</span>
    </a>
  ) : (
    <div className={card}>
      <FactContent look={look} label={label} value="Loading…" />
    </div>
  );
}

function Facts({ facts, look, children }: { facts: { label: string; value: string; strong?: boolean }[]; look: Look; children?: ReactNode }) {
  return (
    <div className={`grid ${look.pocket ? "grid-cols-2 gap-1.5 sm:gap-3" : "grid-cols-1 gap-3 sm:grid-cols-2"}`}>
      {facts.map((fact, i) => (
        <div key={i} className={factCard(look)}>
          <FactContent {...fact} look={look} />
        </div>
      ))}
      {children}
    </div>
  );
}

function Progress({ entries, look }: { entries: Block<"progress">["entries"]; look: Look }) {
  const { pocket } = look;
  return (
    <ul className={pocket ? "space-y-1.5 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0" : "space-y-3"}>
      {entries.map((entry, i) => {
        const percent = Math.min(100, Math.max(0, Number(entry.percent) || 0));
        const amount = (
          <span className={`shrink-0 font-mono font-bold ${pocket ? "text-xs" : "text-[11px]"} ${look.muted}`}>
            {percent}%{entry.target ? ` · ${entry.target}` : ""}
          </span>
        );
        const bar = (
          <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${look.armament ? "bg-[#2A1B47]" : "bg-surface-alt"}`}>
            <div style={{ width: `${percent}%` }} className={`h-full rounded-full ${look.armament ? "bg-[#F59E0B]" : "bg-accent"}`} />
          </div>
        );
        return pocket ? (
          <li key={i} className="space-y-0.5">
            <div className={`text-sm leading-snug font-bold ${look.ink}`}>{entry.title}</div>
            <div className="flex items-center gap-2">{bar}{amount}</div>
          </li>
        ) : (
          <li key={i} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`font-bold ${look.ink}`}>{entry.title}</span>
              {amount}
            </div>
            <div className="flex">{bar}</div>
          </li>
        );
      })}
    </ul>
  );
}

/** The goal being built, then the ones waiting behind it. */
function Now({ block, look }: { block: Block<"now">; look: Look }) {
  const { pocket, armament } = look;
  const { goals } = useContent();
  const building = goals.find((goal) => goal.id === block.goalId && !goal.claimed);
  const next = goals.filter((goal) => goal !== building && !goal.claimed).slice(0, 4);
  return (
    <div className={`flex flex-1 flex-col ${next.length ? "justify-between" : ""} ${pocket ? "gap-2.5 sm:gap-4" : "gap-6"}`}>
      <Facts
        look={look}
        facts={[
          { label: "Currently Building", value: building?.title ?? "" },
          { label: "Home Port", value: block.location ?? "" },
          { label: "Availability", value: block.availability ?? "", strong: true },
        ].filter((fact) => fact.value)}
      >
        {block.showMusic === true && <SongCard look={look} />}
      </Facts>
      {next.length > 0 && (
        <div
          className={`border-dashed ${pocket ? "border-t-2 pt-2.5 sm:rounded-xl sm:border-2 sm:p-3.5" : "rounded-xl border-2 p-4"} ${
            armament
              ? `border-[#FBBF24]/40 ${pocket ? "sm:bg-black/50" : "bg-black/50"}`
              : `border-border-subtle ${pocket ? "sm:bg-surface/70" : "bg-surface/70"}`
          }`}
        >
          <div className={`flex items-center gap-2 ${LABEL} ${look.accent} ${pocket ? "mb-1.5 sm:mb-2.5" : "mb-3"}`}>
            <Compass className="h-3.5 w-3.5 shrink-0" />
            Next Up on Deck
          </div>
          <ul className="grid gap-1.5">
            {next.map((goal) => (
              <li key={goal.id} className="flex items-baseline justify-between gap-3 text-xs">
                <span className={`font-bold ${look.ink}`}>{goal.title}</span>
                <span className={`shrink-0 ${look.muted}`}>{goal.category}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Photos({ block, look }: { block: Block<"photos">; look: Look }) {
  return (
    <div className={`grid gap-2.5 ${block.pictures.length > 1 ? "grid-cols-2" : ""}`}>
      {block.pictures.map((picture) => (
        <figure key={picture.path}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl(picture.path)}
            alt={picture.caption}
            width={picture.width}
            height={picture.height}
            loading="lazy"
            decoding="async"
            className={`aspect-[4/3] w-full object-cover ${look.card}`}
          />
          {picture.caption ? <figcaption className={`mt-1 text-xs leading-snug ${look.muted}`}>{picture.caption}</figcaption> : null}
        </figure>
      ))}
    </div>
  );
}

function Button({ block }: { block: Block<"button"> }) {
  const href = safeHref(block.href);
  if (!href || !block.label) return null;
  const look =
    "rubber-pill inline-flex min-h-11 items-center gap-2 self-start rounded-xl border-2 border-[#8a5a34] bg-[#4b2b17] px-4 py-2 font-mono text-xs font-extrabold text-[#fbf0d9] shadow-[0_8px_12px_-6px_rgba(24,12,4,0.7)] hover:bg-[#5f3820] lg:min-h-0";
  if (href === CONTACT_HREF) {
    return (
      <ContactLink className={look}>
        <FileText className="h-3.5 w-3.5" />
        {block.label}
      </ContactLink>
    );
  }
  const away = /^https?:/i.test(href);
  return (
    <a href={href} className={look} {...(away ? { target: "_blank", rel: "noreferrer" } : {})}>
      {block.label}
      <ArrowUpRight className="h-3.5 w-3.5" />
    </a>
  );
}

function BlockView({ block, look }: { block: LogbookBlock; look: Look }) {
  switch (block.type) {
    case "text": return <Text block={block} look={look} />;
    case "timeline": return <Timeline block={block} look={look} />;
    case "tags": return <Tags block={block} look={look} />;
    case "roles": return <Roles block={block} look={look} />;
    case "facts": return <Facts facts={block.facts} look={look} />;
    case "progress": return <Progress entries={block.entries} look={look} />;
    case "photos": return <Photos block={block} look={look} />;
    case "now": return <Now block={block} look={look} />;
    case "button": return <Button block={block} />;
    case "quote":
      return (
        <blockquote className={`border-l-4 pl-3 ${look.armament ? "border-[#FBBF24]" : "border-accent"}`}>
          <p className={`font-display text-base leading-snug font-extrabold ${look.ink}`}>{block.text}</p>
          {block.author ? <footer className={`mt-1 font-mono text-xs font-bold ${look.muted}`}>{block.author}</footer> : null}
        </blockquote>
      );
  }
}

/** A page's last button, and any facts after it, sit at the foot of the page. */
function splitFoot(blocks: LogbookBlock[]): [LogbookBlock[], LogbookBlock[]] {
  let at = blocks.length;
  while (at > 0 && (blocks[at - 1].type === "button" || blocks[at - 1].type === "facts")) at--;
  while (at < blocks.length && blocks[at].type !== "button") at++;
  return [blocks.slice(0, at), blocks.slice(at)];
}

function PageBody({ page, look }: { page: LogbookPage; look: Look }) {
  const { pocket } = look;
  const [body, foot] = splitFoot(page.blocks);
  const Icon = ICONS[page.blocks.find((block) => ICONS[block.type])?.type ?? "text"] ?? BookOpen;
  // A small page saves room by using its title as the small heading, unless it opens with writing
  const compact = pocket && page.blocks[0]?.type !== "text";
  const eyebrow = compact ? "" : cleanLabel(page.eyebrow, PAGE_COPY_MAP);
  const pageTitle = cleanLabel(page.title, PAGE_COPY_MAP);
  const heading = `flex items-center gap-2 ${LABEL} tracking-wider ${look.accent}`;
  return (
    <div className={`flex h-full flex-1 flex-col justify-between ${pocket ? "gap-4" : "gap-6"}`}>
      <div className={`flex flex-1 flex-col ${pocket ? "gap-2 sm:gap-3" : "gap-5"}`}>
        <div>
          {compact ? (
            <h3 className={heading}>
              <Icon className="h-4 w-4 shrink-0" />
              {pageTitle}
            </h3>
          ) : (
            <>
              {eyebrow ? (
                <div className={heading}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {eyebrow}
                </div>
              ) : null}
              <h3
                className={`font-wanted font-extrabold tracking-[0.02em] ${eyebrow ? (pocket ? "mt-1.5" : "mt-2") : ""} ${
                  pocket ? "text-lg leading-snug sm:text-2xl" : "text-2xl leading-tight"
                } ${look.ink}`}
              >
                {pageTitle}
              </h3>
            </>
          )}
        </div>
        {body.map((block, i) => (
          <BlockView key={i} block={block} look={look} />
        ))}
      </div>
      {foot.length ? (
        <div className={`flex flex-col items-start gap-2.5 border-t-2 border-dashed pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 ${look.rule}`}>
          {foot.flatMap((block, i) =>
            block.type === "facts"
              ? block.facts.map((fact, n) => (
                  <span key={`${i}-${n}`} className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold ${look.muted}`}>
                    <MapPin aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${look.accent}`} />
                    <span className="sr-only">{fact.label}: </span>
                    {fact.value}
                  </span>
                ))
              : [<BlockView key={i} block={block} look={look} />]
          )}
        </div>
      ) : null}
    </div>
  );
}

/** The page facing the last one when the count is odd. */
function OpenPage({ look }: { look: Look }) {
  return (
    <div className="grid h-full flex-1 place-items-center">
      <div className="grid justify-items-center gap-3 text-center opacity-70">
        <Compass aria-hidden="true" strokeWidth={1.25} className={`h-20 w-20 ${look.accent}`} />
        <p className={`font-wanted text-2xl font-extrabold tracking-[0.02em] ${look.ink}`}>To be continued</p>
      </div>
    </div>
  );
}

/** Stands in until the Now page is published, so the logbook never loses it. */
const PLAIN_NOW: LogbookPage = {
  id: "now",
  tab: "Now",
  eyebrow: "",
  title: "Live Ship Vitals",
  blocks: [{ type: "now", goalId: null, showMusic: false, location: "Manila · UTC+8", availability: WORDING.details.availability }],
};

/** Always the last page: the city Rey builds from. A drawing, so nothing is looked up or tracked. */
const HOME_WATERS: LogbookPage = { id: "home-waters", tab: "Map", eyebrow: "", title: "Home Waters", blocks: [] };

function HomeWaters({ look }: { look: Look }) {
  return (
    <div className={`flex h-full flex-1 flex-col ${look.pocket ? "gap-2 sm:gap-3" : "gap-3"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className={`font-wanted font-extrabold tracking-[0.02em] ${look.pocket ? "text-lg leading-snug sm:text-2xl" : "text-2xl leading-tight"} ${look.ink}`}>
          {HOME_WATERS.title}
        </h3>
        <p className={`text-sm font-semibold ${look.muted}`}>Quezon City, Philippines</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/quezon-city-chart.webp"
        alt="Pirate chart of Quezon City drawn as an island, with its real main roads. A dashed red ring surrounds Quezon Memorial Circle and City Hall, with UP Diliman to the east, EDSA to the west and Commonwealth Avenue running northeast."
        width={1196}
        height={1315}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`mx-auto aspect-[1196/1315] w-full rounded-lg border-2 object-cover ${look.pocket ? "sm:max-w-[560px]" : ""} ${
          look.armament ? "border-[#FBBF24]/60 brightness-[0.62] contrast-125 grayscale" : "border-[#4a2c18]"
        }`}
      />
      <p className={`text-xs ${look.muted}`}>
        Streets from{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, "0");

/** The published pages in order: one per sheet on phones and tablets, side by side in pairs on desktop. */
export function logbookSpreads(published: LogbookPage[], pocket: boolean, armament: boolean): LogbookSpread[] {
  const hasNow = published.some((page) => page.blocks.some((block) => block.type === "now"));
  const pages = [...published, ...(hasNow ? [] : [PLAIN_NOW]), HOME_WATERS];
  const look = lookOf(pocket, armament);
  const draw = (page: LogbookPage): ReactNode =>
    page === HOME_WATERS ? <HomeWaters look={look} /> : <PageBody page={page} look={look} />;
  if (pocket) return pages.map((page) => ({ id: page.id, tabLabel: page.tab, leftPage: draw(page) }));
  const spreads: LogbookSpread[] = [];
  for (let i = 0; i < pages.length; i += 2) {
    const [left, right] = [pages[i], pages[i + 1]];
    spreads.push({
      id: left.id,
      tabLabel: right ? `${two(i + 1)}–${two(i + 2)} · ${left.tab} & ${right.tab}` : `${two(i + 1)} · ${left.tab}`,
      leftPage: draw(left),
      rightPage: right ? draw(right) : <OpenPage look={look} />,
    });
  }
  return spreads;
}
