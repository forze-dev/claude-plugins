/**
 * A headless Chrome/Edge/Chromium driven over the DevTools protocol, and a
 * tiny static server — shared by `npm run shots` and `npm run og`.
 *
 * Plain Node (fetch, WebSocket), nothing downloaded. The browser runs with a
 * throw-away profile that is removed afterwards; nothing is sent anywhere.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** An installed Chrome, Edge or Chromium; CHROME_PATH overrides. Null when there is none. */
export function findBrowser() {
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

/**
 * Starts the browser headless and connects to its page.
 * Returns `{ send, evaluate, once, close }`; `close()` stops the browser and
 * removes its profile.
 */
export async function launch(browser) {
	const profile = mkdtempSync(join(tmpdir(), 'forze-browser-'));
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
	let ws;
	const close = async () => {
		ws?.close();
		chrome.kill();
		await sleep(300);
		rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
	};
	try {
		// Chrome writes the port it picked into DevToolsActivePort.
		const portFile = join(profile, 'DevToolsActivePort');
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

		ws = new WebSocket(page.webSocketDebuggerUrl);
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
		return { send, evaluate, once, close };
	} catch (error) {
		await close();
		throw error;
	}
}

const TYPES = {
	'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
	'.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
	'.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
	'.mp4': 'video/mp4', '.webm': 'video/webm', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml',
};

/**
 * A minimal static server for a folder: clean URLs as on the hosting
 * (/privacy-policy → .html). `pages` maps extra paths to HTML strings.
 */
export function serveDir(root, pages = {}) {
	return createServer((request, response) => {
		let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
		if (pages[path] !== undefined) {
			response.writeHead(200, { 'Content-Type': TYPES['.html'] }).end(pages[path]);
			return;
		}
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
		response.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' });
		response.end(readFileSync(file));
	});
}

/** Listens on a free local port; resolves to the base URL. */
export async function listen(server) {
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	return `http://127.0.0.1:${server.address().port}`;
}
