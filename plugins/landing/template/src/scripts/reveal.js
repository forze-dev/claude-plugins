/**
 * Elements marked `data-reveal` settle into place the first time they enter
 * the screen. A list of them is staggered: each next item waits a little
 * longer (`--reveal-delay`, set here from its position among siblings).
 *
 * The hidden starting state exists only once this script has run and only
 * when motion is allowed (the `has-reveal` class on <html> + the CSS media
 * query in utilities.css). Without JS, with reduced motion, or in a
 * screenshot taken under reduced motion, everything is simply visible.
 *
 * Use it for meaning, not on everything: items of a list arriving one by one,
 * a photo settling next to its text. A page where every block fades up is
 * noise, and a heading that has to wait for an animation is a delay.
 */
export function initReveal(root = document) {
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (reduce.matches || !('IntersectionObserver' in window)) return;

	const targets = [...root.querySelectorAll('[data-reveal]')];
	if (!targets.length) return;

	for (const element of targets) {
		const siblings = [...element.parentElement.children].filter((child) => child.hasAttribute('data-reveal'));
		const position = siblings.indexOf(element);
		if (position > 0) element.style.setProperty('--reveal-delay', `${Math.min(position, 6) * 80}ms`);
	}

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				entry.target.classList.add('is-in');
				observer.unobserve(entry.target);
			}
		},
		{ rootMargin: '0px 0px -12% 0px' },
	);

	// Already on screen at load: shown at once, no entrance for the first view.
	const fold = window.innerHeight;
	for (const element of targets) {
		if (element.getBoundingClientRect().top < fold) element.classList.add('is-in');
		else observer.observe(element);
	}
	document.documentElement.classList.add('has-reveal');
}
