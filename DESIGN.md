---
version: "1.0"
name: "onepiece-duality-portfolio"
description: "A One Piece themed personal developer portfolio built around an iconic Light/Dark duality. Light Mode embodies Sun God Nika (Gear 5): crisp manga-paper white (#FCFBF8), vibrant Awakening Violet (#6D28D9), puffy two-tone cel-shaded hagoromo clouds, hard offset shadows, and spring-physics Sakuga VFX impact frames. Dark Mode embodies Marshall D. Teach (Blackbeard): pitch-obsidian Yami Abyssal Void (#08050E), glowing Yami Vortex Purple (#A855F7), Sovereign Gold (#F59E0B), tectonic Gura Gura fracture lines, and dark-smoke gravity bursts. Layout blends modular anime bento showcase grids with multi-plane scroll parallax while maintaining strict WCAG 2.1 AA legibility and plain-at-rest control discipline."

modes:
  default: light
  light:
    id: gear-5
    label: "Dawn (Gear 5)"
    attribute: "data-theme='gear5'"
  dark:
    id: blackbeard
    label: "Eclipse (Blackbeard)"
    attribute: "data-theme='blackbeard'"

colors:
  light:
    canvas: "#FCFBF8"
    surface-1: "#FFFFFF"
    surface-2: "#F3EEFF"
    surface-3: "#E9DFFC"
    ink: "#1B1136"
    ink-muted: "#594A82"
    ink-subtle: "#6F5F9A"
    primary: "#6D28D9"
    primary-hover: "#5B21B6"
    primary-soft: "#DDD6FE"
    on-primary: "#FFFFFF"
    accent: "#D91B7A"
    on-accent: "#FFFFFF"
    border-ink: "#1B1136"
    border-subtle: "#DDD4F8"
    shadow-cel: "#C4B5FD"
    cloud-fill: "#FFFFFF"
    cloud-shade: "#D8CCF8"
    semantic-success: "#15803D"
    semantic-error: "#C81E1E"
    semantic-warning: "#B45309"
    scrim: "rgba(27, 17, 54, 0.56)"
  dark:
    canvas: "#08050E"
    surface-1: "#120C1F"
    surface-2: "#1C1230"
    surface-3: "#261842"
    ink: "#F5F2FF"
    ink-muted: "#B4A7D6"
    ink-subtle: "#8E7DB8"
    primary: "#A855F7"
    primary-hover: "#C084FC"
    primary-soft: "#3B1764"
    on-primary: "#08050E"
    accent: "#F59E0B"
    on-accent: "#08050E"
    quake-crack: "#E0F2FE"
    border-ink: "#A855F7"
    border-subtle: "#2E1E4D"
    shadow-cel: "#4C1D95"
    smoke-fill: "#140D1F"
    smoke-shade: "#4C1D95"
    semantic-success: "#4ADE80"
    semantic-error: "#F87171"
    semantic-warning: "#FBBF24"
    scrim: "rgba(4, 2, 10, 0.78)"

sakuga_vfx:
  light:
    css:
      --sk-card: "#FFFFFF"
      --sk-ink: "#1B1136"
      --sk-dim: "#594A82"
      --sk-soft: "#C4B5FD"
      --sk-pri: "#6D28D9"
      --sk-pri-ink: "#1B1136"
      --sk-acc: "#D91B7A"
      --sk-track: "#DDD4F8"
      --sk-r: "16px"
      --sk-bw: "3px"
      --sk-sh: "6px 7px 0 #C4B5FD"
      --sk-btn-line: "#1B1136"
      --sk-on-pri: "#FFFFFF"
    canvas_palette:
      fill: "#FFFFFF"
      shade: "#D8CCF8"
      line: "#6D28D9"
      accent: "#D91B7A"
      ink: "#1B1136"
      sfx: ["#1B1136", "#FFFFFF"]
    signature_sfx: ["ドン", "ポン", "シュッ", "カチッ"]
  dark:
    css:
      --sk-card: "#120C1F"
      --sk-ink: "#F5F2FF"
      --sk-dim: "#B4A7D6"
      --sk-soft: "#4C1D95"
      --sk-pri: "#A855F7"
      --sk-pri-ink: "#F5F2FF"
      --sk-acc: "#F59E0B"
      --sk-track: "#2E1E4D"
      --sk-r: "14px"
      --sk-bw: "3px"
      --sk-sh: "6px 7px 0 #4C1D95"
      --sk-btn-line: "#A855F7"
      --sk-on-pri: "#08050E"
    canvas_palette:
      fill: "#140D1F"
      shade: "#4C1D95"
      line: "#A855F7"
      accent: "#F59E0B"
      ink: "#E0F2FE"
      sfx: ["#F5F2FF", "#08050E"]
    signature_sfx: ["ゴゴゴゴ", "ズザッ", "ドン", "カチッ"]

