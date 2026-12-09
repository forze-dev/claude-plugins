/**
 * Color tokens from `src/styles/base/variables.css`, resolved to RGBA — for
 * the tools that need real colors: the contrast check in `check.mjs`, and the
 * generated OG image and favicons.
 *
 * Reads only the first `:root { … }` block (media queries there change sizes,
 * not colors). Understands `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`,
 * `rgba()` and `var(--other)` chains. Anything else (`color-mix()`, `oklch()`…)
 * resolves to null — the caller decides whether that is an error.
 *
 * Plain Node, no dependencies.
 */

import { readFileSync } from 'node:fs';

export const TOKENS_FILE = 'src/styles/base/variables.css';

/** `--name: value` pairs of the first :root block, comments stripped. */
export function readTokens(file = TOKENS_FILE) {
	const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const root = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
	const tokens = {};
	for (const [, name, value] of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens[name] = value.trim();
	return tokens;
}

/** A CSS color value → {r, g, b, a} (0–255, alpha 0–1), or null. */
export function parseColor(value, tokens = {}, depth = 0) {
	if (!value || depth > 10) return null;
	value = value.trim();

	const ref = value.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
	if (ref) return parseColor(tokens[ref[1]] ?? ref[2], tokens, depth + 1);

	const hex = value.match(/^#([0-9a-f]{3,8})$/i)?.[1];
	if (hex && [3, 4, 6, 8].includes(hex.length)) {
		const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
		const [r, g, b, a = 255] = full.match(/../g).map((pair) => parseInt(pair, 16));
		return { r, g, b, a: a / 255 };
	}

	const rgb = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
	if (rgb) {
		const alpha = rgb[4] === undefined ? 1 : rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
		return { r: +rgb[1], g: +rgb[2], b: +rgb[3], a: alpha };
	}

	return null;
}

/** A length token (`12px`, `0`, `var(--other)`) → pixels, or null. */
export function tokenLength(tokens, name, depth = 0) {
	const value = tokens[name]?.trim();
	if (!value || depth > 10) return null;
	const ref = value.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
	if (ref) return tokens[ref[1]] ? tokenLength(tokens, ref[1], depth + 1) : parseLength(ref[2]);
	return parseLength(value);
}
const parseLength = (value) => {
	const m = value?.trim().match(/^(-?[\d.]+)(px)?$/);
	return m ? parseFloat(m[1]) : null;
};

/**
 * The site's corner language for generated marks: `--radius-control` (a
 * ~48 px control) scaled to a mark of `size` px — 0 on a sharp site, close to
 * a squircle on a round one (rules.md §4 "Corners").
 */
export function markRadius(tokens, size) {
	const control = tokenLength(tokens, '--radius-control');
	if (control === null) return Math.round(size * 0.28);
	return Math.round(Math.min(size * 0.28, Math.max(0, control) * (size / 48)));
}

/** A token by name → color, or null. */
export const tokenColor = (tokens, name) => parseColor(tokens[name], tokens);

/** A color drawn with its alpha over an opaque background. */
export const over = (fg, bg) => ({
	r: fg.r * fg.a + bg.r * (1 - fg.a),
	g: fg.g * fg.a + bg.g * (1 - fg.a),
	b: fg.b * fg.a + bg.b * (1 - fg.a),
	a: 1,
});

export const luminance = ({ r, g, b }) => {
	const channel = (v) => {
		v /= 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG 2 contrast ratio of a text color (alpha allowed) over an opaque background. */
export function contrast(fg, bg) {
	const a = luminance(over(fg, bg));
	const b = luminance(bg);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** {r, g, b} → `#rrggbb` (alpha dropped). */
export const toHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
