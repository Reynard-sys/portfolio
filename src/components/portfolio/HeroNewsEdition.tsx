"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Github, Linkedin } from "lucide-react";
import { ArmamentShineOverlay } from "@/components/portfolio/HakiEffects";
import { HeroPortraitFrame } from "@/components/portfolio/HeroPortraitFrame";
import { HeroSeaStage } from "@/components/portfolio/HeroSeaStage";
import { fireGear5Pop, scrollToSection } from "@/components/portfolio/sakugaHelpers";
import type { GearLevel } from "@/components/portfolio/portfolioData";
import { ContactLink } from "@/components/site/ContactLink";
import { curtained, onCurtain } from "@/lib/stages";
import styles from "./HeroNewsEdition.module.css";

const DELIVERY_SESSION_KEY = "special-edition-hero-delivered";
const SPECIAL_EDITION_INTRO =
  "a software engineer based in Manila. I build web and mobile apps, AI agents, and data tools that solve everyday business problems.";

const HEADLINE_LINES: ReadonlyArray<
  ReadonlyArray<{ id: string; text: string; isAmp?: boolean; pop?: boolean }>
> = [
  [
    { id: "full-stack", text: "FULL-STACK" },
    { id: "amp", text: "&", isAmp: true },
    { id: "ai", text: "AI", pop: true },
  ],
  [
    { id: "systems", text: "SYSTEMS" },
    { id: "engineer", text: "ENGINEER", pop: true },
  ],
];

interface HeroNewsEditionProps {
  name: string;
  intro: string;
  place: string;
  githubUrl: string;
  linkedinUrl: string;
  showProjects: boolean;
  isDark: boolean;
  gearMode: GearLevel;
  armamentOn: boolean;
  observationOn: boolean;
  onReleaseHaki?: (el: Element) => void;
}

/**
 * Special Edition hero — News Coo morning edition floating above the live 3D Going Merry & Grand Line sea.
 * SSR/initial HTML is always the finished, settled layout; a one-time GPU-only delivery entrance runs
 * once per session and completes instantly on keyboard focus or under prefers-reduced-motion.
 */
