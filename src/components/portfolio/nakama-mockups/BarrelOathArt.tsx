"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";

export interface BarrelPledgeMark {
  id: string;
  initials: string;
  color: string;
  side: "left" | "right";
  isActive: boolean;
}

/**
 * TOEI WANO / EGGHEAD SAKUGA GOING MERRY OAK BARREL + EPISODE 61 PIRATE STOMP!
 *
 * Visual & Motion Upgrade:
 * - Hand-inked Toei anime Going Merry oak barrel transparent cutout (`barrel-oath-anime.png`)
 *   with carved Straw Hat Jolly Roger, wet dripping rainwater puddles, and riveted iron hoops.
 * - True 4-Beat One Piece Key-Animation Stomp (`gsap.timeline`, 100% interruptible):
 *   Beat 0 (0-72ms): Diagonal wind-up smear alternating between Luffy's Straw Zori Sandal
 *                    (`stomp-sandal-anime.png`) and Zoro's Pirate Combat Boot (`stomp-boot-anime.png`)
 *   Beat 1 (72-155ms): `DON!!` (`ドン!!`) flat sole slam + spiky two-tone Toei impact burst +
 *                      volume-preserving rubbery barrel squash (`scaleX 1.24, scaleY 0.77`) +
 *                      synchronized `onImpactHit` callback firing Conqueror's Haki lightning & water splashes!
 *   Beat 2 (155-370ms): Heroic planted-boot hold on lid (Episode 61 silhouette!) riding elastic oak rebound
 *   Beat 3 (370-515ms): Crisp ink-trail retreat leaving permanent glowing Crew Oath Seal on barrel lid!
 */
