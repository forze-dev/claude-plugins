# Landing

A one-page site on Astro: the landing, a privacy policy, a thank-you page and
a 404. The request form sends data through a small PHP handler to Telegram,
email and/or a webhook (CRM, Google Sheets, Make/n8n) — `SITE.form.receivers`.
Created by the `landing@forze` plugin.

> **Built for PHP hosting with cPanel** (Apache + PHP 8.1+, any shared
> hosting). You upload static files plus one PHP script into `public_html` —
> no Node, no Vercel, no server setup.

The rules for working with the project are in `CLAUDE.md`. Claude Code reads
them too, so you can keep working with it directly: `/add-section`, `/add-page`.

## Quick start

```bash
npm ci               # ci, not install — exact versions from the lock file
npm run dev          # http://localhost:4321
```

With PHP 8.1+ installed the form runs locally in dry-run mode: every check
runs as on the hosting, nothing is sent and no credentials are read — what
each receiver would get is printed in the `npm run dev` terminal.
Real delivery is tested on the hosting. Without PHP the site works and the
form replies with an explanation.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server; the form dry-runs through local PHP (checks run, nothing is sent) |
| `npm run build` | Build into `dist/` with `form.php` and `.htaccess` |
| `npm run check` | Check the built site before delivery |
| `npm run pack` | `release/<domain>.zip` — the same files as `dist/`, zipped |
| `npm run env` | `.env.<domain>` — empty credentials with notes on where to get them |
| `npm run og` | An OG image in the design system's fonts and colors, optionally over a photo (`-- --photo assets/images/<file>.webp`); only if the client has none |
| `npm run favicon` | Favicons from the logo mark (only if the client has none) |
| `npm run icons:preview` | `temp/icons-preview.png` — check icons by eye |
| `npm run shots` | `temp/shots/` — one screenshot per section, desktop and phone (after build); `-- --url <site>` for a reference |
| `npm run preview` | Preview `dist/` (no PHP: the form doesn't work here) |
| `npm run test:phone` | Phone mask test |
| `npm run test:receivers` | Delivery test: email and webhook against fake servers on this machine (needs PHP) |

## What to change where

| What | Where |
| --- | --- |
| Name, domain, phones, email, address, hours, messengers, menu | `src/site.config.js` |
| Colors, spacing | `src/styles/base/variables.css` |
| Landing copy, section order | `src/pages/index.astro` |
| Privacy policy | `src/pages/privacy-policy.astro` |
| Photos and icons | `public/assets/` |
| OG image 1200×630 | `public/assets/seo/og.jpg` |
| Logo | `src/components/Logo.astro` (replace with the client's SVG) |

## Uploading to cPanel

```bash
npm run build && npm run check && npm run pack && npm run env
```

**What goes where on the hosting:**

```
/home/<user>/
├── secrets/
│   └── .env.<domain>     ← credentials (create the folder; NEVER in public_html)
└── public_html/          ← the CONTENTS of dist/ (or of release/<domain>.zip)
```

1. **SSL.** cPanel → SSL/TLS Status: the domain has a certificate (AutoSSL).
   The site redirects to `https://` and won't open without one.
2. **Files.** Upload the **contents** of `dist/` into `public_html` — directly,
   without a `dist` folder around them. Easiest: File Manager → `public_html` →
   Upload `release/<domain>.zip` → Extract → delete the zip.
3. **Credentials.** Fill in `.env.<domain>` (each variable has a note on where
   to get it). Create the folder `/home/<user>/secrets/` — next to
   `public_html`, in the home folder — and upload the file there. It must **never** be inside
   `public_html`, `dist/` or `public/`: anything there can be downloaded by anyone.
4. **PHP.** cPanel → MultiPHP Manager: PHP 8.1 or newer. If files over 8 MB
   don't arrive — cPanel → MultiPHP INI Editor: `upload_max_filesize` and
   `post_max_size` no lower than `SITE.form.maxFileMb`.
5. **Check.** Send a test request from the site and confirm it arrived in
   every receiver (Telegram, the inbox, the webhook's service) — with a file
   and without. Email: cPanel → Email Deliverability must be valid.

## Before handing over to the client

- [ ] `npm run check` is green
- [ ] The client's OG image, favicons and logo are in place
- [ ] A lawyer has reviewed the privacy policy
- [ ] `.env.<domain>` is filled in and sits in `secrets/` on the hosting
- [ ] A test request reached every receiver on the live domain
- [ ] `npm audit` is clean or its findings are assessed (rule 6 in `CLAUDE.md`)

Brand icons are from [Simple Icons](https://simpleicons.org) (CC0). The Onest
font is under the SIL Open Font License (`public/fonts/OFL.txt`).