typography:
  display-xl:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "72px"
    mobileSize: "40px"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  display-lg:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "48px"
    mobileSize: "32px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "32px"
    mobileSize: "24px"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "22px"
    mobileSize: "19px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body-lg:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "18px"
    mobileSize: "16px"
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "16px"
    mobileSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0"
  body-sm:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "14px"
    mobileSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0"
  caption:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "13px"
    mobileSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.01em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "14px"
    mobileSize: "13px"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0"
  sfx-burst:
    fontFamily: "Dela Gothic One, sans-serif"
    fontSize: "56px"
    mobileSize: "36px"
    fontWeight: 400
    lineHeight: 1.0
    letterSpacing: "0.02em"

rounded:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "22px"
  xl: "28px"
  pill: "9999px"

spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  section: "96px"

motion:
  spring_toon:
    stiffness: 340
    damping: 16
    overshoot: 1.22
  spring_gravity:
    stiffness: 260
    damping: 22
    overshoot: 1.06
  impact_frame_ms: 140
  parallax_layers:
    sky_bg: 0.15
    cloud_mid: 0.4
    bento_foreground: 1.0
    foreground_wisps: 1.25

components:
  button-primary:
    element: "<sakuga-button>"
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    border: "3px solid {colors.border-ink}"
    shadow: "6px 7px 0 {colors.shadow-cel}"
    rounded: "{rounded.md}"
    padding: "14px 28px"
  button-secondary:
    element: "<sakuga-button variant='secondary'>"
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    border: "2px solid {colors.border-subtle}"
    shadow: "4px 5px 0 {colors.shadow-cel}"
    rounded: "{rounded.md}"
    padding: "12px 22px"
  bento-project-card:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    border: "2.5px solid {colors.border-ink}"
    shadow: "6px 7px 0 {colors.shadow-cel}"
    rounded: "{rounded.lg}"
    padding: "24px"
  bento-metric-tile:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    border: "1.5px solid {colors.border-subtle}"
    rounded: "{rounded.lg}"
    padding: "20px"
  theme-duality-toggle:
    element: "<sakuga-toggle>"
    backgroundColor: "{colors.surface-1}"
    activeFill: "{colors.primary}"
    rounded: "{rounded.pill}"
    height: "44px"
  log-pose-nav:
    backgroundColor: "{colors.canvas}"
    borderBottom: "2px solid {colors.border-subtle}"
    height: "72px"
    padding: "0 24px"
  devil-fruit-tabs:
    element: "<sakuga-tabs>"
    backgroundColor: "{colors.surface-2}"
    activeIndicator: "{colors.primary}"
    rounded: "{rounded.pill}"
  den-den-input:
    element: "<sakuga-input>"
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    border: "2.5px solid {colors.border-ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
---

# Design System: One Piece Duality Portfolio

This `DESIGN.md` is the canonical visual source of truth for AI coding agents, design tools, and frontend engineers building the One Piece personal developer portfolio. It follows the dual-layer `DESIGN.md` standard (normative YAML tokens above, contextual prose and guardrails below) and maps directly to the full engineering spec in `docs/dsd-onepiece-portfolio.md`.

## 1. Visual Theme & Atmosphere

The site tells one cohesive One Piece story through a deliberate **Dawn vs. Eclipse duality** where theme toggling transforms both palette and physical animation personality without breaking layout stability or readability:

- **Light Mode: Dawn / Gear 5 (Sun God Nika).** Bright manga-paper lightness, elastic rubber-hose energy, billowing white hagoromo cloud collars, crisp royal purple linework, and joyous two-tone cel shading. The mood is inventive, weightless, and kinetic, inspired by modern anime editorial parallax websites and Sakuga key-animation impact frames.
- **Dark Mode: Eclipse / Blackbeard (Yami Yami + Gura Gura).** Pitch-obsidian abyssal darkness infused with gravitational violet smoke, Marshall Sovereign Gold accents, and razor-sharp white-ice quake fracture lines. The mood shifts from buoyant toon-force to heavy, imposing pirate-emperor gravitas while preserving identical grid geometry and WCAG AA contrast.

