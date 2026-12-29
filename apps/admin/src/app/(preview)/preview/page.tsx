"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GoingMerryNakamaSection } from "@/components/portfolio/GoingMerryNakamaSection";
import { DispatchDeskContactSection, EventSlab, LogbookExperienceSection, ProjectPosterItem } from "@/components/portfolio/RedesignedSections";
import { GoalLantern } from "@/components/portfolio/GoalLantern";
import { RaiseBountyModal } from "@/components/portfolio/GoalTipDialog";
import { ElasticHeroWords } from "@/components/portfolio/RubberScroll";
import styles from "@/components/portfolio/SeaChart.module.css";
import { SeaChartDialog } from "@/components/portfolio/SeaChartDialog";
import { SeaChartPort } from "@/components/portfolio/SeaChartPort";
import { V4DetailModals } from "@/components/portfolio/V4DetailModals";
import { voyagePorts } from "@/components/portfolio/voyagePorts";
import { Warrant } from "@/components/portfolio/Warrant";
import { WarrantReader } from "@/components/portfolio/WarrantReader";
import { StillSite } from "@/components/site/SiteShell";
import { toSiteContent } from "@/lib/content/adapt";
import { ContentProvider, useContent } from "@/lib/content/ContentProvider";
import type { SiteContent } from "@/lib/content/types";
import { bold, useWording, type WordingKey } from "@/lib/content/wording";
import { PARTS, text, type Place } from "~/lib/forms";
import { PREVIEW_READY, isPreviewState, type PreviewFit, type PreviewMove, type PreviewState } from "~/lib/preview";

const nothing = () => {};
const nowhere = () => null;
const CALM = { armamentOn: false, observationOn: false, obsBurstKey: 0 };

/** Runs the draft through the same step as the live site, so what shows here is what visitors get. */
function contentOf({ kind, rows, held }: PreviewState): SiteContent {
  const [draft, ...rest] = rows;
  const data: Record<string, unknown> = { ...draft.data };
  if (kind === "nakama") {
    data.name = text(data.name).trim() || "New friend";
    if (!/^https?:\/\/\S+$/i.test(text(data.siteUrl).trim())) data.siteUrl = "https://their-site.com";
  } else data.title = text(data.title).trim() || "Untitled";
  if (kind === "event") {
    const start = Date.parse(text(data.startsAt)) || Date.now() + 86_400_000;
    const end = Date.parse(text(data.endsAt));
    data.startsAt = new Date(start).toISOString();
    data.endsAt = new Date(end > start ? end : start + 7_200_000).toISOString();
    // Shown as if attended, even before Rey has answered
    data.attendance = "attended";
  }
  let json = JSON.stringify(toSiteContent([{ ...draft, data }, ...rest]));
  for (const [far, near] of Object.entries(held)) json = json.replaceAll(far, near);
  return JSON.parse(json) as SiteContent;
}

function Hero() {
  const hero = useWording("hero");
  const words = useMemo(() => hero.headline.toUpperCase().split(/\s+/).filter(Boolean), [hero.headline]);
  const highlight = useMemo(() => hero.highlight.toUpperCase().split(/[\s,]+/).filter(Boolean), [hero.highlight]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-3xl content-center bg-canvas p-6">
      <ElasticHeroWords key={hero.headline} words={words} highlightWords={highlight} onHighlightPop={nothing}
        highlightClassName="-rotate-1 rounded-xl border-[3px] border-border-ink bg-surface-alt px-3 text-accent shadow-[6px_6px_0_var(--color-shadow-cel)]"
        className="flex flex-wrap gap-x-3.5 gap-y-2 font-display text-[clamp(32px,10.2vw,40px)] leading-[0.98] font-extrabold tracking-[-0.04em] text-ink uppercase sm:text-[54px]" />
      <p className="mt-5 max-w-[50ch] text-base leading-relaxed font-medium text-muted sm:text-lg">I&apos;m <strong className="text-ink">{hero.name}</strong>, {hero.intro}</p>
    </main>
  );
}

function Title({ part }: { part: Exclude<WordingKey, "hero" | "contact" | "details"> }) {
  const words = useWording(part) as { heading: string; intro?: string; hidden: string };
  const { certificates } = useContent();
  return (
    <main className="grid min-h-dvh items-center bg-canvas p-5">
      <div className={`mx-auto w-full max-w-3xl rounded-2xl border-[3px] border-border-ink bg-surface p-5 shadow-[6px_6px_0_var(--color-shadow-cel)] sm:px-7 ${words.hidden ? "opacity-45" : ""}`}>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink lg:text-4xl">{words.heading}</h2>
        {words.intro && <p className="mt-3 text-sm text-muted sm:text-base">{bold(words.intro.replaceAll("{count}", String(certificates.length)))}</p>}
        {words.hidden && <p className="mt-4 font-bold text-ink">Hidden from visitors</p>}
      </div>
    </main>
  );
}