export function HeroNewsEdition({
  name,
  intro,
  place,
  githubUrl,
  linkedinUrl,
  showProjects,
  isDark,
  gearMode,
  armamentOn,
  observationOn,
  onReleaseHaki,
}: HeroNewsEditionProps) {
  const [delivering, setDelivering] = useState(false);
  const [hoveredWord, setHoveredWord] = useState<string | null>(null);
  const [bounceKeys, setBounceKeys] = useState<Record<string, number>>({});

  const triggerWordBounce = useCallback(
    (id: string, el: Element, pop?: boolean) => {
      setHoveredWord(id);
      setBounceKeys((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
      if (pop) {
        fireGear5Pop(el, { sfxText: "SANTORYU!!", withDonut: true });
      }
    },
    []
  );

  const clearWordBounce = useCallback((id: string) => {
    setHoveredWord((cur) => (cur === id ? null : cur));
  }, []);

  const finishDelivery = useCallback(() => {
    setDelivering(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    try {
      if (window.sessionStorage.getItem(DELIVERY_SESSION_KEY) === "1") return;
    } catch {
      return;
    }

    let timer: number | undefined;

    const startDelivery = () => {
      try {
        window.sessionStorage.setItem(DELIVERY_SESSION_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
      setDelivering(true);
      timer = window.setTimeout(() => setDelivering(false), 4550);
    };

    if (!curtained()) {
      startDelivery();
      return () => {
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }

    const stopListening = onCurtain(() => {
      if (!curtained()) {
        stopListening();
        startDelivery();
      }
    });

    return () => {
      stopListening();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Use the concise Special Edition bio copy while staying compatible with custom admin edits
  const bodyCopy =
    !intro ||
    intro.includes("agentic developer") ||
    intro.includes("data driven developer")
      ? SPECIAL_EDITION_INTRO
      : intro;

  return (
    <section
      id="gl-top"
      onFocusCapture={delivering ? finishDelivery : undefined}
      className={`hero-sea ${styles.heroSection} ${delivering ? styles.delivering : ""}`}
    >
      {/* Live 3D Reynard Fox Ship under sail on the Grand Line sea */}
      <HeroSeaStage isDark={isDark} />

      {/* Decorative sky layer: sunlit edge clouds, News Coo flock, loose drifting sheets */}
      <div aria-hidden="true" className={styles.skyLayer}>
        <div className={styles.edgeCloudLeft} />
        <div className={styles.edgeCloudRight} />

        <div className={styles.flock}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-news-coo.webp"
            alt=""
            width={720}
            height={407}
            decoding="async"
            draggable={false}
            className={styles.leadGull}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-news-coo.webp"
            alt=""
            width={720}
            height={407}
            decoding="async"
            draggable={false}
            className={styles.midGull}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-news-coo.webp"
            alt=""
            width={720}
            height={407}
            decoding="async"
            draggable={false}
            className={styles.farGull}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-news-fly-2.webp"
            alt=""
            width={560}
            height={150}
            decoding="async"
            draggable={false}
            className={styles.dropSheet}
          />
        </div>

        {/* 1 — Open billowing broadsheet trailing the lead News Coo */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-1.webp"
          alt=""
          width={640}
          height={312}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheet1}`}
        />
        {/* 2 — Wide arched gliding newspaper across upper center sky */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-2.webp"
          alt=""
          width={560}
          height={150}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheet2}`}
        />
        {/* 3 — Tall twisting newspaper caught in an upper-right gust */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-3.webp"
          alt=""
          width={268}
          height={480}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheet3}`}
        />
        {/* 4 — Twisting vertical sheet tumbling along the mid-left edge */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-3.webp"
          alt=""
          width={268}
          height={480}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheet4}`}
        />
        {/* 5 — Swooping arched broadsheet behind the Wanted poster flight path */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-2.webp"
          alt=""
          width={560}
          height={150}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheet5}`}
        />
        {/* 6 — Foreground billowing newspaper cropped softly at lower-right corner */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-news-fly-1.webp"
          alt=""
          width={640}
          height={312}
          decoding="async"
          draggable={false}
          className={`${styles.sheetBase} ${styles.sheetNearCorner}`}
        />
      </div>

      {/* Main airborne broadsheet + Wanted poster pair */}
      <div className={`voyage-content ${styles.stage}`}>
        <div data-hero-intro-card="" className={styles.newspaperWrap}>
          {/* Second newsprint edge peeking underneath */}
          <div aria-hidden="true" className={styles.underSheet} />

          <article
            data-dominion=""
            className={`gear-reactive-frame ${styles.newspaper} ${
              armamentOn ? `haki-armament-surface ${styles.newspaperArmament}` : ""
            }`}
          >
            <ArmamentShineOverlay active={armamentOn} variant="hero" />

            {/* Masthead between ornamental double rules */}
            <header className={styles.masthead}>
              <div aria-hidden="true" className={styles.mastheadRuleTop} />
              <p className={styles.mastheadTitle}>The World Economy News Paper</p>
              <div aria-hidden="true" className={styles.mastheadRuleBottom} />
            </header>

            {/* Narrow dateline strip */}
            <div className={styles.datelineStrip}>
              <span>{place}</span>
              <span>Special Edition</span>
            </div>

            {/* Single semantic <h1> role headline with elastic hover bounce on every word */}
            <h1 className={styles.headline}>
              {HEADLINE_LINES.map((line, lineIdx) => (
                <span key={lineIdx} className={styles.headlineLine}>
                  {line.map((word) => {
                    const isBouncing = hoveredWord === word.id;
                    return (
                      <span
                        key={`${word.id}-${bounceKeys[word.id] ?? 0}`}
                        onMouseEnter={(e) =>
                          triggerWordBounce(word.id, e.currentTarget, word.pop)
                        }
                        onMouseLeave={() => clearWordBounce(word.id)}
                        className={`${styles.headlineWord} ${
                          word.isAmp ? styles.headlineAmp : ""
                        } ${
                          isBouncing
                            ? `animate-g5-boing ${styles.headlineWordActive}`
                            : ""
                        }`}
                      >
                        {word.text}
                      </span>
                    );
                  })}
                </span>
              ))}
            </h1>

            {/* Compact readable serif introduction (zero dead whitespace) */}
            <p className={`gear-scalable-copy ${styles.introCopy}`}>
              I&apos;m{" "}
              <strong
                key={`name-${bounceKeys.name ?? 0}`}
                onMouseEnter={(e) => triggerWordBounce("name", e.currentTarget)}
                onMouseLeave={() => clearWordBounce("name")}
                className={`${styles.introName} ${
                  hoveredWord === "name"
                    ? `animate-g5-boing ${styles.headlineWordActive}`
                    : ""
                }`}
              >
                {name}
              </strong>
              , {bodyCopy}
            </p>

            {/* Editorial actions bar with rubber hover spring & brand/link icons */}
            <div className={styles.actionsBar}>
              <div className={styles.buttonGroup}>
                {showProjects && (
                  <button
                    type="button"
                    onClick={(e) => {
                      fireGear5Pop(e.currentTarget, {
                        sfxText: "SET SAIL!",
                        silentText: true,
                      });
                      scrollToSection("gl-projects", gearMode);
                    }}
                    className={`rubber-pill ${styles.primaryAction}`}
                  >
                    View Projects
                  </button>
                )}

                <ContactLink className={`rubber-pill ${styles.secondaryAction}`}>
                  Contact
                </ContactLink>
              </div>

              <div className={styles.linkGroup}>
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`rubber-pill ${styles.textAction}`}
                >
                  <Github aria-hidden="true" className={styles.actionIcon} />
                  <span className={styles.textActionLabel}>GitHub</span>
                  <ArrowUpRight aria-hidden="true" className={styles.externalIcon} />
                </a>

                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`rubber-pill ${styles.textAction}`}
                >
                  <Linkedin aria-hidden="true" className={styles.actionIcon} />
                  <span className={styles.textActionLabel}>LinkedIn</span>
                  <ArrowUpRight aria-hidden="true" className={styles.externalIcon} />
                </a>
              </div>
            </div>
          </article>
        </div>

        {/* Airborne Wanted poster overlapping the blank right margin */}
        <div className={styles.posterWrap}>
          <div data-relief-tilt={observationOn ? undefined : ""}>
            <HeroPortraitFrame
              isDark={isDark}
              drumsOn={gearMode === 5}
              armamentOn={armamentOn}
              observationOn={observationOn}
              onReleaseHaki={onReleaseHaki}
              tiltClassName="rotate-[2deg] lg:rotate-[4deg]"
              airborne
            />
          </div>
        </div>
      </div>
    </section>
  );
}
