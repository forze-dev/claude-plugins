<?php
/**
 * Request form back end for Apache / cPanel — the landing's only back end.
 *
 * It lives OUTSIDE `public/` on purpose: `npm run build` puts it into
 * `dist/scripts/` together with `form.limits.json`. During `npm run dev` it is
 * served by PHP's built-in server (`php -S`), which Astro's dev server proxies
 * to — so locally you test the same file that ships to the hosting.
 *
 * Limits are NOT retyped here — they are read from `form.limits.json`,
 * generated from src/site.config.js (tools/limits.mjs) and placed next to this
 * file.
 *
 * Credentials are read ON THE HOSTING ONLY, from a .env file in a `secrets`
 * folder in the account's home folder, outside the site root:
 *
 *   /home/user/secrets/.env.<domain>   ← the file, as created by `npm run env`
 *   /home/user/public_html/            ← the site root
 *
 * The file may also be renamed to plain `.env` inside secrets/.
 *
 * Where requests go — Telegram, email (SMTP), a webhook, any combination — is
 * `SITE.form.receivers`; the delivery code is in receivers.php, next to this
 * file.
 *
 * Locally (`npm run dev`, PHP's built-in server) the form runs in DRY-RUN
 * mode: every check below runs exactly as on the hosting, but nothing is sent
 * and no credentials are read from the developer's machine — what would have
 * been delivered is printed in the `npm run dev` terminal instead. Real
 * delivery is tested on the hosting, after upload.
 */

declare(strict_types=1);

header('Content-Type: text/plain; charset=utf-8');

const FORZE_FORM = true;
require __DIR__ . '/receivers.php';

/**
 * PHP's built-in server — `npm run dev` on the developer's machine. Never the
 * SAPI of a hosting (apache2handler, fpm-fcgi, cgi-fcgi, litespeed).
 */
const DRY_RUN = PHP_SAPI === 'cli-server';

/* ----------------------------------------------------------------- helpers */

function fail(int $status, string $message): never
{
    http_response_code($status);
    echo $message;
    exit;
}

/**
 * Limits — from the same source the browser uses (SITE.form).
 *
 * Without the file we can't work: silent defaults would mean the server and
 * the browser have drifted apart, which is exactly what this file prevents.
 */
function load_limits(): array
{
    foreach ([__DIR__ . '/form.limits.json', __DIR__ . '/../form.limits.json'] as $path) {
        if (!is_readable($path)) {
            continue;
        }
        $data = json_decode((string) file_get_contents($path), true);
        if (is_array($data)) {
            return $data;
        }
        fail(500, 'form.limits.json is present but unreadable as JSON.');
    }

    fail(500, 'form.limits.json is missing. Run `npm run build` and deploy the dist/ folder it produces.');
}

$LIMITS = load_limits();

/**
 * A minimal .env reader: the first readable candidate wins.
 */
function load_env(array $candidates): array
{
    foreach ($candidates as $path) {
        if (!is_readable($path)) {
            continue;
        }

        $values = [];
        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$key, $value] = explode('=', $line, 2);
            $values[trim($key)] = trim($value, " \t\n\r\0\x0B\"'");
        }
        return $values;
    }

    return [];
}

function field(string $name, int $maxLength, string $fallback = ''): string
{
    $value = isset($_POST[$name]) ? trim((string) $_POST[$name]) : '';
    if ($value === '') {
        return $fallback;
    }
    return mb_substr($value, 0, $maxLength);
}

/**
 * Whether the request came from our own site.
 *
 * Stops other sites posting to this form from a visitor's browser. It does NOT
 * protect against a script outside a browser: that fakes the Origin header
 * effortlessly. The honeypot, fill duration and rate limit do the real work.
 */
function origin_allowed(string $siteUrl): bool
{
    $candidate = $_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? '';
    if ($candidate === '') {
        return false;
    }

    $host = parse_url($candidate, PHP_URL_HOST);
    if (!is_string($host) || $host === '') {
        return false;
    }

    $siteHost = parse_url($siteUrl, PHP_URL_HOST);

    // `www.` is dropped on BOTH sides. .htaccess redirects www to the bare
    // domain, so the browser normally sends the bare host; comparing it only
    // with SITE.url's host and with `www.` + that host used to reject every
    // request on a site whose SITE.url was written with www (`www.www.…`).
    // `npm run check` now refuses a www SITE.url; this keeps the form working
    // even if that check is skipped.
    $bare = static fn (string $value): string => preg_replace('/^www\./i', '', strtolower($value));

    if (is_string($siteHost) && $siteHost !== '' && $bare($host) === $bare($siteHost)) {
        return true;
    }

    // The dev server's own pages; on the hosting a localhost origin is never ours.
    return DRY_RUN && in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);
}

