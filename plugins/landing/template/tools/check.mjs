/**
 * Pre-launch check of the built site.
 *
 * Runs as `npm run check` AFTER `npm run build` and works on `dist/` — that
 * is, on what actually goes to the hosting, not on the sources. It catches a
 * class of mistakes otherwise found only by a careful human, and visible only
 * after deployment: an OG image that doesn't exist; a placeholder domain left
 * in the canonical; a page without `<title>`; a JSON-LD block that doesn't parse.
 *
 * One exception to "works on dist/": the color contrast is computed from
 * `src/styles/base/variables.css`, where the tokens still have their names.
 *
 * The script changes NOTHING — it only reads. No dependencies: plain Node.
 *
 * Exit code: 0 — all clean (warnings don't count), 1 — there are errors.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

import { FAVICON_FILES, isScaffoldFavicon } from './scaffold-favicons.mjs';
import { TOKENS_FILE, contrast, luminance, parseColor, readTokens, tokenColor } from './tokens.mjs';
import { faceFor, fontFaces, isSystemFamily, openingFaces, primaryFamily, rootTokens, scriptsFor, weightOf } from '../src/lib/font-faces.js';

const DIST = 'dist';

/**
 * Values left over from the scaffold's initial config. If they reached
 * `dist/`, the config wasn't filled in for the client, and the site would go
 * to production with someone else's contacts.
 *
 * `bounded` values are matched as a whole domain or handle, not as a
 * substring: `example.com` must not fire on a real `shop.example.com.ua`, and
 * `t.me/example` not on `t.me/example_bakery`.
 */
const PLACEHOLDERS = [
	{ value: 'example.com', bounded: true, fix: 'fill in SITE.url in src/site.config.js' },
	{ value: 'hello@example.com', bounded: true, fix: 'fill in SITE.contacts.email' },
	{ value: 'Forze Landing Demo', fix: 'fill in SITE.name and SITE.shortName' },
	{ value: '+1 (555) 010-20', fix: 'fill in PHONES in src/site.config.js' },
	{ value: 'https://t.me/example', bounded: true, fix: 'fill in SITE.messengers' },
	{ value: 'instagram.com/example', bounded: true, fix: 'fill in SITE.social' },
	{ value: '350 Fifth Avenue', fix: 'fill in SITE.contacts.address or set address: null' },
	{
		value: 'data-demo-content',
		fix: 'scaffold demo copy is still on the page: rewrite it for the client in the site language and remove the data-demo-content attribute (index.astro, privacy-policy.astro, thank-you.astro, 404.astro)',
	},
];

const errors = [];
const warnings = [];

/** @param {string} file @param {string} problem @param {string} fix */
const error = (file, problem, fix) => errors.push({ file, problem, fix });
const warn = (file, problem, fix) => warnings.push({ file, problem, fix });

/* --------------------------------------------------------------- helpers */

/** All files in a folder, recursively, as paths relative to it: `assets/icons/pin.svg`. */
function walk(dir, base = dir) {
	const out = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walk(full, base));
		else out.push(full.slice(base.length + 1).split('\\').join('/'));
	}
	return out;
}

/** An absolute site URL → a path inside dist, or null for another domain. */
function toLocalPath(url, siteOrigin) {
	if (url.startsWith('//')) return null;
	if (/^[a-z]+:/i.test(url)) {
		if (!siteOrigin || !url.startsWith(siteOrigin)) return null;
		url = url.slice(siteOrigin.length) || '/';
	}
	if (!url.startsWith('/')) return null;
	return url.split('#')[0].split('?')[0];
}

/**
 * Whether what the path points to exists in `dist/`. `build.format: 'file'`
 * serves `privacy-policy.html` at `/privacy-policy`, so both forms are checked.
 */
