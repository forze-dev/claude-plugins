---
name: create
description: Build a turn-key one-page landing site for a small business — from raw client materials to a zip ready for cPanel. Collects the brief from files and questions, scaffolds an Astro site with a request form to Telegram, email or a webhook (PHP back end), fills the sections, verifies and packages it. Use when asked to make a landing page, a one-page site, a business-card site or a lead page for a client.
argument-hint: "[project name]"
---

# Turn-key landing — `/landing:create`

**Target: PHP hosting with cPanel (Apache + PHP 8.1+).** The result is a
static site plus one PHP form handler, uploaded by hand into `public_html`.
No Vercel, no Node on the server.

You take a person from "I have a client and a pile of materials" to an archive
with a finished site they upload to cPanel. The person may know nothing about
web development: speak plainly, explain what you do and why, and keep
technical detail in the project files.

The result is a project that lives on **without this plugin**: it has
`CLAUDE.md` with rules, `docs/` with the task and changelog, and the
`/add-section` and `/add-page` commands.

Scope — **landing + privacy policy + thank-you page + 404**. This skill makes
no other pages. If the person asks for "a services page too", record it in the
task file as separate follow-up work and say that `/add-page` does it in the
finished project.

Scaffold: `${CLAUDE_PLUGIN_ROOT}/template`. References for this skill:

- `references/brief.md` — what to collect and which questions to ask;
- `references/sections.md` — the section catalog and how to build the page from the brief;
- `references/environment.md` — installing Node, PHP, git on Windows/macOS/Linux;
- `references/receivers.md` — where requests go: Telegram, email (SMTP), a webhook (CRM, Sheets, Make/n8n), and what to do about anything else;
- `references/deploy-cpanel.md` — instructions for the person: how to upload the site.

Design lives in the scaffold, so it stays with the project after delivery:
`docs/design/rules.md` (binding rules: composition, type, color, imagery,
motion, the "made by AI" stop list, synthesis-never-a-copy) and
`docs/design/_SYSTEM.md` (the format of the project's design system). Two
agents of this plugin work on it: **`landing:design-researcher`** (8–10
references studied section by section and distilled into one design system,
in the background) and **`landing:design-critic`** (section-by-section
screenshots against the system, including a copy test against the
references).

**Spawning this plugin's agents.** Launch them by name
(`landing:design-researcher`, `landing:design-critic`, `landing:verifier`).
If a name isn't registered (an older install of the plugin, a different
host), launch a general-purpose agent instead and give it, as its prompt, the
full text of the agent's file from `${CLAUDE_PLUGIN_ROOT}/agents/` (without
the front matter) followed by the inputs. Only if no agent can be spawned at
all, do its job yourself, following its file literally — and say so.

## Language

Three separate languages — never mix them up:

1. **Conversation language** — what you speak with the person in. Asked at
   stage 0. Use it for every message from then on, and for the project's task
   files and changelog.
2. **Documentation language of the scaffold** — English. `CLAUDE.md`, `docs/`
   templates and code comments stay English; you do **not** translate them.
   The conversation language is written into rule 1 of the project's
   `CLAUDE.md` by `scaffold.mjs --lang`, so later sessions behave the same.
3. **Site language** — what visitors read. Asked in the brief (stage 5).
   Drives `SITE.lang`, `SITE.locale`, `messages`, `ui` and the page content.

Until the person answers at stage 0, reply in the language they wrote to you in.

## Invariant rules

1. **Invent nothing.** Phone, address, price, hours, a review, "10 years on the
   market" — only from the materials or from the person's answer. No data —
   ask or drop the block. A plausible invention is the worst possible defect.
2. **Secrets never touch project files or the chat.** The person puts the bot
   token and chat id into `.env` themselves. You only explain where. Never ask
   them to paste a token into the chat, never write one into files.
3. **List and confirm before installing software.** Installs may need admin
   rights; never do it silently.
4. **One checkpoint before the big work** — approval of the task file
   (stage 7), which includes the design system the person approved at
   stage 6. Before it — only preparation; after it — execution without
   needless questions.
5. **Never say "everything works" without checking.** The form cannot be
   tested end to end without real credentials — say exactly that.
6. **The project's `CLAUDE.md` applies from the moment it exists.** After stage 2
   read it and follow it: changelog after every stage, determinism, both
   structured-data formats. `docs/design/rules.md` is part of it.