/**
 * The account's home folder on the hosting, where `secrets/` lives.
 *
 * Not simply "one level above the document root": an addon domain on cPanel
 * often has its root INSIDE public_html (`/home/user/public_html/addon.com`),
 * and one level above it is public_html itself — a secrets folder there could
 * be downloaded through the main domain. So when the root is inside
 * public_html, the home folder is the one that holds public_html.
 */
function home_dir(): string
{
    // form.php sits in <site root>/scripts/, so its parent is the site root.
    $root = str_replace('\\', '/', (string) ($_SERVER['DOCUMENT_ROOT'] ?? ''));
    $root = rtrim($root !== '' ? $root : str_replace('\\', '/', dirname(__DIR__)), '/');

    if (preg_match('#^(.*)/public_html(?:/|$)#', $root, $match)) {
        return $match[1];
    }

    return dirname($root);
}

/**
 * The visitor's address for the rate limit.
 *
 * Behind a proxy (Cloudflare and the like) REMOTE_ADDR is the proxy's edge
 * address, shared by many visitors at once: one request from anyone would make
 * everyone behind the same edge wait — real customers got 429. Such a proxy
 * passes the real address in a header, named in `SITE.form.clientIpHeader`
 * (`CF-Connecting-IP` for Cloudflare).
 *
 * Off by default, and set it ONLY when the site really sits behind that proxy:
 * without the proxy anyone can send the header with any value and dodge the
 * limit. A header that isn't a valid IP is ignored.
 */
function client_ip(?string $header): string
{
    if (is_string($header) && $header !== '') {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $header));
        $value = trim((string) ($_SERVER[$key] ?? ''));
        if (filter_var($value, FILTER_VALIDATE_IP) !== false) {
            return $value;
        }
    }

    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

/**
 * One marker per IP in the system temp folder; no database needed.
 *
 * Errors are NOT suppressed: there used to be an `@touch` here, and on a host
 * with `open_basedir` the rate limit silently switched off — the site looked
 * protected without being so.
 *
 * Stale markers are cleaned up here too: otherwise /tmp would accumulate files
 * forever. This is a speed bump, not a wall: there is no locking between
 * parallel requests, so two simultaneous ones both get through.
 */
function enforce_rate_limit(int $seconds, string $ip): void
{
    $dir = sys_get_temp_dir();
    if (!is_dir($dir) || !is_writable($dir)) {
        fail(500, 'The form cannot enforce its rate limit: the temp directory is not writable.');
    }

    $marker = $dir . '/form-' . hash('sha256', $ip) . '.txt';

    clearstatcache(true, $marker);
    if (is_file($marker) && (time() - (int) filemtime($marker)) < $seconds) {
        fail(429, 'Too many requests. Please wait a moment and try again.');
    }

    if (touch($marker) === false) {
        fail(500, 'The form cannot enforce its rate limit: the marker file could not be written.');
    }

    // Clean up other people's stale markers while we're here.
    foreach (glob($dir . '/form-*.txt') ?: [] as $stale) {
        if ((time() - (int) @filemtime($stale)) > $seconds * 60) {
            @unlink($stale);
        }
    }
}

/**
 * What the file really is.
 *
 * `$_FILES['type']` is not checked at all — the browser sends it, so it proves
 * nothing: a PE file named `evil.pdf` would otherwise pass. The first bytes of
 * the file are checked against the config's signature table, for exactly the
 * extension the file claims.
 */
function matches_signature(string $path, string $extension, array $signatures): bool
{
    if (empty($signatures[$extension])) {
        return false;
    }

    $handle = fopen($path, 'rb');
    if ($handle === false) {
        return false;
    }
    $head = bin2hex((string) fread($handle, 16));
    fclose($handle);

    foreach ($signatures[$extension] as $signature) {
        if (str_starts_with($head, strtolower((string) $signature))) {
            return true;
        }
    }

    return false;
}

/* ---------------------------------------------------------------- defences */

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    fail(405, 'Method Not Allowed');
}

