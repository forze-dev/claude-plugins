# landing — turn-key one-page sites for cPanel hosting

![landing@forze icon](icon.png)

A Claude Code plugin that takes a developer from "I have a client and a pile of
materials" to a finished one-page website packed for upload to ordinary PHP
hosting with cPanel.

```bash
claude plugin marketplace add forze-dev/claude-plugins
claude plugin install landing@forze
```

Then, in a new empty folder: `claude`, then `/landing:create`.

## What you get

- **A landing** built from a section library (hero, services, steps, gallery,
  reviews, FAQ, call to action, contacts), plus a privacy policy draft, a
  thank-you page and a 404.
- **A design made for this client, not a theme.** A research agent studies
  8–10 current references for the client's topics — award galleries, the
  niche, and (when Claude in Chrome is connected) Dribbble, Behance and
  Pinterest — rejecting dead, dated and blank sites, and distils them into
  one design system you approve. The build follows it: a full-screen first
  screen with poster-scale type and an overlay header, one corner language
  through radius roles, grounds that are light or dark (never mid-tone), a
  stop list of "made by AI" patterns. A design critic compares
  section-by-section screenshots with the references until it passes;
  `npm run check` fails on a section painted in a mid tone and on an
  accordion (FAQ) that jumps open instead of sliding, and `npm run shots`
  warns about a murky first-screen photo.
- **A request form** delivered to Telegram, email (SMTP of the domain's own
  mailbox) and/or a webhook (a CRM, Google Sheets, Make/n8n) — any
  combination, so one receiver backs up another — through a small PHP handler
  with anti-spam checks (honeypot, fill time, origin, file signatures, rate limit).
- **SEO** baked in: canonical URLs, sitemap, robots.txt, Open Graph, JSON-LD and
  microdata describing one business entity, kept in sync by construction.
- **`release/<domain>.zip`** — the contents of `dist/`, ready to extract into
  `public_html`, and **`.env.<domain>`** with empty credentials and notes on
  where to get each value. Credentials go into `/home/<user>/secrets/` — a folder
  next to `public_html`, never into the public folder.
- **A project that lives on without the plugin**: `CLAUDE.md` with rules, task
  and changelog docs, `/add-section` and `/add-page` commands.

## How it works

`/landing:create` runs ten stages: environment check → project scaffold →
dependency audit → client materials (design research starts in the
background) → brief (only the gaps) → one design system distilled from 8–10
reference sites researched for this client, which you approve → a task file you approve → build, stage by stage, the look
checked by a design critic working from section-by-section screenshots →
your revisions → delivery, checked as a whole by a read-only verifier agent. It never invents facts: a phone number, price or
review that isn't in the materials is asked for, not guessed.

## Requirements

- Claude Code with this plugin enabled, Node.js 22.12+ on your machine.
- PHP 8.1+ locally is optional (to test the form before upload).
- Chrome, Edge or Chromium installed is recommended: design research and
  review take screenshots with it (headless).
- Hosting: Apache + PHP 8.1+ (cPanel or any shared hosting) with SSL. Not for
  Vercel/Netlify-style static hosts — the form needs PHP.
- The site address is the domain without `www` (`www` and `http` redirect to
  it; `npm run check` refuses a `www` address). Behind Cloudflare, set
  `SITE.form.clientIpHeader: 'CF-Connecting-IP'` so visitors don't share one
  rate limit.

## What the plugin runs, sends and fetches

Everything runs on your machine. The plugin collects no data and has no
telemetry. The fixed hosts it reaches are declared under `network.hosts` in
`.claude-plugin/plugin.json`; design research also opens the reference sites
it picks, which can't be listed in advance. In full:

- **Hook** — `hooks/guard.mjs` runs with Node before every file edit and shell
  command in a Claude Code session. It reads only the tool call it is given and
  checks for a `.forze/landing.json` marker in the project. In a project created
  by this plugin it blocks: edits inside `dist/` and `release/` (also the
  usual shell writes there — a redirect, `tee`, `sed -i`, PowerShell's
  `Set-Content`/`Out-File`), `.env` files in `public/`, `npm audit fix --force`,
  and a bare `npm install`. It is a safety net, not a sandbox: a script can
  still write anywhere. Everywhere else it does nothing. It makes no network
  requests and writes nothing.
- **Skill scripts** (run when the skill tells Claude to): `doctor.mjs` reads the
  installed versions of Node, npm, PHP and git; `scaffold.mjs` copies
  `template/` into the new project folder you name. Neither touches the network.
- **In the generated project**, at the skill's direction and only with your
  approval in Claude Code:
  - `npm ci` downloads the project's pinned dependencies from the npm registry;
  - `npm audit` sends the dependency list to the npm registry's audit service;
  - the Astro build, `check`, `pack`, `env`, `og`, `favicon` and `icons:preview` scripts
    run locally and make no network requests;
  - `npm run shots` opens the built site from a local server in your installed
    browser, headless, and writes screenshots to `temp/shots/`; with `--url`
    it opens that site instead;
  - **design research** (the `design-researcher` agent): Claude's web search
    and web fetch look for reference sites in design galleries (Awwwards,
    SiteInspire, Httpster, Minimal Gallery and others) and in the client's
    niche, download the galleries' own screenshot images into `temp/` for
    study, and `npm run shots -- --url` loads each candidate site in the
    headless browser to screenshot it (cookie banners are hidden, never
    accepted). If the Claude in Chrome extension is connected to the session,
    the agent also opens Dribbble, Behance and Pinterest searches for the client's
    topics in a new tab of your browser (no login, nothing clicked beyond
    viewing; consent banners declined) and saves the chosen shot images to
    `temp/` for study. Only public pages are opened; a page behind a captcha or a
    login is skipped. What is sent is what any visit sends: the page request.
    The client's brief is never sent anywhere;
  - **stock photos and fonts**, only when the approved design system needs them and
    after you approve the list: image files from Unsplash or Pexels (their
    licenses allow commercial use without attribution; every file is listed
    with its source in `docs/brief/media-sources.md`) and OFL font files
    (e.g. from Google Fonts), saved into the project and self-hosted;
  - installing Node, PHP or git (only if missing, only after you confirm) uses
    your OS package manager (`winget`, `brew`, `apt`).
- **Links you share** (a Figma file, a reference site) are opened by Claude
  only when you provide them.
- **Websites built with the plugin** send form submissions only to the receiver
  you configure — Telegram, your mailbox's SMTP server and/or your webhook URL —
  through the PHP handler on your hosting.
- **Credentials.** Neither the plugin nor the generated project reads any
  credential on your machine. `npm run env` writes a file with **empty**
  variables for you to fill in and upload to your hosting; only the site's PHP
  handler reads it there, from `secrets/` outside the web root. Under
  `npm run dev` the form runs in dry-run mode: it prints the message instead
  of sending it. Claude never asks for a token in the chat.

## Links

- Documentation: <https://github.com/forze-dev/claude-plugins/tree/main/plugins/landing#readme>
- Support and bug reports: <https://github.com/forze-dev/claude-plugins/issues>
- Privacy policy: <https://github.com/forze-dev/claude-plugins/blob/main/docs/PRIVACY.md>
- Terms of use: <https://github.com/forze-dev/claude-plugins/blob/main/docs/TERMS.md>
- License: MIT

Brand icons in the scaffold come from [Simple Icons](https://simpleicons.org)
(CC0). The Onest font is under the SIL Open Font License.