**Core Discipline (Plain at Rest, Explosive on Action):** Following Sakuga VFX principles, interactive surfaces remain crisp, structured, and immediately scannable at rest. No endless idle jiggling or noisy rainbow gradients. The anime spectacle erupts on intentional user interaction (button clicks, theme flip, scrolling through parallax hero planes, switching project arcs, submitting a message).

## 2. Color Palette & Roles

Every color pair is verified mathematically against WCAG 2.1 Level AA (minimum 4.5:1 for normal text, 3:1 for large display and UI graphics). Never invent arbitrary shades of purple or gray outside these roles.

### Light Mode: Gear 5 (White + Purple Awakening)

- **Cloud Paper White (`#FCFBF8`):** Primary page canvas. Slightly warmer than clinical pure white so pure-white cloud silhouettes and lifted cards pop naturally.
- **Hagoromo Pure White (`#FFFFFF`):** Elevated bento cards, modal dialogs, and Sakuga control surfaces.
- **Mist Lavender Tint (`#F3EEFF`):** Secondary bento tiles, code badges, and subtle section alternating bands.
- **Deep Nika Ink (`#1B1136`):** Primary headlines, body copy, and bold manga ink borders (17.20:1 contrast on canvas).
- **Cloud Shadow Violet (`#594A82`):** Secondary descriptions, timestamps, and metadata (7.44:1 contrast on canvas; 6.78:1 on Mist Lavender).
- **Awakening Violet (`#6D28D9`):** Primary brand accent, active tab fills, Sakuga primary linework, and interactive links (6.87:1 on canvas; white text on violet achieves 7.10:1).
- **Haki Impact Magenta (`#D91B7A`):** Strictly scarce punch accent reserved for Sakuga impact ticks, success checkmarks, active focus rings, and lightning sparks (4.62:1 on canvas).
- **Lavender Cel Shadow (`#C4B5FD`):** Solid zero-blur hard offset shadows (`6px 7px 0`) and cloud underside shading.
- **Subtle Lavender Hairline (`#DDD4F8`):** Structural dividers, quiet bento borders, and slider tracks.
- **Feedback Tokens:** Log Pose Emerald (`#15803D`, 5.02:1 on white) for success; Buster Call Crimson (`#C81E1E`, 5.74:1 on white) for errors; Grand Line Amber (`#B45309`, 5.02:1 on white) for bounty warnings.

### Dark Mode: Blackbeard (Yami Abyssal Void + Gura Quake)

- **Yami Abyssal Void (`#08050E`):** Primary page canvas. Deepest obsidian with a faint dark-fruit violet pull, never flat `#000000`.
- **Dark Vortex Panel (`#120C1F`):** Elevated bento cards, form containers, and Sakuga control bodies.
- **Black Hole Mantle (`#1C1230`):** Featured bounty cards, hovered containers, and active navigation pills.
- **Gura Quake White (`#F5F2FF`):** Primary headlines and body text (18.32:1 contrast on canvas).
- **Abyssal Ash Lavender (`#B4A7D6`):** Secondary copy and card metadata (9.09:1 on canvas; 8.01:1 on Black Hole Mantle).
- **Yami Vortex Purple (`#A855F7`):** Primary interactive accent, glowing comic card outlines, and focus rings (5.11:1 on canvas; dark `#08050E` text on `#A855F7` achieves 5.11:1).
- **Marshall Sovereign Gold (`#F59E0B`):** Scarce pirate-emperor highlight for bounty values, active checkmarks, impact wedges, and key callouts (9.42:1 on canvas).
- **Gura Seismic Fracture (`#E0F2FE`):** Crisp ice-white line bursts rendered exclusively on the Sakuga VFX canvas during quake impacts.
- **Abyssal Cel Shadow (`#4C1D95`):** Hard offset shadows (`6px 7px 0`) and dark smoke shading, preserving manga ink dimensionality on dark surfaces.
- **Feedback Tokens:** Emerald Glow (`#4ADE80`, 10.97:1 on panel) for success; Crimson Alert (`#F87171`, 6.91:1 on panel) for errors; Gold Warning (`#FBBF24`, 11.46:1 on panel) for warnings.

### Sakuga VFX Synchronization

When switching between `data-theme="gear5"` and `data-theme="blackbeard"`, update both `:root` `--sk-*` CSS custom properties and `window.SakugaFX.P` so canvas-drawn smoke puffs, impact bursts, and manga SFX lettering match the active Yonko world immediately.

## 3. Typography Rules

Avoid generic developer defaults (Inter, Roboto, Space Grotesk). The portfolio pairs an elastic, high-character display sans with a razor-clean geometric body family and technical monospace bounty typography:

