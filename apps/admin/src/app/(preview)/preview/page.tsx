"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { StillTheme } from "@/components/ThemeProvider";
import festival from "@/components/portfolio/GoalFestival.module.css";
import { GoalLantern } from "@/components/portfolio/GoalLantern";
import { RaiseBountyModal } from "@/components/portfolio/GoalTipDialog";
import { GoingMerryNakamaSection } from "@/components/portfolio/GoingMerryNakamaSection";
import { HeroNewsEdition } from "@/components/portfolio/HeroNewsEdition";
import { DispatchDeskContactSection, EventSlab, LogbookExperienceSection, ProjectPosterItem } from "@/components/portfolio/RedesignedSections";
import styles from "@/components/portfolio/SeaChart.module.css";
import { SeaChartDialog } from "@/components/portfolio/SeaChartDialog";
import { SeaChartPort } from "@/components/portfolio/SeaChartPort";
import { V4DetailModals } from "@/components/portfolio/V4DetailModals";
import { voyagePorts } from "@/components/portfolio/voyagePorts";
import { Warrant } from "@/components/portfolio/Warrant";
import { WarrantReader } from "@/components/portfolio/WarrantReader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { StillSite } from "@/components/site/SiteShell";
import { toSiteContent } from "@/lib/content/adapt";
import { ContentProvider, useContent } from "@/lib/content/ContentProvider";
import type { SiteContent } from "@/lib/content/types";
import { bold, useShown, useWording, type WordingKey } from "@/lib/content/wording";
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

function Hero({ isDark }: { isDark: boolean }) {
  const hero = useWording("hero");
  const details = useWording("details");
  const shown = useShown();
  return (
    <HeroNewsEdition
      name={hero.name}
      intro={hero.intro}
      place={details.place}
      githubUrl={details.github}
      linkedinUrl={details.linkedin}
      showProjects={shown("gl-projects")}
      isDark={isDark}
      gearMode={0}
      armamentOn={false}
      observationOn={false}
    />
  );
}

function Title({ part }: { part: Exclude<WordingKey, "hero" | "contact" | "details"> }) {
  const words = useWording(part) as { heading: string; intro?: string; hidden: string };
  const { certificates } = useContent();
  return (
    <main className="grid min-h-dvh items-center bg-canvas p-5">
      <div className={`mx-auto w-full max-w-[1360px] ${words.hidden ? "opacity-45" : ""}`}>
        <div
          data-dominion=""
          className="op-desk-note rubber-card gear-reactive-frame power-frame flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7"
        >
          <h2 className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
            {words.heading}
          </h2>
          {words.intro && (
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              {bold(words.intro.replaceAll("{count}", String(certificates.length)))}
            </p>
          )}
        </div>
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
    if (key === "hero") return <Hero isDark={isDark} />;
    if (key === "contact") return <DispatchDeskContactSection sectionId="gl-contact" isDark={isDark} drumsOn={false} />;
    if (key === "details") {
      return (
        <>
          <DispatchDeskContactSection sectionId="gl-contact" isDark={isDark} drumsOn={false} />
          <SiteFooter />
        </>
      );
    }
    return <Title part={key} />;
  }
  if (kind === "logbook_page") return <LogbookExperienceSection sectionId="gl-experience" isDark={isDark} gearMode={0} soundOn={false} />;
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
  if (kind === "goal") {
    const goal = content.goals[0];
    if (!goal) return null;
    return (
      <>
        <section className={`${festival.festival} relative isolate flex min-h-dvh flex-col justify-between overflow-clip`}>
          <div aria-hidden="true" className={festival.scene}>
            <div className={festival.view} />
          </div>
          <div className="relative z-10 flex flex-1 items-center justify-center overflow-x-visible overflow-y-clip px-4 pt-4 pb-20">
            <div className="w-full max-w-[372px]">
              <GoalLantern
                armamentOn={false}
                observationOn={false}
                plan={goal}
                totalBountyM={goal.bountyM}
                tipsCount={0}
                latestTip={undefined}
                isPinned={false}
                isJustRaised={false}
                moored
                onOpenRaiseModal={open}
                onPinTarget={nothing}
              />
            </div>
          </div>
          <div aria-hidden="true" className={festival.pier} />
        </section>
        {modal && <RaiseBountyModal plan={goal} currentBountyM={goal.bountyM} tips={[]} onClose={shut} onSubmitTip={async () => {}} />}
      </>
    );
  }
  const project = kind === "project" ? content.projects[0] : undefined;
  const hackathon = kind === "hackathon" ? content.hackathons[0] : undefined;
  const cert = content.certificates[0];
  return (
    <>
      <main className="grid min-h-dvh items-center px-4 py-10">
        <div className="mx-auto w-full max-w-[420px]">
          {project && <ProjectPosterItem {...CALM} project={project} index={0} featured={project.isEmperorTier} isDark={isDark} onSelectProject={open} />}
          {hackathon && <EventSlab {...CALM} ev={hackathon} build={content.projects.find((p) => p.id === hackathon.projectId)} idx={0} isDark={isDark} onSelectEvent={open} onSelectProject={nothing} />}
          {kind === "certificate" && cert && <div className="mx-auto h-60 w-full max-w-[300px]"><Warrant cert={cert} armamentOn={false} observationOn={false} onPick={open} /></div>}
        </div>
      </main>
      {modal && (project || hackathon) && <V4DetailModals selectedProject={project ?? null} selectedEvent={hackathon ?? null} onCloseProject={shut} onCloseEvent={shut} />}
      {modal && kind === "certificate" && cert && <WarrantReader certs={[cert]} index={0} sheetAt={nowhere} onIndex={nothing} onClosed={shut} />}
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
    const title = content?.logbook[0]?.title;
    const measure = () => {
      // Measure only the edited page's sizer, never the always-added map page
      const sizers = [...document.querySelectorAll<HTMLElement>("[inert] .op-logbook-page")];
      const pages = (sizers.length ? sizers : [...document.querySelectorAll<HTMLElement>(".op-logbook-page")])
        .filter((page) => !page.querySelector('img[src*="quezon-city-chart"]'));
      const edited = (title ? pages.find((page) => page.querySelector("h3")?.textContent?.trim() === title) : undefined) ?? pages[0];
      const over = edited ? edited.clientHeight > 640 : false;
      window.parent.postMessage({ type: "portfolio-preview-fit", over } satisfies PreviewFit, location.origin);
    };
    const wait = setTimeout(measure, 700);
    window.addEventListener("resize", measure);
    return () => { clearTimeout(wait); window.removeEventListener("resize", measure); };
  }, [state, content]);
  if (!state || !content) return null;
  return (
    <ContentProvider content={content}>
      <StillTheme theme={state.theme}>
        <StillSite isDark={state.theme === "blackbeard"}>
          <Drawn state={state} />
        </StillSite>
      </StillTheme>
    </ContentProvider>
  );
}
