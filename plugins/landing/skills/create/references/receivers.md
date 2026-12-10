# Where requests go

Three receivers are built into the scaffold (`server/receivers.php`), in any
combination — `SITE.form.receivers`:

| Receiver | What the business gets | Needs |
| --- | --- | --- |
| `telegram` | a message in a chat, with the file | a bot and a chat id |
| `email` | a letter in an inbox, with the file | a mailbox on the hosting (SMTP) |
| `webhook` | a JSON POST to a URL — Make, n8n, Zapier, Google Sheets, a CRM | a URL from that service |

A request counts as **sent when at least one receiver took it**; a failing
receiver is logged on the hosting. So two receivers are a backup for each
other — **recommend `['telegram', 'email']`** when the business reads both:
a lead isn't lost while one of them is down.

Ask in the brief: "Where should requests go: Telegram, email, both
(recommended), or a CRM/spreadsheet?" Then `npm run env` (stage 10) writes
exactly the variables of the chosen receivers into `.env.<domain>`, each with
a note on where to get it. The person fills them in themselves and never
pastes the values into the chat.

Every receiver: test after upload with a request **without a file** and **with
a file**.

## Telegram

1. In Telegram open **@BotFather** → `/newbot` → a name → a username ending in
   `…bot`. BotFather sends a token like `123456789:AA…` → `TELEGRAM_BOT_TOKEN`.
2. Create a group for requests (or use an existing one) and add the bot.
3. Post any message in the group.
4. Open `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` in a browser and find
   `"chat":{"id":-100…` — that's `CHAT_ID` (groups start with `-100`).

Empty `getUpdates` — the bot can't see group messages: in BotFather
`/setprivacy` → Disable, or send a message with the command
`/start@bot_username`.

## Email

Letters are sent through **SMTP of a mailbox on the client's own domain**,
usually on the same cPanel: no third-party account, and a domain mailbox
passes spam filters far better than PHP `mail()` (which the scaffold never
uses).

1. cPanel → **Email Accounts** → create a mailbox for the site, e.g.
   `site@<domain>` (or use an existing one). Its address → `SMTP_USER`, its
   password → `SMTP_PASS`.
2. The same mailbox → **Connect Devices**: "Outgoing Server" → `SMTP_HOST`
   (usually `mail.<domain>`), the SMTP port → `SMTP_PORT` — **465** (SSL) is
   the usual one; **587** means `SMTP_SECURE=tls`. Empty port and security —
   465 with SSL.
3. `MAIL_TO` — where requests arrive: one address or several,
   comma-separated. It may be any mailbox (Gmail too).
4. cPanel → **Email Deliverability** — the domain must show SPF and DKIM as
   valid ("Repair" if not). Otherwise letters land in spam.

Limits:

- An attachment grows by about a third in a letter, and many mail servers
  stop at 25 MB: with `email` and files on, `SITE.form.maxFileMb` must be
  **18 or less** — `npm run check` enforces it.
- `SMTP_SECURE=none` only for a mail server on the same machine
  (`SMTP_HOST=localhost`); across the network it is always SSL or STARTTLS,
  with the certificate checked.
- Some hosts block outgoing SMTP to other servers. The domain's own mail
  server on the same hosting is never blocked — that's why it is the default.

A mail service with only an HTTP API (no SMTP) is "another receiver" — see
below.

## Webhook

For a CRM, a spreadsheet or an automation: every request is POSTed as JSON to
`WEBHOOK_URL` (https only):

```json
{
  "site": "<SITE.name>",
  "subject": "<notification title> — <name>",
  "fields": { "name": "…", "phone": "…", "comment": "…", "page": "/" },
  "file": { "name": "drawing.pdf", "size": 182044 },
  "text": "<the same text Telegram gets>",
  "receivedAt": "2026-12-10T09:30:00Z"
}
```

`file` is `null` without an attachment, and it carries the **name and size
only, never the file**: with files on, the webhook can't be the only receiver
(`npm run check` refuses it) — pair it with `telegram` or `email`.

Where the URL comes from (the person creates it in their service):

- **Make** — a scenario → Webhooks → Custom webhook → copy the address;
- **n8n** — a Webhook node (POST) → the production URL;
- **Zapier** — Webhooks by Zapier → Catch Hook;
- **Google Sheets** — Extensions → Apps Script, a `doPost(e)` that appends
  `JSON.parse(e.postData.contents)` as a row, deployed as a web app;
- **a CRM** with incoming webhooks — its own settings page.

`WEBHOOK_SECRET` (optional) is sent as the `X-Webhook-Secret` header; the
receiving scenario can compare it and drop anything else. Any 2xx answer
counts as delivered.

## Other receivers (a CRM's own API, an email API…)

**Don't write the integration from memory.** APIs change, and a mistake here
means requests that are silently lost. First check whether the webhook does
the job through Make/n8n/Zapier — usually it does, with nothing to write.

When it doesn't:

1. Ask the person for **current documentation** (a link) or **an example of a
   working request** (curl, Postman), and where to get the key.
2. Record the integration as a separate stage in the task file, with a
   verification checklist.
3. Implement it in `server/receivers.php` as one more `deliver_<name>()`
   (null on success, a short reason on failure, no credentials in the
   reason), add it to `KNOWN_RECEIVERS` there and in `tools/check.mjs`, to
   `receiver_configured()` and `deliver_all()`. Keys come only from the env
   file. Add the receiver to `SITE.form.receivers` and its variables — with a
   note on where to get each — to `RECEIVERS` in `tools/env.mjs`.
4. The server response stays the same: `200 Sent.` on success, `502` when
   delivery fails — the form's behaviour in the browser depends on it.
5. Update section 4 of the privacy policy (`RECEIVER_TEXT` in
   `privacy-policy.astro`): who else receives the data.

Under `npm run dev` nothing is ever sent: the form prints what each receiver
would get. Real delivery is tested only on the hosting.
