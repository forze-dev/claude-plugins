/**
 * Which font files to preload, by site language — read from the design, not
 * typed here.
 *
 * Preloading speeds up the first paint (LCP), but a preloaded file the page
 * never uses is wasted bandwidth. So: the body face (`--font-sans`) and the
 * h1 face (`--font-display`, at `--fw-heading-1`), one file per script the
 * site's language needs — `latin` always (digits, punctuation), `cyrillic`
 * for a Cyrillic-script language. The files are whatever `fonts.css` loads
 * for those faces: change the fonts there and in `variables.css`, and this
 * follows (`src/lib/font-faces.js`).
 */

import { SITE } from '../site.config.js';
import fontsCss from '../styles/base/fonts.css?raw';
import variablesCss from '../styles/base/variables.css?raw';
import { preloadFiles } from './font-faces.js';

export const preloadFonts = () => preloadFiles({ variablesCss, fontsCss, lang: SITE.lang });
