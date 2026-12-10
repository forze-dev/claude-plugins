# Design rules

A landing that is technically correct but looks like a template loses to one
that looks made for this business. Visitors can't name what's wrong with a
generic page; they just trust it less and leave. "Looks like it was made by AI"
today means exactly that: correct, tidy, interchangeable.

These rules are binding the same way `CLAUDE.md` is. They say **how** the look
of this site is decided and checked — they deliberately prescribe no look of
their own. The look is decided once per project, in
`docs/design/system.md`, from research done for this project.

## 1. Research → one design system → the site

1. **Research first.** 8–10 real, current reference sites, chosen for this
   business: from at least 3 design galleries (at most 3 from any one; craft,
   any niche) plus the best sites of this niche anywhere in the world. Each one is opened,
   screenshotted section by section and actually looked at. Text about a site
   is not research.
2. **One design system.** The references are distilled into a single
   guideline — `docs/design/system.md`, in the format of
   `docs/design/_SYSTEM.md`: the idea, tokens (type, color, space, radii,
   elevation), components, section patterns, imagery, motion, the page plan
   and the phone. The person approves it before any styling.
3. **The site is built from the system.** Every section uses the system's
   tokens, components and patterns. A visual change either follows the system
   or changes the system first, on purpose.

No section is styled before `system.md` is approved. Config, copy and
structure can go ahead; colors, fonts and layouts can't.

## 2. Synthesis, never a copy

The system is a **synthesis**: principles learned from several sites,
recombined for this business. It is never one site re-skinned.

- **Every pattern traces to at least two references** (or is the system's own
  idea, marked as such). One site's section is never taken as a whole.
- **Take principles, not artefacts.** "Prices are set as part of the
  typography, not in boxes" is a principle. That site's exact layout, its
  signature device, its text, images, icons, illustrations or logo are
  artefacts — never taken.
- **The copy test.** Put each finished section next to every reference
  screenshot. If someone who knows that site would say "that's their block",
  it's a copy — redesign it. The design critic runs this test.
- **No site outside the research.** A site that isn't in this project's
  reference table — including sites the developer or the plugin's authors
  made, and earlier projects built with this plugin — is not a source.
- **The scaffold gives function, not a look.** Its sections (form, FAQ,
  contacts, structured data) are working parts; restyle them, rearrange
  them, or write new sections so the page follows the system. Shipping the
  scaffold's default look is shipping no design.

## 3. The first screen and the first scroll

The first screen and the section after it decide how the whole site is
perceived. A visitor judges in seconds; everything below is read only by
those the first two screens convinced. They get the most research, the most
time and the strictest review. The bar: put the first screen next to the
strongest first screens in the research at the same size — it must hold its
own. "Clean and correct" is not the bar.

**The first screen is a composition, not a column of text beside a photo.**

- **Full screen, edge to edge.** It fills the viewport: full width, no
  container box, `min-height: 100svh` (`svh` — a stable height on phones;
  `dvh` jumps while the browser bars move). No white margins around the
  photo, no photo in a rounded card beside a text column — that is the
  scaffold default, and it reads as a template.
- **The header is part of it.** Use the overlay header (Base layout
  `headerOverlay`, `--header-over-ink`): transparent over the first screen,
  solid once the page scrolls. The first screen keeps the top calm or adds a
  scrim so the header reads. **One left edge:** the logo in the header and
  the first screen's text start on the same line — put the section's content
  in `.container`, the header's box (a wider frame: `--container` changes
  both). `npm run shots` measures it and warns.
- **One dominant image or field.** Either a full-bleed photo (or video)
  that carries the mood, or a strong field (color, light, texture) with one
  cut-out subject standing on it. The photo is chosen for this job: high
  resolution (≥ 2400 px wide), its subject placed so the type has room, one
  look with the rest of the set.
- **The photo is bright and alive in itself — the scrim doesn't rescue it.**
  Pick a photo with real light: highlights, a clear subject against its
  background, sharp focus where the eye lands. Test it bare, without text:
  would it hold as a poster? A dim, low-contrast, muddy-brown or greenish
  shot is the wrong photo — choose another, don't darken it further.
  - The scrim is a **gradient only where the text sits** (the bottom, or the
    side under the h1), at most ~55 % black at its darkest; the rest of the
    photo stays as shot. No overall dark overlay, no color wash or "warming"
    over the whole photo, no blur.
  - A dark, moody system still needs light in the photo: a lit window, a
    glaze highlight, light on skin and material.
  - `npm run shots` warns when a first screen has no highlights left
    (`WARN: … murky`); the critic compares the photo with the 3 strongest
    first screens of the research.
