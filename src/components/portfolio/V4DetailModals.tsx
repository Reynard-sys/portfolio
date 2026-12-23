"use client";

import { useLayoutEffect, useRef } from "react";
import { ExternalLink, Github, Image as ImageIcon, MapPin, Trophy, X } from "lucide-react";
import type { PortfolioCertificate, PortfolioEvent, PortfolioProject } from "./portfolioData";

export function V4DetailModals({
  selectedProject,
  selectedEvent,
  selectedCert,
  onCloseProject,
  onCloseEvent,
  onCloseCert,
}: {
  selectedProject: PortfolioProject | null;
  selectedEvent: PortfolioEvent | null;
  selectedCert: PortfolioCertificate | null;
  onCloseProject: () => void;
  onCloseEvent: () => void;
  onCloseCert: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selected = selectedProject ?? selectedEvent ?? selectedCert;
  const close = selectedProject ? onCloseProject : selectedEvent ? onCloseEvent : onCloseCert;

  // Native modality keeps tab focus in the details and restores it to the card.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !selected) return;
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, [selected]);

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
                  {selectedProject.ownership} · {selectedProject.category}
                </span>
              </div>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
                {selectedProject.title}
              </h3>
              <div className="mt-1 font-mono text-xs font-bold text-punch">
                {selectedProject.perfMetric} · {selectedProject.bundleSpec}
              </div>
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

          <p className="mt-4 text-sm leading-relaxed text-muted">{selectedProject.summary}</p>
          <div className="mt-4 rounded-2xl border-2 border-border-subtle bg-surface-alt p-4 text-sm text-ink">
            <strong>CAR Breakdown:</strong> {selectedProject.architecture}
          </div>
          <div className="mt-3 rounded-2xl border-2 border-border-ink bg-[#120D1D] p-4 font-mono text-xs text-[#E9DFFC]">
            <div className="font-extrabold text-[#FCD34D]">ARMAMENT PROOF</div>
            <div className="mt-1">{selectedProject.securityProof}</div>
            <div className="mt-2 rounded-lg bg-black/50 px-3 py-1.5 text-white">
              $ {selectedProject.codeSnippet}
            </div>
          </div>

          {(selectedProject.repoUrl || selectedProject.liveUrl) && (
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

          {/* Event Evidence Image / Placeholder */}
          <div className="mt-4 overflow-hidden rounded-xl border-2 border-dashed border-[#DC2626]/45 bg-surface/80 dark:border-[#F59E0B]/45 dark:bg-[#0F091D]/85">
            {selectedEvent.evidenceImage ? (
              <img
                src={selectedEvent.evidenceImage}
                alt={selectedEvent.evidenceCaption ?? `${selectedEvent.title} event evidence`}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-4 text-center">
                <div className="grid h-11 w-11 place-items-center rounded-xl border-2 border-[#DC2626]/35 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#F59E0B]/45 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <div className="font-mono text-xs font-extrabold uppercase tracking-wider text-ink">
                  Event Evidence Placeholder
                </div>
                <p className="max-w-[38ch] font-mono text-[11px] font-medium text-muted">
                  {selectedEvent.evidenceCaption ??
                    `${selectedEvent.title} · ${selectedEvent.location} (${selectedEvent.date})`}
                </p>
              </div>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink/90">{selectedEvent.summary}</p>
          <div className="mt-4 rounded-xl border-2 border-[#DC2626]/30 bg-surface/85 p-3.5 text-xs leading-relaxed text-ink dark:border-[#F59E0B]/40 dark:bg-[#0F091D]/85">
            <strong className="text-[#DC2626] dark:text-[#FCD34D]">Key Takeaway:</strong> {selectedEvent.takeaway}
          </div>
        </div>
      )}

      {/* Wanted Certification Modal */}
      {selectedCert && (
        <div data-dominion="detail" className="animate-g5-boing manga-panel relative z-10 w-full max-w-[480px] p-6 text-center sm:p-7">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-extrabold text-muted">
              ID · {selectedCert.credentialId}
            </span>
            <button
              type="button"
              onClick={onCloseCert}
              aria-label="Close certification modal"
              className="rubber-pill grid shrink-0 h-9 w-9 place-items-center rounded-lg border-2 border-border-ink bg-surface-alt text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-center gap-2 font-mono text-xs font-extrabold">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] text-white ${
                selectedCert.certType === "Hackathon Cert"
                  ? "bg-punch"
                  : selectedCert.certType === "Recognition"
                  ? "bg-[#D97706]"
                  : "bg-accent"
              }`}
            >
              {selectedCert.certType.toUpperCase()}
            </span>
            <span className="text-muted">· {selectedCert.year}</span>
          </div>
          <h3 className="mt-1 font-display text-2xl font-extrabold uppercase text-ink">
            {selectedCert.title}
          </h3>
          <p className="mt-1 font-mono text-sm font-bold text-accent">
            {selectedCert.issuer} · {selectedCert.bounty}-
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted">{selectedCert.note}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {selectedCert.verifiedSkills.map((sk) => (
              <span
                key={sk}
                className="rounded-lg border border-border-ink bg-surface-alt px-2.5 py-1 font-mono text-xs font-bold text-ink"
              >
                {sk}
              </span>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
