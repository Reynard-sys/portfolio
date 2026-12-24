"use client";

import { memo } from "react";
import { Award, BookOpen, Shield, Trophy, type LucideIcon } from "lucide-react";
import type { PortfolioCertificate } from "./portfolioData";
import s from "./TreasureVault.module.css";

type SealKind = "accredited" | "learning" | "hackathon" | "recognition";

const SEALS: Record<SealKind, { label: string; Icon: LucideIcon }> = {
  accredited: { label: "Accredited", Icon: Shield },
  learning: { label: "Learning", Icon: BookOpen },
  hackathon: { label: "Hackathon", Icon: Trophy },
  recognition: { label: "Recognition", Icon: Award },
};

const sealKind = (cert: PortfolioCertificate): SealKind =>
  cert.id === "cert-isc2-cc"
    ? "accredited"
    : cert.certType === "Hackathon Cert"
      ? "hackathon"
      : cert.certType === "Recognition"
        ? "recognition"
        : "learning";

export const warrantLabel = (cert: PortfolioCertificate) => SEALS[sealKind(cert)].label;

/** Keeps a separator dot at the end of a line, never at the start of the next. */
export const tidyTitle = (cert: PortfolioCertificate) => cert.title.replace(" · ", "\u00a0· ");

/** Wax seal. Its colour and mark tell the kinds of credential apart. */
export const WaxSeal = memo(function WaxSeal({
  cert,
  className = "",
}: {
  cert: PortfolioCertificate;
  className?: string;
}) {
  const kind = sealKind(cert);
  const { Icon } = SEALS[kind];
  return (
    <span aria-hidden="true" data-seal={kind} className={`${s.seal} ${className}`}>
      <Icon />
    </span>
  );
});

/** One credential as a sheet of paper. The whole sheet opens it for reading. */
export const Warrant = memo(function Warrant({
  cert,
  armamentOn,
  observationOn,
  tabIndex,
  onPick,
  onHover,
}: {
  cert: PortfolioCertificate;
  armamentOn: boolean;
  observationOn: boolean;
  tabIndex?: number;
  onPick: (el: HTMLElement) => void;
  onHover?: (over: boolean) => void;
}) {
  return (
    <button
      type="button"
      data-warrant={cert.id}
      aria-haspopup="dialog"
      aria-label={`${cert.title}, ${cert.issuer}, ${cert.year}. Read warrant`}
      tabIndex={tabIndex}
      onClick={(e) => onPick(e.currentTarget)}
      onMouseEnter={onHover ? () => onHover(true) : undefined}
      onMouseLeave={onHover ? () => onHover(false) : undefined}
      className={s.warrant}
    >
      <span
        data-dominion=""
        data-hardened={armamentOn || undefined}
        className={`op-marine-warrant rubber-card gear-reactive-frame ${s.sheet} ${
          armamentOn ? "haki-armament-surface" : observationOn ? "haki-observation-surface" : ""
        }`}
      >
        <span className={s.meta}>
          <span className={s.kind}>{warrantLabel(cert)}</span>
          <span className={s.year}>{cert.year}</span>
        </span>
        <span className={s.title}>{tidyTitle(cert)}</span>
        {/* Each Haki reveals a different detail in the same line */}
        <span className={s.issuer}>
          {armamentOn ? cert.credentialId : observationOn ? cert.bounty : cert.issuer}
        </span>
        <span className={s.skills}>
          {cert.verifiedSkills.map((skill) => (
            <span key={skill}>{skill}</span>
          ))}
        </span>
        <WaxSeal cert={cert} />
      </span>
    </button>
  );
});