7. **Design is researched, never defaulted or borrowed.** The scaffold's look
   is a neutral starting point, not a design. The look of each site comes
   only from research done for it — 8–10 references found for this business
   and distilled into one design system (stage 6) — never from a site you
   know from elsewhere, the developer's own work or an earlier project. No
   section is styled before the person has approved the system, and no
   landing is delivered without a section-by-section look at it (stage 8).

## Stages

Tell the person which stage you are on: "Stage 3 of 10 — dependency check".
Stage 0 is the introduction and isn't counted: the ten stages are 1–10.

### Stage 0. Introduction

One message:

- briefly — what will happen: questions → client files → design research and
  one design system to approve → a plan to approve → the site → revisions → the
  archive;
- what you'll need from them: the client's materials, answers, and later the
  credentials of where requests go — a Telegram bot, a mailbox (they enter
  them themselves);
- that the skill will install software and run commands — and will ask before
  every install.

Ask:

- **the conversation language** (default: the language they wrote in);
- **the project name** and **where to create the folder** (default: a
  subfolder of the current folder named after the project in Latin letters,
  e.g. `kyiv-dental`). If the command argument already holds a name, use it and
  only confirm the folder.

### Stage 1. Environment

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/create/scripts/doctor.mjs"
```

The script changes nothing and prints what is installed. If Node is missing
entirely the script won't start — check `node -v` directly.

- **Node 22.12+ and npm** — required. No further progress without them.
- **PHP 8.1+** — recommended: without it the form can't be tested locally
  (the site still builds; the hosting has PHP).
- **git** — recommended: without it the project is kept without commits.
- **Chrome, Edge or Chromium** — recommended: `npm run shots` (design
  research and review) drives an installed browser headlessly. Without one the
  design stages fall back to reading code — say so plainly, it is a real loss.

For whatever is missing, take the install commands for this OS from
`references/environment.md`, show them to the person and **wait for
confirmation**. Declined PHP — continue, and at the end say plainly that the
form was not tested locally. Declined git — same; rule 3 in the project's
`CLAUDE.md` already covers working without git.

After installing — run `doctor.mjs` again. A newly installed program may not be
visible in the current terminal session: then ask the person to restart Claude
Code in the same folder and run `/landing:create` again — the skill resumes
from stage 1.

### Stage 2. Scaffold

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/create/scripts/scaffold.mjs" --template "${CLAUDE_PLUGIN_ROOT}/template" --target "<project folder>" --lang "<conversation language, in English, e.g. Ukrainian>"
```

The script refuses if the folder is not empty — then ask for another one. It
writes the conversation language into rule 1 of the new project's `CLAUDE.md`.
Then, in the project folder:

```bash
npm ci
```

If git is available: `git init`, `git add -A`, commit
`chore: scaffold landing from landing@forze`.

Read the project's `CLAUDE.md`. From this point it is binding.

### Stage 3. Dependency audit

The scaffold's lock file is a snapshot from the day the plugin was released;
advisories keep appearing after that. The audit that counts is the one run
**here, on the person's machine, today** — so run it and close what can be
closed, step by step, in this order:

```bash
npm audit
```

1. **Clean** — one line in the changelog at stage 7. Done.
2. **Fixable without `--force`** (the report says `fix available via
   npm audit fix`) — run `npm audit fix`, then `npm ci` and `npm run build`.
   It only moves transitive versions; confirm the direct versions in
   `package.json` did not change.