- **Depth is welcome**: the image, the type and small elements can sit in
  layers — a subject in front of a giant word, the word in front of the
  subject, small plates overlapping the edge. One example of such a concept
  is in `docs/design/examples/first-screen-stage.md` — an orientation, not a
  template: the research decides.
- **Type at poster scale.** The h1 is the largest thing on the page and is
  set as display, not as a heading: roughly 7–14 vw on a desktop, tight
  leading, a few words per line. Type and image interact — over the photo,
  layered with the subject, a contrasting word in a second style or color —
  never in a separate box. That word must still read on the photo under it:
  a dark accent on warm clay, or a mid-tone on a mid-tone photo, sinks.
  Take a light tint of the accent, keep it in the h1's color with only the
  style changed (italic), or move the scrim under it — check it on the
  phone crop too, where the photo behind it is different.
- **Everything else goes to the edges.** The lead (one or two short lines),
  the main action, and proof from the brief — numbers, a short list, small
  photos, a play button for a real video — are placed at the corners and the
  bottom edge, small, so the image and the h1 stay dominant. No more than
  ~25 words of body text on the first screen.
- **Phone: designed, not shrunk.** Still full screen (`100svh`), a crop chosen
  for portrait (`<picture>` or `object-position`), the h1 still huge
  (≥ 13 vw), the action reachable by the thumb. The phone image must be
  **sharp at 2×**: its source region is at least 800 × 1700 px of the
  original. A portrait cut from the middle of a landscape shot is often
  smaller than that and comes out soft — then take a portrait original (or
  a sharper, tighter region of it); never upscale.
- **Performance:** the first-screen image is the LCP — `fetchpriority="high"`,
  no `loading="lazy"`, WebP, a phone-size source.

**The second section is the first scroll** — designed as carefully as the
first screen, and it must not drop the energy into a plain block of text.

- It answers the first question the first screen raises (what exactly do I
  get / how does it go / why here) with a strong visual: large type, a
  photo, an object that shows the content.
- It changes the ground or the density so the visitor feels the page move
  on — but its text stays easy to read (§6: grounds for text).
- It is never a text-only list, a timeline of small labels on a colored
  ground, or the same pattern the page repeats further down.

`system.md` specifies both in detail (`_SYSTEM.md` §8): a sketch of the
layout, sizes in vw, what sits in each corner, the photo and its crop for
desktop and phone, the header's colors over it.

## 4. Composition

- **Every section has a composition that fits its content.** Two neighbouring
  sections never share one; at most one grid of equal cards on the page.
- **Content as objects.** Show the thing the section is about (a programme, a
  price list, a person, a place) in a form that fits it — decided by the
  system's section patterns, not by habit.
- **Scale contrast on every screen**: something clearly larger than the rest.
  Everything at one size is a document, not a page.
- **Rhythm.** The grounds and densities of sections vary down the page as the
  system sets out; color owns at least one large area besides the footer.
- **Design the empty space.** No empty half of a first screen. No half-empty
  last row of a grid. No lone button floating under a section.
- **Break the grid on purpose, never by accident.** A misalignment of a few
  pixels is not a style.

### Corners — one language, concentric

Mixed corners are among the first things a designer's eye catches: sharp
blocks next to slightly rounded photos next to pill buttons read as
pieces from three different kits.

- **One corner language for the whole site**, chosen in the system:
  **sharp** (0–2 px everywhere — editorial, architectural), **soft** (one
  small family, e.g. 6–12 px) or **round** (generous radii, pill controls,
  photos rounded to match). A pill button belongs to a round system; in a
  sharp or soft one the button follows the same corners.
- **Roles, not guesses** (`variables.css`): `--radius-control` (buttons,
  inputs, chips — they stand side by side, so one value), `--radius-surface`
  (panels, cards, the modal, a form panel), `--radius-media` (photos, video;
  usually = `--radius-surface`, or 0 when full-bleed), `--radius-round`
  (list dots, the close button, a badge — 50%, or 0 in a sharp system).
  Every component uses a role; a raw `border-radius: 6px` in a section is a defect.
- **Concentric nesting**: something inside a rounded container with padding
  `p` gets radius `max(0, outer − p)` (plus the border width). The same radius
  inside and out makes the gap look pinched at the corners; a bigger inner one
  looks broken.
- **Scale with size, stay in the family**: a small chip may be rounder than a
  large panel in a round system — but never a sharp panel next to a pill.