function Drawn({ state }: { state: PreviewState }) {
  const content = useContent();
  const { kind, id, place } = state;
  const isDark = state.theme === "blackbeard";
  const modal = place === "modal";
  const move = (to: Place) => window.parent.postMessage({ type: "portfolio-preview-move", place: to } satisfies PreviewMove, location.origin);
  const open = useCallback(() => move("modal"), []);
  const shut = useCallback(() => move("site"), []);
  const [now] = useState(() => Date.now());

  if (kind === "section") {
    const key = PARTS[id]?.key ?? "hero";
    if (key !== "hero" && key !== "contact" && key !== "details") return <Title part={key} />;
    return PARTS[id]?.key === "hero" ? <Hero /> : <DispatchDeskContactSection sectionId="gl-contact" isDark={isDark} drumsOn={false} />;
  }
  if (kind === "logbook_page") return <LogbookExperienceSection sectionId="gl-experience" isDark={isDark} gearMode={2} soundOn={false} />;
  if (kind === "nakama") return <GoingMerryNakamaSection isDark={isDark} />;
  if (kind === "event") {
    const [port] = voyagePorts(content.events, now, true).ports;
    if (!port) return null;
    return (
      <>
        <div className={styles.section} style={{ height: "auto", minHeight: "100dvh", border: 0, background: isDark ? "#0b2947" : "#2c93b8" }}>
          <ol className="mx-auto w-full max-w-lg px-4 py-10">
            <SeaChartPort port={port} past={port.endsAt !== undefined && port.endsAt <= now} today={now} isDark={isDark} armamentOn={false} observationOn={false} onSail={nothing} onOpen={open} />
          </ol>
        </div>
        {modal && <SeaChartDialog port={port} today={now} isDark={isDark} docked onClose={shut} onSail={nothing} />}
      </>
    );
  }
  const project = kind === "project" ? content.projects[0] : undefined;
  const hackathon = kind === "hackathon" ? content.hackathons[0] : undefined;
  const cert = content.certificates[0];
  const goal = content.goals[0];
  return (
    <>
      <main className="grid min-h-dvh items-center px-4 py-10">
        <div className="mx-auto w-full max-w-[420px]">
          {project && <ProjectPosterItem {...CALM} project={project} index={0} featured={project.isEmperorTier} isDark={isDark} onSelectProject={open} />}
          {hackathon && <EventSlab {...CALM} ev={hackathon} build={content.projects.find((p) => p.id === hackathon.projectId)} idx={0} isDark={isDark} onSelectEvent={open} onSelectProject={nothing} />}
          {kind === "certificate" && cert && <div className="mx-auto h-60 w-full max-w-[300px]"><Warrant cert={cert} armamentOn={false} observationOn={false} onPick={open} /></div>}
          {kind === "goal" && goal && <GoalLantern armamentOn={false} observationOn={false} plan={goal} totalBountyM={goal.bountyM} tipsCount={0} latestTip={undefined} isPinned={false} isJustRaised={false} moored onOpenRaiseModal={open} onPinTarget={nothing} />}
        </div>
      </main>
      {modal && (project || hackathon) && <V4DetailModals selectedProject={project ?? null} selectedEvent={hackathon ?? null} onCloseProject={shut} onCloseEvent={shut} />}
      {modal && kind === "certificate" && cert && <WarrantReader certs={[cert]} index={0} sheetAt={nowhere} onIndex={nothing} onClosed={shut} />}
      {modal && kind === "goal" && goal && <RaiseBountyModal plan={goal} currentBountyM={goal.bountyM} tips={[]} onClose={shut} onSubmitTip={async () => {}} />}
    </>
  );
}

/** Draws a draft with the portfolio's real cards and modals. Lives in a frame inside the editor. */
export default function Preview() {
  const [state, setState] = useState<PreviewState | null>(null);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || !isPreviewState(event.data)) return;
      document.documentElement.dataset.theme = event.data.theme;
      document.documentElement.style.colorScheme = event.data.theme === "blackbeard" ? "dark" : "light";
      setState(event.data);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage(PREVIEW_READY, location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const content = useMemo(() => (state ? contentOf(state) : null), [state]);
  useEffect(() => {
    if (state?.kind !== "logbook_page") return;
    const measure = () => {
      // The book grows with its longest page, so a long one no longer fits on a screen
      const over = [...document.querySelectorAll<HTMLElement>(".op-logbook-page")].some((page) => page.clientHeight > 640);
      window.parent.postMessage({ type: "portfolio-preview-fit", over } satisfies PreviewFit, location.origin);
    };
    const wait = setTimeout(measure, 700);
    window.addEventListener("resize", measure);
    return () => { clearTimeout(wait); window.removeEventListener("resize", measure); };
  }, [state]);
  if (!state || !content) return null;
  return <ContentProvider content={content}><StillSite><Drawn state={state} /></StillSite></ContentProvider>;
}
