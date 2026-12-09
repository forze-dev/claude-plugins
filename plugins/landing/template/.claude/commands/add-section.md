---
description: Add or change a landing section (advantages, services, steps, reviews, gallery, etc.).
---

Add a section to the landing (`src/pages/index.astro`). If the developer
hasn't said what the section should contain and where it goes — ask.

First read `docs/design/system.md` and `docs/design/rules.md`: the new
section uses one of the system's section patterns, its tokens and components,
and must not repeat the pattern of either neighbour. If no pattern fits, add
one to the system first (from its references — never a copy of one
reference's block, rules §2). Then check whether an existing section in
`src/components/sections/` can carry it (the table in `CLAUDE.md`, "Landing
and sections") — restyled to the system; a new section when none can. Add the
section to the page plan in `system.md`.

Requirements:

1. **Section data is an array in the frontmatter of `index.astro`**, not text
   typed into the component. The component only renders.
2. **Facts only from the brief or the config** (rule 4). Prices, figures,
   reviews, certificates, years in business — ask. Reviews — real ones only,
   with the client's permission to show the name.
3. **Anchor.** If the section belongs in the menu, its `id` and the
   `SITE.nav` item (`/#<id>`) are added together.
4. **A new section component** — `src/components/sections/<Name>.astro` that
   wraps its content in `Section.astro`, and `src/styles/sections/<name>.css`
   that the component imports itself. Tokens from `variables.css` only.
5. **Structured data.** FAQ — `faqPage(faq)` in the page's `schema` array with
   the same array that renders `<Faq>`. Other sections usually have none — if
   you add some, then in both formats (rule 7).
6. **Rhythm.** Alternate grounds between neighbouring sections (base, tint,
   dark) as the system's page plan does.
7. **A visual.** Photo, oversized numeral, illustration — a section above the
   FAQ is never text only. Stock images go into `docs/brief/media-sources.md`.

At the end: `npm run build`, `npm run check`, `npm run shots` — open the new
section's screenshots, desktop and phone, and the neighbours'. Then — the changelog and a commit if there is `.git`
(rule 3).
