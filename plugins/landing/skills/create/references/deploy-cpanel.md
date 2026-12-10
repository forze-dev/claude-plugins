# Uploading to cPanel — instructions for the person

Retell this to the person in your own words and in the conversation language,
with their domain and the path to the archive filled in. cPanel menu names may
differ slightly between hosting providers.

## Before uploading

- The domain is already connected to the hosting (DNS points to the server).
- **SSL is in place.** cPanel → **SSL/TLS Status** → the domain is marked
  green. If not — the **Run AutoSSL** button, then wait a few minutes. Without
  a certificate the site won't open: it redirects to `https://`.
- **PHP 8.1 or newer.** cPanel → **MultiPHP Manager** → select the domain →
  PHP 8.1+ → Apply.

## Upload

1. cPanel → **File Manager** → the `public_html` folder.
2. If an old site is there — back it up (select all → Compress) or delete it
   if it's definitely not needed.
3. **Upload** → choose `release/<domain>.zip`.
4. Back in `public_html`, right-click the archive → **Extract** → into
   `public_html`. The files (`index.html`, `assets/`, `scripts/`…) must land
   **directly in `public_html`**, not in a subfolder.
5. Turn on hidden files (Settings → Show Hidden Files) and make sure
   `.htaccess` is there.
6. Delete the archive from `public_html` after extracting.

## Credentials — the `secrets` folder

The project has `.env.<domain>` (created by `npm run env`) with empty values
and notes on where to get each one.

1. Fill in the values locally, in that file.
2. In File Manager go **one level above** `public_html` — the home folder
   (`/home/<user>/`).
3. **+ Folder** → `secrets`.
4. Upload `.env.<domain>` into `secrets/` (renaming it to plain `.env` also
   works). Result: `/home/<user>/secrets/.env.<domain>`.

Never put the file into `public_html`, `dist/` or `public/`: anything there
can be downloaded by anyone. `scripts/form.php` reads it from `secrets/`.

**Addon domain or subdomain.** If the site's folder is inside `public_html`
(e.g. `/home/<user>/public_html/client-site.com`), the `secrets` folder still
goes into the **home folder**, `/home/<user>/secrets/` — not one level above
the site's folder, which would be `public_html` itself and downloadable
through the main domain. `form.php` looks in the home folder in both cases.

## Large files in the form

If files larger than a few megabytes don't arrive: cPanel → **MultiPHP INI
Editor** → the domain → `upload_max_filesize` and `post_max_size` — not lower
than the form limit (20M and 21M by default) → Apply.

## Check

1. Open the site at `http://domain` and at `https://www.domain` — both must
   redirect to `https://domain`.
2. Open `https://domain/privacy-policy` — the page exists.
3. Open `https://domain/no-such-page` — the 404 page must appear.
4. Send a test request **without a file**, then **with a file** — both must
   arrive in **every** receiver the site uses (Telegram, the inbox, the
   webhook's service), and the thank-you page opens after sending. A letter
   in spam — cPanel → **Email Deliverability** → repair SPF/DKIM for the domain.

The request didn't arrive:

- the message "The form is not configured yet" — the file is not in
  `/home/<user>/secrets/`, or the variable names are wrong;
- "Rejected." — the site was opened from a domain other than `SITE.url`
  (for example, the host's technical subdomain);
- "Too many requests" — wait 20 seconds between tests. If real visitors get
  it too and the site is behind Cloudflare, `SITE.form.clientIpHeader` isn't
  set: everyone behind one Cloudflare edge shares one limit — set it to
  `'CF-Connecting-IP'`, rebuild and upload again;
- a delivery error — no receiver took it: wrong token or chat id, the bot
  isn't in the group, a wrong mailbox password or SMTP host, a webhook URL
  that doesn't answer 2xx;
- it arrived in one receiver but not another — the request still counts as
  sent; the reason is in cPanel → **Errors** (or `error_log` next to
  `scripts/form.php`), in a line starting with `[form]`.