export function MonumentalOathBarrel({
  isDark = false,
  accentColor = "#F59E0B",
  pledgedMarks = [],
  stomping = false,
  stompTrigger = 0,
  stompLoud = false,
  stompSide = "left",
  stompSfxText = "ドン!!",
  dawnBroken = false,
  rouletteActive = false,
  onImpactHit,
  onStompClick,
  className = "w-48 h-56",
}: {
  isDark?: boolean;
  accentColor?: string;
  pledgedMarks?: BarrelPledgeMark[];
  stomping?: boolean;
  stompTrigger?: number;
  stompLoud?: boolean;
  stompSide?: "left" | "right";
  stompSfxText?: string;
  dawnBroken?: boolean;
  rouletteActive?: boolean;
  onImpactHit?: () => void;
  onStompClick?: (el: HTMLElement) => void;
  className?: string;
}) {
  const barrelRigRef = useRef<HTMLDivElement | null>(null);
  const footRigRef = useRef<HTMLDivElement | null>(null);
  const smearRef = useRef<SVGSVGElement | null>(null);
  const impactStarRef = useRef<SVGSVGElement | null>(null);
  const sfxStampRef = useRef<HTMLDivElement | null>(null);
  const lidFlashRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const onImpactHitRef = useRef(onImpactHit);
  onImpactHitRef.current = onImpactHit;

  // Alternate iconic Episode 61 footwear: Left side = Luffy Straw Zori Sandal; Right side = Zoro Black Pirate Boot!
  const isLeft = stompSide === "left";
  const footSpriteSrc = isLeft
    ? "/images/nakama/stomp-sandal-anime.png"
    : "/images/nakama/stomp-boot-anime.png";

  useEffect(() => {
    if (stompTrigger <= 0) return;

    const barrelEl = barrelRigRef.current;
    const footEl = footRigRef.current;
    const smearEl = smearRef.current;
    const starEl = impactStarRef.current;
    const sfxEl = sfxStampRef.current;
    const lidFlashEl = lidFlashRef.current;
    if (!barrelEl || !footEl) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    tlRef.current?.kill();

    if (reduced) {
      onImpactHitRef.current?.();
      gsap.set(barrelEl, { scaleX: 1, scaleY: 1, y: 0, rotate: 0 });
      gsap.set(footEl, { opacity: 0 });
      return;
    }

    const dirSign = isLeft ? -1 : 1;
    const squashX = stompLoud ? 1.29 : 1.2;
    const squashY = stompLoud ? 0.73 : 0.81;
    const slamDropY = stompLoud ? 13 : 8;

    const tl = gsap.timeline();
    tlRef.current = tl;

    // ------------------------------------------------------------------
    // BEAT 0 (0 -> 72ms): ANIME SMEAR WIND-UP FROM UPPER WING
    // ------------------------------------------------------------------
    tl.set(footEl, {
      opacity: 1,
      x: dirSign * 98,
      y: -124,
      rotate: dirSign * -22,
      scaleX: isLeft ? 0.94 : -0.94,
      scaleY: 1.08,
    });

    if (smearEl) {
      tl.set(smearEl, { opacity: 0.92, scaleY: 1.15, y: -32 }, 0).to(
        smearEl,
        { opacity: 0, scaleY: 0.15, y: 12, duration: 0.11, ease: "power2.out" },
        0.045
      );
    }

    // Subtle anticipation compression on barrel just before sole contacts oak
    tl.to(
      barrelEl,
      {
        scaleX: 0.97,
        scaleY: 1.03,
        y: -2,
        duration: 0.06,
        ease: "power2.out",
      },
      0
    );

    // ------------------------------------------------------------------
    // BEAT 1 (72ms): THE `DON!!` FLAT-SOLE IMPACT HIT FRAME!!
    // ------------------------------------------------------------------
    tl.to(
      footEl,
      {
        x: dirSign * 16,
        y: 8,
        rotate: dirSign * 3,
        scaleX: isLeft ? 1.05 : -1.05,
        scaleY: 0.92,
        duration: 0.072,
        ease: "power4.in",
        onComplete: () => {
          // Exact millisecond the sole slams oak -> fire Haki lightning, rainwater splashes & deck shockwaves!
          onImpactHitRef.current?.();
        },
      },
      0
    );

    // Volume-preserving Sakuga oak barrel squash + slight directional jolt!
    tl.to(
      barrelEl,
      {
        scaleX: squashX,
        scaleY: squashY,
        y: slamDropY,
        rotate: dirSign * -2.2,
        duration: 0.055,
        ease: "power3.out",
      },
      0.068
    );

    // Spiky Toei Two-Tone Impact Starburst directly under the sole (shrinks to exit per sakuga-vfx!)
    if (starEl) {
      tl.fromTo(
        starEl,
        { opacity: 1, scale: 0.45, rotate: dirSign * -14 },
        {
          opacity: 1,
          scale: stompLoud ? 1.42 : 1.12,
          rotate: dirSign * 6,
          duration: 0.07,
          ease: "power3.out",
        },
        0.068
      ).to(
        starEl,
        {
          scale: 0.08,
          opacity: 0,
          duration: 0.13,
          ease: "power3.in",
        },
        0.145
      );
    }

    // Lid rim impact flash ring
    if (lidFlashEl) {
      tl.fromTo(
        lidFlashEl,
        { opacity: 1, scaleX: 0.72, scaleY: 0.72 },
        {
          opacity: 0,
          scaleX: stompLoud ? 1.75 : 1.42,
          scaleY: stompLoud ? 1.55 : 1.3,
          duration: 0.24,
          ease: "power3.out",
        },
        0.07
      );
    }

    // Bold One Piece Manga Katakana SFX Stamp (`ドン!!` / `ズドン!!` / `ドォォン!!`)
    if (sfxEl) {
      tl.fromTo(
        sfxEl,
        {
          opacity: 1,
          scale: 0.48,
          y: 12,
          x: dirSign * -12,
          rotate: dirSign * -8,
        },
        {
          opacity: 1,
          scale: stompLoud ? 1.24 : 1.06,
          y: stompLoud ? -26 : -18,
          x: dirSign * -26,
          rotate: dirSign * -5,
          duration: 0.11,
          ease: "back.out(2.2)",
        },
        0.07
      ).to(
        sfxEl,
        {
          scale: 0.25,
          opacity: 0,
          y: -44,
          duration: 0.17,
          ease: "power2.in",
        },
        stompLoud ? 0.48 : 0.34
      );
    }

    // ------------------------------------------------------------------
    // BEAT 2 (125ms -> 375ms): ELASTIC BARREL REBOUND + HEROIC PLANTED BOOT HOLD!
    // ------------------------------------------------------------------
    tl.to(
      barrelEl,
      {
        scaleX: 0.94,
        scaleY: 1.07,
        y: -4,
        rotate: dirSign * 1.0,
        duration: 0.11,
        ease: "power2.out",
      },
      0.125
    ).to(
      barrelEl,
      {
        scaleX: 1,
        scaleY: 1,
        y: 0,
        rotate: 0,
        duration: 0.32,
        ease: "elastic.out(1.05, 0.42)",
      },
      0.235
    );

    // Boot rides the planted rebound solidly (just like the Episode 61 oath pose!)
    tl.to(
      footEl,
      {
        y: -3,
        rotate: 0,
        scaleX: isLeft ? 1 : -1,
        scaleY: 1,
        duration: 0.11,
        ease: "power2.out",
      },
      0.125
    ).to(
      footEl,
      {
        y: 1,
        duration: 0.16,
        ease: "sine.inOut",
      },
      0.235
    );

    // ------------------------------------------------------------------
    // BEAT 3 (390ms -> 530ms): CRISP RETREAT OFF THE LID
    // ------------------------------------------------------------------
    const retreatAt = stompLoud ? 0.45 : 0.37;
    tl.to(
      footEl,
      {
        x: dirSign * 84,
        y: -92,
        rotate: dirSign * -18,
        opacity: 0,
        duration: 0.15,
        ease: "power3.in",
      },
      retreatAt
    );

    return () => {
      tl.kill();
    };
  }, [stompTrigger, stompLoud, isLeft]);

  const activeHaloColor = rouletteActive
    ? "#F43F5E"
    : dawnBroken
      ? "#FBBF24"
      : accentColor;

  return (
    <button
      type="button"
      onClick={(e) => onStompClick?.(e.currentTarget)}
      aria-label="Stomp the Going Merry oak barrel to swear oath and advance crew"
      title="Click to STOMP the Going Merry oak barrel!"
      className={`group relative cursor-pointer select-none focus-visible:outline-none ${className}`}
    >
      {/* GROUNDED WET DECK CONTACT SHADOW + PULSING OATH AURA RING */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-5 -bottom-2.5 h-10 rounded-[100%]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(4,2,10,0.86) 0%, rgba(4,2,10,0.52) 48%, transparent 74%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -bottom-3 h-11 rounded-[100%] border-2 border-dashed transition-colors duration-300"
        style={{
          borderColor: activeHaloColor,
          opacity: stomping || dawnBroken || rouletteActive ? 0.95 : 0.62,
          boxShadow: `0 0 22px ${activeHaloColor}66`,
        }}
      />

      {/* ONE PIECE MANGA KATAKANA SFX STAMP BEHIND BARREL (`ドン!!` / `ズドン!!`) */}
      <div
        ref={sfxStampRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute -top-12 left-1/2 z-0 -translate-x-1/2 whitespace-nowrap"
      >
        <span
          className="font-sfx inline-block text-3xl font-black tracking-tight sm:text-4xl"
          style={{
            color: rouletteActive ? "#FDA4AF" : "#FDE047",
            WebkitTextStroke: "2.6px #090512",
            textShadow: rouletteActive
              ? "4px 5px 0 #9F1239, -2px -2px 0 #090512"
              : "4px 5px 0 #090512, 0 0 18px rgba(251,191,36,0.65)",
          }}
        >
          {stompSfxText}
        </span>
      </div>

      {/* BARREL RIG (VOLUME-PRESERVING SQUASH & ELASTIC REBOUND!) */}
      <div
        ref={barrelRigRef}
        style={{ transformOrigin: "50% 88%", willChange: "transform" }}
        className="relative z-10 h-full w-full transition-transform duration-150 group-hover:scale-[1.035]"
      >
        {/* Crisp Hand-Inked Toei Wano/Egghead Anime Going Merry Oak Barrel Cutout */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/nakama/barrel-oath-anime.png"
          alt="Going Merry weathered oak pirate barrel"
          draggable={false}
          className="pointer-events-none h-full w-full object-contain"
          style={{
            filter: rouletteActive
              ? "drop-shadow(0 14px 20px rgba(0,0,0,0.82)) drop-shadow(0 0 14px rgba(244,63,94,0.55))"
              : dawnBroken
                ? "drop-shadow(0 14px 20px rgba(0,0,0,0.75)) drop-shadow(0 0 16px rgba(251,191,36,0.52))"
                : isDark
                  ? "drop-shadow(0 14px 22px rgba(0,0,0,0.88)) brightness(0.95) contrast(1.06)"
                  : "drop-shadow(0 14px 20px rgba(0,0,0,0.78)) contrast(1.04)",
          }}
        />

        {/* EXPANDING LID RIM SHOCKWAVE RING ON STOMP */}
        <div
          ref={lidFlashRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            borderColor: rouletteActive ? "#FDA4AF" : "#FEF08A",
            boxShadow: `0 0 14px ${activeHaloColor}`,
          }}
          className="pointer-events-none absolute top-[6%] left-1/2 h-[22%] w-[78%] -translate-x-1/2 rounded-[100%] border-[3px]"
        />

        {/* PERMANENT GLOWING CREW OATH SEALS LOCKED AROUND THE OAK LID */}
        <svg
          viewBox="0 0 200 72"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-[3.5%] left-1/2 h-[25%] w-[82%] -translate-x-1/2 overflow-visible"
        >
          {dawnBroken && (
            <ellipse
              cx="100"
              cy="36"
              rx="66"
              ry="20"
              fill="#FBBF24"
              fillOpacity="0.28"
              stroke="#FEF08A"
              strokeWidth="2.4"
            />
          )}

          {/* Subtle center glowing oath core on barrel lid */}
          <ellipse
            cx="100"
            cy="36"
            rx="18"
            ry="6.5"
            fill={activeHaloColor}
            fillOpacity={stomping ? "0.75" : "0.42"}
            stroke="#FFFBEB"
            strokeWidth="1.8"
          />

          {pledgedMarks.slice(0, 8).map((mark, idx, arr) => {
            const angle =
              (idx / Math.max(arr.length, 1)) * Math.PI * 2 - Math.PI / 2;
            const gx = Number((100 + Math.cos(angle) * 52).toFixed(2));
            const gy = Number((36 + Math.sin(angle) * 15.5).toFixed(2));
            return (
              <g key={mark.id}>
                {mark.isActive && (
                  <circle
                    cx={gx}
                    cy={gy}
                    r="10.5"
                    fill={mark.color}
                    fillOpacity="0.45"
                    stroke="#FFFBEB"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={gx}
                  cy={gy}
                  r={mark.isActive ? "6.8" : "5.2"}
                  fill={mark.color}
                  stroke="#090512"
                  strokeWidth="2.2"
                />
                <circle
                  cx={gx - 1.5}
                  cy={gy - 1.5}
                  r="1.6"
                  fill="#FFFBEB"
                  opacity="0.88"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* ====================================================================
          ONE PIECE EPISODE 61 ANIME PIRATE STOMP LAYER
          - Diagonal anime speed smear lines
          - Two-tone spiky Toei impact burst directly beneath slamming sole
          - Hand-inked Luffy Straw Sandal / Zoro Pirate Boot cutout slamming flat!
         ==================================================================== */}

      {/* Diagonal Motion Smear Trail */}
      <svg
        ref={smearRef}
        viewBox="0 0 180 180"
        fill="none"
        aria-hidden="true"
        style={{
          opacity: 0,
          transform: isLeft ? undefined : "scaleX(-1)",
        }}
        className="pointer-events-none absolute -top-24 left-1/2 z-20 h-36 w-36 -translate-x-1/2 overflow-visible"
      >
        <path
          d="M22 10 L76 112 M48 6 L96 106 M74 16 L114 102"
          stroke="#FFFBEB"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M34 18 L86 110 M62 12 L106 104"
          stroke={activeHaloColor}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Two-Tone Spiky Toei Sakuga Impact Starburst directly under sole! */}
      <svg
        ref={impactStarRef}
        viewBox="0 0 220 120"
        fill="none"
        aria-hidden="true"
        style={{ opacity: 0, transformOrigin: "50% 55%" }}
        className="pointer-events-none absolute -top-5 left-1/2 z-20 h-28 w-48 -translate-x-1/2 overflow-visible"
      >
        {/* Outer spiky dark-inked accent burst */}
        <path
          d="M110 8 L126 38 L174 14 L152 49 L210 56 L156 72 L188 102 L130 84 L110 112 L90 84 L32 102 L64 72 L10 56 L68 49 L46 14 L94 38 Z"
          fill={rouletteActive ? "#F43F5E" : "#FBBF24"}
          stroke="#090512"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        {/* Inner crisp bright-white core burst (classic two-tone anime impact!) */}
        <path
          d="M110 24 L121 46 L154 32 L140 54 L178 60 L142 69 L160 88 L124 76 L110 95 L96 76 L60 88 L78 69 L42 60 L80 54 L66 32 L99 46 Z"
          fill="#FFFBEB"
          stroke="#090512"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      </svg>

      {/* HAND-INKED TOEI ANIME STOMPING FOOT (Luffy Straw Sandal <-> Zoro Pirate Boot!) */}
      <div
        ref={footRigRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          transformOrigin: "58% 92%",
          willChange: "transform, opacity",
        }}
        className="pointer-events-none absolute -top-[110px] left-1/2 z-30 h-36 w-36 -translate-x-1/2 sm:-top-[132px] sm:h-44 sm:w-44"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={footSpriteSrc}
          alt=""
          draggable={false}
          className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.82)]"
        />
      </div>

      {/* Crisp Manga Hover Affordance Badge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-4 left-1/2 z-40 -translate-x-1/2 rounded-full border-2 border-[#090512] bg-[#FDE047] px-2.5 py-0.5 font-mono text-[9.5px] font-extrabold whitespace-nowrap text-[#1B1136] opacity-0 shadow-[2px_3px_0_#090512] transition-opacity duration-150 group-hover:opacity-100"
      >
        STOMP BARREL · ドン!!
      </span>
    </button>
  );
}