function resolves(path, files) {
	const clean = decodeURIComponent(path).replace(/^\//, '');
	if (clean === '') return files.includes('index.html');
	return (
		files.includes(clean) ||
		files.includes(clean + '.html') ||
		files.includes(posix.join(clean, 'index.html'))
	);
}

const attrs = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

/* ----------------------------------------------------------------- start */

if (!existsSync(DIST)) {
	console.error('There is no dist/ folder. Run `npm run build` first, then `npm run check`.');
	process.exit(1);
}

const files = walk(DIST);
const pages = files.filter((f) => f.endsWith('.html')).sort();

if (!pages.length) {
	console.error('dist/ contains no .html files. The build seems to have failed.');
	process.exit(1);
}

/* ------------------------------------ 1. Canonical domain and robots.txt */

/**
 * The domain is taken from the home page canonical.
 *
 * It used to come from the `Sitemap:` line in robots.txt — a hidden
 * dependency: had robots.txt ever stopped printing it, `siteOrigin` would stay
 * null and half the checks (canonicals, local OG images, absolute links) would
 * quietly weaken instead of failing. Now the source is the canonical — what
 * the search engine sees — and robots.txt is checked against it.
 */
let siteOrigin = null;

const home = files.includes('index.html') ? readFileSync(join(DIST, 'index.html'), 'utf8') : '';
const homeCanonical = home.match(/<link\s+rel="canonical"\s+href="([^"]*)"/);

if (!homeCanonical) {
	error(
		'dist/index.html',
		'no <link rel="canonical"> — without it the canonical domain cannot be determined',
		'check src/components/Seo.astro and that the home page goes through a layout'
	);
} else {
	try {
		siteOrigin = new URL(homeCanonical[1]).origin;
	} catch {
		error('dist/index.html', `canonical is not an absolute URL: ${homeCanonical[1]}`, 'check SITE.url in src/site.config.js');
	}
}

/**
 * `.htaccess` sends every www request to the bare domain with a 301. A www
 * SITE.url would make every canonical and sitemap URL a redirect — search
 * engines are told to index an address that never answers 200.
 */
if (siteOrigin && /^www\./i.test(new URL(siteOrigin).hostname)) {
	error(
		'src/site.config.js',
		`SITE.url is ${siteOrigin}, but .htaccess redirects www to the bare domain — every canonical and sitemap URL would be a redirect`,
		`write SITE.url without www: ${siteOrigin.replace(/:\/\/www\./i, '://')}`
	);
}