- **Display & Headings: `Bricolage Grotesque` (Weights 700 and 800).** Playful optical ink traps and bouncy proportions echo Gear 5 rubberiness at display sizes while feeling bold and monumental in Blackbeard dark mode. Tight negative tracking (`-0.035em` at 72px down to `-0.015em` at 22px) creates manga poster impact.
- **Body & Interface: `Plus Jakarta Sans` (Weights 400, 500, and 600).** Clean, open apertures keep paragraphs effortless to scan under 75 characters per line.
- **Technical Data & Bounties: `JetBrains Mono` (Weight 500).** Reserved exclusively for project bounty valuations (`฿ 1,500,000,000`), tech stack versions, Grand Line coordinates, and code snippets.
- **Canvas Impact Lettering: `Dela Gothic One` (Weight 400).** Used exclusively for transient Sakuga manga SFX bursts (`ドン`, `ポン`, `ゴゴゴゴ`) and hero decorative stamps, never for readable UI navigation or body paragraphs.

| Role | Family | Desktop / Mobile | Weight | Line Height | Tracking | Usage |
|---|---|---|---|---|---|---|
| Display XL | Bricolage Grotesque | 72px / 40px | 800 | 1.02 | -0.035em | Parallax Hero main title |
| Display LG | Bricolage Grotesque | 48px / 32px | 800 | 1.08 | -0.025em | Major section headings |
| Headline | Bricolage Grotesque | 32px / 24px | 700 | 1.18 | -0.02em | Featured project / arc titles |
| Card Title | Bricolage Grotesque | 22px / 19px | 700 | 1.25 | -0.015em | Bento card headings |
| Body LG | Plus Jakarta Sans | 18px / 16px | 500 | 1.55 | -0.005em | Hero lead & section intros |
| Body | Plus Jakarta Sans | 16px / 15px | 400 | 1.60 | 0 | Standard narrative paragraphs |
| Body SM | Plus Jakarta Sans | 14px / 13px | 500 | 1.50 | 0 | Card summaries, nav links |
| Caption | Plus Jakarta Sans | 13px / 12px | 600 | 1.40 | 0.01em | Badges, metadata, labels |
| Mono | JetBrains Mono | 14px / 13px | 500 | 1.45 | 0 | Bounty figures, stack tags, code |

**Typographic Guardrails:** Keep prose measure at `65ch` to `75ch`. Never use ALL-CAPS tracked eyebrows above every section. Never highlight a single random word in a headline with a different color or italic just for decoration.

## 4. Layout Principles & Bento-Parallax Architecture

Inspired by anime editorial showcase sites, the portfolio combines **multi-plane scroll parallax storytelling** in the Hero with a **structured asymmetric Bento Grid** for showcasing projects, skills, and biography:

- **Base Unit:** Strictly `4px` spatial rhythm (`4, 8, 12, 16, 24, 32, 48, 96`).
- **Container Constraints:** Max content width `1240px` centered on Desktop Standard (`1024px` to `1439px`) and `1360px` on Large Display (`1440px+`), with `96px` vertical breathing room between major chapters (`56px` on mobile).
- **Hero Parallax Stage:** Full-bleed viewport (`min-height: 92svh`) organized into four depth planes moving via GPU-composited `transform: translate3d`:
  1. Sky Backdrop (`0.15x` scroll speed): Soft Gear 5 daylight manga halftone or Blackbeard eclipse starfield.
  2. Mid-Ground Cloud / Smoke Ring (`0.40x` scroll speed): Layered SVG two-tone cel-shaded hagoromo clouds (Light) or swirling Yami darkness tendrils (Dark).
  3. Foreground Hero Content (`1.0x` scroll speed): Left-aligned bold Bricolage Grotesque display title, concise engineer pitch, and primary `<sakuga-button>` CTA paired with a framed hero illustration or live interactive showcase tile.
  4. Foreground Accent Wisps (`1.25x` scroll speed): Sparse floating cloud curls or quake shards positioned strictly outside text columns so copy contrast is never obstructed.
- **Modular Bento Grid (Projects & About):** A 12-column desktop grid composed into asymmetrical tiles (e.g., `7+5`, `4+4+4`, `8+4`, `6+6`) with `24px` gutters. Large `2x2` hero project cards pair interactive previews with bounty tags; compact `1x1` tiles highlight live stats, favorite stack tools, or current availability.

## 5. Depth, Elevation & Cel-Shading

