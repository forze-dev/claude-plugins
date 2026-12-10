/**
 * Delivery test: `npm run test:receivers`.
 *
 * Runs the real server/receivers.php under PHP's command line against a fake
 * SMTP server and a fake webhook endpoint started here, on 127.0.0.1 — nothing
 * leaves this machine, no credentials are involved. Then compares what
 * arrived with what was sent: addresses, the decoded subject and body, the
 * attachment byte for byte, the webhook JSON, and the "at least one receiver"
 * rule.
 *
 * What this can't cover: TLS (SSL on 465, STARTTLS on 587) and a real mail
 * server's policies — those are checked on the hosting with a test request.
 * Telegram isn't called either: it needs a real bot.
 *
 * Needs PHP 8.1+; without it the test says so and exits 0.
 */

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

if (spawnSync('php', ['-v']).status !== 0) {
	console.log('PHP is not installed — delivery test skipped. Install PHP 8.1+ to run it.');
	process.exit(0);
}

/* ------------------------------------------------------- fake SMTP server */

/**
 * Speaks just enough SMTP: EHLO, AUTH PLAIN / LOGIN, MAIL, RCPT, DATA, QUIT.
 * `authMethods` decides what EHLO advertises; the password must be "secret".
 */
function fakeSmtp() {
	const sessions = [];
	let authMethods = 'PLAIN LOGIN';

	const server = createTcpServer((socket) => {
		const session = { auth: null, from: null, to: [], data: '' };
		sessions.push(session);
		let buffer = '';
		let mode = 'command';
		let loginUser = null;
		const reply = (line) => socket.write(line + '\r\n');
		reply('220 fake.smtp ESMTP');

		socket.on('data', (chunk) => {
			buffer += chunk.toString('latin1');
			for (;;) {
				if (mode === 'data') {
					const end = buffer.indexOf('\r\n.\r\n');
					if (end === -1) return;
					session.data = buffer.slice(0, end).replace(/^\.\./gm, '.');
					buffer = buffer.slice(end + 5);
					mode = 'command';
					reply('250 queued');
					continue;
				}
				const eol = buffer.indexOf('\r\n');
				if (eol === -1) return;
				const line = buffer.slice(0, eol);
				buffer = buffer.slice(eol + 2);

				if (mode === 'login-user') {
					loginUser = Buffer.from(line, 'base64').toString();
					mode = 'login-pass';
					reply('334 UGFzc3dvcmQ6');
					continue;
				}
				if (mode === 'login-pass') {
					const pass = Buffer.from(line, 'base64').toString();
					mode = 'command';
					if (pass === 'secret') {
						session.auth = { method: 'LOGIN', user: loginUser };
						reply('235 ok');
					} else reply('535 bad credentials');
					continue;
				}

				const verb = line.split(' ')[0].toUpperCase();
				if (verb === 'EHLO') {
					reply('250-fake.smtp');
					reply(`250-AUTH ${authMethods}`);
					reply('250 SIZE 26214400');
				} else if (line.startsWith('AUTH PLAIN ')) {
					const [, user, pass] = Buffer.from(line.slice(11), 'base64').toString().split('\0');
					if (pass === 'secret') {
						session.auth = { method: 'PLAIN', user };
						reply('235 ok');
					} else reply('535 bad credentials');
				} else if (line === 'AUTH LOGIN') {
					mode = 'login-user';
					reply('334 VXNlcm5hbWU6');
				} else if (verb === 'MAIL') {
					session.from = line.match(/<([^>]*)>/)?.[1];
					reply('250 ok');
				} else if (verb === 'RCPT') {
					session.to.push(line.match(/<([^>]*)>/)?.[1]);
					reply('250 ok');
				} else if (verb === 'DATA') {
					mode = 'data';
					reply('354 go ahead');
				} else if (verb === 'QUIT') {
					reply('221 bye');
					socket.end();
				} else reply('502 not implemented');
			}
		});
		socket.on('error', () => {});
	});

	return { server, sessions, setAuth: (methods) => (authMethods = methods) };
}

