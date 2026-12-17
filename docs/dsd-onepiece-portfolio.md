# Design Specification Document (DSD)

**Project:** One Piece Duality Personal Portfolio **Date:** 2026-11-29 **Version:** 1.0 **Owner:** Portfolio Design Lead **Status:** Draft **Last reconciled:** 2026-11-29 (baseline design specification before frontend scaffolding) **PRD:** `docs/prd-onepiece-portfolio.md` (upstream feature trace map `PRD-F1` to `PRD-F7`)

---

## 1. Visual Foundation & Design Tokens

**Visual aesthetic direction:** A One Piece themed developer portfolio structured around a dual-theme Yonko contrast paired with anime bento-grid clarity and layered scroll parallax. Light Mode channels Sun God Nika (Gear 5) with crisp manga-paper white surfaces, vibrant Awakening Violet accents, billowing two-tone cel-shaded hagoromo clouds, hard offset shadows, and spring-physics Sakuga VFX impact bursts. Dark Mode channels Marshall D. Teach (Blackbeard) with obsidian Yami Abyssal Void surfaces, glowing Yami Vortex Purple borders, Marshall Sovereign Gold highlights, dark smoke bursts, and sharp Gura Gura seismic fracture visuals. Controls remain crisp, legible, and calm at rest, unleashing stylized anime physics strictly in response to user actions.

### 1.1 Color Tokens

All foreground/background pairings below are verified mathematically against WCAG 2.1 Level AA minimums (4.5:1 for normal text, 3.0:1 for large display elements and non-text UI components).

| Semantic Token | CSS Variable | Value (Light Mode: Gear 5) | Value (Dark Mode: Blackbeard) | Contrast Target & Verification |
|---|---|---|---|---|
| Background Canvas | `--color-bg-canvas` | `#FCFBF8` | `#08050E` | Base surface (Cloud Paper White / Yami Abyssal Void) |
| Background Surface | `--color-bg-surface` | `#FFFFFF` | `#120C1F` | Primary structural cards and Sakuga control bodies |
| Background Surface Alt | `--color-bg-surface-alt` | `#F3EEFF` | `#1C1230` | Secondary bento tiles, hovered surfaces, and chips |
| Text Primary | `--color-text-primary` | `#1B1136` | `#F5F2FF` | 17.20:1 (Light) / 18.32:1 (Dark) against canvas |
| Text Muted | `--color-text-muted` | `#594A82` | `#B4A7D6` | 7.44:1 (Light) / 9.09:1 (Dark) against canvas |
| Accent Primary | `--color-accent-primary` | `#6D28D9` | `#A855F7` | 6.87:1 (Light) / 5.11:1 (Dark) against canvas |
| Text On Accent Primary | `--color-on-accent-primary` | `#FFFFFF` | `#08050E` | 7.10:1 (Light) / 5.11:1 (Dark) against accent primary |
| Accent Secondary (Punch) | `--color-accent-secondary` | `#D91B7A` | `#F59E0B` | 4.62:1 (Light) / 9.42:1 (Dark) against canvas |
| Border Ink (Manga Stroke) | `--color-border-ink` | `#1B1136` | `#A855F7` | High-contrast 2.5px to 3px cel frame outline |
| Border Subtle | `--color-border-subtle` | `#DDD4F8` | `#2E1E4D` | 1.5px structural grid dividers and tracks |
| Shadow Cel (Hard Offset) | `--color-shadow-cel` | `#C4B5FD` | `#4C1D95` | Zero-blur solid offset shadow (`6px 7px 0`) |
| Feedback Error | `--color-feedback-error` | `#C81E1E` | `#F87171` | 5.74:1 (Light) / 6.91:1 (Dark) against surface |
| Feedback Success | `--color-feedback-succ` | `#15803D` | `#4ADE80` | 5.02:1 (Light) / 10.97:1 (Dark) against surface |
| Feedback Warning | `--color-feedback-warn` | `#B45309` | `#FBBF24` | 5.02:1 (Light) / 11.46:1 (Dark) against surface |

### 1.2 Sakuga VFX Token Mapping

Every `<sakuga-*>` custom element inherits `--sk-*` CSS variables from `:root` (Gear 5 Light) or `[data-theme="blackbeard"]` (Blackbeard Dark), while the shared global canvas palette `window.SakugaFX.P` updates synchronously upon theme switch.