Instead of blurry gray SaaS drop shadows, depth uses **two-tone anime cel shading**:

- **Level 0 (Flat Canvas):** `#FCFBF8` (Light) or `#08050E` (Dark). No border, no shadow. Used for open editorial copy and parallax skies.
- **Level 1 (Quiet Bento Surface):** Surface-2 background with a crisp `1.5px` subtle border (`#DDD4F8` Light / `#2E1E4D` Dark). Used for supporting stat tiles and tags.
- **Level 2 (Manga Panel Card):** Surface-1 background with a thick `2.5px` ink border (`#1B1136` Light / `#A855F7` Dark) and a zero-blur solid cel shadow (`6px 7px 0` in `#C4B5FD` Light / `#4C1D95` Dark).
- **Level 3 (Active Press / Hover Lift):** On hover, a manga card lifts `-3px, -3px` while its hard cel shadow expands to `9px 10px 0`; on active press, it snaps down `+3px, +3px` compressing the shadow to `2px 2px 0` with spring rebound.
- **Level 4 (Overlay Modal & Toast):** Centered dialog over tinted scrim (`rgba(27,17,54,0.56)` Light / `rgba(4,2,10,0.78)` Dark), thick `3px` ink stroke, and solid `10px 10px 0` cel shadow.

### Realistic World, Manga Interface
WebGL scenes and physical props (corkboard, wanted posters, warrants, scrolls, poneglyphs, treasure chest) use realistic materials, soft directional light and layered shadows. The cel-shading levels above apply to interface chrome: panels, buttons, pills, overlays. Rules, material presets and quality tiers are in `docs/render-3d-realism.md`.

## 6. Shapes, Motion & Sakuga VFX Rules

### Physical Geometry
- **Generously Rounded Panels (`22px`):** Bento project cards and story blocks feel buoyant and cloud-soft rather than stiff corporate rectangles.
- **Tactile Rounded Controls (`16px`):** Primary buttons and text inputs carry friendly manga panel curvature matching `--sk-r: 16px`.
- **Full Pill Capsules (`9999px`):** Theme toggle, navigation chips, filter tabs, and status badges.

### Toon-Force & Yami-Gura Motion Physics
Every custom animation follows the core rules of `.agents/skills/sakuga-vfx/SKILL.md`:
1. **Two Tones and a Line (2D effects only; 3D scenes follow `docs/render-3d-realism.md`):** Drawn clouds, smoke puffs, impact stars, and quake shards use one flat fill, one flat shadow tone, and one crisp ink stroke. Zero Gaussian blur, zero soft CSS radial glow blobs.
2. **Shrink to Exit, Never Fade:** Canvas VFX particles leave by shrinking, thinning, or popping out cleanly, never by dull alpha fading.
3. **Volume-Preserving Squash & Stretch:** When a button or card squashes vertically on press (`scaleY: 0.85`), it expands horizontally (`scaleX: 1.15`) to preserve cartoon volume, then overshoots tall on spring release.
4. **Dual-Mode Spring Tuning:** Gear 5 Light Mode uses bouncier springs (`stiffness: 340, damping: 16`) with billowing cumulus smoke donuts and `ドン!` impact bursts. Blackbeard Dark Mode tightens damping (`stiffness: 260, damping: 22`) for heavier gravitational weight, firing dark smoke puffs, jagged Gura fracture shards, and `ゴゴゴゴ` rumble lettering.
5. **Strict Reduced Motion Parity:** Under `@media (prefers-reduced-motion: reduce)`, Sakuga's shared canvas drops all particle effects, scroll parallax locks to `0` offset, and theme transitions switch cleanly with instant state updates.

## 7. Component Stylings

