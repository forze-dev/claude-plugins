<?php
/**
 * Where a request goes: Telegram, email (SMTP) and a webhook.
 *
 * Loaded by form.php only — never served on its own: `.htaccess` denies it,
 * and the guard below answers 404 to a direct request on a host that ignores
 * `.htaccess`. `npm run build` copies it next to form.php (dist/scripts/).
 *
 * Every receiver takes the same message and the env values from the secrets
 * file, and returns null on success or a short reason on failure. The reason
 * goes to the hosting's PHP error log, never to the visitor, and it never
 * contains a credential or the visitor's data.
 *
 * No libraries: plain PHP 8.1 with curl, mbstring and openssl — what cPanel
 * hosting has. The SMTP client is deliberately small: it speaks exactly what a
 * hosting mailbox needs (SSL or STARTTLS, AUTH PLAIN/LOGIN, one text part and
 * one attachment) and nothing else.
 */

declare(strict_types=1);

if (!defined('FORZE_FORM')) {
    http_response_code(404);
    exit;
}

/** Receivers this file knows. `SITE.form.receivers` may name any of them. */
const KNOWN_RECEIVERS = ['telegram', 'email', 'webhook'];

/**
 * The message, built once by form.php and handed to every receiver.
 *
 * @return array{text: string, subject: string, fields: array<string, string>, site: string, file: ?array{path: string, name: string, size: int}}
 */
function build_message(string $text, string $subject, array $fields, string $site, ?array $file): array
{
    return ['text' => $text, 'subject' => $subject, 'fields' => $fields, 'site' => $site, 'file' => $file];
}

/** Whether a receiver has the values it needs in the secrets file. */
function receiver_configured(string $receiver, array $env): bool
{
    $has = static fn (string $key): bool => trim((string) ($env[$key] ?? '')) !== '';

    return match ($receiver) {
        'telegram' => $has('TELEGRAM_BOT_TOKEN') && $has('CHAT_ID'),
        'email' => $has('SMTP_HOST') && $has('SMTP_USER') && $has('SMTP_PASS') && $has('MAIL_TO'),
        'webhook' => $has('WEBHOOK_URL'),
        default => false,
    };
}

/**
 * Sends the message to every configured receiver.
 *
 * The request counts as delivered when AT LEAST ONE receiver took it: a
 * business with Telegram and email set up still gets the lead when one of them
 * is down, and the visitor isn't asked to send it again. Every failure is
 * logged. Only when no receiver took it does the visitor see an error.
 *
 * @return array{delivered: string[], failed: array<string, string>, configured: string[]}
 */
function deliver_all(array $receivers, array $env, array $message, array $limits): array
{
    $result = ['delivered' => [], 'failed' => [], 'configured' => []];

    foreach ($receivers as $receiver) {
        if (!in_array($receiver, KNOWN_RECEIVERS, true)) {
            $result['failed'][$receiver] = 'unknown receiver';
            continue;
        }
        if (!receiver_configured($receiver, $env)) {
            continue;
        }
        $result['configured'][] = $receiver;

        $error = match ($receiver) {
            'telegram' => deliver_telegram($env, $message, $limits),
            'email' => deliver_email($env, $message),
            'webhook' => deliver_webhook($env, $message),
        };

        if ($error === null) {
            $result['delivered'][] = $receiver;
        } else {
            $result['failed'][$receiver] = $error;
            error_log("[form] {$receiver} delivery failed: {$error}");
        }
    }

    return $result;
}

/* ---------------------------------------------------------------- telegram */

function telegram_request(string $token, string $method, array $payload): int
{
    $handle = curl_init("https://api.telegram.org/bot{$token}/{$method}");
    curl_setopt_array($handle, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 25,
    ]);

    curl_exec($handle);
    $status = (int) curl_getinfo($handle, CURLINFO_HTTP_CODE);
    curl_close($handle);

    return $status;
}

