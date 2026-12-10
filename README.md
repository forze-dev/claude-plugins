# forze — Claude Code plugins for client websites

![landing version](https://img.shields.io/badge/landing-0.5.3-1f6feb)
![license](https://img.shields.io/badge/license-MIT-green)
![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757)

**From a pile of client materials to a live small-business website on ordinary
PHP hosting — in one Claude Code session.**

`landing@forze` collects the brief from the client's files, researches a design
for this one business, builds a fast static site with a working request form,
checks it and packs a zip you upload to cPanel. It never invents a phone number,
a price or a review.

```bash
claude plugin marketplace add forze-dev/claude-plugins
claude plugin install landing@forze
```

Then open Claude Code in a new empty folder and type `/landing:create`.

---

## Contents

- [Who it is for](#who-it-is-for)
- [What you get](#what-you-get)
- [How it works](#how-it-works)
- [Why not an AI site builder or a template](#why-not-an-ai-site-builder-or-a-template)
- [Requirements](#requirements)
- [Privacy and safety](#privacy-and-safety)
- [FAQ](#faq)
- [Roadmap](#roadmap)
- [Development](#development)

## Who it is for

- **Freelancers and small studios** who make one-page sites for local
  businesses — a dental clinic, a cleaning service, a workshop — and want the
  boring 80% (brief, contacts, form, SEO, deploy) done right every time.
- **People who are not web developers** but have Claude Code: the skill
  explains each step in plain words, asks before installing anything and
  speaks your language.

It is built for one thing: a one-page lead site on **PHP shared hosting with
cPanel**. Not for Vercel/Netlify, not for shops or blogs.

## What you get

| | |
| --- | --- |
| **The site** | A landing from a section library (hero, services, steps, gallery, reviews, FAQ, call to action, contacts), a privacy policy draft, a thank-you page and a 404 — static Astro, fast, readable by search engines |
| **A design made for this client** | A research agent studies 8–10 current reference sites for the client's niche and distils one design system you approve. A design critic then reviews every section, desktop and phone, from screenshots |
| **A form that delivers leads** | Requests go to **Telegram, email and/or a webhook** (a CRM, Google Sheets, Make/n8n) through a small PHP handler with anti-spam checks: honeypot, fill time, origin, file signatures, rate limit. With two receivers a lead isn't lost while one is down |
| **SEO built in** | Canonical URLs, sitemap, robots.txt, Open Graph, JSON-LD **and** microdata describing one business — kept in sync by construction |
| **A release you can upload** | `release/<domain>.zip` to extract into `public_html`, and `.env.<domain>` with empty credentials and notes on where to get each value |
| **A project that lives on** | `CLAUDE.md` with the rules, task and changelog docs, and the `/add-section` and `/add-page` commands — no plugin needed later |

## How it works

`/landing:create` walks you through ten stages and tells you which one you are on.

| # | Stage | What happens |
| --- | --- | --- |
| 1 | Environment | Checks Node, npm, PHP, git and a browser; asks before installing anything |
| 2 | Scaffold | Creates the project folder from the template |
| 3 | Dependency audit | `npm audit` on your machine, today; fixes what can be fixed without breaking pins |
| 4 | Client materials | You drop in everything — brief, screenshots, photos, a Figma link. Design research starts in the background |
| 5 | Brief | Questions **only** about what is missing or conflicting |
| 6 | Design system | One system distilled from the research — **you approve it** |
| 7 | Task file | Page structure, design and every fact in one file — **you approve it**. Nothing is built before this point |
| 8 | Build | Stage by stage, each ending with build + check; the look by the design critic |
| 9 | Revisions | You review on a phone and a computer; changes are applied and re-checked |
| 10 | Delivery | Final audit, build, pre-launch check, deterministic zip, credentials file, one independent verifier pass over the whole build, upload instructions |

Guarantees that hold at every stage:

- **Nothing invented.** A fact that isn't in the materials is asked for, not guessed.
- **Secrets never pass through the chat.** You fill in the bot token yourself; it lives in `secrets/` above `public_html`.
- **Checked, not assumed.** `npm run check` blocks the release on placeholders, a missing OG image, broken links, invalid JSON-LD, duplicate ids, low contrast, a `www` site address and more.
- **Deterministic.** The same input gives a byte-identical `dist/` and zip.

## Why not an AI site builder or a template

| | AI site builders | Astro templates | Landing skills for Claude Code | **landing@forze** |
| --- | --- | --- | --- | --- |
| Brief from real client materials, nothing invented | partly | — | — | **yes** |
| Form that actually delivers leads, with anti-spam | partly | — | — | **yes** |
| Upload to ordinary cPanel hosting | — | by hand | — | **yes, a zip** |
| JSON-LD + microdata in sync | — | — | — | **yes** |
| Pre-launch check that blocks placeholders | — | — | — | **yes** |
| No lock-in: the project is yours | — | yes | yes | **yes** |

A longer comparison is in [docs/competitive-audit.md](docs/competitive-audit.md).

## Requirements

- [Claude Code](https://claude.com/claude-code) and **Node.js 22.12+**.
- **Chrome, Edge or Chromium** — recommended: design research and review take screenshots with it, headless.
- **PHP 8.1+** locally — optional, to try the form before upload (it runs in dry-run mode and sends nothing).
- **Hosting:** Apache + PHP 8.1+ (cPanel or any shared hosting) with SSL.
- **Where requests go:** a Telegram bot, a mailbox on the hosting, or a webhook URL — the skill explains how to set up each.

Hosting notes:

- The site address is the domain **without `www`**; `www` and `http` redirect to it.
- Behind **Cloudflare** set `SITE.form.clientIpHeader: 'CF-Connecting-IP'`, so visitors don't share one rate limit.

## Privacy and safety

- **No telemetry.** The plugin collects nothing and sends nothing about you or your client.
- **Credentials are never read on your machine.** The form reads them only on the hosting, from a folder outside the web root.
- **A guard hook** in projects created by the plugin blocks hand edits of build output (`dist/`, `release/`), credentials files in `public/`, a bare `npm install` and `npm audit fix --force`. It is a safety net, not a sandbox.
- What the plugin runs, which sites it opens and when — in full in the [plugin README](plugins/landing/README.md#what-the-plugin-runs-sends-and-fetches).

[Privacy policy](docs/PRIVACY.md) · [Terms of use](docs/TERMS.md)

## FAQ

**Do I need to know how to code?**
No. You need Claude Code and Node.js; the skill installs the rest with your
permission and explains every step. Knowing what cPanel is helps.

**Can requests go to email or a CRM instead of Telegram?**
Yes. Telegram, email (SMTP of the domain's own mailbox) and a webhook are built
in, in any combination; the webhook reaches a CRM, Google Sheets or anything
in Make, n8n or Zapier. A CRM's own API is added as a separate stage from its
current documentation, never from memory. See
[receivers](plugins/landing/skills/create/references/receivers.md).

**Which languages?**
The conversation, the site and the notifications the business receives can
each be in their own language. Latin and Cyrillic are covered by the bundled
font; the design system may choose others.

**Can I add more pages later?**
Yes — `/add-page` and `/add-section` in the finished project.

**What does it cost?**
The plugin is free (MIT). You pay for your Claude plan and your hosting.

## Roadmap

Ideas and bugs: [issues](https://github.com/forze-dev/claude-plugins/issues).

## Development

```bash
claude --plugin-dir ./plugins/landing     # run with the plugin, no install
claude plugin validate ./plugins/landing  # validate the plugin manifest
claude plugin validate .                  # validate the marketplace
```

To work on a local clone as an installed marketplace:
`claude plugin marketplace add <path to clone>` — edits are picked up on the
next session or with `/reload-plugins`.

Checking the scaffold:

```bash
cd plugins/landing/template
npm ci && npm run build && npm run check   # check fails on demo data — by design
npm run test:phone
```

Remove build artifacts from `template/` before committing: `node_modules/`,
`dist/`, `release/`, `.astro/` (they are git-ignored).

### Layout

```
.claude-plugin/marketplace.json     the "forze" marketplace catalog
plugins/landing/
  .claude-plugin/plugin.json        plugin manifest (version, declared network hosts)
  skills/create/SKILL.md            the /landing:create flow
  skills/create/references/         brief, sections, environment, receivers, deploy
  skills/create/scripts/            doctor.mjs (environment), scaffold.mjs (project setup)
  agents/verifier.md                read-only verifier
  agents/design-researcher.md       8–10 references → one design system (background)
  agents/design-critic.md           read-only, section-by-section design review
  hooks/                            the guard hook
  template/                         the project scaffold a client gets
docs/                               competitive audit, privacy policy, terms
```

### Versioning

Users receive an update only when `version` in `plugin.json` changes. Changed
the skill or the scaffold — bump it, and set the same number as `template` in
`plugins/landing/template/.forze/landing.json`.

## License

[MIT](LICENSE). Brand icons in the scaffold come from
[Simple Icons](https://simpleicons.org) (CC0); the Onest font is under the SIL
Open Font License.