- **Log Pose Navigation Bar:** Sticky top bar (`72px` height) with personal Jolly Roger / Straw Hat crest left, clean horizontal links center (never all-caps), and the **Dawn / Eclipse Theme Switcher** (`<sakuga-toggle>`) right.
- **Dawn / Eclipse Theme Toggle:** Custom `<sakuga-toggle>` switching between Gear 5 (Light) and Blackbeard (Dark). Flipping triggers an elastic slam, canvas cloud-or-vortex splash, and synchronized update of `document.documentElement.dataset.theme` and `window.SakugaFX.P`.
- **Primary & Secondary Buttons:** Powered by `<sakuga-button>` and `<sakuga-button variant="secondary">`. Primary buttons invert into a 140ms black-and-white manga impact frame on click, firing behind-control spiky bursts, four corner cloud puffs, and `ドン!` lettering. Calling `el.done()` lands an animated checkmark with a glint (`kira`) on successful actions.
- **Bento Bounty Project Cards:** Asymmetric showcase cards featuring a `16:10` visual preview frame, crisp `Bricolage Grotesque` title, single-line impact summary, `JetBrains Mono` stack pills, and an optional One Piece bounty-style impact metric (`฿` or live metric badge). Clicking opens a case study modal or live deployment.
- **Devil Fruit Skill Tabs:** Powered by `<sakuga-tabs>`. Selecting a category (e.g., Frontend, Backend, Creative VFX, Tools) slides and stretches the active pill indicator across tabs with a snappy landing puff.
- **Den Den Mushi Contact Form:** Uses `<sakuga-input>` fields (which kick up tiny dust puffs at the typing caret) paired with a `<sakuga-button type="submit">` and `<sakuga-toast>` status region that streaks in with a skid landing upon message delivery.
- **Interactive Tooltips:** Powered by `<sakuga-tooltip>` speech bubbles for One Piece easter eggs and technical footnotes, dismissing cleanly on `Escape`.

## 8. Do's and Don'ts

### Do
- Use semantic CSS custom properties (`--color-*`, `--sk-*`) exclusively so Gear 5 and Blackbeard modes stay 100% synchronized.
- Keep controls plain and calm at rest; reserve flashy anime bursts for deliberate user triggers.
- Preserve hard, zero-blur cel shadows and `2.5px` to `3px` manga strokes on hero interactive elements.
- Verify every foreground/background contrast ratio stays at or above WCAG 2.1 AA (`4.5:1` body, `3:1` UI graphics).
- Keep line lengths below `75ch` and touch targets at least `44px x 44px`.

### Don't
- Do not use generic AI defaults: Inter font, blurry `rgba(0,0,0,0.1)` card shadows, generic purple-to-blue mesh gradients, or tracked ALL-CAPS eyebrow labels above every heading.
- Do not use pure `#000000` black in Dark Mode; always anchor to Yami Abyssal Void (`#08050E`).
- Do not run continuous scroll-jacking or auto-looping idle animations that distract from reading or fail `prefers-reduced-motion`.
- Do not hardcode Sakuga colors inside component JS; override `--sk-*` variables and `window.SakugaFX.P` from the central theme controller.
- Do not make core navigation, project links, or form feedback depend solely on canvas animations.

## 9. Responsive Behavior & Agent Iteration Guide

### Breakpoints & Collapsing
- **Large Display (`1440px+`):** 12-column bento grid (`1360px` max width, `32px` gutters), full 4-plane hero parallax.
- **Desktop Standard (`1024px` to `1439px`):** 12-column bento grid (`1240px` max width, `24px` gutters), full hero parallax.
- **Tablet Intermediate (`640px` to `1023px`):** 8-column bento grid (`24px` margin, `20px` gutters); featured cards span 8 columns, secondary tiles stack 2-up; parallax amplitude reduced by 50%.
- **Mobile Compact (`320px` to `639px`):** 4-column single-stack layout (`16px` margin, `16px` gutters); top nav collapses into a spring-animated mobile drawer; parallax disabled for smooth native touch scrolling; Display XL scales smoothly from `72px` to `40px`.

### Tech Stack & Installed Agent Skills
- **Framework:** Next.js 15 (App Router, TypeScript) + Tailwind CSS v4 (`@tailwindcss/postcss`) + Google Fonts via `next/font/google` + unmodified Sakuga VFX custom elements loaded from `/public/sakuga/*.js`.
- **Installed UI & Design Skills in `.agents/skills/`:**
  1. **`.agents/skills/sakuga-vfx/SKILL.md`** (`finktheartist/sakuga-vfx`): Creating, theming, and frame-stepping `<sakuga-*>` controls and canvas VFX.
  2. **`.agents/skills/impeccable/SKILL.md`** (`pbakaus/impeccable`): Craft floor, UX critique, polish, hardening, and visual hierarchy audits.
  3. **`.agents/skills/emil-design-eng/SKILL.md`** (`emilkowalski/skills`, 20-skill suite): Custom cubic-bezier curves (`--ease-out`, `--ease-drawer`), animation timing budgets, choreography, and micro-interaction polish.
  4. **`.agents/skills/design-taste-frontend/SKILL.md`** (`Leonxlnx/taste-skill`): Art direction, anti-slop discipline, layout proportion checks, and real-browser verification gates.
  5. **`.agents/skills/frontend-design/SKILL.md`** (`anthropics/skills`): Distinctive studio-grade aesthetic direction.
  6. **`.agents/skills/design-md/SKILL.md`** (`google-labs-code/stitch-skills`): Semantic `DESIGN.md` token synthesis.
  7. **`.agents/skills/web-design-guidelines/SKILL.md`** (`vercel-labs/agent-skills`): Pre-ship WCAG contrast, keyboard accessibility, and responsive interface audits.

