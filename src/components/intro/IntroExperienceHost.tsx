"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";
import { useAssetPreloader } from "@/lib/preloadAssets";
import { GrandSlamIntro } from "./GrandSlamIntro";

export function IntroExperienceHost() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  const [active, setActive] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const preload = useAssetPreloader(1, {
    minDurationMs: reducedMotion ? 600 : 2100,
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
    setActive(false);
  }, []);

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
      onFinish={handleFinish}
      onSkip={handleSkip}
    />
  );
}
