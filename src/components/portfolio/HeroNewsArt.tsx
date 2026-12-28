"use client";

import React from "react";

/**
 * Lead News Coo delivery gull — white seabird with courier cap, brown leather mailbag,
 * and rolled World Economy newspapers tucked beneath its wing.
 * Fixed aspect ratio (320×210) so the sky flight path never shifts layout.
 */
export function NewsCooLeadGull({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 210"
      width="320"
      height="210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Far upper wing (raised high in glide) */}
      <path
        d="M156 96C146 66 124 34 86 18C68 10 47 9 32 15C44 24 58 31 74 37C60 36 46 39 36 45C52 51 70 54 88 57C76 60 66 65 59 71C77 75 98 76 118 82C132 86 144 93 152 101Z"
        fill="#EEF5FB"
        stroke="#211C19"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Far wing primary tip shading */}
      <path
        d="M86 18C68 10 47 9 32 15C41 21 52 27 64 31C72 26 79 22 86 18Z"
        fill="#394B61"
        stroke="#211C19"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M84 44C108 50 131 64 148 86"
        stroke="#B9CFE3"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Tail fan */}
      <path
        d="M108 128L66 138L74 146L59 151L78 156L95 151L116 142Z"
        fill="#F8FBFE"
        stroke="#211C19"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M66 138L77 143L106 136"
        stroke="#B9CFE3"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Gull body */}
      <path
        d="M104 128C121 114 148 104 178 102C204 100 227 94 241 82C250 74 261 72 269 78C275 83 274 94 267 101C256 111 239 124 218 133C192 145 157 148 128 143C117 141 108 136 104 128Z"
        fill="#FFFFFF"
        stroke="#211C19"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Belly cool sky shadow */}
      <path
        d="M114 134C144 143 186 141 216 128C236 120 250 109 261 99C245 119 216 137 180 142C151 146 127 142 114 134Z"
        fill="#C9DDEF"
      />

      {/* Orange-gold beak & expressive eye */}
      <path
        d="M270 84C284 84 297 88 304 94C295 97 282 98 268 95Z"
        fill="#EE9B2F"
        stroke="#211C19"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M271 91C283 92 293 93 299 94" stroke="#211C19" strokeWidth="1.4" />
      <circle cx="258" cy="85" r="2.7" fill="#211C19" />
      <circle cx="259" cy="84" r="0.9" fill="#FFFFFF" />

      {/* News Coo courier cap */}
      <path
        d="M236 78C241 64 257 60 270 67C274 70 276 74 275 78C264 75 249 75 236 78Z"
        fill="#235494"
        stroke="#211C19"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Cap visor */}
      <path
        d="M268 74C278 73 287 76 291 81C282 81 273 79 265 78Z"
        fill="#163868"
        stroke="#211C19"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Gold gull emblem on cap */}
      <circle cx="258" cy="70" r="3" fill="#F2C249" stroke="#211C19" strokeWidth="1.2" />

      {/* Mailbag strap across chest */}
      <path
        d="M225 103C213 118 202 135 196 151"
        stroke="#6B3D1B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M225 103C213 118 202 135 196 151"
        stroke="#211C19"
        strokeWidth="1.5"
        strokeDasharray="0"
        strokeLinecap="round"
        opacity="0.35"
      />

      {/* Leather mailbag + rolled ivory newspapers */}
      <g transform="rotate(-8 190 162)">
        {/* Rolled newspapers poking out of satchel */}
        <path
          d="M156 146L182 134L191 151L165 163Z"
          fill="#F6EBD5"
          stroke="#211C19"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <ellipse cx="160" cy="154" rx="4.5" ry="9" transform="rotate(-24 160 154)" fill="#E3D1AE" stroke="#211C19" strokeWidth="1.8" />
        <path
          d="M169 138L198 128L205 144L176 155Z"
          fill="#FBF3E4"
          stroke="#211C19"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M178 139L194 134M181 145L197 140" stroke="#211C19" strokeWidth="1.2" opacity="0.55" />
        {/* Twine wrap */}
        <path d="M174 136L182 153" stroke="#A63D2F" strokeWidth="2.2" />

        {/* Brown courier pouch */}
        <path
          d="M168 148H216C219 148 221 151 220 155L215 182C214 186 210 189 205 189H169C164 189 161 185 162 180L166 152C166 149 167 148 168 148Z"
          fill="#8E5429"
          stroke="#211C19"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Pouch shading */}
        <path
          d="M164 176C177 183 200 184 215 178L213 185C211 187 208 188 204 188H170C166 188 163 185 163 181Z"
          fill="#6B3C1A"
        />
        {/* Flap + brass clasp */}
        <path
          d="M166 150H218L213 166C201 171 183 171 168 165Z"
          fill="#A66534"
          stroke="#211C19"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <rect x="187" y="162" width="11" height="9" rx="2" fill="#E6B951" stroke="#211C19" strokeWidth="1.7" />
      </g>

      {/* Near lower sweeping wing (broad graceful arc, overlaps shoulder) */}
      <path
        d="M192 108C171 84 137 64 90 58C64 55 37 59 18 70C34 75 51 77 69 78C51 82 35 88 24 97C44 99 67 98 89 96C75 103 63 111 56 120C82 119 112 116 142 117C162 118 179 116 192 108Z"
        fill="#FFFFFF"
        stroke="#211C19"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Near wing tip charcoal accent */}
      <path
        d="M65 57C45 58 29 63 18 70C31 73 44 75 58 76C63 69 65 63 65 57Z"
        fill="#394B61"
        stroke="#211C19"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Feather contour lines */}
      <path
        d="M95 75C124 79 152 89 175 104M74 91C106 92 138 97 166 108"
        stroke="#BED3E6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Tucked webbed feet */}
      <path
        d="M134 143L123 151M143 144L133 153"
        stroke="#DE8B26"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Smaller distant News Coo gull silhouette for depth in the upper sky.
 */
