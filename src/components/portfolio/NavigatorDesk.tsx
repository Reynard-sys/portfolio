import { memo, type CSSProperties, type ReactNode } from "react";

/* Everything on the desk is lit from the top left, like the relief textures. */

const CHARTS: Array<{ src: string; style: CSSProperties; wide?: boolean }> = [
  { src: "chart-a", style: { left: "-2%", top: "2.5%", rotate: "-2.5deg" } },
  { src: "chart-b", style: { left: "29%", top: "-3%", rotate: "2deg" }, wide: true },
  { src: "chart-c", style: { right: "-7%", top: "31%", rotate: "8deg" }, wide: true },
  { src: "chart-c", style: { left: "-9%", top: "45%", rotate: "-7deg" }, wide: true },
  { src: "chart-b", style: { right: "-3%", bottom: "2%", rotate: "-4deg" } },
  { src: "chart-a", style: { left: "33%", bottom: "-5%", rotate: "3deg" }, wide: true },
];

function Tool({
  className,
  viewBox,
  children,
}: {
  className: string;
  viewBox: string;
  children: ReactNode;
}) {
  return (
    <svg viewBox={viewBox} className={`op-desk-item absolute ${className}`}>
      {children}
    </svg>
  );
}

const BOXWOOD = { fill: "#e9bd6c", stroke: "#6b4116", strokeWidth: 2 } as const;

const RULER_TICKS_D = Array.from(
  { length: 27 },
  (_, i) => `M52 ${18 + i * 10}h-${i % 5 ? 9 : 17}`
).join("");

const PROTRACTOR_TICKS_D = Array.from({ length: 17 }, (_, i) => {
  const a = ((i + 1) * 10 * Math.PI) / 180;
  const r = i % 3 === 2 ? 80 : 87;
  return `M${(105 - Math.cos(a) * 95).toFixed(1)} ${(108 - Math.sin(a) * 95).toFixed(1)}L${(105 - Math.cos(a) * r).toFixed(1)} ${(108 - Math.sin(a) * r).toFixed(1)}`;
}).join("");

function CrumpledPaper({ className }: { className: string }) {
  return (
    <Tool className={className} viewBox="0 0 80 74">
      <path d="M14 20 32 6l20 5 17 12 5 21-13 19-22 6-20-7L5 42Z" fill="#efe9d3" stroke="#6f6a55" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="m32 6 6 18L14 20l10 20L5 42l22 6-8 14 24-9-4 16 18-17 4 11-2-20 15 1-17-13 12-8-21 3 4-15-14 13" fill="#d3ccb1" stroke="#8f8970" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="m38 24 10 7-5 22-16-5-3-8Z" fill="#faf6e6" />
    </Tool>
  );
}

function Tangerine({ className }: { className: string }) {
  return (
    <Tool className={className} viewBox="0 0 90 90">
      <circle cx="44" cy="52" r="32" fill="#ee7d1c" />
      <path d="M72 38a32 32 0 0 1-54 32 34 34 0 0 0 54-32Z" fill="#b94d0d" opacity=".75" />
      <ellipse cx="33" cy="39" rx="10" ry="6" fill="#ffc27a" opacity=".85" transform="rotate(-32 33 39)" />
      <path d="M44 26c2-6 5-9 8-11" stroke="#4d3a17" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M47 24C54 8 70 5 84 10 78 23 62 30 47 24Z" fill="#4f8a35" />
      <path d="M49 23c10-7 20-10 32-12" stroke="#2c5a20" strokeWidth="1.8" fill="none" />
    </Tool>
  );
}

/**
 * Navigator's desk behind the Captain's Logbook: overlapping charts, drafting
 * tools and discarded drafts. Decorative only, so it is hidden from assistive
 * tech and ignores the pointer.
 */
