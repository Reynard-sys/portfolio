"use client";

import { memo, useLayoutEffect, useRef } from "react";
import { ExternalLink, Github, MapPin, Trophy, X } from "lucide-react";
import type { PortfolioEvent, PortfolioProject } from "./portfolioData";
import { PictureStrip } from "./PictureStrip";
import { socialLinks } from "./socialLinks";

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
}: {
  selectedProject: PortfolioProject | null;
  selectedEvent: PortfolioEvent | null;
  onCloseProject: () => void;
  onCloseEvent: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selected = selectedProject ?? selectedEvent;
  const selectedId = selected?.id;
  const parts = selectedProject ? analysis(selectedProject) : [];
  const socials = socialLinks(selectedProject?.socials);
  const takeaways = selectedEvent?.takeaways ?? (selectedEvent?.takeaway ? [selectedEvent.takeaway] : []);
  const close = selectedProject ? onCloseProject : onCloseEvent;

  // Native modality keeps tab focus in the details and restores it to the card.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !selectedId) return;
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => dialog.close();
    // By id, so editing the open item in a live preview does not reopen it and take focus
  }, [selectedId]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={selected?.title}
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-center-safe justify-center overflow-y-auto overscroll-contain bg-transparent px-4 py-7 text-ink open:flex backdrop:bg-[var(--color-scrim)]"
    >
      {/* Project Case Study Modal */}
      {selectedProject && (
        <div data-dominion="detail" className="animate-g5-boing relative z-10 w-full max-w-[640px] rounded-[24px] border-[3px] border-border-ink bg-surface p-6 shadow-[10px_10px_0_var(--color-shadow-cel)] sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold">
                <span className="text-accent">
                  {selectedProject.bounty} · {selectedProject.arcTag}
                </span>
                <span className="rounded-md border border-border-ink bg-surface-alt px-2 py-0.5 text-[10px] uppercase text-ink">
                  {[selectedProject.ownership, selectedProject.category].filter(Boolean).join(" · ")}
                </span>
              </div>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
                {selectedProject.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onCloseProject}
              aria-label="Close project modal"
              className="rubber-pill grid shrink-0 h-10 w-10 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <h4 className="mt-6 font-display text-lg font-extrabold text-ink">Description</h4>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{selectedProject.detail || selectedProject.summary}</p>
          {parts.length > 0 && <h4 className="mt-5 font-display text-lg font-extrabold text-ink">Problem Analysis</h4>}
          <dl className="mt-1.5 grid gap-2.5 text-[15px] leading-relaxed text-muted">
            {parts.map(([part, text]) => (
              <div key={part}>
                <dt className="font-bold text-ink">{part}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>

          <PictureStrip key={selectedProject.id} pictures={selectedProject.pictures ?? []} title={selectedProject.title} />

          {(selectedProject.repoUrl || selectedProject.liveUrl || socials.length > 0) && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {selectedProject.repoUrl && (
                <a
                  href={selectedProject.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2 font-mono text-xs font-extrabold text-ink hover:bg-accent hover:text-on-accent"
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
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-accent px-3.5 py-2 font-mono text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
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
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2 font-mono text-xs font-extrabold text-ink hover:bg-accent hover:text-on-accent"
                >
                  <Icon className="h-4 w-4" />
                  {name}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Featured Event Road Poneglyph Modal */}
      {selectedEvent && (
        <div data-dominion="detail" className="poneglyph-slab animate-g5-boing relative z-10 w-full max-w-[560px] rounded-2xl p-6 text-left sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold text-[#DC2626] dark:text-[#FCD34D]">
                <Trophy className="h-3.5 w-3.5" />
                {selectedEvent.eventType.toUpperCase()} · {selectedEvent.placement}
              </div>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-ink">
                {selectedEvent.title}
              </h3>
              <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-muted">
                <MapPin className="h-3.5 w-3.5" />
                {selectedEvent.location} · {selectedEvent.date}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseEvent}
              aria-label="Close event modal"
              className="rubber-pill grid shrink-0 h-9 w-9 place-items-center rounded-lg border-2 border-[#DC2626] bg-surface text-ink dark:border-[#F59E0B]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <PictureStrip key={selectedEvent.id} pictures={selectedEvent.pictures ?? []} title={selectedEvent.title} />

          <p className="mt-4 text-sm leading-relaxed text-ink/90">{selectedEvent.detail || selectedEvent.summary}</p>
          {takeaways.length > 0 && (
            <div className="mt-4 rounded-xl border-2 border-[#DC2626]/30 bg-surface/85 p-3.5 text-xs leading-relaxed text-ink dark:border-[#F59E0B]/40 dark:bg-[#0F091D]/85">
              <strong className="text-[#DC2626] dark:text-[#FCD34D]">{takeaways.length > 1 ? "Key Takeaways:" : "Key Takeaway:"}</strong>{" "}
              {takeaways.length > 1 ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {takeaways.map((takeaway, i) => <li key={i}>{takeaway}</li>)}
                </ul>
              ) : takeaways[0]}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
});
