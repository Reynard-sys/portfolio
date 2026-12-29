/** The marks drawn for this site: its logo, the straw hat icon, and the sun and moon of the theme switch. */

type Props = { className?: string };

const INK = "#1b1136";

/** Rey's own skull, wearing the straw hat. */
export function SiteLogo({ className }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/images/player-one/skull-hat.webp" alt="" width={176} height={159} draggable={false} className={`object-contain ${className ?? ""}`} />
  );
}

/** Line art on Lucide's 24 unit grid, to sit beside its icons. */
export function StrawHatIcon({ className }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6.300 14.300C6.300 8.300 8.500 5 12 5s5.700 3.300 5.700 9.300" />
      <path d="M6.700 11c1.500.7 3.300 1 5.300 1s3.800-.3 5.300-1" />
      <path d="M6.300 13.200C3.700 13.700 2 14.700 2 15.900 2 17.800 6.500 19 12 19s10-1.200 10-3.100c0-1.200-1.700-2.200-4.300-2.700" />
      <path d="M6.300 14.300c1.500.8 3.500 1.200 5.700 1.200s4.200-.4 5.700-1.200" />
    </svg>
  );
}