if (!files.includes('robots.txt')) {
	error('dist/robots.txt', 'file is missing', 'check src/pages/robots.txt.js');
} else {
	const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
	const sitemapLine = robots.match(/^Sitemap:\s*(\S+)/mi);
	if (!sitemapLine) {
		error('dist/robots.txt', 'no Sitemap: line', 'add it in src/pages/robots.txt.js');
	} else {
		try {
			const sitemapUrl = new URL(sitemapLine[1]);
			if (siteOrigin && sitemapUrl.origin !== siteOrigin) {
				error(
					'dist/robots.txt',
					`Sitemap points to ${sitemapUrl.origin}, but the site canonical is ${siteOrigin}`,
					'both must come from SITE.url — check src/pages/robots.txt.js'
				);
			}
			const local = sitemapUrl.pathname.replace(/^\//, '');
			if (!files.includes(local)) {
				error(
					'dist/robots.txt',
					`Sitemap points to ${sitemapUrl.pathname}, but dist/ has no such file`,
					'check the @astrojs/sitemap integration in astro.config.mjs'
				);
			}
		} catch {
			error('dist/robots.txt', `Sitemap is not an absolute URL: ${sitemapLine[1]}`, 'it must be a full URL with the domain');
		}
	}
}

/* ------------------------------------------------------- 2. per-page checks */

for (const page of pages) {
	const where = `dist/${page}`;
	const html = readFileSync(join(DIST, page), 'utf8');

	/* --- required tags --- */

	const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/);
	if (!title || !title[1].trim()) {
		error(where, 'no <title> or it is empty', 'pass title to Base/Bare');
	}

	const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/);
	if (!description || !description[1].trim()) {
		error(where, 'no <meta name="description"> or it is empty', 'pass description to Base/Bare');
	} else if (description[1].length > 165) {
		warn(where, `description is ${description[1].length} characters — Google truncates after ~160`, 'shorten the page description');
	}

	const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/);
	if (!canonical) {
		error(where, 'no <link rel="canonical">', 'the canonical is set by src/components/Seo.astro — check the page goes through a layout');
	} else if (siteOrigin && !canonical[1].startsWith(siteOrigin)) {
		error(where, `canonical (${canonical[1]}) is not on the site domain (${siteOrigin})`, 'check SITE.url in src/site.config.js');
	} else if (canonical[1].endsWith('.html')) {
		error(where, `canonical points to .html: ${canonical[1]}`, 'normalize the path with cleanPath() from src/lib/path.js');
	}

	/* --- accordions slide, they don't jump (rules.md §10) --- */

	const jumping = (html.match(/<details\b[^>]*>/g) ?? []).filter((tag) => !/\sdata-accordion\b/.test(tag));
	if (jumping.length) {
		error(
			where,
			`${jumping.length} <details> without data-accordion — the answer jumps open instead of sliding`,
			'add data-accordion to each <details> (src/scripts/accordion.js animates it; the answer is the element after <summary>)',
		);
	}

	/* --- OG and Twitter images --- */

	const images = [
		...attrs(html, /<meta\s+property="og:image"\s+content="([^"]*)"/g),
		...attrs(html, /<meta\s+name="twitter:image"\s+content="([^"]*)"/g),
	];
	for (const image of new Set(images)) {
		const local = toLocalPath(image, siteOrigin);
		if (local === null) {
			warn(where, `og/twitter:image points to another domain: ${image}`, 'social networks don\'t always fetch foreign images — better put the file in public/');
			continue;
		}
		if (!files.includes(local.replace(/^\//, ''))) {
			error(
				where,
				`og/twitter:image points to ${local}, but dist/ has no such file`,
				'put a 1200×630 image in public' + local.replace(/\/[^/]+$/, '/') + ' or pass an existing one via the ogImage prop'
			);
		}
	}

	/* --- JSON-LD --- */

	const blocks = attrs(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
	blocks.forEach((raw, index) => {
		try {
			JSON.parse(raw);
		} catch (e) {
			error(where, `ld+json block #${index + 1} does not parse: ${e.message}`, 'check the helpers in src/lib/schema.js — usually an unescaped quote in the content');
		}
	});

	/* --- duplicate ids --- */

	const idList = attrs(html, /\sid="([^"]+)"/g);
	const seen = new Set();
	const dupes = new Set();
	for (const id of idList) (seen.has(id) ? dupes : seen).add(id);
	if (dupes.size) {
		error(
			where,
			`duplicate ids in the document: ${[...dupes].join(', ')}`,
			'usually a form placed both on the page and in the modal — ids must be unique within a document'
		);
	}

	/* --- local links and resources --- */

	const refs = [
		...attrs(html, /\shref="([^"]+)"/g),
		...attrs(html, /\ssrc="([^"]+)"/g),
	];
	const broken = new Set();
	for (const ref of refs) {
		if (ref.startsWith('#') || /^(mailto|tel|viber|whatsapp|data|javascript):/i.test(ref)) continue;
		const local = toLocalPath(ref, siteOrigin);
		if (local === null) continue;
		if (!resolves(local, files)) broken.add(local);
	}
	for (const path of broken) {
		error(where, `link to ${path} leads nowhere`, 'either create the page/file or fix the address');
	}

	/* --- .html in links --- */

	const htmlLinks = refs.filter((r) => /^\/[^/].*\.html$/.test(r));
	if (htmlLinks.length) {
		error(
			where,
			`links to .html: ${[...new Set(htmlLinks)].join(', ')}`,
			'link to the clean address (/privacy-policy); the hosting serves the file itself'
		);
	}
}

/* --------------------------------------------- 3. placeholder values in dist/ */

const textFiles = files.filter((f) => /\.(html|xml|txt|json|webmanifest|js|css)$/.test(f));

/**
 * A bounded value may stand after `www.` but is not part of a longer domain or
 * handle: no letter, digit, `_`, `-` or `.` glued on either side (a dot that
 * ends a sentence is fine).
 */
