/**
 * The single source of truth for the whole site.
 *
 * Everything below is rendered AT BUILD TIME — the header, footer, every
 * JSON-LD block, the microdata, robots.txt, the web manifest, the sitemap, the
 * request modal, the PHP back end and .htaccess read from here. Change a phone
 * number in this file and it changes everywhere, including the static HTML
 * search engines see.
 *
 * Starting a new project? This file and `src/styles/base/variables.css` are
 * usually the only two to open before writing the landing copy.
 */

/**
 * National number format. Drives the form mask (`src/scripts/form.js`), the
 * placeholder and the visible phone text — so changing the country rewrites
 * everything at once.
 */
const PHONE_FORMAT = {
	countryCode: '+1',
	/** Number of digits after the country code. */
	digits: 10,
	/** Group sizes, e.g. [3, 3, 4] → (555) 010-2030 */
	groups: [3, 3, 4],
};

/** E.164 → digits only: wa.me links don't accept a plus sign. */
const digitsOf = (e164) => e164.replace(/[^0-9]/g, '');

/**
 * National digits → visible text by the mask: `+1 (555) 010-2030`. The form
 * mask (`src/scripts/form.js`) uses this same function, so the site has one
 * format, not two that can drift apart.
 */
export const formatNational = (national) => {
	let cursor = 0;
	return PHONE_FORMAT.groups.reduce((result, size, index) => {
		const chunk = national.slice(cursor, cursor + size);
		cursor += size;
		if (!chunk) return result;
		return result + (index === 1 ? ') ' : index > 1 ? '-' : '') + chunk;
	}, `${PHONE_FORMAT.countryCode} (`);
};

const displayPhone = (e164) => formatNational(digitsOf(e164).slice(digitsOf(PHONE_FORMAT.countryCode).length));

/**
 * The ONLY place in the project where a phone number exists as a literal.
 * E.164, no spaces. `tel:` links, the visible text, `wa.me` and `telephone`
 * in the structured data are all derived from it. The first number is the main one.
 */
const PHONES = ['+15550102030'];

/** File size limit in megabytes — bytes, messages and .htaccess are derived from it. */
const MAX_FILE_MB = 20;

