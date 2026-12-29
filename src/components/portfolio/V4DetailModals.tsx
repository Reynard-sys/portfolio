"use client";

import { memo, useRef } from "react";
import { ExternalLink, Github, X } from "lucide-react";
import type { PortfolioEvent, PortfolioProject } from "./portfolioData";
import { EventStone } from "./EventStone";
import { PictureStrip } from "./PictureStrip";
import { socialLinks } from "./socialLinks";
import { useModal } from "./useModal";

/** Problem, action and result, leaving out whatever was not written. */
function analysis({ analysis: parts, architecture: text = "" }: PortfolioProject): [string, string][] {
  if (parts) {
    return ([["Problem", parts.problem], ["Action", parts.action], ["Result", parts.result]] as [string, string][]).filter(([, body]) => body);
  }
  const [, problem, action, result] = text.match(/^\w+: (.*) Action: (.*) Result: (.*)$/) ?? [];
  return problem ? [["Problem", problem], ["Action", action], ["Result", result]] : [["Problem", text]];
}

export const V4DetailModals = memo(function V4DetailModals({
  selectedProject,
  selectedEvent,
  onCloseProject,
  onCloseEvent,
  from,
  armamentOn,
  observationOn,
}: {
  selectedProject: PortfolioProject | null;
  selectedEvent: PortfolioEvent | null;
  onCloseProject: () => void;
  onCloseEvent: () => void;
  /** The poster on the board, which this one is while it is open. */
  from?: Element | null;
  armamentOn?: boolean;
  observationOn?: boolean;
}) {
  const posterRef = useRef<HTMLDivElement>(null);
  const { dialogRef, close, dialogProps } = useModal(selectedProject ? onCloseProject : onCloseEvent, {
    paper: posterRef,
    from,
    swing: "rotate(0.9deg)",
    // No poster in sight: this one drops from its pin and swings still
    otherwise: [
      { transformOrigin: "50% 0", transform: "translateY(-90px) rotate(-5deg)", opacity: 0 },
      { offset: 0.35, transformOrigin: "50% 0", transform: "rotate(2.4deg)", opacity: 1 },
      { offset: 0.68, transformOrigin: "50% 0", transform: "rotate(-1.1deg)" },
      { transformOrigin: "50% 0", transform: "none" },
    ],
    duration: from ? 480 : 720,
  });
  const parts = selectedProject ? analysis(selectedProject) : [];
  const socials = socialLinks(selectedProject?.socials);

  return (
    <dialog
      ref={dialogRef}
      aria-label={selectedProject?.title}
      aria-labelledby={selectedProject ? undefined : "event-stone-title"}
      {...dialogProps}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-center-safe justify-center overflow-y-auto overscroll-contain bg-transparent px-4 py-7 text-ink op-detail-dialog open:flex backdrop:bg-[var(--color-scrim)]"
    >
      {/* Project Case Study Modal — uses the same expandable 9-slice Wanted Poster parchment base */}
      {selectedProject && (
        <div
          ref={posterRef}
          data-dominion="detail"
          style={{ "--wanted-slice": "28px" } as React.CSSProperties}
          className="op-wanted-parchment relative z-10 w-full max-w-[660px] rounded-[4px] p-5 text-[#1a1006] shadow-[14px_18px_36px_rgba(12,6,2,0.58)] sm:p-8"
        >
          <div className="relative z-10 border border-[#4b3317]/40 bg-[#fdf5e2]/25 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold">
                  <span className="text-[#8a2413]">
                    {selectedProject.bounty} · {selectedProject.arcTag}
                  </span>
                  <span className="rounded-md border border-[#4b3317]/40 bg-[#fff9ec]/75 px-2 py-0.5 text-[10px] uppercase text-[#1a1006]">
                    {[selectedProject.ownership, selectedProject.category].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <h3 className="mt-1.5 font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-[#1a1006] sm:text-3xl">
                  {selectedProject.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close project modal"
                className="rubber-pill grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-[#3d2b15] bg-[#fff8e7]/85 text-[#1a1006] hover:bg-[#fff8e7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-4 h-[1.5px] w-full bg-[#7a5d34]/40" aria-hidden="true" />

            <h4 className="font-wanted text-lg font-normal tracking-[0.02em] text-[#2c1c0b]">Description</h4>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#3c2914]">{selectedProject.detail || selectedProject.summary}</p>
            {parts.length > 0 && (
              <h4 className="mt-5 font-wanted text-lg font-normal tracking-[0.02em] text-[#2c1c0b]">Problem Analysis</h4>
            )}
            <dl className="mt-2 grid gap-3 text-[15px] leading-relaxed text-[#3c2914]">
              {parts.map(([part, text]) => (
                <div key={part} className="rounded-md border border-[#4b3317]/20 bg-[#fff9ec]/45 px-3.5 py-2.5">
                  <dt className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#2c1c0b]">{part}</dt>
                  <dd className="mt-1">{text}</dd>
                </div>
              ))}
            </dl>

            <PictureStrip key={selectedProject.id} pictures={selectedProject.pictures ?? []} title={selectedProject.title} />

            {(selectedProject.repoUrl || selectedProject.liveUrl || socials.length > 0) && (
              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-dashed border-[#4b3317]/35 pt-4">
                {selectedProject.repoUrl && (
                  <a
                    href={selectedProject.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rubber-pill inline-flex items-center gap-2 rounded-lg border-2 border-[#3d2b15] bg-[#fff8e7]/85 px-3.5 py-2 font-mono text-xs font-extrabold text-[#1a1006] hover:bg-[#8a2413] hover:text-[#fff4dd]"
                  >
                    <Github className="h-4 w-4" />
                    View Repository
                  </a>
                )}
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rubber-pill inline-flex items-center gap-2 rounded-lg border-2 border-[#2a1a0a] bg-[#8a2413] px-3.5 py-2 font-mono text-xs font-extrabold text-[#fff4dd] shadow-[0_8px_12px_-6px_rgba(42,26,10,0.7)] hover:bg-[#6e1b0d]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open Live App
                  </a>
                )}
                {socials.map(({ href, name, Icon }) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="rubber-pill inline-flex items-center gap-2 rounded-lg border-2 border-[#3d2b15] bg-[#fff8e7]/85 px-3.5 py-2 font-mono text-xs font-extrabold text-[#1a1006] hover:bg-[#8a2413] hover:text-[#fff4dd]"
                  >
                    <Icon className="h-4 w-4" />
                    {name}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedEvent && <EventStone event={selectedEvent} armamentOn={armamentOn} observationOn={observationOn} onClose={close} />}
    </dialog>
  );
});