const matcher = ({ value, bounded }) => {
	if (!bounded) return (text) => text.includes(value);
	const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const re = new RegExp(`(?<![\\w.-])(?:www\\.)?${escaped}(?![\\w-]|\\.\\w)`);
	return (text) => re.test(text);
};

for (const placeholder of PLACEHOLDERS) {
	const { value, fix } = placeholder;
	const found = matcher(placeholder);
	const hits = textFiles.filter((f) => found(readFileSync(join(DIST, f), 'utf8')));
	if (hits.length) {
		const shown = hits.slice(0, 4).map((h) => 'dist/' + h).join(', ');
		error(
			`${shown}${hits.length > 4 ? ` and ${hits.length - 4} more` : ''}`,
			`placeholder value "${value}" is still there (${hits.length} file(s))`,
			fix
		);
	}
}

/* -------------------------------------------------- 4. files for PHP hosting */

/**
 * Without these files the form won't work on cPanel while the site looks
 * whole — meaning the client finds the bug, not us.
 */
const REQUIRED = [
	{ path: 'scripts/form.php', fix: 'build with `npm run build` (tools/build.mjs), not `astro build` directly' },
	{ path: 'scripts/receivers.php', fix: 'build with `npm run build` (tools/build.mjs): form.php cannot deliver without it' },
	{ path: 'scripts/form.limits.json', fix: 'build with `npm run build` (tools/build.mjs)' },
	{ path: '.htaccess', fix: 'build with `npm run build`: .htaccess is generated from server/htaccess.template' },
	{ path: '404.html', fix: 'check src/pages/404.astro' },
];

for (const { path, fix } of REQUIRED) {
	if (!files.includes(path)) error(`dist/${path}`, 'file is missing', fix);
}

if (files.includes('.htaccess') && readFileSync(join(DIST, '.htaccess'), 'utf8').includes('__')) {
	error('dist/.htaccess', 'unsubstituted __…__ markers remain', 'check the replacements in tools/build.mjs and server/htaccess.template');
}

/* --------------------------------------------------- 4b. lead receivers */

/**
 * Where the requests go (SITE.form.receivers, via form.limits.json). A typo
 * here means requests go nowhere on the hosting while the site looks fine.
 */
const KNOWN_RECEIVERS = ['telegram', 'email', 'webhook'];
const EMAIL_SAFE_FILE_MB = 18;

if (files.includes('scripts/form.limits.json')) {
	let limits = null;
	try {
		limits = JSON.parse(readFileSync(join(DIST, 'scripts/form.limits.json'), 'utf8'));
	} catch {
		error('dist/scripts/form.limits.json', 'does not parse as JSON', 'rebuild with `npm run build`');
	}
	const receivers = limits?.receivers;
	if (limits && (!Array.isArray(receivers) || receivers.length === 0)) {
		error('src/site.config.js', 'SITE.form.receivers is empty — requests would go nowhere', `name at least one of: ${KNOWN_RECEIVERS.join(', ')}`);
	} else if (limits) {
		const unknown = receivers.filter((id) => !KNOWN_RECEIVERS.includes(id));
		if (unknown.length) {
			error(
				'src/site.config.js',
				`SITE.form.receivers names unknown receiver(s): ${unknown.join(', ')}`,
				`use ${KNOWN_RECEIVERS.join(', ')} — another receiver needs its code in server/receivers.php and its variables in tools/env.mjs`
			);
		}
		const maxMb = (limits.maxFileSize ?? 0) / 1048576;
		if (limits.attachments && receivers.includes('email') && maxMb > EMAIL_SAFE_FILE_MB) {
			error(
				'src/site.config.js',
				`files up to ${maxMb} MB go by email, but an attachment grows by a third in a letter (~${Math.ceil(maxMb * 1.37)} MB) and many mail servers stop at 25 MB`,
				`lower SITE.form.maxFileMb to ${EMAIL_SAFE_FILE_MB} or less, or set attachments: false`
			);
		}
		if (limits.attachments && receivers.length && receivers.every((id) => id === 'webhook')) {
			error(
				'src/site.config.js',
				'the form takes files, but its only receiver is the webhook — which carries the file name, not the file: every attachment would be lost',
				"add 'telegram' or 'email' to SITE.form.receivers, or set SITE.form.attachments: false"
			);
		}
	}
}

