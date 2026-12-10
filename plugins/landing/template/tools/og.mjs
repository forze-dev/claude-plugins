/**
 * An OG image when the client has none: `npm run og`.
 *
 *   npm run og                                        — the name and description on the accent
 *   npm run og -- --photo assets/images/<file>.webp   — over a photo (the first screen's, usually)
 *   … -- --force                                      — overwrite an existing og.jpg
 *
 * 1200×630, set in the design system's own faces and colors: the card is a
 * small HTML page rendered by the installed Chrome/Edge (the one `npm run
 * shots` uses), with `fonts.css` and `variables.css` from src/styles — so the
 * name is in `--font-display` at `--fw-heading-1`, the text in `--font-sans`.
 * (An SVG rasterizer can't load web fonts: the old card came out in the
 * machine's system font, off the design.) Files are served from public/, so
 * no build is needed. Only with the client's consent — a real branded image
 * is always better. The result is committed; the build stays deterministic.
 *
 * Refuses to overwrite an existing og.jpg unless run with `--force`.
 */

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { SITE } from '../src/site.config.js';
import { findBrowser, launch, listen, serveDir, sleep } from './browser.mjs';

const OUT = 'public/assets/seo/og.jpg';
const args = process.argv.slice(2);
/**
 * The photo as the page refers to it: /assets/images/x.webp. Also accepted:
 * assets/images/x.webp and public/assets/images/x.webp — and a path Git Bash
 * has already turned into C:/Program Files/Git/assets/… (it rewrites
 * arguments that start with a slash).
 */
const photo = (() => {
	const raw = args.includes('--photo') ? args[args.indexOf('--photo') + 1] : null;
	if (!raw) return null;
	const path = raw.replace(/\\/g, '/');
	if (path.startsWith('/') && !/^\/[a-z]\//i.test(path)) return path;
	const at = path.indexOf('/assets/');
	return at !== -1 ? path.slice(at) : `/${path.replace(/^(\.\/)?(public\/)?/, '')}`;
})();

if (existsSync(OUT) && !args.includes('--force')) {
	console.log(`${OUT} already exists — not overwritten. Use: npm run og -- --force`);
	process.exit(0);
}
if (photo && !existsSync(resolve('public', `.${photo}`))) {
	console.error(`--photo ${photo}: no such file in public/. Give the path the page uses, e.g. /assets/images/hero.webp`);
	process.exit(1);
}

let sharp;
try {
	sharp = (await import('sharp')).default;
} catch {
	console.error('sharp is not installed. Run `npm ci` first — Astro brings sharp with it.');
	process.exit(1);
}
const browser = findBrowser();
if (!browser) {
	console.error('No Chrome, Edge or Chromium found. Install one, or point to it: CHROME_PATH="…/chrome" npm run og');
	process.exit(1);
}

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const css = (file) => readFileSync(file, 'utf8');

const card = `<!doctype html>
<html lang="${escape(SITE.lang)}">
<head>
<meta charset="utf-8">
<style>
${css('src/styles/base/fonts.css')}
${css('src/styles/base/variables.css')}
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
.card {
	position: relative; width: 1200px; height: 630px; overflow: hidden;
	display: flex; flex-direction: column; justify-content: flex-end;
	padding: 72px 88px;
	background: var(--accent); color: var(--on-accent);
	font-family: var(--font-sans);
}
.card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
/* Over a photo: darken only where the text sits, the rest stays the photo. */
.card--photo { color: #fff; }
.card--photo::after {
	content: ''; position: absolute; inset: 0;
	background: linear-gradient(to top, rgba(0, 0, 0, 0.66), rgba(0, 0, 0, 0.28) 55%, rgba(0, 0, 0, 0) 80%);
}
.text { position: relative; z-index: 1; }
h1 {
	max-width: 15ch; margin-bottom: 22px;
	font-family: var(--font-display); font-weight: var(--fw-heading-1);
	font-size: 92px; line-height: 1.02; letter-spacing: var(--tracking-display);
	text-wrap: balance;
}
p {
	max-width: 42ch; font-size: 30px; line-height: 1.35; opacity: 0.9;
	display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.host { margin-top: 26px; font-size: 22px; letter-spacing: 0.04em; opacity: 0.75; }
</style>
</head>
<body>
<div class="card${photo ? ' card--photo' : ''}">
	${photo ? `<img src="${escape(photo)}" alt="">` : ''}
	<div class="text">
		<h1>${escape(SITE.name)}</h1>
		<p>${escape(SITE.description)}</p>
		<div class="host">${escape(new URL(SITE.url).hostname)}</div>
	</div>
</div>
</body>
</html>`;

const server = serveDir(resolve('public'), { '/__og.html': card });
let cdp;
let exitCode = 0;
try {
	const base = await listen(server);
	cdp = await launch(browser);
	await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
	const loaded = cdp.once('Page.loadEventFired', 30000);
	await cdp.send('Page.navigate', { url: `${base}/__og.html` });
	await loaded;
	await cdp.evaluate('document.fonts.ready.then(() => true)');
	// A long name: shrink the heading until it fits in two lines.
	await cdp.evaluate(`(() => {
		const h1 = document.querySelector('h1');
		let size = 92;
		while (size > 48 && h1.getBoundingClientRect().height > size * 1.02 * 2 + 2) h1.style.fontSize = (size -= 4) + 'px';
		return true;
	})()`);
	await sleep(200);
	const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
	// public/assets/seo/ is empty in the scaffold, so git doesn't keep it.
	mkdirSync(dirname(OUT), { recursive: true });
	await sharp(Buffer.from(data, 'base64')).jpeg({ quality: 88, mozjpeg: true }).toFile(OUT);
	console.log(`Created ${OUT} (1200×630) in the design system's faces${photo ? `, over ${photo}` : ''}. Look at it before committing — the text must fit and read.`);
} catch (error) {
	console.error(`OG image failed: ${error.message}`);
	exitCode = 1;
} finally {
	await cdp?.close();
	server.close();
}
process.exit(exitCode);
