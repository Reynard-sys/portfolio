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
        <h4 className={`mb-1 font-display text-base font-extrabold ${look.ink}`}>{block.heading}</h4>
      ) : null}
      <p className={`gear-scalable-copy text-sm leading-relaxed whitespace-pre-line ${look.pocket ? "sm:text-base" : ""} ${look.muted}`}>
        {block.body}
      </p>
    </div>
  );
}

function Timeline({ block, look }: { block: Block<"timeline">; look: Look }) {
  const { pocket, armament } = look;
  const pin = armament ? "border-[#FBBF24] bg-black text-[#FDE047]" : "border-border-ink bg-surface text-accent";
  return (
    <ol
      className={`border-l-2 border-dashed ${armament ? "border-[#FBBF24]/55" : "border-accent/45"} ${
        pocket ? "space-y-2 pl-5 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0 sm:border-l-0 sm:pl-0" : "ml-2.5 space-y-5 pl-6"
      }`}
    >
      {block.entries.map((entry, i) => (
        <li
          key={i}
          className={`relative ${
            pocket
              ? `sm:rounded-xl sm:border-2 sm:p-3.5 ${
                  armament ? "sm:border-[#FBBF24]/35 sm:bg-black/55" : "sm:border-border-subtle sm:bg-surface/85"
                }`
              : ""
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0.5 grid place-items-center rounded-full border-2 shadow-sm ${pin} ${
              pocket ? "-left-[29px] h-4 w-4 sm:hidden" : "-left-[35px] h-5 w-5"
            }`}
          >
            <MapPin className={pocket ? "h-2.5 w-2.5" : "h-3 w-3"} />
          </span>
          <div className={`flex flex-wrap items-baseline ${pocket ? "gap-x-1.5 gap-y-0.5" : "gap-2"}`}>
            <span className={`font-mono text-xs font-extrabold ${look.accent}`}>{entry.label}</span>
            <span className={`font-display text-sm font-extrabold ${pocket ? "leading-snug" : ""} ${look.ink}`}>{entry.title}</span>
          </div>
          <p className={`${pocket ? "mt-0.5 text-sm leading-[1.3]" : "mt-1 text-xs leading-relaxed"} ${look.muted}`}>{entry.body}</p>
        </li>
      ))}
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
        const [who, ...post] = role.character.split(" · ");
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
              {who ? (
                <span
                  style={{ borderColor: color, color }}
                  className={`shrink-0 rounded-md border py-0.5 font-mono font-extrabold ${
                    pocket ? "px-1.5 text-xs leading-none" : "px-2 text-[11px]"
                  }`}
                >
                  {who}
                  {post.length ? <span className={pocket ? "max-sm:sr-only" : ""}> · {post.join(" · ")}</span> : null}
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
    "rubber-pill inline-flex min-h-11 items-center gap-2 self-start rounded-xl border-2 border-border-ink bg-accent px-4 py-2 font-mono text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)] lg:min-h-0";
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
  const eyebrow = compact ? "" : page.eyebrow;
  const heading = `flex items-center gap-2 ${LABEL} tracking-wider ${look.accent}`;
  return (
    <div className={`flex h-full flex-1 flex-col justify-between ${pocket ? "gap-4" : "gap-6"}`}>
      <div className={`flex flex-1 flex-col ${pocket ? "gap-2 sm:gap-3" : "gap-5"}`}>
        <div>
          {compact ? (
            <h3 className={heading}>
              <Icon className="h-4 w-4 shrink-0" />
              {page.title}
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
                className={`font-display font-extrabold ${eyebrow ? (pocket ? "mt-1.5" : "mt-2") : ""} ${
                  pocket ? "text-lg leading-snug sm:text-2xl" : "text-2xl"
                } ${look.ink}`}
              >
                {page.title}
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
        <p className={`font-display text-xl font-extrabold ${look.ink}`}>To be continued</p>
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

const two = (n: number) => String(n).padStart(2, "0");

/** The published pages in order: one per sheet on phones and tablets, side by side in pairs on desktop. */
export function logbookSpreads(published: LogbookPage[], pocket: boolean, armament: boolean): LogbookSpread[] {
  const pages = published.some((page) => page.blocks.some((block) => block.type === "now"))
    ? published
    : [...published, PLAIN_NOW];
  const look = lookOf(pocket, armament);
  const draw = (page: LogbookPage): ReactNode => <PageBody page={page} look={look} />;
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
