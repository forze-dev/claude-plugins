# Brief: what must be known before the task file

Every item comes either from the client's materials (with its source) or from
the person's answer. **[req.]** — without it the site can't honestly be built;
the rest has a sensible default the person only confirms.

## Identity

| What | Config key | Note |
| --- | --- | --- |
| Business name **[req.]** | `name` | as the client wants to appear in search |
| Short name | `shortName` | ≤ 14 characters, for the header and the home screen |
| Domain **[req.]** | `url` | `https://`, no trailing slash, **no `www.`** — the `.htaccess` makes the bare domain canonical and redirects www to it; without a domain there is no canonical and no sitemap |
| One- or two-sentence description **[req.]** | `description` | 120–160 characters; goes into search and the footer |
| Site language | `lang`, `locale`, `messages`, `ui` | default — the language of the materials |
| Business type | `businessType` | has an address visitors come to → `LocalBusiness` or a subtype (`Dentist`, `Restaurant`, `BeautySalon`, `AutoRepair`…); travels to the customer (cleaning, repairs) → still `LocalBusiness` or a subtype (`HomeAndConstructionBusiness`, `ProfessionalService`…) + `areaServed`; online only → `Organization` |

## Contacts

| What | Where | Note |
| --- | --- | --- |
| Phone(s) **[req.]** | `PHONES` | in E.164: `+380671234567` |
| Country number format **[req.]** | `PHONE_FORMAT` | `countryCode`, `digits` (after the country code), `groups`. Ukraine: `+380`, `9`, `[2, 3, 2, 2]` → `+380 (67) 123-45-67`. USA: `+1`, `10`, `[3, 3, 4]` |
| Email **[req.]** | `contacts.email` | |
| Address | `contacts.address` | street, city, ISO country code — required; region and postal code only if the client gave them (`''` is skipped everywhere, nothing is invented); no address at all → `null` |
| Area served | `contacts.areaServed` | for a service that travels to the customer: the city or region, e.g. `Lviv` |
| Coordinates | `contacts.geo` | from Google Maps; none → `null` |
| Opening hours | `contacts.hours` | days in English (`Monday`…) for schema.org + a `label` in the site language |
| Messengers | `messengers` | only those the client gave; Telegram — a `t.me/…` link, WhatsApp — from the number |
| Social profiles | `social` | full URLs |

## Design

| What | Note |
| --- | --- |
| Design source | Figma / current site / screenshots / "up to you". "Up to you" means **the design research of stage 6**, never the scaffold's look |
| Sites they like | links or names, and what they like in each; **screenshots from Dribbble, Behance, Pinterest or any site** — welcome and valuable: those sites refuse automated visits, so the person's own picks are the only way in. Saved to `temp/design/refs/client/`; they go to the design researcher first. None — fine |
| What must not be on the site | colors, styles, imagery they dislike ("no stock smiles", "no pink") |
| Brand color | hex; from the logo or the mockup. None — the palette comes from the design system. White text on the accent must reach 4.5:1 — if not, it is darkened (see the skill) |
| Logo | SVG or PNG with a transparent background; none — the scaffold's text mark |
| Photos | real photos of the business, first. Not enough — may we use free stock (Unsplash, Pexels; commercial use, no attribution)? Ask; the answer decides what the design system can use |

## Landing content

| What | Note |
| --- | --- |
| What they sell and to whom **[req.]** | the basis of the hero |
| Services / products | names, short descriptions; **prices only if the client gave them** |
| Advantages | only verifiable ones ("same-day visit"), not "best in town" |
| Work steps | if the process matters to the client's decision |
| Questions and answers | from conversations with customers, if available |
| Reviews | **real ones only**, with permission to show the name |
| Work photos | for the gallery |

## Technical

| What | Note |
| --- | --- |
| Hosting | cPanel / another Apache with PHP 8.1+. Any other hosting type is outside this skill's scope |
| Cloudflare or another proxy in front of the site? | if yes — `SITE.form.clientIpHeader: 'CF-Connecting-IP'` (or the proxy's own header), so visitors don't share one rate limit; and the "Flexible" SSL note in `server/htaccess.template`. Not sure — leave `null` |
| Where requests go **[req.]** | Telegram, email, a webhook (CRM, Google Sheets, Make/n8n) — any combination, all built in. Default to offer: **Telegram + email** — one is the other's backup. Anything else — see `receivers.md` |
| Their credentials ready? | Bot and chat id / a mailbox on the hosting / a webhook URL. If not — give the instructions from `receivers.md`; the person enters the values in `.env` themselves |
| Analytics | GTM id (`GTM-…`) or GA4 (`G-…`) or nothing |
| File size limit in the form | default 20 MB; cheap hosting may need less; with email — 18 MB at most |

## How to ask

- Group: identity together, contacts together, design together.
- Offer options with the default first: "Site language: Ukrainian (as in the
  brief) / English / both — bilingual is out of scope".
- Show a conflict with both values and their sources: "The brief has
  +380 67…, the mockup has +380 50… — which is right?"
- Don't ask about what was already found in the materials — just confirm it as a list.