/**
 * PHP drops a body larger than `post_max_size` before we see it: $_POST and
 * $_FILES are empty while Content-Length is not. Without this check the
 * honeypot saw an empty field (passed), the duration was missing — and a
 * request full of "Not provided" went to Telegram with status 200.
 */
$contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($contentLength > 0 && $_POST === [] && $_FILES === []) {
    fail(413, 'The request is too large for this server. Attach a smaller file or contact us directly.');
}

$maxFieldLength = (int) ($LIMITS['maxFieldLength'] ?? 2000);
$maxFileSize = (int) ($LIMITS['maxFileSize'] ?? 20971520);

// 1. Honeypot: the field is moved off-screen, so only a bot fills it in.
if (field('company', $maxFieldLength) !== '') {
    fail(400, 'Rejected.');
}

// 2. Fill duration. The field must be present and numeric: the check used to
//    sit under `if ($value > 0)`, so a bot skipped it simply by not sending the
//    field. This is a DURATION from the client's performance.now(), not a
//    timestamp: someone else's clock can't be compared with ours.
$elapsedRaw = $_POST['elapsedMs'] ?? '';
if (!is_string($elapsedRaw) || !is_numeric($elapsedRaw)) {
    fail(400, 'Rejected.');
}
if ((float) $elapsedRaw < ((float) ($LIMITS['minFillSeconds'] ?? 3)) * 1000) {
    fail(400, 'Rejected.');
}

// 3. The request must come from our own site.
if (!origin_allowed((string) ($LIMITS['siteUrl'] ?? ''))) {
    fail(400, 'Rejected.');
}

/*
 * 4. Required fields — the same rule the browser applies (form.js): a name and
 * a complete phone number. The browser's check only helps people; a script
 * that copies the honeypot, duration and Origin used to get "x" and "123"
 * through to the business. The country code may or may not be in the value,
 * so the phone needs at least the national digits.
 */
$phoneDigits = strlen((string) preg_replace('/\D+/', '', field('phone', $maxFieldLength)));
if (field('username', $maxFieldLength) === '' || $phoneDigits < (int) ($LIMITS['phoneDigits'] ?? 7)) {
    fail(400, 'Please enter your name and a complete phone number.');
}

/* ------------------------------------------------------------------ 5. file */

$upload = $_FILES['drawing'] ?? null;
$uploadError = is_array($upload) ? (int) ($upload['error'] ?? UPLOAD_ERR_NO_FILE) : UPLOAD_ERR_NO_FILE;

/**
 * Everything except UPLOAD_ERR_OK used to be treated as "no file" — and the
 * request went out without the attachment, with status 200. On shared hosting
 * `upload_max_filesize` is typically 2M or 8M, so a 15 MB drawing silently
 * vanished while the user saw "Sent.".
 */
if ($uploadError !== UPLOAD_ERR_OK && $uploadError !== UPLOAD_ERR_NO_FILE) {
    if ($uploadError === UPLOAD_ERR_INI_SIZE || $uploadError === UPLOAD_ERR_FORM_SIZE) {
        fail(400, 'That file is too large for this server. Reduce it or send it to us by email.');
    }
    if ($uploadError === UPLOAD_ERR_PARTIAL) {
        fail(400, 'The upload was interrupted. Please try again.');
    }
    fail(500, 'The file could not be received by the server. Please try again or send it by email.');
}

$hasFile = $uploadError === UPLOAD_ERR_OK;

// The site has no file field (`SITE.form.attachments: false`): a file can only
// come from a script, never from the page.
if ($hasFile && ($LIMITS['attachments'] ?? true) === false) {
    fail(400, 'Rejected.');
}

if ($hasFile) {
    if (!is_uploaded_file((string) $upload['tmp_name'])) {
        fail(400, 'Rejected.');
    }

    if ((int) $upload['size'] === 0) {
        fail(400, 'The attached file is empty.');
    }

    if ((int) $upload['size'] > $maxFileSize) {
        fail(400, sprintf('That file is too large. Maximum size is %d MB.', intdiv($maxFileSize, 1048576)));
    }

    $extension = strtolower(pathinfo(basename((string) $upload['name']), PATHINFO_EXTENSION));
    if (!in_array($extension, (array) ($LIMITS['allowedExtensions'] ?? []), true)) {
        fail(400, 'Unsupported file type.');
    }

    if (!matches_signature((string) $upload['tmp_name'], $extension, (array) ($LIMITS['signatures'] ?? []))) {
        fail(400, 'Unsupported file type.');
    }
}

