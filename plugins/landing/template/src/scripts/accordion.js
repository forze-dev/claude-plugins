/**
 * Accordions (`<details data-accordion>`, e.g. the FAQ) open and close with a
 * short slide instead of jumping: the answer's height and opacity animate over
 * --duration (240 ms by default). The answer is the element right after
 * <summary>.
 *
 * Native <details> is the base: without JS, or under reduced motion, it simply
 * opens and closes. The open state, keyboard use and find-in-page stay native;
 * this only adds the motion. Height is the one exception to "transform and
 * opacity only" (rules.md §10): an accordion that pushes the content below it
 * has to change its height.
 */
export function initAccordions(root = document) {
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (!('animate' in Element.prototype)) return;

	for (const details of root.querySelectorAll('details[data-accordion]')) {
		const summary = details.querySelector(':scope > summary');
		const body = summary?.nextElementSibling;
		if (!summary || !body) continue;

		let animation = null;

		summary.addEventListener('click', (event) => {
			if (reduce.matches) return;
			event.preventDefault();

			const opening = !details.open || details.dataset.closing === 'true';
			const style = getComputedStyle(details);
			const duration = toMs(style.getPropertyValue('--duration')) || 240;
			const easing = style.getPropertyValue('--ease').trim() || 'ease-out';

			// From wherever a running animation is, not from the start. A closed
			// answer starts at 0: its measured size is stale while it is hidden.
			const from = details.open ? body.getBoundingClientRect().height : 0;
			animation?.cancel();

			if (opening) {
				delete details.dataset.closing;
				details.open = true;
			} else {
				details.dataset.closing = 'true';
			}

			body.style.overflow = 'hidden';
			const to = opening ? body.scrollHeight : 0;
			animation = body.animate(
				[
					{ height: `${from}px`, opacity: opening ? 0 : 1 },
					{ height: `${to}px`, opacity: opening ? 1 : 0 },
				],
				{ duration, easing },
			);

			animation.onfinish = () => {
				if (!opening) {
					details.open = false;
					delete details.dataset.closing;
				}
				body.style.overflow = '';
				animation = null;
			};
		});
	}
}

/** A CSS time in ms: the build minifies `240ms` to `.24s`. */
function toMs(value) {
	const number = parseFloat(value);
	if (Number.isNaN(number)) return 0;
	return /\ds\s*$/.test(value.trim()) && !/ms\s*$/.test(value.trim()) ? number * 1000 : number;
}