- **Exceptions are deliberate and written down** in the system (e.g. "all
  sharp, only the round 'play' button"), at most one.
- Full-bleed photos and section edges are 0 — they touch the viewport.


## 5. Typography

- **At most two families**, both covering the site's script (Ukrainian →
  Cyrillic; check on the font's own page before choosing — a missing script
  falls back to the system font silently). Self-hosted woff2 with its license
  next to it.
- **Check the face, not the name.** After switching fonts, look at the
  screenshots: a display face may need a larger scale than Onest, and
  old-style figures may make prices unreadable (`font-variant-numeric:
  lining-nums` where numbers matter). Size h3, labels, FAQ and menu for the
  new face too, not only h1/h2.
- **Real scale.** h1 at least three times body size on a desktop; `clamp()` so
  it scales down instead of wrapping into five lines on a phone.
- **Headings break by meaning.** Check every h1/h2 at 1440 and 390 px; fix a
  dangling last word with a shorter heading or a deliberate `<br>`.

## 6. Color

- **The palette comes from the system**: one accent, neutrals tinted toward
  it, optionally one secondary color. The client's brand color, if any, leads.
- **Contrast is computed**: `npm run check` fails below 4.5:1 for every
  text/background pair in `variables.css`. Text over photos sits on a scrim.
- **Grounds for text are light or dark, never mid-tone.** 4.5:1 is the floor,
  not proof of readability: dark text on a mid-tone ochre, terracotta,
  mustard or sage passes the number and still reads muddy — even as large
  display type. So:
  - **a section's ground** (and the footer's) has relative luminance
    **≤ 0.18 (dark — light text on it) or ≥ 0.6 (light — dark text on it)**.
    `npm run check` fails on a section root whose background is in between;
  - mid tones (most saturated ochres, terracottas, mustards, sages, mid
    greys) are for **small areas**: a button, a tag, a thin band, a number,
    a rule, a photo treatment — never the ground a section's text stands on;
  - body text reads best on ≥ 0.7 or ≤ 0.05. Want the accent as a big field?
    Darken it below 0.18 (a deep terracotta, not an orange) with light text,
    or use it as a photo, a stripe, a giant number on a light/dark ground.

## 7. Imagery

- **Source, in this order:** the client's own photos → free stock under a
  license that allows commercial use without attribution (Unsplash, Pexels),
  only if the person allowed it → no photo, and a composition that doesn't
  need one. Every stock image is listed in `docs/brief/media-sources.md` with
  its page URL and license. No AI-generated people.
- **Stock never poses as the client's own** premises, team or work: it shows
  the craft, the material, the mood. Alt text describes what is in the photo.
- **One look across the set**: the same color temperature and treatment, as
  the system describes. It is **chosen**, not made: pick shots in one light
  (warm daylight, or cool, never both), the subject's details rather than
  finished interiors, and reject a candidate that doesn't sit with the rest
  — free stock always has another. When one photo is close but slightly off,
  one global correction for that whole file is allowed (white balance,
  exposure, a touch of saturation — `sharp`'s `modulate`/`tint` in the
  conversion script, recorded in `media-sources.md`); never a filter,
  overlay or tint that changes what the photo shows, and never on the first
  screen's photo (§3) — that one is chosen bright and right as it is.
- **Every photo has light in it**, not only the first screen's: a dim,
  flat or greyish shot in a wide band (a studio, a workshop) reads as a
  hole in the page. Same test as §3 — would it hold bare, as a poster? If
  not, choose another.
- **Crop with intent**: never cut a face at the eyes or chin; check both
  widths.
- **Weight**: WebP, ≤ 250 KB full width, ≤ 120 KB tile; `width`/`height` set;
  `loading="lazy"` below the first screen.

## 8. Icons

- **An icon that is a link is just the icon.** Messengers, socials and the
  like: the icon alone at 36–40px (`--icon-size`, set by the system), the
  `<a>` around it with **no** background, circle, padding, border or outline.
  The icon is the tap target. Never a 22px icon inside a 44px colored circle.
  Hover changes the icon itself (opacity, color), not a box around it.
  Keyboard focus keeps the global focus ring.
- **Icons come from stock SVG sets, never drawn by hand.** A hand-drawn icon
  comes out lopsided. Brands (Telegram, Viber, WhatsApp, Instagram,
  Facebook…) — only Simple Icons (simpleicons.org, CC0). Interface icons
  (phone, pin, clock, mail, arrows, checks) — one open set for the whole
  site, chosen in the system: Lucide (ISC), Tabler Icons (MIT), Phosphor
  (MIT) or Heroicons (MIT). Download the SVG file, keep its paths as they are,
  set `fill`/`stroke` to `currentColor`. One set, one stroke width.
