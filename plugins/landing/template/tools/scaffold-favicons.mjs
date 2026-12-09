/**
 * The scaffold's own favicon set, by SHA-256 of each file. `npm run check`
 * refuses to launch with them; `npm run favicon` overwrites only these (a
 * client's own set needs `-- --force`).
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** The files of a favicon set, at the root of public/ (and of dist/). */
export const FAVICON_FILES = [
	'favicon-16x16.png',
	'favicon-32x32.png',
	'apple-touch-icon.png',
	'android-chrome-192x192.png',
	'android-chrome-512x512.png',
];

export const SCAFFOLD_FAVICONS = new Set([
	'ee435a96f3fee6fbb148f44ada20e4571f36fed3a8deb58c78f689ba5c14c2aa',
	'18afb9b03872572813987921a325fef917b63fc708348bd74f588609f7952ee8',
	'9b498caaa6d0ae61f3ffe2f0bc6b7237eb41ce79ae248a510021e98bf15a6c11',
	'd5ea1586facca8b506cbeb08f6326383beaaacef2eaa8d3448035f79685efe83',
	'b230d88ae9a7d242be1867478c8dd93ce196b6a4975f87dadb511b1ea16f71e7',
]);

export const isScaffoldFavicon = (file) => SCAFFOLD_FAVICONS.has(createHash('sha256').update(readFileSync(file)).digest('hex'));