/* ------------------------------------------------------ fake webhook server */

function fakeWebhook() {
	const requests = [];
	const server = createHttpServer((req, res) => {
		let body = '';
		req.on('data', (chunk) => (body += chunk));
		req.on('end', () => {
			requests.push({ path: req.url, headers: req.headers, body });
			res.statusCode = req.url === '/fail' ? 500 : 200;
			res.end('ok');
		});
	});
	return { server, requests };
}

const listen = (server) => new Promise((done) => server.listen(0, '127.0.0.1', () => done(server.address().port)));

/* ----------------------------------------------------------- PHP scenarios */

const RECEIVERS_PHP = resolve('server', 'receivers.php').split('\\').join('/');

/** One PHP run: requires receivers.php, calls deliver_all, prints the result as JSON. */
async function deliver({ receivers, env, file = null, subject = 'Нова заявка з сайту — Олена' }) {
	const dir = mkdtempSync(join(tmpdir(), 'forze-receivers-'));
	const script = join(dir, 'run.php');
	const input = join(dir, 'input.json');
	writeFileSync(
		input,
		JSON.stringify({
			receivers,
			env,
			text: TEXT,
			subject,
			fields: { name: 'Олена', phone: '+380 (67) 123-45-67', comment: 'Потрібна консультація', page: '/' },
			file,
		})
	);
	writeFileSync(
		script,
		`<?php
const FORZE_FORM = true;
require ${JSON.stringify(RECEIVERS_PHP)};
$in = json_decode(file_get_contents($argv[1]), true);
$message = build_message($in['text'], $in['subject'], $in['fields'], 'Демо Студія', $in['file']);
echo json_encode(deliver_all($in['receivers'], $in['env'], $message, []), JSON_UNESCAPED_UNICODE);
`
	);
	// Asynchronous on purpose: the fake servers live in this process, and a
	// synchronous spawn would freeze them while PHP waits for their answer.
	const run = await new Promise((done) => {
		const child = spawn('php', ['-d', 'log_errors=0', '-d', 'display_errors=stderr', script, input]);
		let stdout = '';
		let stderr = '';
		child.stdout.on('data', (chunk) => (stdout += chunk));
		child.stderr.on('data', (chunk) => (stderr += chunk));
		child.on('close', (status) => done({ status, stdout, stderr }));
	});
	rmSync(dir, { recursive: true, force: true });
	if (run.status !== 0) throw new Error(`PHP failed: ${run.stderr || run.stdout}`);
	return JSON.parse(run.stdout);
}

/* ------------------------------------------------------------ mail parsing */

const decodeWords = (value) =>
	value
		.replace(/\r\n[ \t]+/g, ' ')
		.replace(/\?=\s+=\?/g, '?==?')
		.replace(/=\?UTF-8\?B\?([^?]*)\?=/gi, (_, b64) => `\u0000${b64}\u0000`)
		.split('\u0000')
		.map((part, index) => (index % 2 ? Buffer.from(part, 'base64') : Buffer.from(part, 'latin1')))
		.reduce((all, buf) => Buffer.concat([all, buf]), Buffer.alloc(0))
		.toString('utf8');

function parseMail(raw) {
	const [head, ...rest] = raw.split('\r\n\r\n');
	const body = rest.join('\r\n\r\n');
	const headers = {};
	for (const line of head.replace(/\r\n[ \t]+/g, ' ').split('\r\n')) {
		const at = line.indexOf(':');
		headers[line.slice(0, at).toLowerCase()] = line.slice(at + 1).trim();
	}
	const boundary = headers['content-type']?.match(/boundary="([^"]+)"/)?.[1];
	if (!boundary) return { headers, text: Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8'), attachment: null };

	const parts = body.split(`--${boundary}`).slice(1, -1).map((part) => {
		const [partHead, ...partBody] = part.replace(/^\r\n/, '').split('\r\n\r\n');
		return { head: partHead, data: Buffer.from(partBody.join('').replace(/\s+/g, ''), 'base64') };
	});
	const star = parts[1]?.head.match(/filename\*=UTF-8''([^\s;]+)/)?.[1];
	return {
		headers,
		text: parts[0].data.toString('utf8'),
		attachment: parts[1] ? { name: star ? decodeURIComponent(star) : null, data: parts[1].data } : null,
	};
}

