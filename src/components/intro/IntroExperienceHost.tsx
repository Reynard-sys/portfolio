"use client";

import React, { useCallback, useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "@/components/ThemeProvider";
import { useAssetPreloader } from "@/lib/preloadAssets";
import { unlockSiteAudio, type AudioPlaybackState } from "@/lib/siteAudio";

// Rendered on the server too: the loading screen is the first thing anyone sees.
const GrandSlamIntro = dynamic(() => import("./GrandSlamIntro").then((m) => m.GrandSlamIntro));

export function IntroExperienceHost({
  soundOn,
  audioState,
  onToggleSound,
}: {
  soundOn: boolean;
  audioState: AudioPlaybackState;
  onToggleSound: () => void;
}) {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  // Every load or reload of any page opens with it. Moving between pages sails instead.
  const [active, setActive] = useState(true);
  useLayoutEffect(() => {
    if (document.documentElement.dataset.introSeen !== undefined) setActive(false);
  }, []);
  useEffect(() => {
    if (!active) document.documentElement.dataset.introSeen = "";
  }, [active]);

  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const preload = useAssetPreloader(1, {
    minDurationMs: reducedMotion ? 450 : 950,
    enabled: active,
  });

  // Lock page scroll while the loading overlay covers the viewport
  useEffect(() => {
    if (!active) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [active]);

  const handleFinish = useCallback(() => {
    setActive(false);
  }, []);

  const handleSkip = useCallback(() => {
    if (soundOn) {
      unlockSiteAudio();
    }
    setActive(false);
  }, [soundOn]);

  // Allow Escape key to skip intro cleanly
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleSkip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, handleSkip]);

  if (!active) return null;

  return (
    <GrandSlamIntro
      progress={preload.progress}
      statusLabel={preload.statusLabel}
      complete={preload.complete}
      isDark={isDark}
      reducedMotion={reducedMotion}
      soundOn={soundOn}
      audioState={audioState}
      onToggleSound={onToggleSound}
      onFinish={handleFinish}
      onSkip={handleSkip}
    />
  );
}