export const NavigatorDesk = memo(function NavigatorDesk() {
  return (
    <div
      aria-hidden="true"
      style={{ contain: "layout style paint" }}
      className="op-navigator-desk pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {CHARTS.map((chart, i) => (
        <div
          key={i}
          className={`op-desk-chart absolute ${chart.wide ? "hidden md:block" : ""}`}
          style={{ ...chart.style, backgroundImage: `url("/textures/${chart.src}.webp")` }}
        />
      ))}

      {/* Set square, top right */}
      <Tool className="top-[4%] right-[9%] hidden w-[140px] rotate-[14deg] lg:block" viewBox="0 0 170 210">
        <path fillRule="evenodd" d="M150 8v192H14ZM126 86v90H62Z" {...BOXWOOD} strokeLinejoin="round" />
        <path d="M142 34h-8M142 52h-5M142 70h-8M142 88h-5M142 106h-8M142 124h-5M142 142h-8M142 160h-5M142 178h-8" stroke="#6b4116" strokeWidth="1.6" />
      </Tool>

      {/* Dividers, left of the book */}
      <Tool className="top-[33%] left-[1.5%] hidden w-[92px] rotate-[16deg] xl:block" viewBox="0 0 110 230">
        <path d="M52 34 20 170l-4 46 14-42 32-128ZM58 34l32 136 4 46-14-42L48 46Z" fill="#3c3a40" stroke="#17151a" strokeWidth="2" strokeLinejoin="round" />
        <path d="M54 44 26 160" stroke="#8f8c96" strokeWidth="2" />
        <path d="M30 128q25 14 50 0" stroke="#c9973c" strokeWidth="5" fill="none" />
        <circle cx="55" cy="32" r="13" fill="#d9a441" stroke="#5a3a10" strokeWidth="2" />
        <rect x="50" y="4" width="10" height="18" rx="4" fill="#d9a441" stroke="#5a3a10" strokeWidth="2" />
        <circle cx="51" cy="28" r="4" fill="#ffe6a6" />
      </Tool>

      {/* Ruler, right of the book */}
      <Tool className="top-[60%] right-[8%] hidden w-[46px] rotate-[-5deg] xl:block" viewBox="0 0 56 300">
        <rect x="4" y="4" width="48" height="292" rx="3" {...BOXWOOD} />
        <path d={RULER_TICKS_D} stroke="#6b4116" strokeWidth="1.6" />
        <circle cx="18" cy="24" r="5" fill="#6b3418" />
      </Tool>

      {/* Protractor, bottom left */}
      <Tool className="bottom-[3%] left-[25%] hidden w-[170px] rotate-[-12deg] md:block" viewBox="0 0 210 116">
        <path fillRule="evenodd" d="M6 108a99 99 0 0 1 198 0ZM52 90h106a55 55 0 0 0-106 0Z" {...BOXWOOD} strokeLinejoin="round" />
        <path d={PROTRACTOR_TICKS_D} stroke="#6b4116" strokeWidth="1.6" />
      </Tool>

      {/* Ink bottle and quill, bottom right */}
      <Tool className="right-[24%] bottom-[2%] w-[120px] md:w-[170px]" viewBox="0 0 220 130">
        <circle cx="44" cy="82" r="34" fill="#25222d" stroke="#0e0c12" strokeWidth="2" />
        <circle cx="44" cy="82" r="19" fill="#4a4558" stroke="#0e0c12" strokeWidth="2" />
        <circle cx="44" cy="82" r="13" fill="#08070c" />
        <path d="M20 66a30 30 0 0 1 20-14" stroke="#9e98b4" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M78 110C104 74 150 28 212 10c-8 40-52 76-112 88Z" fill="#f5f0df" stroke="#6f6a55" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M66 122C100 84 150 40 204 15" stroke="#8a8166" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="m128 88 6-16m16 6 4-19m16 6 4-18M110 80l-2-9m26-12-3-12m27-8-3-11" stroke="#a69e82" strokeWidth="1.6" />
      </Tool>

      <CrumpledPaper className="bottom-[5%] left-[6%] w-[62px] rotate-[20deg] md:w-[76px]" />
      <CrumpledPaper className="bottom-[2%] left-[13%] hidden w-[60px] rotate-[-40deg] md:block" />
      <CrumpledPaper className="top-[22%] right-[4%] hidden w-[60px] rotate-[-30deg] md:block" />
      <Tangerine className="bottom-[2%] left-[43%] w-[58px] md:w-[72px]" />
      <Tangerine className="bottom-[4.5%] left-[48.5%] hidden w-[64px] rotate-[70deg] md:block" />

      <div className="op-desk-light absolute inset-0" />
    </div>
  );
});