### Quick Prompt for AI Agents
> "Read `DESIGN.md` and `docs/dsd-onepiece-portfolio.md` before writing any UI code. Load `.agents/skills/sakuga-vfx/SKILL.md` when wiring `<sakuga-*>` controls. Implement both `data-theme='gear5'` (Light) and `data-theme='blackbeard'` (Dark) using semantic tokens, sync `window.SakugaFX.P` on theme change, respect `prefers-reduced-motion`, and audit against `.agents/skills/web-design-guidelines/SKILL.md`."

## 10. Locked-In Portfolio Design Direction (V5 Canonical Decisions)

The portfolio must retain the following user-approved features, interaction standards, and One Piece theming decisions:

### Site Structure
- **Landing (`/`)** holds highlights only: hero, the Project Bounty Board, the About/Experience/Stack logbook, Arcade, the Log Pose, and contact. New sections go on an inner page.
- **Inner pages:** `/projects` (the same Project Bounty Board on its own page), `/honors` (hackathons, certificates), `/voyage` (sea chart, goals), `/crew` (nakama, comments), `/play` (arcade).
- **Future Goals (`#gl-bounties`)** is Wano's Fire Festival: each goal is a wish on a paper lantern moored to the pier, and its bounty is the flame. The page shows two rows. "See all" cuts the ropes and the lanterns climb through a sea of clouds into a sky sorted by bounty; scrolling down returns to the town. In that climb nothing may show a cut edge: clouds are whole sprites (`cloudSea.ts`), the page and the sky swap only while clouds fill the screen, and only soft mist passes in front of a lantern. With no goals, one unlit lantern waits at the pier.
- **Logbook, last page:** Home Waters, a drawn chart of Quezon City built from OpenStreetMap streets. It is a static picture: no geolocation, and the ring marks an area, never a point. Keep the OpenStreetMap credit.
- **Navigation:** inline header links from 640px, a bottom tab bar below it. Pages with several sections get a `PageBar`. Every page ends at the Log Pose.
- **Log Pose** (`src/components/site/LogPose.tsx`) is how visitors travel between pages. A New World Log Pose has three needles; each points at an island and each island is a page. The islands are real links, with a drawn fallback when WebGL is missing. Choosing one fires Coup de Burst and `SeaCrossing` covers the page change; reduced motion goes straight there. Header and tab-bar links stay instant. Island art is `scene-sea-*` from `scripts/render-scenes`. Every island always says in plain words what its page holds (`inside` in `siteNav.ts`), and the one you steer for shows two pictures of its sections, each a link straight to that section. The pictures are photographs of the live pages: rerun `scripts/capture-previews.mjs` when a page's look changes.
- **Powers menu** in the header is the one home for Gears, Haki, Luffy and music. It replaces the old hero HUD and Voyage Map dock.
- **Powers dock** (`src/components/site/PowersDock.tsx`) repeats the Gears, Haki and Luffy in the right margin from 1280px, as a rail that names each power on hover and spells them out from 1780px. Below 1280px it is a corner button that opens the header's Powers menu, and it steps aside for the Log Pose and Luffy's controls.

### Core Retained Features
- **Global Site Gear Shifter (Base + Gears 2–5):** Lives in the header Powers menu, so visitors can shift site behavior from any page:
  - **Base (Default — Plain):** Most normal, restrained mode — zero scroll skew, zero speedlines or floating scroll SFX, subtle plain hover lifts, and snappy `~340ms` ease-out section scrolling.
  - **Gear 2 (Jet Velocity — Instant Soru):** True `0ms` instant section teleportation with full-screen crimson-pink Soru vertical speed-warp streaks, `24ms` UI snaps, horizontal Soru hover afterimage trails, and rising steam puffs.
  - **Gear 3 (Giant / Bone Balloon):** Boldly enlarged headings, copy (`1.26rem`), and `4.5px` ink frames PLUS multi-puff **balloon blow-up hover animation** (`g3-balloon-inflate` swelling to `+15%` cards / `+26%` pills with rounded balloon silhouette).
  - **Gear 4 (Boundman — Coiled Spring):** Glossy obsidian Busoshoku frame fused with **fiery crimson-red Haki flame trim** (`#DC2626` / `#EF4444`), deep coiled spring compression -> pressure tremble -> explosive Kong-Gun launch on hover & deep squash on press, plus heavy scroll spring rebound.
  - **Gear 5 (Sun God Nika — Replaces Separate Drums Toggle):** Activating Gear 5 awakens the whole-site **Drums of Liberation** bounce rhythm (`DOOM · DUT · DA · DA`) with an optional mute/unmute beat audio control—no redundant separate Drums button.
