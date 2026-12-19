# Design notes — Kestrel Securities template

Rules for this project (keep them when adding pages):

- Fonts: Sora (headings), DM Sans (body), Geist Mono (numbers).
  Never use Fraunces, Manrope or JetBrains Mono here.
- Fully dark theme. No white/light sections or cards. Surfaces: `bg-ink-950`,
  `section-alt` (ink-900), `.card`, `.panel`.
- One corner radius (6px = `rounded-md`). No pill buttons, no big rounded cards.
- No overlapping badges or floating cards. Labels live inside the card body.
- Sliders use arrow buttons only, no pagination dots.
- Accent colour: copper. Green/red only for market up/down.
- Headings use upright `<em>` for the copper accent word (no italics).
- Page header/footer are repeated in each HTML file; edit all pages when changing nav.
