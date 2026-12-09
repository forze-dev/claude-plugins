/**
 * One screenshot per section, on a desktop and on a phone.
 *
 *   npm run shots                         — the built site (dist/), after `npm run build`
 *   npm run shots -- --url https://…      — any site, e.g. a design reference
 *
 * Options:
 *   --out <dir>    where to write (default temp/shots; for --url — temp/design/refs/<host>)
 *   --max <n>      at most n sections (useful on long reference sites)
 *   --pc | --phone only one device
 *   --motion       don't emulate prefers-reduced-motion (see below; on by
 *                  default with --url — a reference is captured as visitors see it)
 *   --wait <ms>    extra wait before the first screen (default 400; 3000 with --url)
 *
 * With --url it also judges whether the capture is usable as a reference and
 * prints a "REJECT:" line when it isn't — a blank render, an error page, a
 * parked or hijacked domain, a redirect to another site. Cookie and consent
 * banners are hidden (never accepted).
 *
 * Writes <out>/pc/NN-<name>.png and <out>/phone/NN-<name>.png. LOOK at every
 * file: a whole-page screenshot hides exactly the things that go wrong in one
 * section — an empty half, a crop that cuts a face, text over a busy photo, a
 * phone layout that overflows.
 *
 * How it captures, and why:
 * - the viewport keeps the device's real size (1440×900, 390×844 at 2×), so a
 *   hero sized in vh/dvh looks as it does in a browser; a section taller than
 *   the screen is captured in tiles and stitched (sharp comes with Astro);
 * - prefers-reduced-motion is emulated by default: a screenshot of a page in
 *   the middle of a scroll animation shows half-faded blocks, not the design.
 *   The site must therefore look complete under reduced motion — that is an
 *   accessibility requirement anyway;
 * - sticky elements are shown in their resting place — at the top of their
 *   track, so the space below a sticky photo is scroll room, not a hole;
 *   fixed bars (header, messenger bar, cookie banners) only over the first
 *   section.
 *
 * Needs Chrome, Edge or Chromium installed. Another path: CHROME_PATH=… npm run shots.
 * Nothing is sent anywhere; for dist/ the pages are served from this machine.
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const option = (name) => {
	const index = args.indexOf(`--${name}`);
	return index === -1 ? undefined : args[index + 1];
};
const flag = (name) => args.includes(`--${name}`);

const url = option('url');
const max = Number(option('max') ?? Infinity);
const firstWait = Number(option('wait') ?? (url ? 3000 : 400));
const motion = flag('motion') || Boolean(url);
const out = resolve(option('out') ?? (url ? join('temp', 'design', 'refs', new URL(url).hostname.replace(/^www\./, '')) : join('temp', 'shots')));

const DEVICES = [
	{ dir: 'pc', width: 1440, height: 900, scale: 1, mobile: false },
	{ dir: 'phone', width: 390, height: 844, scale: 2, mobile: true },
].filter((device) => (flag('pc') ? device.dir === 'pc' : flag('phone') ? device.dir === 'phone' : true));

/** A section taller than this is cut: a 20-screen "section" is a page, not a section. */
const MAX_SECTION_HEIGHT = 7000;

let sharp;
try {
	sharp = (await import('sharp')).default;
} catch {
	console.error('sharp is not installed. Run `npm ci` first — Astro brings sharp with it.');
	process.exit(1);
}