for (const file of files) {
	if (/(^|\/)\.env(\..*)?$/.test(file)) {
		error(`dist/${file}`, 'a credentials file is in the build', 'remove it from public/: .env lives outside the repository and outside public_html');
	}
}

/* ------------------------------------------------- 5. scaffold favicons */

/**
 * The scaffold's own favicons would show the scaffold's mark in every
 * client's browser tab. An error since `npm run favicon` exists: a client
 * without a favicon gets one generated from the logo mark in a second.
 */
const leftover = FAVICON_FILES.filter((f) => files.includes(f) && isScaffoldFavicon(join(DIST, f)));
if (leftover.length) {
	error(
		leftover.map((f) => 'dist/' + f).join(', '),
		'these are still the scaffold favicons',
		"put the client's favicon set into public/ (same file names), or run `npm run favicon` — the logo mark (first letter of SITE.shortName on --accent)"
	);
}

/* ---------------------------------------------- 6. unreferenced assets */

/**
 * Everything in public/ is copied into the build and the zip. A file under
 * assets/ that nothing in the built site refers to — a scaffold demo image, a
 * messenger icon the client doesn't use, an original photo next to its
 * compressed copy — is shipped to the hosting for nothing.
 */
const corpus = textFiles.map((f) => readFileSync(join(DIST, f), 'utf8')).join('\n');
const unused = files.filter(
	(f) => f.startsWith('assets/') && !corpus.includes(f) && !corpus.includes(encodeURI(f))
);
if (unused.length) {
	error(
		unused.map((f) => 'dist/' + f).join(', '),
		`${unused.length} file(s) under assets/ that no page, style or script refers to`,
		'delete them from public/ (or use them on the page) — they would be uploaded to the hosting for nothing'
	);
}

/* --------------------------------------------------- 7. color contrast */

/**
 * The palette is checked where it is defined — src/styles/base/variables.css —
 * because minified CSS in dist/ no longer says which token is which. Every
 * pair is text over a background the scaffold actually draws; WCAG AA for
 * normal text is 4.5:1.
 */
const CONTRAST_PAIRS = [
	['--on-accent', '--accent', 'buttons, the footer'],
	['--on-accent', '--accent-hover', 'buttons on hover'],
	['--on-accent', '--accent-active', 'buttons when pressed'],
	['--on-dark', '--footer-bg', 'footer text'],
	['--on-dark-muted', '--footer-bg', 'footer secondary text'],
	['--accent', '--bg', 'links, outline buttons'],
	['--accent', '--surface', 'links on a surface section'],
	['--accent', '--accent-tint', 'tinted chips and the attach-file button'],
	['--ink', '--bg', 'body text'],
	['--ink', '--surface', 'body text on a surface section'],
	['--ink-muted', '--bg', 'lead paragraphs, answers'],
	['--ink-muted', '--surface', 'lead paragraphs on a surface section'],
	['--ink-subtle', '--bg', 'captions, hints, meta'],
	['--ink-subtle', '--surface', 'captions on a surface section'],
	['--danger', '--danger-bg', 'form error message'],
	['--warning', '--warning-bg', 'form warning message'],
	['--success', '--success-bg', 'form success message'],
];
const MIN_CONTRAST = 4.5;

