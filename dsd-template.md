# Design Specification Document (DSD)

**Project:** {{PROJECT_NAME}} **Date:** {{DATE}} **Version:** {{VERSION | default: 0.1}} **Owner:** {{DESIGN_LEAD}} **Status:** {{STATUS | Draft -> Locked -> Superseded}} **Last reconciled:** {{DATE | default: N/A (not yet reconciled with code)}} **PRD:** {{LINK_TO_PRD | default: docs/prd-{{PROJECT_SLUG}}.md}}

---

> **Agent Instructions**
>
> **Use when:** Specifying design systems, visual tokens, layout grids, interaction behaviors, component states, and accessibility standards for frontend implementations.
>
> **This document translates PRD UX requirements into concrete engineering specifications.** No visual component is built without an entry in this catalog.
>
> **Lock bar (refuse Status: Locked until these are real):** load-bearing fields must not be empty, `TBD`, `...`, or leftover `{{PLACEHOLDER}}` text.
> 1. Section 1 Visual philosophy and design tokens (palette, typography, elevation, spacing) are concrete.
> 2. Section 2 Responsive layout breakpoints and container constraints are defined.
> 3. Section 3 Every UI component has an assigned `DSD-UI#` identifier and traces to a `PRD-F#` feature.
> 4. Section 3 Interactive states (default, hover, focus, active, disabled, loading, empty, error) are detailed for every component.
> 5. Section 4 Accessibility rules enforce WCAG 2.1 Level AA compliance, specifying contrast ratios and ARIA behaviors.
> 6. Do not draw interface wireframes or component trees inside code blocks; use narrative prose and Markdown tables.
>
> **Apply:** AGENTS hard bans while drafting (no em-dashes). Run VOICE polish pass before lock.
>
> **Ask the user before filling** (only ask what isn't already clear):
> 1. What is the visual aesthetic (e.g., minimalist institutional, high-density dashboard, dark editorial)?
> 2. What design tokens represent the primary, neutral, feedback, and surface color palettes?
> 3. What responsive breakpoints and viewport geometries must be supported?
> 4. What are the critical user interface components and their distinct interactive states?
> 5. What accessibility accommodations (e.g., keyboard navigation, screen reader live regions) are required?
>
> **Quick Mode:** Sections 1.1, 1.2, 2, and 3.1. Lock bar still applies to completed sections.
>
> **Output file:** `docs/dsd-{{PROJECT_SLUG}}.md`
>
> **After filling:** Reference component IDs in `prd-{{PROJECT_SLUG}}.md` Section 5 and commence frontend execution.

---

## 1. Visual Foundation & Design Tokens

**Visual aesthetic direction:** {{VISUAL_DIRECTION_STATEMENT}}

### 1.1 Color Tokens

| Semantic Token | CSS Variable | Value (Light Mode) | Value (Dark Mode) | Contrast Target |
|---|---|---|---|---|
| Background Canvas | `--color-bg-canvas` | `#FFFFFF` | `#0F172A` | Base surface |
| Background Surface | `--color-bg-surface` | `#F8FAFC` | `#1E293B` | Structural containers |
| Text Primary | `--color-text-primary` | `#0F172A` | `#F8FAFC` | 14:1 against canvas |
| Text Muted | `--color-text-muted` | `#64748B` | `#94A3B8` | 4.5:1 against canvas |
| Accent Primary | `--color-accent-primary`| `#0284C7` | `#38BDF8` | 4.5:1 against canvas |
| Feedback Error | `--color-feedback-error`| `#DC2626` | `#F87171` | 4.5:1 against surface |
| Feedback Success | `--color-feedback-succ` | `#16A34A` | `#4ADE80` | 4.5:1 against surface |

### 1.2 Typography Hierarchy

| Level | Semantic Element | Font Family | Size (Desktop / Mobile) | Line Height | Weight |
|---|---|---|---|---|---|
| Heading 1 | `h1` | Inter, system-ui | 36px / 28px | 1.2 | 700 (Bold) |
| Heading 2 | `h2` | Inter, system-ui | 24px / 20px | 1.3 | 600 (SemiBold) |
| Heading 3 | `h3` | Inter, system-ui | 18px / 16px | 1.4 | 600 (SemiBold) |
| Body Text | `p` | Inter, system-ui | 16px / 14px | 1.5 | 400 (Regular) |
| Caption | `span` | Inter, system-ui | 13px / 12px | 1.4 | 500 (Medium) |
| Code / Data | `code` | JetBrains Mono | 14px / 13px | 1.4 | 400 (Regular) |

---

## 2. Layout Grid & Viewport Breakpoints

| Breakpoint Tier | Target Width Boundary | Grid Columns | Margin Width | Gutter Width | Maximum Container Width |
|---|---|---|---|---|---|
| Mobile Compact | 320px to 639px | 4 | 16px | 16px | 100% |
| Tablet Intermediate| 640px to 1023px | 8 | 24px | 20px | 100% |
| Desktop Standard | 1024px to 1439px | 12 | 32px | 24px | 1200px |
| Large Display | 1440px and above | 12 | Auto | 32px | 1400px |

---

## 3. UI Component Specifications

### 3.1 Component Inventory

| Component ID | Component Name | Traces to PRD | Intended Purpose | Primary Variant |
|---|---|---|---|---|
| DSD-UI1 | StreamingMessageThread | PRD-F1 | Renders real-time AI conversation stream | Multi-turn conversational container |
| DSD-UI2 | DepartmentRoutingBadge | PRD-F2 | Displays targeted university office tag | Pill badge with contextual icon |
| DSD-UI3 | VerificationActionModal| PRD-F3 | Prompts human sign-off on sensitive actions | Accessible overlay dialog |

### 3.2 State Behaviors & Visual Treatment

| Component ID | State Name | Visual Characteristics | Interaction Trigger | Screen Reader / Focus Rules |
|---|---|---|---|---|
| DSD-UI1 | Default | Surface background with 1px border | Initial component load | Read role as log region |
| DSD-UI1 | Streaming | Inline animated cursor following text | Real-time SSE token arrival | Apply `aria-live="polite"` |
| DSD-UI1 | Error | Red boundary accent with retry icon | Socket disconnect or 500 HTTP | Shift focus to retry button |
| DSD-UI3 | Inactive | `display: none; opacity: 0;` | Default state | Removed from accessibility tree |
| DSD-UI3 | Active | Centered overlay, 40% dark backdrop | Trigger button clicked | Trap keyboard focus in modal |

---

## 4. Accessibility & Inclusion Standards

- Keyboard Operability: Every interactive element must be reachable and operable using the Tab, Space, and Enter keys with an explicit 2px focus ring.
- Color Contrast: Text and functional icons must satisfy WCAG 2.1 Level AA minimum contrast ratios (4.5:1 for standard text, 3:1 for large display elements).
- Motion Sensitivity: Respect `@media (prefers-reduced-motion: reduce)` by disabling non-essential transitions and animations across all surfaces.

---

## Self-Check

- [ ] Color tokens specify values for both light and dark modes with contrast verifications
- [ ] Typography scale establishes explicit desktop and mobile sizes, line heights, and weights
- [ ] Responsive grid breakpoints define columns, margins, and container constraints
- [ ] Every UI component has an assigned DSD-UI# identifier mapping to an upstream PRD-F# feature
- [ ] Interactive states (default, loading, error, empty) are articulated for every component
- [ ] Accessibility rules define keyboard focus behavior, contrast ratios, and ARIA attributes
- [ ] AGENTS hard bans applied; VOICE polish pass completed without em-dashes