const browser = findBrowser();
if (!browser) {
	console.error('No Chrome, Edge or Chromium found. Install one, or point to it: CHROME_PATH="…/chrome" npm run shots');
	process.exit(1);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// --- the site to capture -----------------------------------------------------

let server;
let target = url;
if (!target) {
	if (!existsSync('dist/index.html')) {
		console.error('dist/index.html not found. Run `npm run build` first.');
		process.exit(1);
	}
	server = serveDist(resolve('dist'));
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	target = `http://127.0.0.1:${server.address().port}/`;
}

// --- the browser ---------------------------------------------------------------

const profile = mkdtempSync(join(tmpdir(), 'forze-shots-'));
const chrome = spawn(browser, [
	'--headless=new',
	'--remote-debugging-port=0',
	`--user-data-dir=${profile}`,
	'--hide-scrollbars',
	'--no-first-run',
	'--no-default-browser-check',
	'--mute-audio',
	'about:blank',
], { stdio: 'ignore' });

let exitCode = 0;
try {
	const cdp = await connect(profile);
	if (existsSync(out)) {
		for (const device of DEVICES) rmSync(join(out, device.dir), { recursive: true, force: true });
	}
	for (const device of DEVICES) await captureDevice(cdp, device);
	cdp.close();
	console.log(`\nDone: ${out}\nNow LOOK at every file — pc and phone.`);
} catch (error) {
	console.error(`Screenshots failed: ${error.message}`);
	exitCode = 1;
} finally {
	chrome.kill();
	server?.close();
	await sleep(300);
	rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(exitCode);

// --- capture -------------------------------------------------------------------

async function captureDevice(cdp, { dir, width, height, scale, mobile }) {
	const { send, evaluate, once } = cdp;
	await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
	await send('Emulation.setEmulatedMedia', {
		features: [{ name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' }],
	});

	const loaded = once('Page.loadEventFired', 30000);
	await send('Page.navigate', { url: target });
	await loaded;
	await evaluate('document.fonts.ready.then(() => true)');
	await evaluate(`document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.style.scrollbarGutter = 'auto'; true`);

	// Scroll through once: lazy images load, observers fire.
	const total = await evaluate('document.documentElement.scrollHeight');
	for (let y = 0; y < total; y += height / 2) {
		await evaluate(`scrollTo(0, ${y}); true`);
		await sleep(80);
	}
	await evaluate(`Promise.race([
		Promise.all([...document.images].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; }))),
		new Promise((r) => setTimeout(r, 8000)),
	]).then(() => true)`);

	// Sticky → its resting place. `relative`, not `static`: a sticky element is
	// the containing block of its absolutely placed children, and `static`
	// would throw them to the top of the page. Its `top`/`bottom` are reset
	// too — under `relative` they would shift it down over its neighbours.
	// Fixed bars are remembered and shown only over the first section.
	await evaluate(`window.__forzeFixed = [];
		for (const e of document.querySelectorAll('body *')) {
			const p = getComputedStyle(e).position;
			if (p === 'sticky') { e.style.position = 'relative'; e.style.top = 'auto'; e.style.bottom = 'auto'; }
			if (p === 'fixed') window.__forzeFixed.push(e);
		}
		true`);
	await sleep(300);

	if (url) {
		await evaluate(`(${hideConsent.toString()})()`);
		const problem = await evaluate(`(${judgeReference.toString()})(${JSON.stringify(url)})`);
		if (problem) console.log(`REJECT: ${problem} — don't use ${url} as a reference`);
		await evaluate('scrollTo(0, 0); true');
		await sleep(firstWait);
	}

	const sections = (await evaluate(`(${findSections.toString()})(${height})`)).slice(0, max);
	if (!sections.length) throw new Error('no sections found on the page');

	const folder = join(out, dir);
	mkdirSync(folder, { recursive: true });

	for (const [index, section] of sections.entries()) {
		const first = index === 0;
		const top = first ? 0 : section.top;
		const bottom = Math.min(section.top + section.height, top + MAX_SECTION_HEIGHT);
		const tiles = [];
		let covered = 0;
		while (top + covered < bottom) {
			const scrolled = await evaluate(`scrollTo(0, ${top + covered}); scrollY`);
			const showFixed = first && covered === 0;
			await evaluate(`for (const e of window.__forzeFixed) e.style.visibility = ${showFixed ? "''" : "'hidden'"}; true`);
			await sleep(showFixed ? firstWait : 250);
			const from = top + covered - scrolled;
			const to = Math.min(height, bottom - scrolled);
			if (to <= from) break;
			const { data } = await send('Page.captureScreenshot', { format: 'png' });
			tiles.push({ buffer: Buffer.from(data, 'base64'), from, to, at: covered });
			covered += to - from;
		}
		if (!tiles.length) continue;

		const file = join(folder, `${String(index + 1).padStart(2, '0')}-${section.name}.png`);
		const composites = [];
		for (const tile of tiles) {
			const meta = await sharp(tile.buffer).metadata();
			const y = Math.round(tile.from * scale);
			const h = Math.min(Math.round((tile.to - tile.from) * scale), meta.height - y);
			if (h <= 0) continue;
			composites.push({
				input: await sharp(tile.buffer).extract({ left: 0, top: y, width: meta.width, height: h }).toBuffer(),
				left: 0,
				top: Math.round(tile.at * scale),
			});
		}
		await sharp({ create: { width: width * scale, height: Math.round(covered * scale), channels: 3, background: '#ffffff' } })
			.composite(composites)
			.png()
			.toFile(file);
		if (url && first) {
			// A first screen of one flat color is a page that didn't render
			// (an intro that never ended, a framework that never hydrated).
			// Mostly one flat tone (a few words on white count as blank too).
			const pixels = await sharp(file).resize(144, 90, { fit: 'fill' }).greyscale().raw().toBuffer();
			const histogram = new Array(256).fill(0);
			for (const value of pixels) histogram[value]++;
			const mode = histogram.indexOf(Math.max(...histogram));
			let flat = 0;
			for (let v = Math.max(0, mode - 6); v <= Math.min(255, mode + 6); v++) flat += histogram[v];
			if (flat / pixels.length > 0.96) console.log(`REJECT: the first screen is (almost) blank — ${url} didn't render, or has nothing to learn from`);
		}
		if (!url && first && dir === 'pc') {
			// Our own first screen: a photo darkened into mud reads dead next to
			// any strong reference (rules.md §3). Measured on a coarse grid, so
			// the h1's strokes barely count — only real light in the image does.
			const grey = [...(await sharp(file).resize(48, 30, { fit: 'fill' }).greyscale().raw().toBuffer())].sort((a, b) => a - b);
			const at = (q) => grey[Math.floor(q * (grey.length - 1))];
			if (at(0.9) < 90 && at(0.95) - at(0.05) < 110) {
				console.log(`WARN: the first screen is murky — almost no light or highlights left (p90 ${at(0.9)}/255). Choose a brighter photo, scrim only where the text sits (rules.md §3)`);
			}
		}
		console.log(`${dir}  ${String(index + 1).padStart(2, '0')}-${section.name}  ${width}×${Math.round(covered)}`);
	}
}

/**
 * Runs in the page. Hides cookie / consent banners and dialogs — never clicks
 * them: accepting would set cookies, and only the design is wanted.
 */
function hideConsent() {
	const words = /cookie|consent|gdpr|privacy (settings|preferences)|we use|accetta|akzeptieren|accepter|згод|куки/i;
	for (const e of document.querySelectorAll('body *')) {
		const p = getComputedStyle(e).position;
		if ((p === 'fixed' || p === 'sticky' || e.getAttribute('role') === 'dialog') && words.test(e.innerText ?? '')) {
			e.style.setProperty('display', 'none', 'important');
		}
	}
	document.documentElement.style.overflow = '';
	document.body.style.overflow = '';
	return true;
}

/**
 * Runs in the page. Is this a usable reference? Returns the reason it isn't,
 * or an empty string.
 */
function judgeReference(requested) {
	const host = (h) => h.replace(/^www\./, '');
	if (location.protocol === 'chrome-error:' || location.hostname === 'chromewebdata') return 'the page did not load (network or certificate error)';
	if (host(location.hostname) !== host(new URL(requested).hostname)) return `redirected to ${location.hostname}`;
	const text = `${document.title} ${document.body?.innerText?.slice(0, 3000) ?? ''}`;
	if (/access denied|403 forbidden|404 not found|page not found|this domain (is|may be) for sale|buy this domain|domain parking|parked free|is for sale|account suspended|site not found/i.test(text)) return 'an error or parked-domain page';
	if (/casino|betting|slots|jackpot|bonus up to|viagra|loan offer/i.test(text)) return 'unrelated content (a hijacked or expired domain)';
	if ((document.body?.innerText ?? '').trim().length < 40 && document.images.length < 2) return 'an empty page';
	return '';
}

/**
 * Runs in the page. Top-level sections: every <section> not nested in another
 * one, plus the footer. A page without <section>s (common on reference sites)
 * falls back to the children of <main>, or of <body>, taller than 160px. If
 * that still finds fewer than three blocks, or they cover less than half the
 * page (one giant wrapper, a canvas), the page is cut into screen-high slices
 * — a reference is never skipped just because of its markup.
 */
function findSections(screen) {
	const visible = (e) => {
		const r = e.getBoundingClientRect();
		return r.height >= 160 && r.width >= 200 && getComputedStyle(e).display !== 'none';
	};
	let list = [...document.querySelectorAll('section')].filter((e) => !e.parentElement.closest('section') && visible(e));
	if (list.length < 3) {
		const root = document.querySelector('main') ?? document.body;
		let children = [...root.children].filter(visible);
		// One wrapper around everything: go one level down.
		while (children.length === 1 && children[0].children.length > 1) children = [...children[0].children].filter(visible);
		list = children;
	}
	const footer = document.querySelector('body > footer, footer.footer, [role="contentinfo"]');
	if (footer && !list.includes(footer) && !list.some((e) => e.contains(footer)) && visible(footer)) list.push(footer);

	const pageHeight = document.documentElement.scrollHeight;
	const covered = list.reduce((sum, e) => sum + e.getBoundingClientRect().height, 0);
	if (list.length < 3 || covered < pageHeight / 2) {
		const slices = [];
		for (let top = 0, n = 1; top < pageHeight - 80; top += screen, n++) {
			slices.push({ name: `screen-${String(n).padStart(2, '0')}`, top, height: Math.min(screen, pageHeight - top) });
		}
		return slices;
	}

	const used = new Map();
	return list
		.map((e) => {
			const r = e.getBoundingClientRect();
			const raw = (e.id || [...e.classList].find((c) => !/^(is|has|js)-/.test(c)) || e.tagName).toLowerCase();
			let name = raw.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'section';
			const count = (used.get(name) ?? 0) + 1;
			used.set(name, count);
			if (count > 1) name += `-${count}`;
			return { name, top: Math.round(r.top + scrollY), height: Math.round(r.height) };
		})
		.sort((a, b) => a.top - b.top);
}

// --- plumbing ------------------------------------------------------------------

async function connect(profileDir) {
	// Chrome writes the port it picked into DevToolsActivePort.
	const portFile = join(profileDir, 'DevToolsActivePort');
	let port;
	for (let i = 0; i < 100 && !port; i++) {
		await sleep(100);
		if (existsSync(portFile)) port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
	}
	if (!port) throw new Error(`the browser did not start (${browser})`);

	let page;
	for (let i = 0; i < 50 && !page; i++) {
		try {
			page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
		} catch {}
		if (!page) await sleep(100);
	}
	if (!page) throw new Error('no page target in the browser');

	const ws = new WebSocket(page.webSocketDebuggerUrl);
	await new Promise((done, fail) => {
		ws.onopen = done;
		ws.onerror = () => fail(new Error('cannot connect to the browser'));
	});
	let id = 0;
	const pending = new Map();
	const waiters = [];
	ws.onmessage = (event) => {
		const message = JSON.parse(event.data);
		if (message.id && pending.has(message.id)) {
			pending.get(message.id)(message);
			pending.delete(message.id);
		}
		if (message.method) for (const waiter of waiters.filter((w) => w.method === message.method)) waiter.resolve(message);
	};
	const send = (method, params = {}) =>
		new Promise((done, fail) => {
			const n = ++id;
			pending.set(n, (message) => (message.error ? fail(new Error(`${method}: ${message.error.message}`)) : done(message.result)));
			ws.send(JSON.stringify({ id: n, method, params }));
		});
	const once = (method, ms) => Promise.race([new Promise((done) => waiters.push({ method, resolve: done })), sleep(ms)]);
	const evaluate = async (expression, ms = 20000) => {
		const result = await Promise.race([
			send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
			sleep(ms).then(() => null),
		]);
		return result?.result?.value;
	};
	await send('Page.enable');
	await send('Runtime.enable');
	return { send, evaluate, once, close: () => ws.close() };
}

function findBrowser() {
	if (process.env.CHROME_PATH) return existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : null;
	const local = process.env.LOCALAPPDATA ?? '';
	const candidates = {
		win32: [
			'C:/Program Files/Google/Chrome/Application/chrome.exe',
			'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
			join(local, 'Google/Chrome/Application/chrome.exe'),
			'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
			'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
		],
		darwin: [
			'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
			'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
			'/Applications/Chromium.app/Contents/MacOS/Chromium',
		],
	}[process.platform];
	if (candidates) return candidates.find((path) => existsSync(path)) ?? null;
	for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
		try {
			return execFileSync('which', [name], { encoding: 'utf8' }).trim() || null;
		} catch {}
	}
	return null;
}

/** A minimal static server for dist/: clean URLs as on the hosting (/privacy-policy → .html). */
function serveDist(root) {
	const types = {
		'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
		'.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
		'.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
		'.mp4': 'video/mp4', '.webm': 'video/webm', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml',
	};
	return createServer((request, response) => {
		let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
		if (path.endsWith('/')) path += 'index.html';
		let file = join(root, path);
		if (!file.startsWith(root)) {
			response.writeHead(403).end();
			return;
		}
		if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
		if (!existsSync(file) || statSync(file).isDirectory()) {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] ?? 'application/octet-stream' });
		response.end(readFileSync(file));
	});
}