- **Whole-Site Exclusive Haki Radio System:** Mutually exclusive radio selection (`Off` / `Observation` / `Armament` / `Conqueror` — never two active simultaneously), accessible in the header Powers menu:
  - **Observation Haki (X-Ray Lens):** Pixel-accurate reticle centered dead-on the real cursor with a circular **light/dark mode inversion X-Ray lens** (`backdrop-filter: invert(1) hue-rotate(180deg)`) plus live telemetry readouts.
  - **Armament Haki (Busoshoku Koka):** Glossy obsidian hardening sweep with electric Ryuo aura, forged steel corner rivets, metallic clang spark bursts on click, and technical proofs / copyable commands / credential IDs across the whole site.
  - **Conqueror’s Haki (King’s Dominion)** gathers at the eyes of the wanted portrait or at the center of the viewport. A crimson wash and sweeping white shock front carry long, black forks with incandescent edges across the page. Cards recoil as the wave reaches them. The light cools to red and the branches thin and break away. **Unleash Haki** replays the 1.24-second release. Hovering, focusing a card with the keyboard, or holding it on touch triggers the Egghead effect. Ivory-edged lightning and a white pressure wave rise from a crimson flare beneath the selected card. The other cards tilt away and catch the red light. A short black lightning stroke with a glowing red rim follows the mouse, stretches with swipe speed, and retracts within 175 ms of stopping. Reduced motion keeps a thin crimson outline.
- **Signature Sections:** Asymmetric Bento Projects, Road Poneglyph Featured Events, Wanted Credentials Line (clothespin pirate rope), Stampable Voyage Stamps Roadmap, **Grand Line Crew Guestbook**, and **Fused Den Den Mushi + Big News Dispatch Contact** (ringing interactive Den Den Mushi & 1-click Copy Email pill fused with the World Economic Journal editorial dispatch design).
- **Authentic One Piece Manga Callouts:** Replace random Japanese katakana with iconic One Piece references (`GOMU GOMU NO!`, `SANTORYU!`, `SHI SHI SHI!`, `SUUUUPER!`, `ZEHAHAHA!`, `KUROUZU!`, `BIG NEWS!`, `COUP DE BURST!`, `YOHOHOHO!`, `MUGIWARA!`) rendered in `Dela Gothic One` (`font-sfx`) using One Piece Gold (`#F59E0B`) and Crimson (`#DC2626`) manga-ink styling.
- **Cinematic Theme Transitions:**
  - **Light → Dark (`Kurouzu`, `src/lib/fx/kurouzuCinema.ts`):** A black hole grabs the page and the real cards spiral into it one by one. Smoke seals the screen, `ZEHAHAHA!!` lands letter by letter, then a Gura Gura crack breaks the darkness into glass panes that fall away from the Blackbeard page.
  - **Dark → Light (`Gear 5`, `src/lib/fx/dawnCinema.ts`):** Four painted rubber arms grip the corners of the live page, stretch it, and crush it. Two impact cuts lead to the Full Moon and Nika's leap with `SHI SHI SHI!!`, drum rings and blue lightning, then cumulus closes over and parts on the Dawn page.
  - Both cut the real page into View Transition snapshots taken on the click itself, before anything moves; the theme flips there too. Never do that work mid-motion: it stops the screen for a moment and reads as lag. Without View Transitions the same drawing plays over the live page; without WebGL the new page opens through a hard-edged circle. Escape or a tap skips.
  - Under `prefers-reduced-motion: reduce`, both transitions downgrade to an instant clean theme switch.
- **3D stages wait their turn:** build a stage behind `calm()` (`src/lib/calm.ts`), which waits until scrolling stops, and render it through `createCinematicPipeline`, which spreads reflections, shaders and textures over many frames before the first draw.
- **Small controls:** `.rubber-pill` and `.tap` get an invisible 44px hit area on touch screens. Mark controls that sit in the bottom-right corner on phones with `data-clear-corner` so the Powers pill steps aside.
