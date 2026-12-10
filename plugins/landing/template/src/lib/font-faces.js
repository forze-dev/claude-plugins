/**
 * The design's fonts, read from the CSS that defines them — so nothing about
 * them is typed twice. `variables.css` names the faces (`--font-sans`,
 * `--font-display`) and the weights (`--fw-*`); `fonts.css` loads them
 * (`@font-face`). From those two:
 *
 * - `src/lib/fonts.js` picks the files to preload;
 * - `tools/check.mjs` fails a face that isn't loaded, doesn't cover the site's
 *   script, or is asked for a weight it doesn't have (the browser fakes it).
 *
 * Pure functions over CSS text, no `fs`: the build passes the files in through
 * Vite's `?raw`, the check through `readFileSync`.
 */

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const unquote = (value) => value.trim().replace(/^['"]|['"]$/g, '');

/** `--name: value` pairs of the first `:root` block (media queries change sizes, not faces). */
export function rootTokens(variablesCss) {
	const root = stripComments(variablesCss).match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
	const tokens = {};
	for (const [, name, value] of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens[name] = value.trim();
	return tokens;
}

/** Generic and system names: no @font-face is expected for them. */
const SYSTEM_FAMILIES = new Set([
	'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif',
	'ui-sans-serif', 'ui-monospace', 'ui-rounded', '-apple-system', 'blinkmacsystemfont',
]);
export const isSystemFamily = (family) => SYSTEM_FAMILIES.has(family.toLowerCase());

/** The first family a font token names, following `var(--other)`. */
export function primaryFamily(tokens, token, depth = 0) {
	const value = tokens[token];
	if (!value || depth > 5) return null;
	const ref = value.match(/^var\(\s*(--[\w-]+)/);
	if (ref) return primaryFamily(tokens, ref[1], depth + 1);
	return unquote(value.split(',')[0]);
}

/** A weight token's number, following `var(--other)`; null when it isn't one. */
export function weightOf(tokens, token, depth = 0) {
	const value = tokens[token];
	if (!value || depth > 5) return null;
	const ref = value.match(/^var\(\s*(--[\w-]+)/);
	if (ref) return weightOf(tokens, ref[1], depth + 1);
	const keyword = { normal: 400, bold: 700 }[value];
	return keyword ?? (Number.isFinite(Number(value)) ? Number(value) : null);
}

/** Every `@font-face` rule: family, style, weight range, first url, unicode-range. */
export function fontFaces(fontsCss) {
	return [...stripComments(fontsCss).matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
		const prop = (name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim() ?? '';
		const weights = (prop('font-weight') || '400')
			.split(/\s+/)
			.map((w) => ({ normal: 400, bold: 700 })[w] ?? Number(w));
		return {
			family: unquote(prop('font-family')),
			style: prop('font-style') || 'normal',
			weight: [weights[0], weights[1] ?? weights[0]],
			url: prop('src').match(/url\(\s*['"]?([^'")]+)/)?.[1] ?? null,
			range: prop('unicode-range'),
		};
	});
}

/** Does a `unicode-range` value include the code point? An empty range is everything. */
export function covers(range, codePoint) {
	if (!range) return true;
	return range.split(',').some((part) => {
		const m = part.trim().match(/^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
		if (!m) return false;
		const low = parseInt(m[1].replace(/\?/g, '0'), 16);
		const high = m[2] ? parseInt(m[2], 16) : parseInt(m[1].replace(/\?/g, 'f'), 16);
		return codePoint >= low && codePoint <= high;
	});
}

/** A letter of each script, to test faces with. Latin is always needed: digits, punctuation. */
export const SCRIPT_SAMPLES = { latin: 0x61, cyrillic: 0x436 };
const CYRILLIC_LANGS = new Set(['uk', 'ru', 'be', 'bg', 'sr', 'mk', 'kk', 'ky', 'tg', 'mn']);

/** The scripts a site in this language sets its words in. */
export const scriptsFor = (lang) =>
	CYRILLIC_LANGS.has(String(lang).toLowerCase().split('-')[0]) ? ['cyrillic', 'latin'] : ['latin'];

/**
 * The two faces the page opens with and the weight each is first seen in:
 * body text in `--font-sans` at 400, the h1 in `--font-display` at
 * `--fw-heading-1`.
 */
export const openingFaces = (tokens) => [
	{ token: '--font-sans', family: primaryFamily(tokens, '--font-sans'), weight: 400 },
	{ token: '--font-display', family: primaryFamily(tokens, '--font-display'), weight: weightOf(tokens, '--fw-heading-1') ?? 400 },
];

/** The upright face of a family that covers a script, preferring one that has the weight. */
export function faceFor(faces, family, script, weight) {
	const candidates = faces.filter(
		(face) => face.family === family && face.style === 'normal' && face.url && covers(face.range, SCRIPT_SAMPLES[script])
	);
	return candidates.find((face) => weight >= face.weight[0] && weight <= face.weight[1]) ?? candidates[0] ?? null;
}

/** Files to preload: for each opening face and each script of the site, one file. */
export function preloadFiles({ variablesCss, fontsCss, lang }) {
	const tokens = rootTokens(variablesCss);
	const faces = fontFaces(fontsCss);
	const files = [];
	for (const { family, weight } of openingFaces(tokens)) {
		if (!family || isSystemFamily(family)) continue;
		for (const script of scriptsFor(lang)) {
			const url = faceFor(faces, family, script, weight)?.url;
			if (url && !files.includes(url)) files.push(url);
		}
	}
	return files;
}
