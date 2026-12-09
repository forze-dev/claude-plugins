/**
 * A favicon set when the client has none: `npm run favicon`.
 *
 * The same mark as `src/components/Logo.astro` — the first letter of
 * `SITE.shortName` on a square in `--accent`, its corners following
 * `--radius-control` (sharp site — sharp mark) — so the browser tab
 * matches the header. Writes the five files Seo.astro and the web manifest
 * refer to, at the root of public/.
 *
 * Uses `sharp`, which Astro already installs. The letter is drawn with the
 * machine's system fonts (SVG rasterizers don't load web fonts), so the files
 * can differ slightly between machines — they are committed, so the build
 * itself stays deterministic.
 *
 * Overwrites only the scaffold's own favicons. A client's set (any file that
 * isn't the scaffold's) is kept unless run with `-- --force`.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { SITE } from '../src/site.config.js';
import { FAVICON_FILES, isScaffoldFavicon } from './scaffold-favicons.mjs';
import { TOKENS_FILE, markRadius, readTokens, tokenColor, toHex } from './tokens.mjs';

const PUBLIC = 'public';

const custom = FAVICON_FILES.filter((f) => existsSync(join(PUBLIC, f)) && !isScaffoldFavicon(join(PUBLIC, f)));
if (custom.length && !process.argv.includes('--force')) {
	console.log(`Not the scaffold's favicons — kept: ${custom.join(', ')}. To replace them anyway: npm run favicon -- --force`);
	process.exit(0);
}

let sharp;
try {
	sharp = (await import('sharp')).default;
} catch {
	console.error('sharp is not installed. Run `npm ci` first — Astro brings sharp with it.');
	process.exit(1);
}

const tokens = readTokens();
const accentColor = tokenColor(tokens, '--accent');
const onAccentColor = tokenColor(tokens, '--on-accent');
if (!accentColor || !onAccentColor) {
	console.error(`--accent and --on-accent in ${TOKENS_FILE} must be plain colors (hex, rgb() or var()) — set them, then run again.`);
	process.exit(1);
}

const letter = [...SITE.shortName.trim()][0]?.toUpperCase() ?? '';
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The mark at 512×512, scaled down per size. `rounded` — the tab icons and
 * Android; the Apple touch icon is full-bleed, because iOS rounds it itself
 * and would leave transparent corners black.
 */
const mark = (rounded) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
	<rect width="512" height="512" rx="${rounded ? markRadius(tokens, 512) : 0}" fill="${toHex(accentColor)}"/>
	<text x="256" y="256" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="320" font-weight="700" fill="${toHex(onAccentColor)}">${escape(letter)}</text>
</svg>`;

const SIZES = {
	'favicon-16x16.png': [16, true],
	'favicon-32x32.png': [32, true],
	'apple-touch-icon.png': [180, false],
	'android-chrome-192x192.png': [192, true],
	'android-chrome-512x512.png': [512, true],
};

for (const file of FAVICON_FILES) {
	const [size, rounded] = SIZES[file];
	await sharp(Buffer.from(mark(rounded)))
		.resize(size, size)
		.png({ compressionLevel: 9 })
		.toFile(join(PUBLIC, file));
}

console.log(`Created ${FAVICON_FILES.length} favicons in public/ with "${letter}" on ${toHex(accentColor)}. Look at them before committing — the letter must sit centered.`);