export function NewsCooDistantGull({
  className,
  variant = "mid",
}: {
  className?: string;
  variant?: "mid" | "far";
}) {
  const strokeAlpha = variant === "far" ? 0.52 : 0.72;
  return (
    <svg
      viewBox="0 0 140 76"
      width="140"
      height="76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M74 36C64 21 44 10 16 11C28 19 42 26 56 32C44 33 34 36 27 41C43 43 58 43 72 45C84 46 98 44 111 38C118 35 123 32 128 31C121 28 113 27 104 29C96 19 86 12 72 8C77 16 79 25 74 36Z"
        fill="#F5FAFF"
        stroke="#211C19"
        strokeOpacity={strokeAlpha}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Tiny blue cap & mailbag hint on mid-distance gull */}
      {variant === "mid" && (
        <>
          <path
            d="M111 27C115 24 120 24 123 27C119 28 115 28 111 27Z"
            fill="#275B9E"
          />
          <rect
            x="83"
            y="43"
            width="12"
            height="9"
            rx="2"
            transform="rotate(-8 83 43)"
            fill="#8E5429"
            stroke="#211C19"
            strokeOpacity="0.65"
            strokeWidth="1.3"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Curled loose newsprint sheet drifting on the wind.
 * Distant sheets use narrower silhouettes and lighter ink.
 */
export function FlyingNewsSheet({
  className,
  variant = "mid",
}: {
  className?: string;
  variant?: "near" | "mid" | "far" | "folded";
}) {
  if (variant === "folded") {
    return (
      <svg
        viewBox="0 0 110 74"
        width="110"
        height="74"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        className={className}
      >
        {/* Back wing of folded sheet */}
        <path
          d="M14 25C36 12 62 8 92 16L82 44C56 38 32 42 12 52Z"
          fill="#E5D5B4"
          stroke="#211C19"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Front opening face */}
        <path
          d="M12 52C34 39 60 35 96 42L102 22C70 16 42 20 14 34Z"
          fill="#F6EBD5"
          stroke="#211C19"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M28 33L78 24M27 39L54 34M62 32L86 28M26 45L52 40"
          stroke="#211C19"
          strokeWidth="1.4"
          strokeOpacity="0.55"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === "far") {
    return (
      <svg
        viewBox="0 0 88 42"
        width="88"
        height="42"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        className={className}
      >
        <path
          d="M6 26C26 12 54 11 82 19L74 34C48 25 26 27 10 36Z"
          fill="#F6EBD5"
          fillOpacity="0.92"
          stroke="#211C19"
          strokeOpacity="0.38"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M22 23L65 22M24 28L55 27"
          stroke="#211C19"
          strokeOpacity="0.24"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === "near") {
    return (
      <svg
        viewBox="0 0 210 156"
        width="210"
        height="156"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        className={className}
      >
        {/* Underside fold shadow */}
        <path
          d="M24 38C76 14 140 16 196 42L178 134C126 112 72 114 16 138Z"
          fill="#DFCFAF"
          stroke="#211C19"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Swept sunlit front page */}
        <path
          d="M14 48C66 22 132 18 192 40L174 128C118 108 62 110 12 134Z"
          fill="#F6EBD5"
          stroke="#211C19"
          strokeOpacity="0.58"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Printed broadsheet rules & miniature columns */}
        <path
          d="M32 52C76 36 124 34 168 48M30 60C74 44 122 42 166 56"
          stroke="#211C19"
          strokeOpacity="0.42"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M28 74L84 62M26 84L82 72M25 94L78 83M24 104L74 94M104 64L158 72M102 74L155 82M100 84L152 92M98 94L148 102"
          stroke="#211C19"
          strokeOpacity="0.32"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // "mid"
  return (
    <svg
      viewBox="0 0 124 78"
      width="124"
      height="78"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M14 34C42 14 78 12 114 26L102 64C68 50 38 52 10 66Z"
        fill="#F6EBD5"
        stroke="#211C19"
        strokeOpacity="0.55"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Crease highlight */}
      <path
        d="M64 19L54 55"
        stroke="#D4C19C"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M26 37L54 29M24 44L52 36M22 51L48 44M68 30L98 36M66 37L96 43M64 44L92 50"
        stroke="#211C19"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Monochrome woodcut engraving of Manila Bay and a sailing vessel.
 * Drawn in currentColor so light mode prints in newsprint ink (#211C19) with
 * multiply blend and dark/Armament modes adapt cleanly without losing contrast.
 * Fixed 4:3 aspect ratio (400×300) prevents any layout shift.
 */
export function ManilaBayEngraving({ className }: { className?: string }) {
  const skyLines = [
    18, 25, 32, 39, 46, 53, 60, 67, 74, 81, 88, 95, 102, 109, 116, 123, 130,
    137, 144, 151, 158, 165,
  ];
  const waterLines = [
    184, 191, 198, 205, 212, 219, 226, 234, 242, 250, 258, 266, 274, 282,
  ];

  return (
    <svg
      viewBox="0 0 400 300"
      width="400"
      height="300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Woodcut engraving of a sailing boat crossing Manila Bay"
      className={className}
    >
      <defs>
        <clipPath id="manila-bay-clip">
          <rect x="10" y="10" width="380" height="280" />
        </clipPath>
      </defs>

      {/* Outer & inner copperplate print borders */}
      <rect
        x="4"
        y="4"
        width="392"
        height="292"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <rect
        x="9"
        y="9"
        width="382"
        height="282"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.82"
      />

      <g clipPath="url(#manila-bay-clip)">
        {/* Engraved horizontal sky hatching — lighter near the low Manila Bay sun */}
        {skyLines.map((y, idx) => (
          <line
            key={y}
            x1="10"
            y1={y}
            x2="390"
            y2={y}
            stroke="currentColor"
            strokeWidth={idx < 8 ? 0.95 : 0.72}
            strokeOpacity={idx < 8 ? 0.42 : 0.28}
            strokeDasharray={idx % 3 === 0 ? "18 4 64 5 90 4" : undefined}
          />
        ))}

        {/* Radiating engraving rays from the Manila Bay sun */}
        <g stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.34">
          <line x1="286" y1="142" x2="188" y2="28" />
          <line x1="286" y1="142" x2="232" y2="16" />
          <line x1="286" y1="142" x2="278" y2="12" />
          <line x1="286" y1="142" x2="328" y2="18" />
          <line x1="286" y1="142" x2="376" y2="48" />
          <line x1="286" y1="142" x2="390" y2="96" />
          <line x1="286" y1="142" x2="144" y2="62" />
        </g>

        {/* Sun disc & carved halo */}
        <circle
          cx="286"
          cy="142"
          r="25"
          fill="#F6EBD5"
          fillOpacity="0.72"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
        <circle
          cx="286"
          cy="142"
          r="18"
          fill="#F6EBD5"
          fillOpacity="0.9"
          stroke="currentColor"
          strokeWidth="1.2"
        />

        {/* Engraved cloud banks */}
        <path
          d="M16 74C34 59 56 58 76 66C88 56 112 56 126 68C144 64 162 72 170 84H16Z"
          fill="#F6EBD5"
          fillOpacity="0.75"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M28 76H158M44 70H128"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.45"
        />
        <path
          d="M312 68C328 56 352 54 370 64C378 60 385 62 390 67V80H306Z"
          fill="#F6EBD5"
          fillOpacity="0.7"
          stroke="currentColor"
          strokeWidth="1.3"
        />

        {/* Distant Cavite / Bataan mountains across Manila Bay */}
        <path
          d="M10 176L44 156L84 164L126 149L172 162L218 154L264 166L318 158L364 164L390 156V178H10Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1.3"
        />

        {/* Left headland: Manila seawall, historic lighthouse & bayfront palms */}
        <path
          d="M10 176L88 176L108 184H10Z"
          fill="currentColor"
          fillOpacity="0.88"
        />
        {/* Lighthouse tower */}
        <path
          d="M44 176L47 136H57L60 176Z"
          fill="#F6EBD5"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M45 164H59M46 152H58M47 142H57"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <rect
          x="46"
          y="128"
          width="12"
          height="8"
          fill="currentColor"
        />
        <path d="M44 128L52 120L60 128Z" fill="currentColor" />
        {/* Coastal palms */}
        <g stroke="currentColor" strokeLinecap="round" fill="none">
          <path d="M26 176C27 161 24 148 21 138" strokeWidth="2.2" />
          <path d="M21 138C14 134 10 137 8 142M21 138C16 130 22 126 29 129M21 138C28 134 34 138 35 144M21 138C26 141 29 147 28 151" strokeWidth="1.5" />
          <path d="M74 176C75 165 78 156 81 149" strokeWidth="1.9" />
          <path d="M81 149C74 146 69 149 67 154M81 149C79 142 86 140 92 144M81 149C88 147 93 151 94 157" strokeWidth="1.35" />
        </g>

        {/* Distant Manila Bay city silhouette on right horizon */}
        <path
          d="M308 176V165H318V158H326V167H334V154H345V166H353V160H365V148H375V164H383V156H390V176Z"
          fill="currentColor"
          fillOpacity="0.62"
        />

        {/* Horizon line */}
        <line x1="10" y1="177" x2="390" y2="177" stroke="currentColor" strokeWidth="1.8" />

        {/* Engraved bay water ripples + shimmering sun reflection */}
        {waterLines.map((y, idx) => (
          <path
            key={y}
            d={`M10 ${y} Q 80 ${y - (idx % 2 === 0 ? 2.5 : -2)} 150 ${y} T 290 ${y} T 390 ${y}`}
            stroke="currentColor"
            strokeWidth={0.95 + idx * 0.08}
            strokeOpacity={0.34 + idx * 0.032}
            strokeDasharray={idx % 2 === 0 ? "26 6 44 7 22 8" : "18 9 52 6 30 7"}
          />
        ))}
        {/* Sun reflection column on water */}
        <g stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" strokeLinecap="round">
          <line x1="272" y1="184" x2="302" y2="184" />
          <line x1="266" y1="193" x2="306" y2="193" />
          <line x1="274" y1="203" x2="298" y2="203" />
          <line x1="262" y1="214" x2="310" y2="214" />
          <line x1="270" y1="227" x2="300" y2="227" />
        </g>

        {/* Two tiny gulls above the bay */}
        <path
          d="M114 96C118 91 123 91 126 95C130 91 135 91 138 96"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M150 78C153 74 157 74 160 77C163 74 167 74 170 78"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />

        {/* Sailing caravel / brigantine — woodcut hero subject */}
        <g>
          {/* Rigging shrouds & stays */}
          <path
            d="M204 82L156 175M204 82L252 192M248 112L286 196M204 82L248 112M138 196L204 82"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeOpacity="0.82"
          />

          {/* Main mast & foremast */}
          <line x1="204" y1="74" x2="204" y2="210" stroke="currentColor" strokeWidth="3.2" />
          <line x1="248" y1="104" x2="248" y2="208" stroke="currentColor" strokeWidth="2.5" />
          {/* Yards */}
          <line x1="168" y1="104" x2="234" y2="100" stroke="currentColor" strokeWidth="2.4" />
          <line x1="158" y1="142" x2="240" y2="137" stroke="currentColor" strokeWidth="2.6" />
          <line x1="226" y1="130" x2="274" y2="127" stroke="currentColor" strokeWidth="2.2" />

          {/* Streaming masthead pennant */}
          <path
            d="M204 75C192 71 178 73 166 78C178 79 191 81 204 81Z"
            fill="currentColor"
          />

          {/* Main topsail (billowing left-to-right with woodcut cross-hatching) */}
          <path
            d="M172 104C160 116 158 130 163 141L233 137C226 125 227 112 232 100Z"
            fill="#F6EBD5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M170 112C190 111 210 110 227 108M166 121C188 120 210 118 228 117M164 130C188 129 211 127 230 126"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <path
            d="M214 101C210 114 210 126 216 138M222 101C218 113 219 125 224 137"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeOpacity="0.52"
          />

          {/* Main lower square sail */}
          <path
            d="M161 143C147 161 146 181 154 196L235 190C226 174 227 156 236 139Z"
            fill="#F6EBD5"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Sail shading lines & seam bands */}
          <path
            d="M156 154C181 153 208 151 231 149M152 165C178 164 206 162 229 160M151 176C178 175 206 173 230 171M153 187C180 185 207 183 232 181"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.55"
          />
          <path
            d="M212 141C206 158 206 175 214 191M221 140C215 157 215 174 223 190M228 140C222 156 223 173 230 189"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />

          {/* Foresail */}
          <path
            d="M229 130C220 148 220 168 228 186L275 182C267 165 268 146 273 128Z"
            fill="#F6EBD5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M226 142L269 139M224 154L268 151M225 166L270 163M227 177L272 174M258 129C254 147 254 164 261 182"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.55"
          />

          {/* Forward jib sail */}
          <path
            d="M250 112L305 187L267 189C265 162 259 136 250 112Z"
            fill="#F6EBD5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M260 139L286 177M264 156L294 184"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.48"
          />

          {/* Bowsprit */}
          <line x1="274" y1="202" x2="316" y2="184" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />

          {/* Wooden hull with gunwale & strakes */}
          <path
            d="M126 196L146 194L154 202L252 200L284 196L290 202C280 220 264 232 238 234H162C142 234 130 221 126 196Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Carved white hull trim & portholes */}
          <path
            d="M135 206C174 211 232 211 281 205"
            stroke="#F6EBD5"
            strokeWidth="2"
          />
          <path
            d="M144 217C180 221 228 221 271 216"
            stroke="#F6EBD5"
            strokeWidth="1.2"
            strokeOpacity="0.72"
          />
          <circle cx="174" cy="212" r="2.2" fill="#F6EBD5" />
          <circle cx="196" cy="213" r="2.2" fill="#F6EBD5" />
          <circle cx="218" cy="213" r="2.2" fill="#F6EBD5" />
          <circle cx="240" cy="212" r="2.2" fill="#F6EBD5" />

          {/* Foam wake & foreground engraved wave crests */}
          <path
            d="M104 234C126 226 150 238 176 234C202 230 228 238 256 234C276 231 298 235 316 240"
            stroke="#F6EBD5"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M96 238C124 228 152 243 184 237C214 231 246 243 278 237C298 233 316 238 330 244"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M66 254C108 242 146 260 192 250C234 241 278 258 326 248C348 244 368 248 386 254"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M36 271C84 260 136 277 190 267C242 257 294 274 352 264"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