if (!existsSync(TOKENS_FILE)) {
	error(TOKENS_FILE, 'file is missing — the palette cannot be checked', 'restore it from the scaffold');
} else {
	const tokens = readTokens();
	for (const [text, background, where] of CONTRAST_PAIRS) {
		const fg = tokenColor(tokens, text);
		const bg = tokenColor(tokens, background);
		if (!fg || !bg || bg.a < 1) {
			error(
				TOKENS_FILE,
				`cannot compute ${text} on ${background} (${where}): ${!fg ? text : background} is not a plain color (hex, rgb() or var())${bg && bg.a < 1 ? ', or the background is transparent' : ''}`,
				'write the color as hex or rgb() so its contrast can be verified'
			);
			continue;
		}
		const ratio = contrast(fg, bg);
		if (ratio < MIN_CONTRAST) {
			error(
				TOKENS_FILE,
				`${text} on ${background} is ${ratio.toFixed(2)}:1, below ${MIN_CONTRAST}:1 (${where})`,
				text.startsWith('--on-') || background.startsWith('--accent')
					? 'darken the accent ramp (keep the hue, lower the lightness); for --on-dark-muted, raise it toward --on-dark or make it equal'
					: `darken ${text} until it reaches ${MIN_CONTRAST}:1`
			);
		}
	}
}

/* -------------------------------------------- 7b. mid-tone section grounds */

/**
 * Contrast alone lets dark text on a mid-tone ochre pass at 7:1 and still
 * read muddy (rules.md §6). A section's ground must be dark (luminance ≤ 0.18,
 * light text) or light (≥ 0.6, dark text). Checked on the rules that paint a
 * section root (`<section>`, `<footer>` classes in the built pages) in
 * src/styles — a single-compound selector such as `.facts` or
 * `.section.section--ochre` with a solid background color.
 */
const GROUND_DARK = 0.18;
const GROUND_LIGHT = 0.6;
if (existsSync(TOKENS_FILE)) {
	const tokens = readTokens();
	const roots = new Set();
	for (const f of files.filter((f) => f.endsWith('.html'))) {
		const html = readFileSync(join(DIST, f), 'utf8');
		for (const [, cls] of html.matchAll(/<(?:section|footer)\b[^>]*\bclass="([^"]+)"/g)) {
			for (const c of cls.split(/\s+/)) if (c && !c.startsWith('astro-')) roots.add(c);
		}
	}
	const cssFiles = walk('src/styles').filter((f) => f.endsWith('.css')).map((f) => join('src/styles', f));
	const seen = new Set();
	for (const file of cssFiles) {
		const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
		for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const bg = body.match(/(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/)?.[1]?.trim();
			if (!bg || /gradient|url\(/.test(bg)) continue;
			const value = bg.match(/^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|var\([^)]*\))/i)?.[1];
			const color = value && parseColor(value, tokens);
			if (!color || color.a < 1) continue;
			const L = luminance(color);
			if (L <= GROUND_DARK || L >= GROUND_LIGHT) continue;
			for (const selector of selectors.split(',').map((s) => s.trim())) {
				// The root itself, not something inside it: one compound, no pseudo-elements.
				if (!/^(?:\.[\w-]+)+$/.test(selector)) continue;
				const classes = selector.slice(1).split('.');
				if (!classes.some((c) => roots.has(c))) continue;
				const key = `${file} ${selector}`;
				if (seen.has(key)) continue;
				seen.add(key);
				error(
					file,
					`${selector} paints a section on a mid-tone ground (${value}, luminance ${L.toFixed(2)}) — text on it reads muddy, dark or light`,
					`make the ground dark (≤ ${GROUND_DARK}, light text) or light (≥ ${GROUND_LIGHT}, dark text); keep the mid tone for small areas — a button, a band, a number (docs/design/rules.md §6)`
				);
			}
		}
	}
}

/* ------------------------------------------------------------ 7c. fonts */

/**
 * The faces and weights the design asks for (variables.css) against what
 * fonts.css really loads. Each failure here is silent in the browser: a face
 * that isn't loaded or doesn't cover the script falls back to a system font,
 * a weight the face doesn't have is faked by smearing the glyphs.
 */