export const SITE = {
	/**
	 * Canonical domain, no trailing slash, no `www.` — `.htaccess` redirects
	 * www to the bare domain, so a www address here would make every canonical
	 * and sitemap URL a redirect (`npm run check` fails on it). It is also
	 * `site` in astro.config.mjs.
	 */
	url: 'https://example.com',

	name: 'Forze Landing Demo',
	/** Shown in the header and on the phone home screen; up to ~14 characters. */
	shortName: 'Forze Demo',
	/**
	 * How the brand is drawn in the header and footer when the client has no
	 * logo file: `'mark'` — the first letter cut out of an accent square
	 * (`Logo.astro`) next to `shortName`; `'wordmark'` — `shortName` alone,
	 * set in `--font-display` (the design system decides). A client SVG logo
	 * replaces `Logo.astro` either way.
	 */
	logo: 'mark',
	/** Business description: the home page meta description, the footer and `description` in JSON-LD. */
	description:
		'A one-page website for a small business: what we do, how we work, answers to common questions and a request form that lands in Telegram.',

	/**
	 * Business entity type — drives both JSON-LD and microdata at once.
	 *
	 * `LocalBusiness` or any subtype (`Restaurant`, `Dentist`,
	 * `HomeAndConstructionBusiness`…) — when the client has a physical address.
	 * `Organization` — when the business exists only online: then geo and
	 * opening hours disappear from the markup, because schema.org doesn't allow
	 * them outside `Place`.
	 */
	businessType: 'LocalBusiness',

	/** Price range for LocalBusiness, e.g. '$$'. `null` — not output. */
	priceRange: null,

	lang: 'en',
	locale: 'en_US',
	themeColor: '#14532d',
	/**
	 * Who made the site: `<meta name="author">` and the footer's "Made by" line.
	 * `null` — neither is output. Fill in only if the client agreed to a credit.
	 */
	author: null,
	/** Link for the "Made by" line. Output only together with `author`. */
	authorUrl: null,

	/**
	 * Where the form posts. The PHP back end (`server/form.php`) is placed into
	 * `dist/scripts/form.php` by `npm run build`. The value is fixed: the
	 * landing is built for Apache / cPanel.
	 */
	formEndpoint: '/scripts/form.php',

	contacts: {
		email: 'hello@example.com',
		/**
		 * `href` — E.164 for tel: links and structured data, `display` — what a
		 * person reads. Both derive from `PHONES`, so they can't drift apart.
		 */
		phones: PHONES.map((href) => ({ display: displayPhone(href), href })),
		/** `null` if there is no physical address (then also businessType: 'Organization'). */
		address: {
			street: '350 Fifth Avenue',
			locality: 'New York',
			/** Optional, like postalCode: `''` if the client didn't give it — skipped everywhere, never invented. */
			region: 'NY',
			postalCode: '10118',
			/** ISO 3166-1 alpha-2 — this goes into the structured data. */
			country: 'US',
			/** Country name in words: a person reads it in the contacts section. */
			countryName: 'United States',
		},
		/**
		 * Where the business works, for a service that travels to the customer
		 * (cleaning, repairs, delivery): a city or region name, e.g. 'Lviv'.
		 * Goes into `areaServed` in both JSON-LD and microdata. `null` — not output.
		 * Such a business keeps `LocalBusiness` (or a subtype) even when visitors
		 * never come to its address: the address is then the legal one, and
		 * `ui.address` says so ("Registered address").
		 */
		areaServed: null,
		/** `null` if there are no coordinates. */
		geo: { latitude: 40.74844, longitude: -73.985664 },
		/** An empty array — the hours block is not output. */
		hours: [
			{ days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00', label: 'Mon – Fri: 9:00 – 18:00' },
		],
	},

	/**
	 * Rendered in the mobile menu, the hero, the footer and the floating bar.
	 * Brand icons shipped in public/assets/icons/ (Simple Icons, CC0):
	 * telegram, whatsapp, viber, instagram — delete the ones the site doesn't
	 * use (`npm run check` fails on an unreferenced asset).
	 */
	messengers: [
		{ id: 'telegram', name: 'Telegram', href: 'https://t.me/example', icon: '/assets/icons/telegram.svg' },
		{ id: 'whatsapp', name: 'WhatsApp', href: `https://wa.me/${digitsOf(PHONES[0])}`, icon: '/assets/icons/whatsapp.svg' },
	],

	/**
	 * Third-party scripts. Empty by default — the scaffold ships no trackers.
	 * Set an id and the snippet is injected ONLY IN THE PRODUCTION BUILD.
	 * Use one: Tag Manager already contains GA4.
	 */
	analytics: {
		gtmId: null, // 'GTM-XXXXXXX'
		gaId: null, //  'G-XXXXXXXXXX'
	},

	/** Repeated as `sameAs` in both the JSON-LD and the business microdata. */
	social: ['https://instagram.com/example'],

	/**
	 * Menu. The landing is one page, so items point to section anchors. The
	 * address always starts with `/` so the menu also works from the privacy
	 * policy page. The anchor must match a section `id` in index.astro.
	 */
	nav: [
		{ label: 'Services', href: '/#services' },
		{ label: 'How we work', href: '/#steps' },
		{ label: 'FAQ', href: '/#faq' },
		{ label: 'Contacts', href: '/#contacts' },
	],

	/**
	 * Form limits. The ONE source of truth for every consumer: the browser
	 * (`src/scripts/form.js`), the PHP back end (`server/form.php` reads
	 * `form.limits.json`, generated from here by the build) and `.htaccess`
	 * (the PHP upload limits are substituted by the build too).
	 */
	form: {
		/**
		 * The "attach a file" field. `false` when the business needs only a name,
		 * a phone and a comment: the field, its note and its icons disappear, and
		 * the back end rejects any file sent anyway. With `false`, delete
		 * `attach.svg` and `attached-file.svg` (`check` fails on unused assets).
		 */
		attachments: true,
		maxFileMb: MAX_FILE_MB,
		maxFileSize: MAX_FILE_MB * 1024 * 1024,
		allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'],

		/**
		 * Signatures (magic bytes) in hex — what a file REALLY is.
		 *
		 * The MIME type from the browser is not checked at all: it comes from
		 * the client, so it proves nothing. The back end compares the file's first
		 * bytes with this table, by extension. `docx` is a zip, so it shares the
		 * zip signature.
		 */
		signatures: {
			pdf: ['25504446'],
			jpg: ['ffd8ff'],
			jpeg: ['ffd8ff'],
			png: ['89504e470d0a1a0a'],
			doc: ['d0cf11e0a1b11ae1'],
			docx: ['504b0304', '504b0506', '504b0708'],
		},

		/** The shortest plausible time to fill the form, in seconds. Less — a bot. */
		minFillSeconds: 3,
		/** Minimum interval between requests from one IP, in seconds. */
		rateLimitSeconds: 20,
		/**
		 * The header a proxy in front of the site puts the visitor's real IP in —
		 * `'CF-Connecting-IP'` behind Cloudflare. Without it every visitor behind
		 * the same proxy edge shares one rate limit. `null` — the connection's own
		 * address. Set it ONLY when the site really is behind that proxy: without
		 * the proxy anyone can send the header and dodge the limit.
		 */
		clientIpHeader: null,
		/** Truncation of a single text field, in characters. */
		maxFieldLength: 2000,
		/** Telegram limits: sendMessage — 4096, the caption in sendDocument — 1024. */
		telegramTextLimit: 4096,
		telegramCaptionLimit: 1024,
		/** Phone mask. The format lives in `PHONE_FORMAT` at the top of the file. */
		phone: {
			...PHONE_FORMAT,
			/** Optional. Defaults to the shape of a number from the format: `+1 (___) ___-____`. */
			placeholder: null,
		},
		successUrl: '/thank-you',
		/**
		 * Where requests go — any combination of the built-in receivers
		 * (server/receivers.php):
		 *
		 *   'telegram' — a message (with the file) in a Telegram chat;
		 *   'email'    — an email (with the file) through the SMTP of a mailbox,
		 *                usually the domain's own on the same cPanel;
		 *   'webhook'  — a JSON POST to a URL: Make, n8n, Zapier, Google Sheets,
		 *                a CRM. Carries the file's name, not the file.
		 *
		 * A request counts as sent when at least one receiver took it, so two
		 * receivers (e.g. ['telegram', 'email']) keep leads coming when one is
		 * down. `npm run env` writes the variables each one needs. Another
		 * receiver means its code in server/receivers.php and its variables in
		 * tools/env.mjs, both from its current documentation.
		 */
		receivers: ['telegram'],
		/**
		 * The request message the business receives (Telegram, email, webhook),
		 * assembled by server/form.php; the email subject is `title` + the
		 * visitor's name. Write it in the language the business reads —
		 * usually the site language; `npm run check` fails on a non-English
		 * site while these are still the English defaults.
		 */
		notification: {
			title: 'New request from the website',
			name: 'Name',
			phone: 'Phone',
			comment: 'Comment',
			page: 'Page',
			notProvided: 'Not provided',
			noComment: 'No comment',
			fileAttached: 'A file is attached.',
		},
	},

	/**
	 * Form strings the user sees. `{size}` and `{types}` are substituted from
	 * `form` above (see `fillMessage`), so changing the limit never leaves a
	 * stale number in the text.
	 */
	messages: {
		nameRequired: 'Please enter your name.',
		phoneRequired: 'Please enter a complete phone number.',
		fileTooLarge: 'That file is too large. Maximum size is {size} MB.',
		fileWrongType: 'Unsupported file type. Allowed: {types}.',
		fileNote: '{types}, up to {size} MB.',
		sending: 'Sending…',
		sendError: 'The request could not be sent. Please try again or call us.',
		tooManyRequests: 'You have just sent a request. Please wait a moment and try again.',
		networkError: 'Connection failed. Check your internet connection and try again.',
	},

	/**
	 * Interface strings of the site chrome: header, footer, modal, form, aria
	 * labels. Section copy is content and lives in index.astro. For another site
	 * language, translate `messages`, `ui` and the page content.
	 */
	ui: {
		skipLink: 'Skip to content',
		home: 'Home',
		menuOpen: 'Open menu',
		menuClose: 'Close menu',
		mainNav: 'Main',
		cta: 'Request a call',
		call: 'Call',
		messageOn: 'Message on',
		chatWithUs: 'Chat with us',
		footerMenu: 'Menu',
		footerHours: 'Opening hours',
		footerContacts: 'Contacts',
		rights: 'All rights reserved.',
		privacy: 'Privacy policy',
		madeBy: 'Made by',
		modalTitle: 'Leave a request',
		modalSubtitle: 'Tell us briefly what you need and we will call you back.',
		modalPreferToTalk: 'Prefer to talk?',
		close: 'Close',
		formName: 'Your name',
		formPhone: 'Phone',
		email: 'Email',
		address: 'Address',
		formComment: 'What do you need?',
		formCommentPlaceholder: 'A short description',
		formAttach: 'Attach a file',
		formRemoveFile: 'Remove file',
		formSubmit: 'Send request',
		/** `{link}` is replaced by a link with the `privacyLink` text — word order stays natural in any language. */
		formConsent: 'By sending this form you agree to our {link}.',
		privacyLink: 'privacy policy',
		breadcrumb: 'Breadcrumb',
	},
};

/**
 * The address as one line, the same everywhere it is shown (footer, contacts,
 * privacy policy). `withCountry` adds the country name. Empty parts are
 * skipped, so a missing region never leaves a stray comma.
 */
export const formatAddress = ({ withCountry = true } = {}) => {
	const address = SITE.contacts.address;
	if (!address) return null;
	return [
		address.street,
		address.locality,
		[address.region, address.postalCode].filter(Boolean).join(' '),
		withCountry ? (address.countryName ?? address.country) : null,
	]
		.filter(Boolean)
		.join(', ');
};

/** Substitutes `{size}` and `{types}` in a string from `messages`. */
export const fillMessage = (text) =>
	text
		.replaceAll('{size}', String(SITE.form.maxFileMb))
		.replaceAll(
			'{types}',
			[...new Set(SITE.form.allowedExtensions.map((ext) => (ext === 'jpeg' ? 'jpg' : ext).toUpperCase()))].join(', ')
		);

/**
 * schema.org allows geo and opening hours only on `Place`. `LocalBusiness` is
 * both an `Organization` and a `Place`; a plain `Organization` is not. The flag
 * is computed here once and read by both JSON-LD and microdata — so the
 * formats can't diverge.
 */
export const isPlace = SITE.businessType !== 'Organization';

export default SITE;
