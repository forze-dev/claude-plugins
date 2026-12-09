# Landing sections: catalog and how to build the page

All sections live in the scaffold's `src/components/sections/`. Section data
are arrays in the frontmatter of `src/pages/index.astro`; components only render.

## Catalog — working parts, not a look

These are functional parts: they carry the h1, the form, the FAQ with its
structured data, the contacts. **How they look comes from the project's
`docs/design/system.md`** — restyle them to the system's tokens, components
and patterns, rearrange their markup, or write new sections. Their default
look is a neutral placeholder; shipping it unchanged is a defect
(`docs/design/rules.md` §12).

| Section | When to use | Props |
| --- | --- | --- |
| `Hero` | always, first — only the h1 and its actions are reused; the layout is rebuilt per `system.md` §8: full screen, edge to edge, `headerOverlay` (rules §3) | `title` (h1), `lead`, `facts[]`, `primary?`, `secondary?: {label, href}`, `image?: {src, alt, width, height}` |
| `Cards` | a short set of equal things — at most once per page | `id`, `title`, `lead`, `items: {title, body, price?, icon?}[]`, `columns` 2/3, `surface` |
| `Steps` | the process matters to the decision | `id`, `title`, `lead`, `items: {title, body}[]` (one row of as many columns as steps on a desktop), `surface` |
| `Section` + `Gallery` | there are photos of work / premises | `items: {src, alt, caption?, width, height}[]`, `label`, `hint` |
| `Testimonials` | **there are real reviews** | `id`, `title`, `items: {quote, author, role?}[]` |
| `Section` + `Faq` | there are customer questions | an array of `{question, answer}`; the same one goes into `faqPage(faq)` |
| `Cta` | between blocks when the page is long | `title`, `text`, `label?` |
| `Contacts` | always, last, `id="contacts"` | `title`, `lead`, `formTitle`, `formNote` |

## The order and the patterns come from the system

The page plan in `docs/design/system.md` (stage 6 of the skill) decides the
sections, their order and the pattern of each — not this file. What every
page needs regardless: `Hero` first (the only h1), `Contacts` last with
`id="contacts"`, `Faq` with `id="faq"` if there are questions, `Testimonials`
only with real reviews. `Cta` between blocks only when the page is long.

Composition rules (`docs/design/rules.md` §4): two neighbours never share a
pattern; at most one grid of equal cards on the page; every section above the
FAQ has a visual. A pattern the catalog doesn't have is a new section, not a
`Cards` with different text.

Don't add a section without data — an empty section is worse than none. Every
menu item (`SITE.nav`) = `/#<id>` of an existing section; 4–5 items at most.

## Copy

- **Hero `title`** — a one-sentence promise in the customer's words: what the
  visitor gets. Not the company name (it's already in the logo and `<title>`).
- **`lead`** — 2–3 sentences: for whom, which problem it removes, what to do next.
- **`facts`** — 2–4 verifiable statements from the brief. None — leave it out.
- **Section headings say something**: "Що можна зліпити за один вечір", not
  "Наші послуги". The section's anchor and menu label can stay short.
- **Services** — a name + 1–2 sentences of benefit; price and duration only
  from the brief, in the client's format ("від 1 200 грн", "3 години").
- **Make the facts visible.** Durations, group sizes, prices, steps with
  their timings, materials — every concrete fact in the brief becomes a
  label, a numeral or a line of micro-copy (`rules.md` §9). Never a fact that
  isn't there.
- **FAQ** — real questions; answers of 1–3 sentences. Answers may contain
  `<a>` and `<strong>`.
- Edit the client's copy for the web (shorter, more concrete), but never add
  facts that aren't in it.

## Page SEO

- Page `title` ≤ 60 characters: `<what> in <city> — <name>` for a local business.
- `description` 120–160 characters, with the city and the main service.
- One h1 (in `Hero`), then h2 in the sections — `Section` already ensures this.
- Every photo gets an `alt` — what is on it, not "photo 1". A stock photo's
  `alt` describes what it shows, never claims it is the client's place or work.
- `width` and `height` — the file's real dimensions.

## Motion

- `data-reveal` on an element: it settles into place the first time it enters
  the screen; siblings are staggered (`src/scripts/reveal.js`). For list items
  and photos — not for headings, not on every block.
- Only the motion ideas `system.md` lists. Anything beyond `data-reveal` is
  the section's own `<script>`, and every animation is
  disabled or completed under `prefers-reduced-motion`.

## A new section not in the catalog

A component in `sections/` that wraps its content in `Section.astro` (or its
own `<section>` with `id` and `aria-labelledby` when it is edge to edge), plus CSS in `src/styles/sections/` that the component imports
itself. Tokens from `variables.css` only; the pattern from `system.md`. Check it with `npm run shots` on
both devices. Describe it in the "Landing and sections" table of the
project's `CLAUDE.md`.