/**
 * Truncation by UTF-16 code units — what Telegram counts.
 *
 * `mb_substr` counts characters, not UTF-16 units, so with emoji the message
 * would exceed Telegram's limit and be rejected. Here we count UTF-16 units
 * and never split a surrogate pair.
 */
function utf16_truncate(string $text, int $limit): string
{
    $out = '';
    $units = 0;

    foreach (preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $char) {
        $codepoint = mb_ord($char, 'UTF-8');
        $size = ($codepoint !== false && $codepoint >= 0x10000) ? 2 : 1;
        if ($units + $size > $limit) {
            break;
        }
        $out .= $char;
        $units += $size;
    }

    return $out;
}

function deliver_telegram(array $env, array $message, array $limits): ?string
{
    $token = (string) $env['TELEGRAM_BOT_TOKEN'];
    $chatId = (string) $env['CHAT_ID'];
    $file = $message['file'];

    if ($file !== null) {
        $status = telegram_request($token, 'sendDocument', [
            'chat_id' => $chatId,
            'caption' => utf16_truncate($message['text'], (int) ($limits['telegramCaptionLimit'] ?? 1024)),
            'document' => new CURLFile($file['path'], 'application/octet-stream', $file['name']),
        ]);
    } else {
        $status = telegram_request($token, 'sendMessage', [
            'chat_id' => $chatId,
            // Without truncation four fields of 2000 characters gave ~8000 — twice
            // the sendMessage limit, and Telegram rejected a perfectly valid request.
            'text' => utf16_truncate($message['text'], (int) ($limits['telegramTextLimit'] ?? 4096)),
        ]);
    }

    return $status === 200 ? null : "Telegram answered HTTP {$status}";
}

/* ------------------------------------------------------------------- email */

/**
 * The email itself, as SMTP DATA: headers + a text part (+ one attachment).
 *
 * Bodies are base64: no line-length limits, no dot-stuffing surprises, any
 * language. The subject and file name are RFC 2047 / RFC 2231 encoded, so a
 * visitor's name can't inject a header — line breaks never survive encoding.
 */
function email_body(string $from, array $to, array $message, string $domain): string
{
    $crlf = "\r\n";
    $clean = static fn (string $value): string => trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value) ?? '');

    $headers = [
        'Date: ' . date(DATE_RFC2822),
        'From: ' . mb_encode_mimeheader($clean($message['site']), 'UTF-8', 'B', $crlf) . " <{$from}>",
        'To: ' . implode(', ', array_map(static fn (string $address): string => "<{$address}>", $to)),
        'Subject: ' . mb_encode_mimeheader($clean($message['subject']), 'UTF-8', 'B', $crlf),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
        'MIME-Version: 1.0',
    ];

    $text = chunk_split(base64_encode(str_replace("\n", $crlf, str_replace("\r\n", "\n", $message['text']))), 76, $crlf);
    $file = $message['file'];

    if ($file === null) {
        $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        return implode($crlf, $headers) . $crlf . $crlf . $text;
    }

    $boundary = 'forze-' . bin2hex(random_bytes(12));
    $headers[] = "Content-Type: multipart/mixed; boundary=\"{$boundary}\"";

    $name = $clean($file['name']);
    $ascii = preg_replace('/[^A-Za-z0-9._-]+/', '_', $name) ?: 'attachment';
    $encodedName = "UTF-8''" . rawurlencode($name);

    return implode($crlf, $headers) . $crlf . $crlf
        . "--{$boundary}{$crlf}"
        . "Content-Type: text/plain; charset=UTF-8{$crlf}"
        . "Content-Transfer-Encoding: base64{$crlf}{$crlf}"
        . $text
        . "--{$boundary}{$crlf}"
        . "Content-Type: application/octet-stream; name=\"{$ascii}\"{$crlf}"
        . "Content-Transfer-Encoding: base64{$crlf}"
        . "Content-Disposition: attachment; filename=\"{$ascii}\"; filename*={$encodedName}{$crlf}{$crlf}"
        . chunk_split(base64_encode((string) file_get_contents($file['path'])), 76, $crlf)
        . "--{$boundary}--{$crlf}";
}