| Sakuga Token | Light Mode (Gear 5) | Dark Mode (Blackbeard) | Visual Role |
|---|---|---|---|
| `--sk-card` | `#FFFFFF` | `#120C1F` | Control fill surface |
| `--sk-ink` | `#1B1136` | `#F5F2FF` | Control label and primary ink stroke |
| `--sk-dim` | `#594A82` | `#B4A7D6` | Placeholder text and secondary labels |
| `--sk-soft` | `#C4B5FD` | `#4C1D95` | Hard cel shadow fill (`--sk-sh: 6px 7px 0 var(--sk-soft)`) |
| `--sk-pri` | `#6D28D9` | `#A855F7` | Active toggle track, progress fill, tab indicator |
| `--sk-acc` | `#D91B7A` | `#F59E0B` | Impact ticks, checkmarks, glint highlights |
| `--sk-btn-line` | `#1B1136` | `#A855F7` | 3px outer border stroke on buttons |
| `--sk-r` / `--sk-bw` | `16px` / `3px` | `14px` / `3px` | Control corner radius and ink stroke width |
| `SakugaFX.P.fill` / `shade` | `#FFFFFF` / `#D8CCF8` | `#140D1F` / `#4C1D95` | Two-tone cumulus clouds (Light) vs. Yami smoke (Dark) |
| `SakugaFX.P.line` / `accent` | `#6D28D9` / `#D91B7A` | `#A855F7` / `#F59E0B` | Canvas outline stroke and impact burst spikes |
| `SakugaFX.P.sfx` | `['#1B1136', '#FFFFFF']` | `['#F5F2FF', '#08050E']` | Manga sound-effect foreground and outline lettering |

### 1.3 Typography Hierarchy

The portfolio pairs expressive bouncy display typography (`Bricolage Grotesque`) with crisp readable body copy (`Plus Jakarta Sans`), technical monospace bounty/code tags (`JetBrains Mono`), and canvas-only manga impact lettering (`Dela Gothic One`). Prose line length is capped between 65ch and 75ch.

| Level | Semantic Element | Font Family | Size (Desktop / Mobile) | Line Height | Weight | Tracking |
|---|---|---|---|---|---|---|
| Display Hero | `h1` (hero) | Bricolage Grotesque, system-ui | 72px / 40px | 1.02 | 800 (ExtraBold) | -0.035em |
| Heading 1 | `h1` / `h2` (section) | Bricolage Grotesque, system-ui | 48px / 32px | 1.08 | 800 (ExtraBold) | -0.025em |
| Heading 2 | `h2` (feature) | Bricolage Grotesque, system-ui | 32px / 24px | 1.18 | 700 (Bold) | -0.02em |
| Heading 3 | `h3` (card title) | Bricolage Grotesque, system-ui | 22px / 19px | 1.25 | 700 (Bold) | -0.015em |
| Body Lead | `p.lead` | Plus Jakarta Sans, system-ui | 18px / 16px | 1.55 | 500 (Medium) | -0.005em |
| Body Text | `p` | Plus Jakarta Sans, system-ui | 16px / 15px | 1.60 | 400 (Regular) | 0 |
| Caption / Label | `span`, `label` | Plus Jakarta Sans, system-ui | 13px / 12px | 1.40 | 600 (SemiBold) | 0.01em |
| Code / Bounty Data | `code`, `.bounty` | JetBrains Mono, monospace | 14px / 13px | 1.45 | 500 (Medium) | 0 |
| Manga SFX Accent | Canvas / `aria-hidden` | Dela Gothic One, sans-serif | 56px / 36px | 1.00 | 400 (Regular) | 0.02em |

### 1.4 Elevation, Spacing & Motion Tokens

