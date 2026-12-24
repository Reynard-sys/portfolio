"use client";

import React from "react";
import { Lock } from "lucide-react";
import type { NakamaFriend } from "./nakamaMockData";

/**
 * Realistic drop-in Portfolio Website Preview Frame.
 * - When `friend.previewImageUrl` is provided (e.g. live fetched OG image / Microlink /
 *   Playwright screenshot), renders that real screenshot seamlessly.
 * - Otherwise renders 8 genuinely distinct, high-craft simulated developer portfolio UIs
 *   so mockups accurately reflect real fetched site previews (ZERO cartoon character art!).
 * - Supports `monochrome` mode for high-contrast B&W Manga Screentone states!
 */
export function PortfolioSitePreview({
  friend,
  monochrome = false,
  compact = false,
  showChrome = true,
  className = "",
}: {
  friend: NakamaFriend;
  monochrome?: boolean;
  compact?: boolean;
  showChrome?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden select-none transition-[filter] duration-300 ${
        monochrome ? "grayscale contrast-125 brightness-95" : ""
      } ${className}`}
    >
      {/* Crisp Mini Browser Chrome Bar */}
      {showChrome && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/15 bg-[#12101E] px-2.5 py-1.5 text-[10px] text-slate-300">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
            <span className="h-2 w-2 rounded-full bg-[#FBBF24]" />
            <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
          </div>
          <div className="flex min-w-0 items-center gap-1 truncate rounded bg-white/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-white/90">
            <Lock className="h-2.5 w-2.5 shrink-0 text-emerald-400" />
            <span className="truncate">{friend.domainLabel}</span>
          </div>
          <span className="hidden font-mono text-[9px] text-white/45 sm:inline">
            LIVE
          </span>
        </div>
      )}

      {/* Real Screenshot Slot OR High-Craft Simulated Site UI */}
      <div className="relative flex-1 overflow-hidden">
        {friend.previewImageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={friend.previewImageUrl}
            alt={`${friend.name} portfolio preview`}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <SimulatedSiteCanvas friend={friend} compact={compact} />
        )}

        {/* Subtle Manga Halftone Screen Overlay in Monochrome Mode */}
        {monochrome && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35 mix-blend-multiply"
            style={{
              backgroundImage:
                "radial-gradient(#0B0714 1.2px, transparent 1.2px)",
              backgroundSize: "7px 7px",
            }}
          />
        )}
      </div>
    </div>
  );
}

function SimulatedSiteCanvas({
  friend,
  compact,
}: {
  friend: NakamaFriend;
  compact: boolean;
}) {
  switch (friend.previewStyle) {
    /* 1. Marco — Dark 3D WebGL Creative Studio Portfolio */
    case "webgl-studio":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#07111F] via-[#0B1F3A] to-[#081224] p-3.5 text-white">
          {/* Glowing isometric wireframe mesh orb */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -right-6 -bottom-6 h-40 w-40 opacity-85"
          >
            <circle cx="100" cy="100" r="76" fill="#0284C7" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="1.5" />
            <ellipse cx="100" cy="100" rx="76" ry="30" fill="none" stroke="#7DD3FC" strokeWidth="1.2" />
            <ellipse cx="100" cy="100" rx="34" ry="76" fill="none" stroke="#38BDF8" strokeWidth="1.2" />
            <ellipse cx="100" cy="100" rx="64" ry="52" transform="rotate(35 100 100)" fill="none" stroke="#BAE6FD" strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="100" cy="100" r="16" fill="#38BDF8" />
          </svg>
          <div className="relative z-10 flex items-center justify-between text-[9px] font-mono text-sky-300">
            <span className="font-bold tracking-wider">MARCO.DEV</span>
            <span>WORK · LAB · ABOUT</span>
          </div>
          <div className="relative z-10 my-auto max-w-[78%]">
            <div className="inline-block rounded-full border border-sky-400/40 bg-sky-400/15 px-2 py-0.5 font-mono text-[8.5px] font-bold text-sky-200">
              120FPS INTERFACES
            </div>
            <div className={`mt-1.5 font-display leading-[1.02] font-extrabold text-white ${compact ? "text-sm" : "text-lg"}`}>
              {friend.previewHeadline}
            </div>
            {!compact && (
              <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-sky-100/75">
                {friend.previewTagline}
              </p>
            )}
          </div>
          <div className="relative z-10 flex gap-1.5">
            <span className="rounded bg-sky-400 px-2 py-0.5 font-mono text-[8.5px] font-extrabold text-slate-950">
              Explore Reel
            </span>
            <span className="rounded border border-white/20 px-2 py-0.5 font-mono text-[8.5px] text-white/80">
              04 Shaders
            </span>
          </div>
        </div>
      );

    /* 2. Kenji — Minimalist High-Speed Terminal & Systems Architecture Site */
    case "systems-terminal":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0A0F0C] p-3.5 font-mono text-emerald-100">
          <div className="flex items-center justify-between text-[9px] text-emerald-400/80">
            <span>~/kenjib.io</span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
              P99 1.4ms
            </span>
          </div>
          <div className="my-auto space-y-1.5">
            <div className="text-[9px] text-emerald-400">$ whoami --systems</div>
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-lg"}`}>
              {friend.previewHeadline}
            </div>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { k: "RPS", v: "140k" },
                { k: "UPTIME", v: "99.99%" },
                { k: "CRATES", v: "12" },
              ].map((m) => (
                <div
                  key={m.k}
                  className="rounded border border-emerald-500/30 bg-emerald-950/60 px-1.5 py-1"
                >
                  <div className="text-[7.5px] text-emerald-400/70">{m.k}</div>
                  <div className="text-[10px] font-extrabold text-emerald-200">{m.v}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between text-[8.5px] text-emerald-300/70">
            <span>Go · Rust · Postgres</span>
            <span>● READY</span>
          </div>
        </div>
      );

    /* 3. Bianca — Editorial AI Research & Interactive Notebooks Site */
    case "ai-editorial":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#FAF7FF] p-3.5 text-[#1B1136]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 h-28 w-28 rounded-bl-full bg-violet-200/70"
          />
          <div className="relative z-10 flex items-center justify-between border-b border-violet-900/15 pb-1.5 font-mono text-[8.5px] font-bold text-violet-700">
            <span>BIANCA REYES · RESEARCH</span>
            <span>PAPERS (06)</span>
          </div>
          <div className="relative z-10 my-auto">
            <div className={`font-display leading-[1.06] font-extrabold text-[#1B1136] ${compact ? "text-sm" : "text-lg"}`}>
              {friend.previewHeadline}
            </div>
            {!compact && (
              <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-[#594A82]">
                {friend.previewTagline}
              </p>
            )}
            {/* Mini Eval Spark Chart */}
            <div className="mt-2 flex h-7 items-end gap-1">
              {[38, 52, 48, 66, 74, 88, 94].map((h, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t"
                  style={{
                    height: `${h}%`,
                    backgroundColor: i >= 5 ? "#7C3AED" : "#C4B5FD",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="relative z-10 flex items-center justify-between font-mono text-[8.5px] font-bold text-violet-800">
            <span>RAG · Agents · PyTorch</span>
            <span>Read Notes →</span>
          </div>
        </div>
      );

    /* 4. Paolo — Cloud & DevOps Live Topology Bento Portfolio */
    case "cloud-telemetry":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#15100D] p-3.5 text-orange-50">
          <div className="flex items-center justify-between font-mono text-[8.5px] text-orange-300">
            <span className="font-bold">PAOLOM.DEV // FLEET</span>
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
              ALL REGIONS OK
            </span>
          </div>
          <div className="my-auto grid grid-cols-12 gap-2">
            <div className="col-span-7 rounded-lg border border-orange-400/30 bg-orange-950/50 p-2">
              <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-xs" : "text-base"}`}>
                {friend.previewHeadline}
              </div>
              <div className="mt-1 font-mono text-[8.5px] text-orange-200/80">
                Zero-downtime K8s &amp; AWS
              </div>
            </div>
            <div className="col-span-5 flex flex-col justify-between gap-1.5">
              <div className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-center">
                <div className="font-mono text-[7.5px] text-orange-300">CLUSTERS</div>
                <div className="font-display text-xs font-extrabold text-orange-400">18 LIVE</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-center">
                <div className="font-mono text-[7.5px] text-orange-300">DEPLOY</div>
                <div className="font-display text-xs font-extrabold text-white">14s</div>
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-orange-500 to-amber-400" />
          </div>
        </div>
      );

    /* 5. Tricia — Swiss Editorial Design Engineering Portfolio */
    case "swiss-design":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#FFF9FB] p-3.5 text-[#1B1136]">
          <div className="flex items-center justify-between border-b-2 border-[#1B1136] pb-1 font-mono text-[8.5px] font-extrabold">
            <span>TRICIA.DESIGN</span>
            <span className="text-[#D91B7A]">INDEX &apos;26</span>
          </div>
          <div className="my-auto grid grid-cols-12 items-center gap-2">
            <div className="col-span-8">
              <div className={`font-display leading-[0.98] font-extrabold tracking-tight text-[#1B1136] ${compact ? "text-sm" : "text-lg"}`}>
                {friend.previewHeadline}
              </div>
              {!compact && (
                <p className="mt-1 line-clamp-2 text-[9.5px] leading-snug text-[#594A82]">
                  {friend.previewTagline}
                </p>
              )}
            </div>
            <div className="col-span-4 flex flex-col items-end gap-1">
              <span className="h-8 w-8 rounded-full border-2 border-[#1B1136] bg-[#D91B7A]" />
              <span className="h-5 w-10 rounded border-2 border-[#1B1136] bg-[#FDE047]" />
            </div>
          </div>
          <div className="flex items-center justify-between font-mono text-[8.5px] font-bold text-[#1B1136]">
            <span>Figma · React · Tokens</span>
            <span className="underline">Case Studies ↗</span>
          </div>
        </div>
      );

    /* 6. Jules — Warm Full-Stack & Mobile App Showcase */
    case "mobile-craft":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#FFF8E7] to-[#FEF0C7] p-3.5 text-[#291709]">
          <div className="flex items-center justify-between font-mono text-[8.5px] font-extrabold text-amber-800">
            <span>JULES.APP</span>
            <span>IOS · ANDROID · WEB</span>
          </div>
          <div className="my-auto flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className={`font-display leading-tight font-extrabold ${compact ? "text-sm" : "text-base"}`}>
                {friend.previewHeadline}
              </div>
              {!compact && (
                <p className="mt-1 line-clamp-2 text-[9.5px] text-amber-950/75">
                  {friend.previewTagline}
                </p>
              )}
            </div>
            {/* Mini phone app mockup */}
            <div className="flex h-20 w-12 shrink-0 flex-col justify-between rounded-xl border-2 border-[#291709] bg-white p-1.5 shadow-[3px_3px_0_#D97706]">
              <span className="mx-auto h-1 w-4 rounded-full bg-slate-300" />
              <span className="h-5 w-full rounded bg-amber-400" />
              <span className="h-3 w-full rounded bg-amber-100" />
            </div>
          </div>
          <div className="font-mono text-[8.5px] font-bold text-amber-900">
            TypeScript · Expo · Supabase
          </div>
        </div>
      );

    /* 7. Aira — Creative Coding & Audio Synth Playground */
    case "audio-synth":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1C0915] via-[#2A0D24] to-[#120612] p-3.5 text-rose-50">
          <div className="flex items-center justify-between font-mono text-[8.5px] text-rose-300">
            <span>AIRALIM.WORKS</span>
            <span>128 BPM</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            {/* Audio waveform bars */}
            <div className="mt-2 flex h-9 items-center gap-1">
              {[24, 65, 92, 48, 80, 100, 56, 85, 42, 70, 35, 60].map((v, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-full"
                  style={{
                    height: `${v}%`,
                    backgroundColor: i % 2 === 0 ? "#FB7185" : "#FBBF24",
                  }}
                />
              ))}
            </div>
          </div>
          <div className="font-mono text-[8.5px] text-rose-200/80">
            Three.js · WebAudio · GLSL
          </div>
        </div>
      );

    /* 8. Nico — Security & Reliability Audit Hub */
    case "sec-audit":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#081515] p-3.5 font-mono text-teal-100">
          <div className="flex items-center justify-between text-[8.5px] text-teal-300">
            <span>NICODIZON.SEC</span>
            <span className="rounded border border-teal-400/50 px-1.5 py-0.5 text-[8px] font-bold">
              0 CVE
            </span>
          </div>
          <div className="my-auto space-y-1.5">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="space-y-1 text-[8.5px] text-teal-200/80">
              <div className="flex justify-between rounded bg-teal-950/80 px-2 py-0.5">
                <span>TLS / CSP Audit</span>
                <span className="text-emerald-400">PASS</span>
              </div>
              <div className="flex justify-between rounded bg-teal-950/80 px-2 py-0.5">
                <span>Auth Hardening</span>
                <span className="text-emerald-400">PASS</span>
              </div>
            </div>
          </div>
          <div className="text-[8.5px] text-teal-300/75">
            AppSec · CTF · Linux
          </div>
        </div>
      );

    /* 9. Renzo — 3D Game Engine & Physics Showcase */
    case "game-voxel":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0A102B] via-[#172554] to-[#0B1120] p-3.5 text-blue-50">
          <div className="flex items-center justify-between font-mono text-[8.5px] text-blue-300">
            <span>RENZO.GAMES</span>
            <span className="rounded bg-blue-500/25 px-1.5 py-0.5 text-[8px] font-bold">240 FPS</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-2 flex gap-1.5">
              <span className="h-6 w-6 rotate-12 rounded border-2 border-blue-300 bg-blue-500/40" />
              <span className="h-6 w-6 -rotate-6 rounded border-2 border-cyan-300 bg-cyan-500/40" />
              <span className="h-6 w-6 rotate-6 rounded border-2 border-amber-300 bg-amber-400/40" />
            </div>
          </div>
          <div className="font-mono text-[8.5px] text-blue-200/80">Godot · WebGPU · C++</div>
        </div>
      );

    /* 10. Mika — Spatial Data Visualization & Interactive Atlases */
    case "data-constellation":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#061822] p-3.5 text-cyan-50">
          <div className="flex items-center justify-between font-mono text-[8.5px] text-cyan-300">
            <span>MIKA.CHARTS</span>
            <span>42 LAYERS</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-300" />
              <span className="h-0.5 flex-1 bg-cyan-500/50" />
              <span className="h-3.5 w-3.5 rounded-full border-2 border-cyan-200 bg-cyan-400/40" />
              <span className="h-0.5 flex-1 bg-cyan-500/50" />
              <span className="h-2 w-2 rounded-full bg-amber-300" />
            </div>
          </div>
          <div className="font-mono text-[8.5px] text-cyan-200/80">D3.js · Deck.gl · Python</div>
        </div>
      );

    /* 11. Diego — Embedded Firmware & Hardware PCB Lab */
    case "hardware-pcb":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#141A10] p-3.5 font-mono text-amber-100">
          <div className="flex items-center justify-between text-[8.5px] text-amber-300">
            <span>DIEGO.HW // REV 4</span>
            <span>3.3V OK</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {["SPI", "I2C", "PWM", "CAN"].map((bus) => (
                <span key={bus} className="rounded border border-amber-400/40 bg-amber-500/15 py-0.5 text-center text-[8px] font-bold text-amber-200">
                  {bus}
                </span>
              ))}
            </div>
          </div>
          <div className="text-[8.5px] text-amber-200/75">Rust · ESP32 · KiCad</div>
        </div>
      );

    /* 12. Chloe — Sakuga Motion & 3D Cinema Reel */
    case "motion-reel":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#23072B] via-[#4A044E] to-[#17041E] p-3.5 text-fuchsia-50">
          <div className="flex items-center justify-between font-mono text-[8.5px] text-fuchsia-300">
            <span>CHLOE.MOTION</span>
            <span>REEL &apos;26</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="h-2 flex-1 rounded-full bg-fuchsia-400" />
              <span className="h-2 w-8 rounded-full bg-amber-300" />
              <span className="h-2 w-5 rounded-full bg-white/40" />
            </div>
          </div>
          <div className="font-mono text-[8.5px] text-fuchsia-200/80">Blender · Rive · GSAP</div>
        </div>
      );

    /* 13. Rafael — High-Trust FinTech Ledger Architecture */
    case "fintech-ledger":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#F4FBF7] p-3.5 text-[#06281E]">
          <div className="flex items-center justify-between border-b border-emerald-900/15 pb-1 font-mono text-[8.5px] font-bold text-emerald-700">
            <span>RAFAEL.PAY</span>
            <span>99.999%</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-1.5 flex items-center justify-between rounded-lg bg-emerald-100/90 px-2 py-1 font-mono text-[9px] font-extrabold text-emerald-900">
              <span>LEDGER DRIFT</span>
              <span>0.0000</span>
            </div>
          </div>
          <div className="font-mono text-[8.5px] font-bold text-emerald-800">Elixir · Postgres · Stripe</div>
        </div>
      );

    /* 14. Samira — Compilers & Zero-Latency DevTools */
    case "devtools-ide":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0E0E24] p-3.5 font-mono text-indigo-100">
          <div className="flex items-center justify-between text-[8.5px] text-indigo-300">
            <span>SAMIRA.SH</span>
            <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[8px] font-bold">11ms BUILD</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold text-white ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-1.5 rounded bg-indigo-950/90 px-2 py-1 text-[8.5px] text-indigo-200">
              &gt; ast.compile() → 0 errors
            </div>
          </div>
          <div className="text-[8.5px] text-indigo-300/80">Rust · TypeScript · WASM</div>
        </div>
      );

    /* 15. Enzo — Neo-Brutalist Experimental Web Lab */
    case "creative-brutalist":
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#FFF6EB] p-3.5 text-[#1B1136]">
          <div className="flex items-center justify-between border-b-2 border-[#1B1136] pb-1 font-mono text-[8.5px] font-extrabold">
            <span>ENZO.STUDIO</span>
            <span className="bg-[#DC2626] px-1.5 text-white">LAB</span>
          </div>
          <div className="my-auto">
            <div className={`font-display leading-tight font-extrabold ${compact ? "text-sm" : "text-base"}`}>
              {friend.previewHeadline}
            </div>
            <div className="mt-1.5 inline-block rounded border-2 border-[#1B1136] bg-[#FDE047] px-2 py-0.5 font-mono text-[8.5px] font-extrabold shadow-[2px_2px_0_#1B1136]">
              12 EXPERIMENTS ↗
            </div>
          </div>
          <div className="font-mono text-[8.5px] font-bold">Svelte · Canvas · SVG</div>
        </div>
      );
  }
}