/**
 * 6. Rate limit — AFTER the file check. Otherwise someone who attached the
 * wrong file type would be rejected, fix it — and hit "wait 20 seconds" for a
 * request that never went anywhere.
 */
enforce_rate_limit(
    (int) ($LIMITS['rateLimitSeconds'] ?? 20),
    client_ip(isset($LIMITS['clientIpHeader']) && is_string($LIMITS['clientIpHeader']) ? $LIMITS['clientIpHeader'] : null)
);

/* ----------------------------------------------------------------- message */

/*
 * Labels come from SITE.form.notification (via form.limits.json), so the
 * business reads requests in its own language. The English fallback only
 * covers a limits file built before the labels existed.
 */
$labels = (isset($LIMITS['notification']) && is_array($LIMITS['notification'])) ? $LIMITS['notification'] : [];
$label = static function (string $key, string $fallback) use ($labels): string {
    return (isset($labels[$key]) && is_string($labels[$key]) && $labels[$key] !== '') ? $labels[$key] : $fallback;
};

$fields = [
    'name' => field('username', $maxFieldLength, $label('notProvided', 'Not provided')),
    'phone' => field('phone', $maxFieldLength, $label('notProvided', 'Not provided')),
    'comment' => field('comment', $maxFieldLength, $label('noComment', 'No comment')),
    'page' => field('page', $maxFieldLength, '/'),
];

$title = $label('title', 'New request from the website');
$text = $title . "\n\n"
    . $label('name', 'Name') . ': ' . $fields['name'] . "\n"
    . $label('phone', 'Phone') . ': ' . $fields['phone'] . "\n"
    . $label('comment', 'Comment') . ': ' . $fields['comment'] . "\n"
    . $label('page', 'Page') . ': ' . $fields['page'];

if ($hasFile) {
    $text .= "\n\n" . $label('fileAttached', 'A file is attached.');
}

$siteHost = (string) (parse_url((string) ($LIMITS['siteUrl'] ?? ''), PHP_URL_HOST) ?? '');
$message = build_message(
    $text,
    // The email subject: the title and the name, so requests stand apart in an inbox.
    $title . ' — ' . mb_substr($fields['name'], 0, 80),
    $fields,
    (string) ($LIMITS['siteName'] ?? $siteHost),
    $hasFile ? [
        'path' => (string) $upload['tmp_name'],
        'name' => basename((string) $upload['name']),
        'size' => (int) $upload['size'],
    ] : null
);

$receivers = array_values(array_filter((array) ($LIMITS['receivers'] ?? ['telegram']), 'is_string'));

/* ---------------------------------------------------------------- dry run */

/**
 * `npm run dev`: everything above ran exactly as on the hosting; delivery does
 * not. One JSON line on stderr — the dev server prints it in its terminal.
 */
if (DRY_RUN) {
    // Straight to the process's stderr: error_log() would follow php.ini and
    // could land in a log file nobody looks at.
    file_put_contents('php://stderr', '[form dry run] ' . json_encode([
        'receivers' => $receivers,
        'subject' => $message['subject'],
        'text' => $text,
        'file' => $hasFile ? basename((string) $upload['name']) : null,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    echo 'Sent.';
    exit;
}

/* ------------------------------------------------------------ credentials */

$secrets = home_dir() . '/secrets';

// Only from the secrets file — never from the process environment: on shared
// hosting that environment is not ours to rely on, and one documented source
// is easier to reason about than two.
$env = load_env(array_filter([
    $siteHost !== '' ? "{$secrets}/.env.{$siteHost}" : null,
    "{$secrets}/.env",
]));

/* ---------------------------------------------------------------- delivery */

$result = deliver_all($receivers, $env, $message, $LIMITS);

if ($result['configured'] === []) {
    fail(500, 'The form is not configured yet: no receiver in SITE.form.receivers (' . implode(', ', $receivers) . ') has its values. Put the filled .env.<domain> into the secrets folder in the hosting home folder, next to public_html.');
}

// Delivered to at least one receiver — the lead is safe; failures are logged.
if ($result['delivered'] === []) {
    fail(502, 'The message could not be delivered. Please try again.');
}

echo 'Sent.';