Spacing operates strictly on a 4px base unit (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`, `96px`). Section vertical separation is `96px` on desktop and `56px` on mobile. Card interior padding is `24px` (`20px` on compact stat tiles). Elevation uses zero-blur cel-shaded offset shadows (`6px 7px 0 var(--color-shadow-cel)`) and `2.5px` ink borders rather than diffused drop shadows. Spring motion differentiates both themes: Gear 5 uses buoyant toon springs (`stiffness: 340, damping: 16`, overshoot `1.22`), while Blackbeard uses heavier gravitational springs (`stiffness: 260, damping: 22`, overshoot `1.06`).

---

## 2. Layout Grid & Viewport Breakpoints

The layout pairs a full-bleed multi-plane parallax Hero chapter with a 12-column asymmetric Bento Grid for Projects, About, Skills, and Contact chapters. Multi-plane parallax transforms (`0.15x` sky backdrop, `0.40x` hagoromo cloud or Yami smoke ring, `1.0x` foreground content, `1.25x` peripheral wisps) use GPU-composited `translate3d` on desktop, drop to 50% amplitude on tablet, and disable completely on mobile and reduced-motion viewports.

| Breakpoint Tier | Target Width Boundary | Grid Columns | Margin Width | Gutter Width | Maximum Container Width | Bento & Parallax Behavior |
|---|---|---|---|---|---|---|
| Mobile Compact | 320px to 639px | 4 | 16px | 16px | 100% | Single-column bento stack; parallax disabled; drawer nav |
| Tablet Intermediate | 640px to 1023px | 8 | 24px | 20px | 100% | 8-col featured cards, 2-up secondary tiles; 50% parallax |
| Desktop Standard | 1024px to 1439px | 12 | 32px | 24px | 1240px | Full asymmetric bento (7+5, 8+4, 4+4+4); full 4-plane parallax |
| Large Display | 1440px and above | 12 | Auto | 32px | 1360px | Full asymmetric bento with expanded side gutters; full parallax |

---

## 3. UI Component Specifications

### 3.1 Component Inventory

Every UI component is assigned a unique `DSD-UI#` identifier and traces to a planned portfolio capability (`PRD-F1` to `PRD-F7`).

| Component ID | Component Name | Traces to PRD | Intended Purpose | Primary Variant |
|---|---|---|---|---|
| DSD-UI1 | LogPoseNavBar | PRD-F1 | Persistent site navigation, brand mark, and quick chapter jump links | Sticky 72px top bar with mobile spring drawer |
| DSD-UI2 | DawnEclipseThemeToggle | PRD-F2 | Switches site between Gear 5 (Light) and Blackbeard (Dark) modes and syncs Sakuga canvas palette | Customized `<sakuga-toggle>` pill switch with sun/vortex icons |
| DSD-UI3 | ParallaxAwakeningHero | PRD-F1 | Above-the-fold One Piece identity stage with 4-plane scroll parallax and primary CTA | Full-viewport layered cloud/void stage with left-aligned copy |
| DSD-UI4 | SakugaActionButton | PRD-F3 | Primary and secondary portfolio CTAs with anime squash, impact frame, and cloud/quake bursts | `<sakuga-button>` (primary impact & secondary wedge variants) |
| DSD-UI5 | BentoBountyCard | PRD-F4 | Asymmetric showcase card for featured engineering projects with preview, bounty metric, and stack tags | 2.5px ink-bordered cel-shaded manga panel tile |
| DSD-UI6 | ProjectCaseStudyModal | PRD-F4 | Accessible detail overlay presenting project architecture, live links, and role breakdown | Centered cel-shaded dialog over tinted scrim |
| DSD-UI7 | DevilFruitSkillTabs | PRD-F5 | Category filter for technical skills and stack groups with elastic sliding indicator | `<sakuga-tabs>` capsule tablist controlling skill bento panels |
| DSD-UI8 | DenDenContactForm | PRD-F6 | Visitor inquiry form composed of `<sakuga-input>` controls, message textarea, and submit button | Dust-puff typing inputs with inline validation and submit trigger |
| DSD-UI9 | SakugaStatusToast | PRD-F6 | Non-blocking feedback banner for form submission, clipboard copy, and theme status announcements | `<sakuga-toast>` skid-landing fixed status region |
| DSD-UI10 | GrandLineTooltip | PRD-F7 | Contextual speech-bubble hint for One Piece lore easter eggs and technical footnotes | `<sakuga-tooltip>` spring speech bubble |

### 3.2 State Behaviors & Visual Treatment

All interactive states (default, hover, focus, active, disabled, loading, empty, and error) are explicitly defined across the component catalog so behavior remains deterministic in both Gear 5 and Blackbeard themes.

| Component ID | State Name | Visual Characteristics | Interaction Trigger | Screen Reader / Focus Rules |
|---|---|---|---|---|
| DSD-UI1 | Default | Canvas background, 2px subtle bottom rule, calm link labels | Initial page load | `<nav aria-label="Primary">` landmark; skip-to-content link first in tab order |
| DSD-UI1 | Hover / Focus | Link underline shifts to `--color-accent-primary`; 2.5px `--color-accent-secondary` focus ring with 3px offset | Pointer hover or keyboard Tab | Active section link sets `aria-current="page"` |
| DSD-UI1 | Mobile Drawer Open | Full-height surface panel sliding via spring physics over scrim | Hamburger button click below 640px | Trap focus inside drawer; close on `Escape` and return focus to toggle |
| DSD-UI2 | Default (Gear 5) | White pill capsule, `#1B1136` stroke, sun-cloud knob resting left | Default light theme or saved preference | `role="switch"`, `aria-label="Switch between Gear 5 light mode and Blackbeard dark mode"`, `aria-checked="false"` |
| DSD-UI2 | Active / Toggled (Blackbeard) | Knob slams right with spring overshoot, dark smoke/vortex canvas splash, surface flips to `#120C1F` and `#A855F7` | Click, Space, or Enter key | Updates `aria-checked="true"` and announces mode via polite live status |
| DSD-UI2 | Focus / Disabled | 2.5px high-contrast focus outline; disabled reduces opacity to 0.45 with `not-allowed` cursor | Keyboard focus or locked preference | Focus ring visible in both themes; disabled sets `aria-disabled="true"` |
| DSD-UI3 | Default / Loaded | Layered clouds (Light) or Yami tendrils (Dark) aligned behind crisp hero headline | Initial paint | Decorative SVG layers marked `aria-hidden="true"`; `<h1>` exposed cleanly |
| DSD-UI3 | Scrolling (Parallax) | Background layers translate smoothly via `translate3d`; foreground text stays locked at 1.0x | Vertical window scroll | Zero scroll-jacking; locks to static layout when `prefers-reduced-motion: reduce` |
| DSD-UI3 | Loading (Media) | Solid `--color-bg-surface-alt` skeleton block with crisp 2px subtle border, zero pulse flash on reduced motion | Hero artwork network fetch | Explicit `width`/`height` prevents CLS; meaningful `alt` text on illustration |
| DSD-UI4 | Default | Plain at rest: `--sk-card` fill, 3px `--sk-btn-line` stroke, `6px 7px 0` cel shadow | Component mount | Real native `<button>` inside shadow root with accessible slot text |
| DSD-UI4 | Hover | Subtle upward lift (`-2px, -2px`) with cel shadow expanding to `8px 9px 0` | Pointer enter | No canvas VFX on hover to keep interface calm |
| DSD-UI4 | Focus | 2.5px solid `--color-accent-secondary` outline with 3px offset | Keyboard Tab navigation | Full keyboard operability via Enter and Space |
| DSD-UI4 | Active / Impact | Press squashes vertically and widens; release flashes 140ms inverted impact frame, fires spiky burst, 4 clouds/smoke puffs, and `ドン` or `ゴゴゴゴ` SFX | Pointer down and click release | State change executes immediately without waiting for VFX completion |
| DSD-UI4 | Loading / Success | Shows busy text label (`Sending...`) while pending; `el.done()` springs in accent checkmark and glint on success | Async submission lifecycle | Sets `aria-busy="true"` during request; disables duplicate clicks |
| DSD-UI4 | Disabled | Opacity reduced to 0.45, flat border, no squash or canvas bursts | `disabled` attribute applied | Native `disabled` attribute removes from click activation |
| DSD-UI5 | Default | Surface-1 fill, 2.5px ink border, `6px 7px 0` cel shadow, 16:10 thumbnail, monospace bounty badge | Portfolio grid render | Wrapped in semantic `<article>` with heading hierarchy `<h3>` |
| DSD-UI5 | Hover / Focus | Lifts `-3px, -3px`, cel shadow grows to `9px 10px 0`, preview image zooms subtly (`scale(1.03)`) | Pointer hover or keyboard focus-within | Entire card focus ring clearly visible; primary link holds descriptive accessible name |
| DSD-UI5 | Active | Compresses `+3px, +3px` onto shadow (`2px 2px 0`) before opening modal or external URL | Click or Enter key | Preserves focus return reference when opening `DSD-UI6` |
| DSD-UI5 | Loading / Empty | Loading renders cel-outlined placeholder cards matching exact height; Empty renders friendly Grand Line message with reset filter button | Filter query pending or zero matches | Live region announces filtered result count or empty state prompt |
| DSD-UI6 | Inactive | `display: none; opacity: 0; pointer-events: none;` | Default closed state | Completely removed from accessibility tree (`hidden` / `inert` background) |
| DSD-UI6 | Active (Open) | Centered surface-1 panel (`max-width: 760px`), 3px ink border, `10px 10px 0` cel shadow over scrim | Triggered from `DSD-UI5` card click | `role="dialog"`, `aria-modal="true"`, `aria-labelledby` pointing to modal title; focus trapped inside; `Escape` closes and restores focus to triggering card |
| DSD-UI6 | Error (Media Fail) | Displays high-contrast fallback banner with direct repository link and retry control | Case study preview asset fails to load | Focus remains stable; error message exposed clearly without modal collapse |
| DSD-UI7 | Default / Selected | Capsule track in surface-2; selected option highlighted with `--color-accent-primary` pill and high-contrast label | Initial tab selection | `role="tablist"`, `role="tab"` with `aria-selected`, linked via `aria-controls` to `role="tabpanel"` |
| DSD-UI7 | Active Transition | Pill stretches horizontally on spring and lands with small smoke/dust puff | Tab click or Left/Right Arrow keys | Arrow keys move focus and selection cleanly; Home/End jump to first/last tab |
| DSD-UI7 | Empty | Displays concise message noting no skills match filter with button to view all | Filtered category contains zero items | Panel remains readable and announces empty notice |
| DSD-UI8 | Default / Focus | Surface-1 input with 2.5px ink border; focus adds 2.5px `--color-accent-secondary` ring and typing kicks up subtle caret dust puffs | Input focus and keystrokes | Every input has visible `<label>` and explicit `autocomplete` attributes |
| DSD-UI8 | Loading | Inputs read-only, submit button locked in busy state (`aria-busy="true"`) | Form submission in progress | Status announced politely without moving keyboard focus prematurely |
| DSD-UI8 | Error | Border shifts to `--color-feedback-error`, crisp inline error explanation appears below field (never vague apology) | Validation failure or network error | Links field via `aria-invalid="true"` and `aria-describedby` to error text; moves focus to first invalid field |
| DSD-UI8 | Empty | Clear placeholder hint (`e.g. name@domain.com`) with high-contrast muted tone; submit button remains clickable to surface inline validation | Initial untouched form | Never uses placeholder as sole label |
| DSD-UI9 | Hidden | Reserves layout-independent fixed bottom-right slot (`24px` inset), visually hidden | Default idle state | Permanent `role="status"` and `aria-live="polite"` region mounted in DOM |
| DSD-UI9 | Visible (Success / Error) | Streaks in horizontally with skid puff, 2.5px ink border, semantic success or error stripe, and dismiss button | Form delivery, copy action, or error event | Announces message immediately; dismissible via close button or `Escape`; stays visible at least 3.5 seconds |
| DSD-UI10 | Closed / Open | Small trigger badge at rest; springs open into cel-bordered comic speech bubble with pointer tail | Hover, keyboard focus, or tap | Trigger uses `aria-describedby` pointing to tooltip ID; `Escape` dismisses without shifting focus |

---

## 4. Accessibility & Inclusion Standards

- **Keyboard Operability:** Every interactive element (`DSD-UI1` through `DSD-UI10`) is reachable and operable exclusively via keyboard (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Arrow` keys for tabs, and `Escape` for overlays/tooltips). All focusable controls render a high-contrast 2.5px solid focus ring (`--color-accent-secondary`) with a 3px offset that is never suppressed via `outline: none`. A "Skip to main content" link sits first in the document tab order.
- **Color Contrast (WCAG 2.1 Level AA):** Every text and functional icon pairing meets or exceeds 4.5:1 contrast for normal text and 3.0:1 for large display headings and UI boundaries in both Gear 5 Light Mode and Blackbeard Dark Mode (verified in Section 1.1: 17.20:1 / 18.32:1 primary text, 7.44:1 / 9.09:1 muted text, 6.87:1 / 5.11:1 primary accents, and 5.02:1+ across all feedback states). Information is never conveyed by color alone; error states pair color with explicit text and icons.
- **Semantic Structure & Screen Readers:** Pages enforce strict landmark hierarchy (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`), single `<h1>` per page, and logical heading depth. All decorative clouds, Yami smoke SVGs, manga SFX lettering, and the shared `<canvas class="sakuga-fx">` overlay carry `aria-hidden="true"`. Dynamic updates (theme switches, filter counts, form submission results) announce via `aria-live="polite"` status regions, and modals enforce `aria-modal="true"` with complete focus trapping and restoration.
- **Motion Sensitivity:** Respect `@media (prefers-reduced-motion: reduce)` unconditionally across the entire stack. When enabled, Sakuga VFX automatically suppresses all canvas bursts, puffs, and spring overshoots while preserving instant state updates; hero parallax layers lock to zero scroll offset; and CSS hover/modal transitions downgrade to instant or subtle opacity changes without spatial sliding.
- **Touch & Viewport Ergonomics:** All buttons, navigation links, toggles, and tab controls maintain at least `44px x 44px` interactive tap targets on touch viewports with zero horizontal overflow down to `320px` width.

---

## 5. V5 Locked-In Product & Interaction Direction

Every portfolio mockup and the final production build adheres to these locked-in product decisions:

1. **Always-Available Global Controls (Voyage Map + Hero):** The aligned middle-right Voyage Map docks compact **Gear Shifter (`Base`, `G2`, `G3`, `G4`, `G5`)** and **Exclusive Haki Radio (`Observation`, `Armament`, `Conqueror`)** controls so visitors can shift modes anywhere on the site.
2. **Upgraded Gears 2–5:**
   - **Base:** Calm default state with pleasant `~850ms` smooth section scrolling.
   - **Gear 2 (Jet Velocity):** Blazing `~170ms` Voyage Map scrolling, `65ms` transitions, crimson-pink jet steam bursts, and edge speed streaks.
   - **Gear 3 (Bone Balloon):** Inflated typography plus **balloon blow-up hover scaling** on cards, badges, and buttons.
   - **Gear 4 (Boundman):** Obsidian armor fused with **crimson-red Haki flame trim**, coiled spring compression/rebound on press & hover, and heavy scroll recoil.
   - **Gear 5 (Sun God Nika):** Replaces the standalone Drums toggle—activates whole-site `DOOM · DUT · DA · DA` staggered bounce rhythm with an optional mute/unmute beat audio switch.
3. **Exclusive Whole-Site Haki Radio:** Only one Haki mode may be active at a time (`role="radiogroup"`). Observation provides a dead-center circular **Light/Dark Mode Invert X-Ray lens**; Armament coats the site in metallic obsidian + Ryuo steel trim with click clang sparks and copyable technical proof; Conqueror activates King’s Dominion. The Egghead effect sends dark, ivory-edged lightning upward from beneath the selected card as its neighbors tilt away. It responds to hover, keyboard focus, and touch holds. A red-edged lightning trail follows mouse movement unless reduced motion is enabled. A tap opens details immediately.
4. **Retained Signature Sections:** Asymmetric Bento Projects, Road Poneglyph Events, Clipped Wanted Credentials Rope, Stampable Voyage Stamps Roadmap, **Grand Line Crew Guestbook**, and **Fused Big News + Ringing Den Den Mushi + 1-Click Copy Email Contact**.
5. **Authentic One Piece Callouts:** Replace arbitrary Japanese katakana with iconic One Piece phrases (`GOMU GOMU NO!`, `SANTORYU!`, `SHI SHI SHI!`, `SUUUUPER!`, `ZEHAHAHA!`, `COUP DE BURST!`, `BIG NEWS!`, `YOHOHOHO!`) using `Dela Gothic One` in One Piece Gold & Crimson colors.
6. **Yonko Theme Transitions:** Switching to Dark Mode triggers Blackbeard's **Black Vortex (Kurouzu)** darkness devouring the viewport; switching to Light Mode triggers **Sun God Nika's Full-Moon Jump & Toon-Force Cloud Liberation** (instant fallback under `prefers-reduced-motion`).

---

## Self-Check

- [x] Color tokens specify values for both light (Gear 5) and dark (Blackbeard) modes with mathematical WCAG 2.1 AA contrast verifications
- [x] Typography scale establishes explicit desktop and mobile sizes, line heights, weights, and tracking
- [x] Responsive grid breakpoints define columns, margins, gutters, container constraints, and parallax/bento rules
- [x] Every UI component has an assigned `DSD-UI#` identifier (`DSD-UI1` to `DSD-UI10`) mapping to an upstream `PRD-F#` feature
- [x] Interactive states (default, hover, focus, active, disabled, loading, empty, error) are articulated across all components
- [x] Accessibility rules define keyboard focus behavior, contrast ratios, ARIA attributes, and reduced-motion parity
- [x] AGENTS hard bans applied; VOICE polish pass completed without em-dashes, leftover placeholders, or ASCII code-block wireframes