/** One SMTP reply (possibly multi-line: `250-…` lines until `250 …`). */
function smtp_read($socket): array
{
    $lines = [];
    while (($line = fgets($socket, 1024)) !== false) {
        $lines[] = rtrim($line, "\r\n");
        if (strlen($line) < 4 || $line[3] !== '-') {
            break;
        }
    }
    $meta = stream_get_meta_data($socket);
    if ($lines === [] || $meta['timed_out']) {
        throw new RuntimeException($meta['timed_out'] ? 'the mail server timed out' : 'the mail server closed the connection');
    }

    return ['code' => (int) substr(end($lines), 0, 3), 'lines' => $lines];
}

/**
 * Sends one command and checks the reply code. The command itself is never
 * put into an exception: an AUTH line carries the password.
 */
function smtp_command($socket, string $command, array $expected, string $step): array
{
    fwrite($socket, $command . "\r\n");
    $reply = smtp_read($socket);
    if (!in_array($reply['code'], $expected, true)) {
        throw new RuntimeException("{$step}: the mail server answered {$reply['code']}");
    }
    return $reply;
}

/**
 * Port and encryption from the secrets file, with the usual pairs as defaults:
 * 465 → SSL from the first byte, 587 → STARTTLS, `none` only for a mail server
 * on the same machine (localhost), where nothing crosses the network.
 */
function smtp_settings(array $env): array
{
    $secure = strtolower(trim((string) ($env['SMTP_SECURE'] ?? '')));
    $port = (int) ($env['SMTP_PORT'] ?? 0);

    if ($port === 0) {
        $port = $secure === 'tls' ? 587 : ($secure === 'none' ? 25 : 465);
    }
    if ($secure === '') {
        $secure = $port === 465 ? 'ssl' : 'tls';
    }
    if (!in_array($secure, ['ssl', 'tls', 'none'], true)) {
        throw new RuntimeException('SMTP_SECURE must be ssl, tls or none');
    }

    return ['host' => trim((string) $env['SMTP_HOST']), 'port' => $port, 'secure' => $secure];
}

