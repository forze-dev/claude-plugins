# Design system — <project>

> The format of `docs/design/system.md`: this project's one design guideline,
> distilled from the research in `docs/design/research.md`. Written in the
> conversation language. Every decision traces to the brief, to at least two
> references in the table, or is marked "own". The site is built from this
> file; `docs/design/rules.md` says how.

**Status:** proposed | approved DD.MM.YYYY by <who>
**Sources:** `docs/brief/…`, `docs/design/research.md`

## 1. Idea

One or two sentences: the image from this business's own world the page is
built on, and what the visitor should feel and do. Not a list of adjectives —
an idea that decides things (which photos, which type, which forms the
content takes).

## 2. References (8–10)

| # | Site | Gallery / niche | Principle learned (not an artefact) | Screenshots |
| --- | --- | --- | --- | --- |
| 1 | <name> — <url> | | | `temp/design/refs/<host>/pc/…` |

What each principle became in this system is in the "from" column of the
tables below.

## 3. Tokens

### Type

| Role | Font | Weights | Script checked | License | Source |
| --- | --- | --- | --- | --- | --- |
| display | | | Cyrillic ✓ | OFL | |
| text | | | Cyrillic ✓ | OFL | |

| Step | Desktop | Phone | Line height | Use |
| --- | --- | --- | --- | --- |
| h1 | | | | |
| h2 | | | | |
| h3 | | | | |
| body | | | | |
| small / label | | | | |

Weights — only ones the files have (`npm run check` fails a faked one):
`--fw-heading-1` = …, `--fw-heading` = … (display face); `--fw-bold` = …,
`--fw-strong` = …, `--fw-medium` = … (text face). With `SITE.logo: 'wordmark'`, the
header name's size: `--logo-wordmark-size` = ….

Numerals: lining / old-style, tabular where prices align.

### Color

| Token | Value | Role | Contrast |
| --- | --- | --- | --- |
| `--accent` | | | white on it: x:1 |
| `--bg` | | | |
| `--surface` | | | |
| `--ink` | | | on `--bg`: x:1 |
| … | | | |

### Space, shape, elevation

Section padding (desktop / phone), grid and max width, borders, shadows (or
none), how photos are cropped.

**Corners** (rules §4 "Corners"): the language — sharp / soft / round — and
the three roles: `--radius-control` = …, `--radius-surface` = …,
`--radius-media` = …, `--radius-round` = … (dots, the close button, badges;
0 in a sharp system); how nested elements follow (`outer − padding`); the one
exception, if any.

## 4. Components

The reusable pieces every section is made of, each with how it looks and
where its principle came from:

| Component | How it looks | From |
| --- | --- | --- |
| button primary / secondary | | ref #, ref # / own |
| icons | set: Lucide / Tabler / Phosphor / Heroicons (UI) + Simple Icons (brands); stroke width; `--icon-size` 36–40px; an icon link is the icon alone — no circle or background (rules §8) | |
| label (price, duration, step) | | |
| image treatment | | |
| list item | | |
| quote | | |
| … | | |

## 5. Section patterns

The few compositions this site is made of. Each is a pattern, not a copy of
one site's block (rules §2).

| Pattern | Layout (desktop → phone) | Fits content like | From |
| --- | --- | --- | --- |
| | | | ref #, ref # |

## 6. Imagery

- Sources: client / Unsplash / Pexels (listed in `docs/brief/media-sources.md`).
- What the photos show, what they never show.
- One look: color temperature, grade, crop ratios.
- Search queries for stock, if used.

## 7. Motion

Each idea with its meaning; everything complete under reduced motion.

## 8. First screen and first scroll

The two screens that decide how the site is perceived (rules §3). Specify
them completely — another agent builds them from this alone.

**First screen** (desktop 1440×900 → phone 390×844):

```
┌──────────────────────────────────────────────┐
│ logo        menu  menu  menu        [action] │  ← overlay header, colors
│                                              │
│   H1 AT POSTER SCALE                         │  ← where it sits, size in vw,
│   second line / word in a second style       │    how it meets the image
│                                              │
│ lead (≤ 2 lines)              proof element  │  ← what sits in each corner
│ [primary action]                             │
└──────────────────────────────────────────────┘
```

| Item | Desktop | Phone |
| --- | --- | --- |
| image or field | full-bleed photo / color field + cut-out; file, crop, `object-position` | portrait crop |
| scrim / calm area | where, how dark | |
| h1 | font, size (vw), leading, color, layering with the image | size (vw) |
| lead | ≤ 25 words, position | |
| actions | which, position, style | thumb reach |
| proof from the brief | numbers / small photos / list — position | kept or dropped |
| header over it | `--header-over-ink`, CTA style | burger color |
| photo quality | why this photo holds bare, without text: where its light and highlights are; scrim = gradient where, how dark | |
| motion | the entrance (order, delays, distances, easing — rules §10) or a slow zoom — or none | |

Which references this draws on (≥ 2), and why it is not any one of them.

**Second section — the first scroll:** the question it answers, the
pattern, the visual, the ground (readable: rules §6), how it differs from the
first screen and from the rest of the page.

## 9. Page plan

Anchors are English and short — they are menu links and the scaffold's own
contract: the contacts are `contacts` (the header, hero and call-to-action
buttons and the privacy policy link to `/#contacts`), the FAQ is `faq`; the
menu label is what the visitor reads, in the site language.

| # | Section (anchor) | Pattern | Content object (from the brief) | Visual | Ground | Motion |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Hero | | | | | |

Check before approving: the first screen and the second section follow §8
and rules §3; no pattern used twice; no two neighbours with the same pattern; at most one
grid of equal cards; every section above the FAQ has a visual; color owns a
large area besides the footer; no fact beyond the brief.

## 10. Phone

What changes at 390 px, pattern by pattern, beyond stacking.

## 11. Rejected

What was considered and not taken, and why.