/* ------------------------------------------------------------------- tests */

const TEXT = 'Нова заявка з сайту\n\nІм’я: Олена\nТелефон: +380 (67) 123-45-67\nКоментар: Потрібна консультація\nСторінка: /\n.a line that starts with a dot';

const smtp = fakeSmtp();
const hook = fakeWebhook();
const smtpPort = await listen(smtp.server);
const hookPort = await listen(hook.server);

const EMAIL_ENV = {
	SMTP_HOST: '127.0.0.1',
	SMTP_PORT: String(smtpPort),
	SMTP_SECURE: 'none',
	SMTP_USER: 'site@demo-studio.test',
	SMTP_PASS: 'secret',
	MAIL_TO: 'owner@demo-studio.test, manager@demo-studio.test',
};

const results = [];
const check = (name, ok, detail = '') => {
	results.push(ok);
	console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? `\n         ${detail}` : ''}`);
};

const attachmentPath = join(mkdtempSync(join(tmpdir(), 'forze-file-')), 'drawing.pdf');
const attachmentBytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from(Array.from({ length: 70000 }, (_, i) => i % 256))]);
writeFileSync(attachmentPath, attachmentBytes);
const FILE = { path: attachmentPath.split('\\').join('/'), name: 'креслення кухні.pdf', size: attachmentBytes.length };

console.log('\nEmail');
{
	const result = await deliver({ receivers: ['email'], env: EMAIL_ENV });
	const session = smtp.sessions.at(-1);
	const mail = parseMail(session.data);
	check('delivered', result.delivered.includes('email'), JSON.stringify(result));
	check('AUTH PLAIN with the mailbox address', session.auth?.method === 'PLAIN' && session.auth.user === EMAIL_ENV.SMTP_USER, JSON.stringify(session.auth));
	check('MAIL FROM is the mailbox', session.from === EMAIL_ENV.SMTP_USER, session.from);
	check('both MAIL_TO addresses', session.to.join() === 'owner@demo-studio.test,manager@demo-studio.test', session.to.join());
	check('subject decodes to Cyrillic', decodeWords(mail.headers.subject) === 'Нова заявка з сайту — Олена', decodeWords(mail.headers.subject));
	check('sender name decodes', decodeWords(mail.headers.from).startsWith('Демо Студія <site@demo-studio.test>'), decodeWords(mail.headers.from));
	check('body equals the request text', mail.text.replace(/\r\n/g, '\n') === TEXT, mail.text);
}
{
	await deliver({ receivers: ['email'], env: EMAIL_ENV, file: FILE });
	const mail = parseMail(smtp.sessions.at(-1).data);
	check('attachment arrives byte for byte', mail.attachment?.data.equals(attachmentBytes) === true, `${mail.attachment?.data.length} bytes`);
	check('attachment keeps its Cyrillic name', mail.attachment?.name === FILE.name, mail.attachment?.name);
	check('text part still there with a file', mail.text.replace(/\r\n/g, '\n') === TEXT);
}
{
	smtp.setAuth('LOGIN');
	const result = await deliver({ receivers: ['email'], env: EMAIL_ENV });
	smtp.setAuth('PLAIN LOGIN');
	check('AUTH LOGIN when PLAIN is not offered', result.delivered.includes('email') && smtp.sessions.at(-1).auth?.method === 'LOGIN', JSON.stringify(result));
}
{
	const result = await deliver({ receivers: ['email'], env: { ...EMAIL_ENV, SMTP_PASS: 'wrong-password' } });
	check('wrong password fails', result.delivered.length === 0 && /AUTH/.test(result.failed.email ?? ''), JSON.stringify(result));
	check('the failure never shows the password', !JSON.stringify(result).includes('wrong-password'));
}
{
	const before = smtp.sessions.length;
	await deliver({ receivers: ['email'], env: EMAIL_ENV, subject: 'Hi\r\nBcc: attacker@evil.test' });
	const data = smtp.sessions[before]?.data ?? '';
	check('no header injection through the subject', !/^Bcc:/im.test(data) && smtp.sessions[before].to.length === 2);
}
{
	const result = await deliver({ receivers: ['email'], env: { ...EMAIL_ENV, MAIL_TO: 'not an address' } });
	check('a malformed MAIL_TO fails clearly', /email address/.test(result.failed.email ?? ''), JSON.stringify(result));
}

console.log('\nWebhook');
{
	const result = await deliver({
		receivers: ['webhook'],
		env: { WEBHOOK_URL: `http://127.0.0.1:${hookPort}/ok`, WEBHOOK_SECRET: 'hook-secret' },
		file: FILE,
	});
	const request = hook.requests.at(-1);
	const json = JSON.parse(request?.body ?? '{}');
	check('delivered', result.delivered.includes('webhook'), JSON.stringify(result));
	check('JSON carries the fields', json.fields?.name === 'Олена' && json.fields?.phone === '+380 (67) 123-45-67', request?.body);
	check('JSON carries the file name and size, not the file', json.file?.name === FILE.name && json.file?.size === FILE.size && !('path' in json.file));
	check('secret header sent', request?.headers['x-webhook-secret'] === 'hook-secret');
}
{
	const result = await deliver({ receivers: ['webhook'], env: { WEBHOOK_URL: `http://127.0.0.1:${hookPort}/fail` } });
	check('an HTTP 500 answer is a failure', result.delivered.length === 0 && /500/.test(result.failed.webhook ?? ''), JSON.stringify(result));
}
{
	const result = await deliver({ receivers: ['webhook'], env: { WEBHOOK_URL: 'http://example.test/hook' } });
	check('plain http to another host is refused', /https/.test(result.failed.webhook ?? ''), JSON.stringify(result));
}

