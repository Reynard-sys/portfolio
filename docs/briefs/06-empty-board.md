# Brief: empty bounty board
Create ONLY `src/components/portfolio/EmptyBountyBoard.tsx`, `src/components/portfolio/EmptyBountyBoard.module.css` and `apps/admin/src/app/(preview)/empty-board/page.tsx`. Edit nothing else. No installs or commits.

When there are no goals, the Goals section shows this instead of its cards. First study `V6UnifiedHorizonSection.tsx`, the `.op-target-scroll*` and `.op-scroll-dowel` rules in `src/app/globals.css`, and `DESIGN.md`. It must look like it belongs to that exact section: same parchment scroll, wooden dowels, braided cord, ink outlines, fonts and colour tokens, in light and dark.

Scene: a wooden notice board. One blank wanted scroll hangs in the middle, slightly crooked, with an empty photo frame where a faint skull watermark shows and a bounty line reading "฿ ———". Around it are bare nails, two torn paper corners still pinned from claimed posters, and lighter unfaded rectangles where posters used to hang. Heading: "No bounties posted yet". Line: "The next target is still being chosen. Check back soon."
Motion: the blank scroll sways a little on its cord, and swings when hovered or tapped. Transform only, nothing continuous while off screen, and completely still under prefers-reduced-motion. No canvas, WebGL, images or new packages. Inline SVG and CSS only. Works from 320 px wide to desktop without horizontal scrolling; the text is real text with good contrast, and decoration is aria-hidden.
Export `EmptyBountyBoard` with no required props. The page shows it full width with a button that switches `document.documentElement.dataset.theme` between "gear5" and "blackbeard".
Run `npm run typecheck -w portfolio-admin` until it passes and report the output.
