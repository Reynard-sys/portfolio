/** The marks drawn for this site: its logo, the straw hat, and the sun and moon of the theme switch. */

type Props = { className?: string };

const INK = "#1b1136";

/** An R for Rey, wearing the straw hat. */
export function SiteLogo({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path
        d="M17 25h18.5c8 0 13 4.5 13 11.2 0 4.7-2.4 8.2-6.5 9.9L49 58H36.6l-5.8-10H28v10H17Z"
        fill="#fff"
        stroke={INK}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path
        d="M28 33.8h6.3c2.3 0 3.500 1.100 3.500 3s-1.200 3-3.500 3H28Z"
        fill="#6d28d9"
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <g transform="rotate(-9 30 22)" stroke={INK} strokeWidth="3.2" strokeLinejoin="round">
        <path d="M15.5 23C15.5 11.5 21 5 30.5 5s15 6.5 15 18Z" fill="#fbbf24" />
        <path d="M15.6 21.5c.1-2.5.5-4.700 1.200-6.700 8.500 2.400 19 2.400 27.400 0 .7 2 1.100 4.200 1.200 6.700l-14.900 3Z" fill="#d91b3c" />
        <path
          d="M4.500 24.600c0-2.900 4.900-4.400 11.300-4.400 8.900 2.400 20.500 2.400 29.400 0 6.400 0 11.300 1.500 11.300 4.400 0 4.200-11.600 6.600-26 6.600s-26-2.400-26-6.600Z"
          fill="#fbbf24"
        />
      </g>
    </svg>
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

/** Day: a sun with rays that curl like a Devil Fruit's skin. */
export function SunMark({ className }: Props) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <g fill="#f97316" stroke={INK} strokeWidth="2.200" strokeLinejoin="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
          <path key={turn} transform={`rotate(${turn} 20 20)`} d="M15.200 10.500C15.600 6.500 18 3.600 22.600 2.200c-.8 2.900.5 5 2.300 8.300Z" />
        ))}
      </g>
      <circle cx="20" cy="20" r="10.800" fill="#fbbf24" stroke={INK} strokeWidth="2.400" />
      <path d="M20.300 20.200c1.500-1 3 .5 2.400 2.200-.8 2.300-4.400 2.500-6 .3-2-2.800-.2-6.900 3.500-7.500 3-.5 5.600 1 6.700 3.300" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
    </svg>
  );
}

/** Night: a moon carrying the same curl. */
export function MoonMark({ className }: Props) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <path
        d="M24.500 4.600C15.300 2.800 5.600 9.700 5 19.700c-.6 9.200 6.700 16.300 15.500 15.800 6.600-.4 11.900-4.600 13.900-10.300-4.900 2.500-11 1.300-13.900-3.200-3.700-5.700-1.700-13.400 4-17.400Z"
        fill="#c4b5fd"
        stroke={INK}
        strokeWidth="2.400"
        strokeLinejoin="round"
      />
      <path d="M14.600 23.400c1.600-.8 3 .8 2.300 2.400-1 2.200-4.500 2-5.800-.3-1.500-2.700-.2-6 2.300-7.200" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
      <path d="m30.200 8.200 1.500 3.700 3.700 1.500-3.700 1.500-1.500 3.700-1.500-3.700-3.700-1.500 3.700-1.500Z" fill="#fbbf24" stroke={INK} strokeWidth="1.800" strokeLinejoin="round" />
    </svg>
  );
}