console.log('\nSeveral receivers');
{
	const result = await deliver({ receivers: ['email', 'webhook'], env: { ...EMAIL_ENV, WEBHOOK_URL: `http://127.0.0.1:${hookPort}/fail` } });
	check('one down, the other delivers — the request counts as sent', result.delivered.join() === 'email' && 'webhook' in result.failed, JSON.stringify(result));
}
{
	const result = await deliver({ receivers: ['email', 'webhook'], env: { ...EMAIL_ENV, SMTP_PASS: 'nope', WEBHOOK_URL: `http://127.0.0.1:${hookPort}/fail` } });
	check('all down — nothing delivered (form.php answers 502)', result.delivered.length === 0 && Object.keys(result.failed).length === 2, JSON.stringify(result));
}
{
	const result = await deliver({ receivers: ['telegram', 'email'], env: {} });
	check('nothing configured — nothing attempted (form.php answers 500)', result.configured.length === 0 && result.delivered.length === 0, JSON.stringify(result));
}
{
	const result = await deliver({ receivers: ['telegram', 'email'], env: EMAIL_ENV });
	check('a receiver without values is skipped, not failed', result.configured.join() === 'email' && result.delivered.join() === 'email', JSON.stringify(result));
}

smtp.server.close();
hook.server.close();
rmSync(resolve(attachmentPath, '..'), { recursive: true, force: true });

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
console.log('Not covered here: TLS (465/587) and a real mail server — send a test request on the hosting.');
process.exit(failed ? 1 : 0);