const FONTS_FILE = 'src/styles/base/fonts.css';
const FONT_WEIGHTS = {
	'--font-display': ['--fw-heading-1', '--fw-heading'],
	'--font-sans': ['--fw-bold', '--fw-strong', '--fw-medium'],
};
const fontLang = home.match(/<html[^>]*\slang="([^"]+)"/)?.[1] ?? 'en';
if (existsSync(TOKENS_FILE) && existsSync(FONTS_FILE)) {
	const fontTokens = rootTokens(readFileSync(TOKENS_FILE, 'utf8'));
	const faces = fontFaces(readFileSync(FONTS_FILE, 'utf8'));
	for (const { token } of openingFaces(fontTokens)) {
		const family = primaryFamily(fontTokens, token);
		if (!family || isSystemFamily(family)) continue;
		const own = faces.filter((face) => face.family === family);
		if (!own.length) {
			error(FONTS_FILE, `${token} names "${family}", but no @font-face loads it — the browser shows a system font instead`, `add its @font-face rules and self-hosted woff2 files in public/fonts/, or change ${token} in ${TOKENS_FILE}`);
			continue;
		}
		for (const face of own) {
			if (face.url && !existsSync(join('public', face.url))) {
				error(FONTS_FILE, `@font-face "${family}" points to ${face.url}, which is not in public/`, 'put the woff2 file there or fix the url');
			}
		}
		for (const script of scriptsFor(fontLang)) {
			if (!faceFor(faces, family, script, 400)) {
				error(FONTS_FILE, `"${family}" (${token}) has no upright face covering ${script} — a site in "${fontLang}" would show it in a system font`, `self-host the ${script} subset of the font, or pick a face that has it (docs/design/rules.md)`);
			}
		}
		for (const weightToken of FONT_WEIGHTS[token]) {
			const weight = weightOf(fontTokens, weightToken);
			if (weight === null) continue;
			const has = own.some((face) => face.style === 'normal' && weight >= face.weight[0] && weight <= face.weight[1]);
			if (!has) {
				const loaded = [...new Set(own.filter((f) => f.style === 'normal').map((f) => f.weight.join('–')))].join(', ');
				error(TOKENS_FILE, `${weightToken} is ${weight}, but "${family}" (${token}) is loaded only in ${loaded} — the browser fakes ${weight}`, `set ${weightToken} to a weight fonts.css loads, or load that weight`);
			}
		}
	}
}

/* ------------------------------------- 8. language of the lead message */

/**
 * The request the business receives in Telegram is assembled by form.php from
 * `SITE.form.notification` (via form.limits.json). On a site that isn't in
 * English, labels still equal to the scaffold's English mean the owner gets
 * requests in a language nobody configured.
 */
const ENGLISH_NOTIFICATION = {
	title: 'New request from the website',
	name: 'Name',
	phone: 'Phone',
	comment: 'Comment',
	page: 'Page',
	notProvided: 'Not provided',
	noComment: 'No comment',
	fileAttached: 'A file is attached.',
};

const siteLang = home.match(/<html[^>]*\slang="([^"]+)"/)?.[1] ?? '';
if (files.includes('scripts/form.limits.json') && siteLang && !/^en\b/i.test(siteLang)) {
	let notification = {};
	try {
		notification = JSON.parse(readFileSync(join(DIST, 'scripts/form.limits.json'), 'utf8')).notification ?? {};
	} catch {}
	const english = Object.entries(ENGLISH_NOTIFICATION)
		.filter(([key, value]) => (notification[key] ?? value) === value)
		.map(([key]) => key);
	if (english.length) {
		error(
			'dist/scripts/form.limits.json',
			`the site is in "${siteLang}", but the Telegram request labels are still English: ${english.join(', ')}`,
			'translate SITE.form.notification in src/site.config.js into the language the business reads'
		);
	}
}

/* ----------------------------------------------------------------- output */

const line = (item) => `  ${item.file}\n      ${item.problem}\n      → ${item.fix}`;

if (warnings.length) {
	console.log(`\nWarnings (${warnings.length}) — not blocking:\n`);
	console.log(warnings.map(line).join('\n\n'));
}

if (errors.length) {
	console.log(`\nErrors (${errors.length}):\n`);
	console.log(errors.map(line).join('\n\n'));
	console.log(`\nChecked ${pages.length} pages in dist/. Launch blocked.\n`);
	process.exit(1);
}

console.log(`\nChecked ${pages.length} pages in dist/ — no errors.\n`);