function deliver_email(array $env, array $message): ?string
{
    $socket = null;
    try {
        $smtp = smtp_settings($env);
        $from = trim((string) $env['SMTP_USER']);
        $to = array_values(array_filter(array_map('trim', explode(',', (string) $env['MAIL_TO']))));

        foreach ([$from, ...$to] as $address) {
            if (filter_var($address, FILTER_VALIDATE_EMAIL) === false) {
                throw new RuntimeException('SMTP_USER and MAIL_TO must be email addresses');
            }
        }

        $domain = substr((string) strrchr($from, '@'), 1) ?: 'localhost';
        $transport = $smtp['secure'] === 'ssl' ? 'ssl' : 'tcp';
        $socket = @stream_socket_client(
            "{$transport}://{$smtp['host']}:{$smtp['port']}",
            $errorCode,
            $errorText,
            20,
            STREAM_CLIENT_CONNECT,
            stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true]])
        );
        if ($socket === false) {
            // An SSL failure leaves $errorText empty: say what it usually is.
            $why = $errorText !== '' ? $errorText
                : ($transport === 'ssl' ? 'the SSL handshake or the certificate check failed — SMTP_HOST must be the name on the mail certificate, e.g. mail.<domain>' : 'no answer');
            throw new RuntimeException("cannot connect to {$smtp['host']}:{$smtp['port']} ({$why})");
        }
        stream_set_timeout($socket, 20);

        $greeting = smtp_read($socket);
        if ($greeting['code'] !== 220) {
            throw new RuntimeException("greeting: the mail server answered {$greeting['code']}");
        }

        $ehlo = smtp_command($socket, "EHLO {$domain}", [250], 'EHLO');

        if ($smtp['secure'] === 'tls') {
            smtp_command($socket, 'STARTTLS', [220], 'STARTTLS');
            $crypto = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT') ? STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT : 0);
            if (@stream_socket_enable_crypto($socket, true, $crypto) !== true) {
                throw new RuntimeException('STARTTLS: the TLS handshake or the certificate check failed — SMTP_HOST must be the name on the mail certificate, e.g. mail.<domain>');
            }
            $ehlo = smtp_command($socket, "EHLO {$domain}", [250], 'EHLO after STARTTLS');
        }

        $capabilities = strtoupper(implode(' ', $ehlo['lines']));
        $user = $from;
        $password = (string) $env['SMTP_PASS'];
        if (str_contains($capabilities, 'PLAIN')) {
            smtp_command($socket, 'AUTH PLAIN ' . base64_encode("\0{$user}\0{$password}"), [235], 'AUTH PLAIN');
        } else {
            smtp_command($socket, 'AUTH LOGIN', [334], 'AUTH LOGIN');
            smtp_command($socket, base64_encode($user), [334], 'AUTH LOGIN user');
            smtp_command($socket, base64_encode($password), [235], 'AUTH LOGIN password');
        }

        smtp_command($socket, "MAIL FROM:<{$from}>", [250], 'MAIL FROM');
        foreach ($to as $address) {
            smtp_command($socket, "RCPT TO:<{$address}>", [250, 251], 'RCPT TO');
        }
        smtp_command($socket, 'DATA', [354], 'DATA');

        // Dot-stuffing: a line that starts with "." gets a second one.
        $body = preg_replace('/^\./m', '..', email_body($from, $to, $message, $domain));
        smtp_command($socket, rtrim((string) $body, "\r\n") . "\r\n.", [250], 'sending the message');
        @fwrite($socket, "QUIT\r\n");

        return null;
    } catch (Throwable $error) {
        return 'email: ' . $error->getMessage();
    } finally {
        if (is_resource($socket)) {
            fclose($socket);
        }
    }
}

/* ----------------------------------------------------------------- webhook */

/**
 * A JSON POST to WEBHOOK_URL — the way into Make, n8n, Zapier, Google Sheets
 * (Apps Script) or a CRM that accepts incoming webhooks. The file itself is
 * not sent, only its name and size: webhook receivers rarely take binaries,
 * and `npm run check` refuses a site whose only receiver is the webhook while
 * the form takes files.
 *
 * HTTPS only — the request carries a visitor's name and phone. Plain http is
 * allowed for this machine alone (tests).
 */
function deliver_webhook(array $env, array $message): ?string
{
    $url = trim((string) $env['WEBHOOK_URL']);
    $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
    $host = strtolower((string) parse_url($url, PHP_URL_HOST));
    $loopback = in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);

    if ($scheme !== 'https' && !($scheme === 'http' && $loopback)) {
        return 'webhook: WEBHOOK_URL must start with https://';
    }

    $file = $message['file'];
    $payload = json_encode([
        'site' => $message['site'],
        'subject' => $message['subject'],
        'fields' => $message['fields'],
        'file' => $file === null ? null : ['name' => $file['name'], 'size' => $file['size']],
        'text' => $message['text'],
        'receivedAt' => gmdate('Y-m-d\TH:i:s\Z'),
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $headers = ['Content-Type: application/json; charset=utf-8'];
    $secret = trim((string) ($env['WEBHOOK_SECRET'] ?? ''));
    if ($secret !== '') {
        $headers[] = 'X-Webhook-Secret: ' . $secret;
    }

    $handle = curl_init($url);
    curl_setopt_array($handle, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_FOLLOWLOCATION => false,
    ]);
    curl_exec($handle);
    $status = (int) curl_getinfo($handle, CURLINFO_HTTP_CODE);
    curl_close($handle);

    return ($status >= 200 && $status < 300) ? null : "webhook answered HTTP {$status}";
}