3. **A pinned direct dependency with a fix in the same major** (e.g. `astro`
   pinned at `7.3.5`, fixed in `7.4.14`; the report says the fix is "outside
   the stated dependency range") — pin the fixed version exactly:
   `npm install <package>@<fixed version> --save-exact`, then `npm ci`,
   `npm run build`, `npm run check`. Same major only; the pin stays exact
   (rule 4 of the project's `CLAUDE.md`).
4. Run `npm audit` again and record the result.
5. **What is left** (no fix, or only via a major upgrade) — first look in
   the project's `CLAUDE.md` ("Dependency security"): findings already
   assessed there get the one changelog line it gives, unless one of its
   "stops holding" conditions is met. Read every other advisory and assess
   reachability in a static build (rule 6 of the project's `CLAUDE.md`). Unreachable — record the CVE, why it doesn't apply
   and when that would change. **A real vector** — stop and explain to the
   person in plain words what it means and what you propose.

`npm audit fix --force` — never: it jumps major versions (the plugin's hook
blocks it anyway).

Tell the person in one or two plain sentences what the audit found and what
you updated.

### Stage 4. Client materials

1. Ask them to drop in **everything they have**, in any form: files in the
   chat, a folder path, a Figma link or the current site, brief text, photos,
   a logo, screenshots of the client conversation.
2. After each batch: "Received: … Is that everything, or is there more?"
   Repeat until they say that's all.
3. Text materials (brief, specs, notes — `.md`, `.txt`, `.pdf`, `.docx`) go
   into `docs/brief/`: it is tracked by git, so the task file's sources survive a
   fresh clone. Heavy media (photos, archives, mockups) go into `temp/`, which
   is git-ignored. Leave the originals where they were. Open Figma links if you
   have access; if not, ask for screenshots.
4. **Analyse** everything and show a summary:
   - **known for certain** — the fact and its source (`brief.pdf, p. 2`);
   - **conflicts** — different phones in the brief and on the mockup, etc.;
   - **missing** — per the list in `references/brief.md`;
   - **looks like a guess** — something stated as fact without a source.
5. Media for the site: compress, give meaningful Latin names
   (`IMG_2041.jpg` → `clinic-reception.webp`), put in `public/assets/images/`;
   favicons — in `public/`; OG 1200×630 — `public/assets/seo/og.jpg`.
   For compression use `sharp`: Astro already installs it, nothing needs
   downloading. No OG image from the client — with the person's consent,
   `npm run og` makes one in the design system's own faces and colors —
   the name and description on the accent, or over the first screen's
   photo with `npm run og -- --photo assets/images/<file>.webp` (better:
   it is the site's own look); run it once the fonts and photos are in
   (stage 8) and look at the result before committing it. No favicons from the
   client — `npm run favicon` makes the set from the logo mark (first letter
   of `shortName` on the accent); run it after the palette is set (stage 8)
   and look at the 32px and 180px files. The scaffold's own favicons never
   ship: `check` fails on them.
6. **Icons.** Brand icons (WhatsApp, Telegram, Viber, Instagram, Facebook…)
   come only from Simple Icons (https://simpleicons.org, CC0); interface icons
   from one open set (Lucide, Tabler, Phosphor, Heroicons) — downloaded SVG,
   never drawn by hand (`rules.md` §8). An icon that is a link is the icon
   alone at 36–40px, no circle or background around it. The scaffold already has WhatsApp, Telegram and Viber from
   there. For any icon you add or change, run `npm run icons:preview` and
   **look at `temp/icons-preview.png`**: a lopsided shape or a mushy glyph at
   24px is invisible in the SVG source and obvious in the picture. Delete the
   messenger icons the client doesn't use: `check` fails on any file under
   `public/assets/` that nothing refers to, since it would ship in the zip.
7. **Start the design research now, in the background.** As soon as the
   niche, the audience and the tone are known (they usually are after the
   analysis), launch the **`landing:design-researcher`** agent with
   `run_in_background: true`. Give it: the project path; the niche, city or
   market, audience, tone and main action; what the client gave for design
   (logo, colors, photos, "sites I like" and `temp/design/refs/client/` —
   with paths/links); which content
   exists (services with prices, a process, reviews, numbers); the
   conversation language; and whether a real browser tool (Claude in Chrome,
   `mcp__claude-in-chrome__*`) is available in this session — with it the
   agent can study Dribbble, Behance and Pinterest, which refuse automated
   visits.
   Nothing else — no reference sites of your own: the agent finds them. Don't wait for it: go on with stage 5. If the gaps of
   stage 5 change the niche or the audience, or the person adds design
   references, tell the agent (SendMessage) — their picks come first. (How to spawn
   it if the name isn't registered: see "Spawning this plugin's agents"
   above.)

### Stage 5. Brief — gaps only

Ask **only** about what stage 4 put under "missing", "conflicts" or "looks
like a guess". Use `AskUserQuestion`, grouped, with sensible defaults. The
full list of what must be known before stage 7 is in `references/brief.md`.
Assume nothing. Design questions (references they like — offer to take
screenshots of designs they like from Dribbble, Behance or anywhere, saved to
`temp/design/refs/client/`, because those sites can't be browsed
automatically; what must not be on the site; may we use stock photos) belong
here too — not the palette: that
comes from the design system.

### Stage 6. Design system

The step that separates a site made for this business from a template with
the client's text in it. Rules: `docs/design/rules.md` in the project.

1. **Collect the research.** Wait for `landing:design-researcher` to finish.
   Read `docs/design/research.md` and `docs/design/system.md` (status
   "proposed"). **Open the reference screenshots it lists** — you can't
   present a system you haven't looked at. Check it yourself:
   - 8–10 references actually screenshotted and scored 4–5, from at least 3
     galleries (at most 3 from any one) plus the niche — the rule of the
     researcher's file. Fewer
     — send the agent back for more before going on;
   - every pattern traces to ≥ 2 references or is marked "own"; a pattern
     that is one reference's block is reworked (rules §2);
   - nothing needs a fact the brief doesn't have; it passes rules §4 and §12.
   - the first screen and the second section are specified completely
     (`_SYSTEM.md` §8, rules §3) — a full-screen first screen, not the
     scaffold's split hero, at the level of detail of
     `docs/design/examples/first-screen-stage.md` (layers, positions,
     entrance timings, phone order); send it back if they are vague;
   - the photo for the first screen holds bare (rules §3), and the corner
     language is one (rules §4 "Corners") with the three radius roles set;
2. **Show the person the system**, in plain words: the idea in one sentence,
   the first screen and the second section first (they decide how the site
   is perceived — describe them concretely, with the reference first screens
   they draw on), the fonts and the palette, how the page will be built
   section by section,
   and the 6–8 reference screenshot paths that show what it is made of (they
   open them). Ask with `AskUserQuestion`: approve, or change something
   (fonts, palette, a section, the mood) — then update `system.md` and show
   it again. A client design (Figma, mockups) replaces the research — then
   `system.md` records the mockup's decisions instead.
3. **Approve `docs/design/system.md`**: status "approved", the date, who
   approved. From here on it is the one source of how the site looks.
4. **Images.** Client photos first. Where the system needs more and the
   person allowed stock: list what you will download (subject, site, how
   many) and get a yes; then take them only from Unsplash or Pexels, under
   their own license (commercial use, no attribution required), one consistent
   look across the set, per §7 of `rules.md` — choose shots in one light,
   and replace one that doesn't match rather than filter it. How, without API keys:
   find candidates with web search (`site:unsplash.com/photos <subject>`,
   `site:pexels.com/photo <subject>`), open each photo's page with the
   **WebFetch tool** (a plain `curl` of an Unsplash page gets a "Checking your
   browser" screen instead) and **look at the photo** before choosing; download the image file itself —
   Unsplash: the `https://images.unsplash.com/photo-…` address from the page
   with `?w=2400&q=80&fm=jpg`; Pexels:
   `https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?w=2400`.
   Their APIs and `/download` links need keys or a browser session — don't
   use them, and never get around a block. **Unsplash+ and sponsored
   (Getty/iStock) results are not free**: their pages say "Unsplash+",
   "Premium" or "Sponsored", and their image addresses are
   `plus.unsplash.com/…` or `media.istockphoto.com/…` — skip them; only
   `images.unsplash.com/photo-…` under the Unsplash License, and Pexels
   under the Pexels License. The first-screen photo is chosen first and with
   the most care: it must work full-bleed at 1440×900 and in a portrait phone
   crop, its subject leaving room for the h1, ≥ 2400 px wide, and **bright and
   alive on its own** — real light, highlights, a clear subject (rules §3);
   a dim, muddy shot is replaced, never "fixed" with filters or a darker
   scrim. Look at every downloaded file
   before it goes into the page: the preview may differ from the file. Record every image — file,
   page URL, author, license — in `docs/brief/media-sources.md`. Compress to
   WebP with `sharp` (≤ 250 KB full-width, ≤ 120 KB tiles; put your
   conversion script inside the project, e.g. `temp/convert.mjs`, and run it
   from the project root — Node finds `sharp` from the script's folder), Latin names,
   `public/assets/images/`. Stock shows the craft and the mood, never
   pretends to be the client's premises, team or work — keep captions and alt
   text honest about that.
5. **Fonts.** If the system picks fonts other than Onest: confirm each
   covers the site's script, take the woff2 files (OFL fonts from Google
   Fonts are fine; only the subsets the site needs, e.g. `latin` +
   `cyrillic`), put them with their license in `public/fonts/`, and plan the
   change of `fonts.css`, `--font-sans` / `--font-display` and the weight
   tokens `--fw-*` (only weights the files have) for stage 8 — the preload
   follows by itself — the same rule the project's `CLAUDE.md`
   gives in "Fonts".

### Stage 7. Task file — the checkpoint

Write `docs/tasks/<slug>.md` from `docs/tasks/_TEMPLATE.md`, in the
conversation language:

- **Context** — who the client is, what they sell, to whom; sources (files in `docs/brief/`).
- **Decided** — all brief data: contacts, phone format, domain, site language,
  lead receiver, analytics; and the design: a link to
  `docs/design/system.md` with its idea in one line, fonts and palette.
- **Landing structure** — the system's page plan: the sections in order,
  with anchors, the pattern of each, and where the text comes from
  (`references/sections.md`).
- **Out of scope** — other pages, CRM integrations, a blog, etc.
- **Stages** — per the scheme below, each with a checklist and a prompt.
  Everything in the task file, prompts included, is in the conversation language.

Stage scheme (one page — the landing — plus the service pages):

1. Config and tokens: `site.config.js`, `variables.css` (the system's
   tokens), fonts, media.
2. Landing: sections and copy in `index.astro`, per the system's page plan,
   components and patterns; the design review closes the stage.
3. Privacy policy, thank-you page, 404 — copy for the client and the site language.
4. Verification, revisions, delivery.

Show it to the person **briefly** (page structure, key data, what stays on
them) and ask: "Do you approve? Any item can be changed." After "yes" — the
first entry in `docs/changelog/DD.MM.YYYY.md` (brief, audit, decisions) and a
line in `changelog.md`; commit if git is available.

### Stage 8. Execution

Task stages one by one, **sequentially**. After each:

1. `npm run build`; `npm run check` — only errors the stage explicitly leaves
   for later are acceptable;
2. **after any stage that changes how the page looks** (config and tokens,
   the landing): `npm run shots` and **open every screenshot yourself**,
   desktop and phone; then the **`landing:design-critic`** agent with the
   project path. Fix its `FAIL`s, take the screenshots again and **run the
   critic again** — until it says "ready" on the final state. A FAIL you
   closed by your own look isn't closed; the last word on the look is the
   critic's. (Name not registered — see "Spawning this plugin's
   agents".) While the sections are still the scaffold's (the config and
   tokens stage, before the landing is built), only look at the shots
   yourself — for the fonts, colours and icons that stage set; the critic
   judges the page against the system and starts with the landing stage.
3. a changelog entry (rule 3), a commit if git is available — right after
   the stage, never several at the end: the verifier at delivery expects
   every stage's entry.

The independent **`landing:verifier`** runs **once, at delivery** (stage 10),
over the whole build — not after every stage: each stage already ends with
`build` + `check`, and the look with the critic.

What each stage is about:

- **Config.** All brief data into `src/site.config.js`: `url`, `name`,
  `shortName`, `description`, `businessType` (has an address → `LocalBusiness`
  or a subtype; online only → `Organization`, `address: null`), `PHONES`,
  `PHONE_FORMAT`, contacts, hours, messengers (only those the client gave),
  `social`, `nav` (section anchors), `analytics`, `lang`, `locale`, and
  `messages` and `ui` in the site language, `form.receivers` (where requests
  go — `references/receivers.md`; with `email` and files on, `maxFileMb` ≤ 18),
  `form.notification` (the labels of the request the business gets — the
  title is also the email subject) in the language the business reads, `form.attachments` (`false` unless the business wants files with a
  request — then delete `attach.svg` and `attached-file.svg`),
  `form.clientIpHeader` (only if the site is behind Cloudflare or another
  proxy — see `references/brief.md`), `--footer-bg`
  if the system's footer isn't the accent, `author` only if the client agreed
  to a credit. While translating,
  keep promises out of the interface strings that the brief doesn't make:
  "we will call you back within an hour" is a fact, not a translation. A service that travels to the customer (cleaning, repairs) keeps
  `LocalBusiness` or a subtype even without a customer-facing office: the
  address is then the legal one (`ui.address` says so), and `areaServed` names
  the city or region it works in.
  Palette — in `variables.css`: an accent ramp from the brand color
  (`--accent`, `-hover`, `-active`, `-tint` ~8%, `-tint-strong` ~16% on white),
  `themeColor` = `--accent`. White text on `--accent`, `-hover` and `-active`
  must each reach **4.5:1**. If the brand color itself doesn't (bright teals,
  oranges and yellows often fail), darken it step by step until it does — keep
  the hue, change only lightness — and use that as `--accent`; make `-hover`
  and `-active` darker still, never lighter. The untouched brand color can
  still appear as a large decorative fill. Record the decision in the task
  file.
  The rule covers every text color, not only white on the accent: the footer
  is filled with `--accent`, so `--on-dark` and `--on-dark-muted` sit on it
  too, and `--accent` itself is link text on `--bg`, `--surface` and
  `--accent-tint`. If `--on-dark-muted` can't reach 4.5:1 on a lighter accent,
  make it equal to `--on-dark`. `npm run check` computes all these pairs from
  `variables.css` and fails below 4.5:1 — keep colors there as hex or `rgb()`
  so it can.
  The neutrals (`--ink*`, `--surface*`, `--border*`, `--shadow-color`,
  `--overlay`) are deliberately hue-free and fit any accent; tint all of them
  toward the system's palette (the usual case: a warm or cool ground reads
  as designed, pure gray as default) — never some.
  The palette comes from `docs/design/system.md`; the brand color, if the
  client has one, is its starting point.
- **Fonts.** The scaffold uses Onest (Latin + Cyrillic). The system's fonts
  replace or join it: `fonts.css` (`@font-face` with `unicode-range` per
  subset), `--font-sans` / `--font-display`, and the weights `--fw-heading-1`,
  `--fw-heading`, `--fw-bold`, `--fw-strong`, `--fw-medium` — each one a
  weight the files really have (a light display face gets `--fw-heading:
  400`, not a fake bold). The preload is derived from these
  (`src/lib/font-faces.js`); `npm run check` fails a face that isn't loaded,
  misses the script or lacks a weight. The corners follow the system too:
  `--radius-control`, `--radius-surface`, `--radius-media` and
  `--radius-round` (dots, the close button, the thank-you badge — 0 in a
  sharp system). A font without the site's script silently
  falls back to the system font — compare the h1 in a screenshot with the
  font's specimen. Then re-check the scale and the figures (`rules.md` §5):
  a new display face often needs larger h3/labels/menu and lining numerals.
- **First screen and second section first.** Build them before the rest,
  exactly as `system.md` §8 specifies: full screen (`min-height: 100svh`),
  edge to edge, `headerOverlay` on the `Base` layout with
  `--header-over-ink` set for it, the h1 at poster scale, the rest at the
  edges (rules §3). Run `npm run shots`, look at `01-*` and `02-*` on both
  devices beside the reference first screens, and get them right before you
  go on — everything below matters less.
- **Landing.** Build `index.astro` by the system's page plan. The scaffold's
  sections (`references/sections.md`) are working parts — restyle them to the
  system's components and patterns; a pattern none of them fits is a new
  section (component + CSS, tokens only). The scaffold's default look
  shipped unchanged is a defect (`rules.md` §12). Styles go in
  `src/styles/`, not one-off inline styles. Copy comes from the client's
  materials, edited for the web; what isn't there isn't written — and
  `rules.md` §9 says how to make that copy carry a section without inventing
  anything. Remove `data-demo-content`. `title` up to ~60 characters,
  `description` 120–160. No logo from the client — the design system
  chooses: `SITE.logo: 'mark'` (the scaffold's `Logo.astro`, the first letter
  of `shortName` cut out of an accent square) or `'wordmark'` (`shortName`
  alone in `--font-display` — often the better fit for a type-led system;
  style `.header__logo` / `.footer__brand`, never hide the mark with CSS).
  The favicon is still generated from the mark. A real SVG logo replaces
  `Logo.astro`.
- **Service pages.** Privacy policy: company details, where requests go
  (section 4 follows `SITE.form.receivers`; name the webhook's service if
  there is one), analytics — from the brief. The draft deliberately has no retention periods,
  response deadlines or legal bases: add them only if the client gives them.
  Remove `data-demo-content`; tell the person plainly that a lawyer must review
  the text. Thank-you page and 404 — rewrite in the site language (they carry
  `data-demo-content` too); promise a reply time only if the client committed
  to one.

### Stage 9. Review and revisions

```bash
npm run build
npm run shots
npm run preview
```

Give the person the address (`http://localhost:4321`) and the screenshots
folder (`temp/shots/`), and ask them to look on a phone and a computer. Warn them: the form doesn't work in preview (no PHP).
If PHP is installed, `npm run dev` runs the form in dry-run mode: all checks
run, nothing is sent, and what each receiver would get (Telegram, email,
webhook) is printed in the terminal. Real delivery can only be tested on the hosting, after upload —
nothing on this machine reads the credentials.

They write revisions — you apply them, `build` + `check`, and briefly report
what changed. A visual revision also gets `npm run shots`, your own look at
the changed sections, and the design critic again; a revision that changes
the system (another palette, another idea) is recorded in
`docs/design/system.md` first. Loop until they say "done". Revisions outside the scope (a new
page, a CRM) — record in the task as follow-up work instead of doing them
silently.

### Stage 10. Delivery

```bash
npm audit
npm run build
npm run check
npm run pack
```

If `npm audit` finds anything new since stage 3, go through the same steps
as stage 3 before building.

`check` must be green. Without the client's OG image it fails on the OG
image; with the scaffold's favicons it fails on the favicons. Don't work
around either with a random picture: tell the person what's needed and offer
`npm run og` and `npm run favicon` — the logo mark and the name, only with
their consent.

Verify determinism: keep a copy of `release/<domain>.zip`, run
`npm run build` and `npm run pack` again, compare — the archives must be
identical.

Then the credentials file:

```bash
npm run env
```

It creates `.env.<domain>` at the project root (e.g. `.env.promo.abect.com`)
with every variable the back end reads **left empty** and a note on where to
get each one. It writes the variables of exactly the receivers in
`SITE.form.receivers` (Telegram, email, webhook). A receiver beyond those
three must already be in `server/receivers.php` and `tools/env.mjs`
(stage-8 work, from its documentation).
Never fill in values yourself and never ask for them in the chat.

Then the **`landing:verifier`** agent — the project path and the task file;
it changes nothing, it only reports, over the whole build and every task
stage. It runs before the delivery's changelog entry and commit. Fix its
`FAIL`s, verify the fixes against the files (not against your own account of
them), and **run it again** until it passes — the delivery isn't done on a
failed verifier.

The build in `dist/` stays in place: it is exactly what goes to the hosting.

Final message to the person:

1. **What to upload and from where**: the **contents** of `dist/` (or the same
   files packed in `release/<domain>.zip`) go into `public_html` — directly,
   without a `dist` folder around them. Step-by-step instructions from
   `references/deploy-cpanel.md`, in your own words, for their hosting.
2. **Credentials** — say all of this explicitly:
   - fill in `.env.<domain>` — where each value comes from is written in the
     file (Telegram: @BotFather for the token, `getUpdates` for the chat id;
     email: the mailbox's Connect Devices page in cPanel; webhook: the URL
     from their Make/n8n/CRM) — retell `references/receivers.md` for theirs;
     for email, also: cPanel → Email Deliverability must be valid;
   - on the hosting, create a **`secrets`** folder in the home folder,
     **next to** `public_html` (`/home/<user>/secrets/`) and put the file there;
   - the file must **never** be in `dist/`, in `public/` or in `public_html`:
     anything there can be downloaded by anyone;
   - `.env.*` and `secrets/` are git-ignored — it is never committed.
3. what else **remains on them** — as a checklist: legal review of the privacy
   policy, OG/favicons (if not provided), a test request after upload;
4. what is **not verified** and why (the form end to end without credentials;
   locally without PHP);
5. that the project lives on without the plugin: `/add-section`, `/add-page`,
   rules in `CLAUDE.md`.

Move the task to `docs/archive/` with a note "closed DD.MM.YYYY: landing
delivered", a final changelog entry, a commit.