- After adding or changing an icon: `npm run icons:preview` and look at
  `temp/icons-preview.png`.

## 9. Filling — how a page stops looking empty

- **Every concrete fact from the brief becomes visible**: prices, durations,
  group sizes, years, timings, materials. A fact in a label does more than a
  paragraph.
- **Headings say something.** Not "Наші послуги" but what the visitor gets.
- **Each section: a heading that says something, a line of lead, the content
  object, and an action where it fits.**
- **Not empty ≠ invented.** Never add a fact, number, review, client logo or
  claim that isn't in the brief. Thin content → fewer, richer sections.

## 10. Motion

- **Few motion ideas, each with a meaning**, as the system lists them. Not a
  fade-up on every block. `data-reveal` (`src/scripts/reveal.js`) is
  available for elements that should settle in on scroll.
- `transform` and `opacity` only, 200–700 ms.
- **An accordion (the FAQ, any `<details>` list) opens and closes with a
  short slide, never a jump**: the answer's height and opacity over
  200–300 ms, the same ease both ways, so the content below moves instead of
  snapping. Put `data-accordion` on the `<details>`
  (`src/scripts/accordion.js`; the answer is the element after `<summary>`).
  This is the one place height animates. Native `<details>` stays the base:
  without JS or under reduced motion it opens instantly.
- **Under `prefers-reduced-motion` everything is visible and complete.**
  `npm run shots` captures in that mode.
- Don't: scroll hijacking, parallax that fights reading, auto-rotating
  carousels with text, headings the visitor has to wait for.
- **The first screen may have an entrance** — a short choreography when the
  page opens: the ground first, then the main image, then the text pieces
  one after another, the headline last and strongest. CSS only, starts on
  load, all of it over in ≤ 1.6 s, staggers of 80–150 ms, an ease-out with a
  long soft tail; only `opacity`, `transform`/`translate`/`scale`/`rotate`
  and a little `filter: blur` (never on an element with `backdrop-filter`).
  After it, everything is still — no floating, no looping. The h1 is
  readable within ~0.8 s. Under reduced motion there is no entrance at all.
  An example is in `docs/design/examples/first-screen-stage.md`.

## 11. Phone

- **Designed, not collapsed**: order, sizes and density chosen for 390 px, as
  the system's phone section says.
- Buttons full width at the bottom of a block; tap targets ≥ 44 px; inputs
  ≥ 16 px; no horizontal scroll except a deliberate row.

## 12. The "made by AI" stop list

Each of these makes a page look generated. A design review fails on any:

- a centered first screen with a gradient blob or abstract 3D shape behind it;
- three or six equal cards, each with an icon in a colored circle;
- "Why choose us" with generic advantages ("quality", "experience",
  "individual approach", "affordable prices");
- headings that could stand on any site;
- emoji as icons; a stock icon set used as decoration; hand-drawn icons;
- an icon inside a colored circle or box as a link (messengers, socials) —
  the icon alone is the link (§8);
- the same shadow and padding on every element, whatever its weight;
- corners from different kits: sharp blocks, slightly rounded photos and
  pill buttons on one page; an inner radius equal to its container's (§4
  "Corners");
- pill badges above every heading;
- invented numbers, reviews or client logos;
- a first screen with an empty half because there was no photo;
- a first screen that is a text column beside a photo in a rounded box,
  under a plain white header bar — the scaffold default (§3);
- a second section that is a text list or a timeline of small labels;
- a drawn shape with no content in it: empty outlined boxes, a bar segment
  with only a number, a big panel with an empty half;
- a section standing on a mid-tone colored ground, even with large type (§6);
- a dim, muddy first-screen photo under an overall dark overlay or color
  wash (§3);
- the same pattern twice on one page (e.g. "wide photo strip, then a list"
  in two sections);
- a flat stack of boxes: nothing overlaps, nothing crosses a section edge,
  no element is layered over a photo anywhere on the page;
- every block fading up on scroll;
- gradient text; purple-to-blue as the default palette;
- photos from different shoots with different color temperatures;
- the scaffold's default look shipped as the design;
- a section that is recognisably one reference site's block (§2).

## 13. Review — look, every time

1. `npm run build`, then `npm run shots` — one screenshot per section, desktop
   (1440) and phone (390), in `temp/shots/`.
2. **Open every file.**
3. The `landing:design-critic` agent checks the screenshots against this file
   and `system.md`, including the copy test against the reference
   screenshots. Without it — go through §2, §12 and the page plan yourself.
4. In a screenshot, a sticky element sits at the top of its track: the space
   under it is scroll room, not a hole. Check the CSS before "fixing" it.
