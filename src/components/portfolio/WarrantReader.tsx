"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import type { PortfolioCertificate } from "./portfolioData";
import { WaxSeal, tidyTitle, warrantLabel } from "./Warrant";
import s from "./TreasureVault.module.css";

const LIFT = "cubic-bezier(0.2, 0.9, 0.25, 1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One warrant held up to the light. It lifts from the sheet that was picked,
 * and swiping, arrow keys or the arrows move through the rest.
 */
export const WarrantReader = memo(function WarrantReader({
  certs,
  index,
  sheetAt,
  onIndex,
  onClosed,
}: {
  certs: PortfolioCertificate[];
  index: number;
  /** Where a warrant currently lies on screen, if it can be seen. */
  sheetAt: (id: string) => DOMRect | null;
  onIndex: (index: number) => void;
  onClosed: () => void;
}) {
  const cert = certs[index];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const closing = useRef(false);
  const turned = useRef(0);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);

  /** Transform that lays the reader's paper over a sheet on the board. */
  const over = useCallback((rect: DOMRect | null) => {
    const paper = paperRef.current;
    if (!paper || !rect) return "translateY(24px) scale(0.94)";
    const r = paper.getBoundingClientRect();
    return `translate(${rect.left + rect.width / 2 - r.left - r.width / 2}px, ${
      rect.top + rect.height / 2 - r.top - r.height / 2
    }px) scale(${rect.width / r.width}, ${rect.height / r.height})`;
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const paper = paperRef.current;
    if (!dialog || !paper) return;
    dialog.showModal();
    paper.focus({ preventScroll: true });
    const run: Animation[] = [];
    if (!still()) {
      run.push(
        paper.animate(
          { transform: [`perspective(1200px) ${over(sheetAt(cert.id))} rotateX(14deg)`, "perspective(1200px) none"] },
          { duration: 420, easing: LIFT }
        )
      );
    }
    return () => {
      run.forEach((a) => a.cancel());
      dialog.close();
    };
    // Lifts once per visit; moving between warrants has its own motion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    const paper = paperRef.current;
    if (closing.current) return;
    closing.current = true;
    if (!dialog || !paper || still()) return onClosed();
    dialog.dataset.closing = "";
    const rect = sheetAt(certs[index].id);
    paper.getAnimations().forEach((a) => a.cancel());
    paper.animate(
      { transform: ["none", over(rect)], opacity: rect ? [1, 1, 0] : [1, 0] },
      { duration: 240, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }
    ).onfinish = onClosed;
  }, [certs, index, onClosed, over, sheetAt]);

  const turn = useCallback(
    (step: number) => {
      const next = index + step;
      if (closing.current || next < 0 || next >= certs.length) return;
      turned.current = step;
      setCopied(null);
      onIndex(next);
    },
    [certs.length, index, onIndex]
  );

  useLayoutEffect(() => {
    if (!turned.current || still()) return;
    const from = turned.current * 46;
    paperRef.current?.animate(
      { transform: [`translateX(${from}px) rotate(${turned.current * 1.6}deg)`, "none"], opacity: [0, 1] },
      { duration: 260, easing: LIFT }
    );
  }, [index]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cert.credentialId);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  /* Swipe between warrants, or pull one down to put it back. */
  const grip = useRef<{ id: number; x: number; y: number; axis: "" | "x" | "y" } | null>(null);
  const onMove = (e: React.PointerEvent) => {
    const g = grip.current;
    const paper = paperRef.current;
    if (!g || g.id !== e.pointerId || !paper) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis && Math.hypot(dx, dy) > 9) {
      g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      paper.style.willChange = "transform";
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (g.axis === "x") {
      const blocked = (dx > 0 && index === 0) || (dx < 0 && index === certs.length - 1);
      const shift = blocked ? dx * 0.22 : dx * 0.85;
      paper.style.transform = `translate3d(${shift}px, 0, 0) rotate(${shift * 0.018}deg)`;
    } else if (g.axis === "y") {
      paper.style.transform = `translate3d(0, ${dy > 0 ? dy : dy * 0.18}px, 0)`;
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const g = grip.current;
    const paper = paperRef.current;
    grip.current = null;
    if (!g?.axis || !paper) return;
    const from = paper.style.transform;
    paper.style.transform = "";
    paper.style.willChange = "";
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (e.type === "pointerup" && g.axis === "x" && Math.abs(dx) > 56) {
      const step = dx < 0 ? 1 : -1;
      if (certs[index + step]) return turn(step);
    }
    if (e.type === "pointerup" && g.axis === "y" && dy > 90) return close();
    if (!still()) paper.animate({ transform: [from, "none"] }, { duration: 260, easing: LIFT });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="warrant-title"
      className={s.reader}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={(e) => {
        // Some browsers close it whatever onCancel says, e.g. on Android back
        if (!e.currentTarget.open) onClosed();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
        if (e.key === "ArrowLeft") turn(-1);
        if (e.key === "ArrowRight") turn(1);
      }}
    >
      <article
        ref={paperRef}
        tabIndex={-1}
        data-dominion="detail"
        className={`op-marine-warrant ${s.paper}`}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" || !e.isPrimary) return;
          if ((e.target as Element).closest("button, code")) return;
          grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: "" };
        }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <header className={s.paperHead}>
          <WaxSeal cert={cert} className={s.bigSeal} />
          <p className={s.paperKind}>
            <span>{warrantLabel(cert)}</span>
            <span>{cert.year}</span>
          </p>
          <button type="button" onClick={close} aria-label="Put warrant back" className={s.icon}>
            <X aria-hidden="true" />
          </button>
        </header>
        <div aria-live="polite" className={s.words}>
          <h3 id="warrant-title" className={s.paperTitle}>
            {tidyTitle(cert)}
          </h3>
          <p className={s.paperIssuer}>{cert.issuer}</p>
          <p className={s.note}>{cert.note}</p>
        </div>
        <ul className={s.proofs} aria-label="Verified skills">
          {cert.verifiedSkills.map((skill) => (
            <li key={skill}>{skill}</li>
          ))}
        </ul>
        <div className={s.credential}>
          <div>
            <span id="credential-label">Credential ID</span>
            <code aria-labelledby="credential-label">{cert.credentialId}</code>
          </div>
          <button type="button" onClick={copy} className={s.copy}>
            {copied === "done" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            <span role="status">
              {copied === "done" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy ID"}
            </span>
          </button>
        </div>
        <footer className={s.paperFoot}>
          <button
            type="button"
            aria-label="Previous warrant"
            disabled={index === 0}
            onClick={() => turn(-1)}
            className={s.icon}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span>
            {index + 1} of {certs.length}
          </span>
          <button
            type="button"
            aria-label="Next warrant"
            disabled={index === certs.length - 1}
            onClick={() => turn(1)}
            className={s.icon}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </footer>
      </article>
    </dialog>
  );
});
