# Example concept: the first screen as a stage

**An orientation, not a template.** This describes one way a strong first
screen can work, so you know what "a composition, not a column of text
beside a photo" means in practice. Don't build it as written. Your research
and the approved `system.md` decide the first screen; this concept is worth
using only if your references point the same way, and then it's adapted to
this business — never copied. The copy test (`rules.md` §2) applies to it
like to any reference.

## The idea

The screen is a **stage with three layers**, and the eye travels between
them:

```
layer 3  text and small things — in front     (h1, lead, action, proof)
layer 2  ONE object — the hero of the stage    (a cut-out photo of the thing)
layer 1  the ground — atmosphere, not content  (a field, light, a texture)
```

1. **The ground** sets the mood and carries no information: a deep field
   with a soft glow behind where the object will stand, a fine repeated
   texture or rhythm (stripes, grain, paper), or a photo so calm it works as
   a field. It fills the screen edge to edge.
2. **One object** stands on it — a real photo of the thing the business is
   about, cut out (WebP/PNG with transparency), large: about 80–95 % of the
   screen's height, **anchored to the bottom edge** as if it stood on the
   floor of the stage, often slightly turned or tilted so it has life.
   Centred or just off centre. For a ceramics studio that could be a cup in
   two hands; for a café a plate seen from above; for a tailor a jacket on
   a form; for a service with nothing to hold — a person at work, cut out.
3. **The text is set around and over the object**, not beside it:
   - **the h1 sits low and crosses in front of the object** — the strongest
     move of the concept. Set in three scales on one baseline system: a
     small lead-in word, a huge middle phrase (the promise, ~7–8 vw), and a
     smaller tail aligned to the opposite side. Big and small, left and
     right, make the line itself a composition;
   - **the top corners hold the small things**: the lead (one or two lines)
     and the main action in the top left; short proof tags or labels in the
     top right;
   - **the bottom edge holds proof**: a few small plates (prices, numbers,
     terms) that **overlap each other** slightly — a deliberate stack, with
     a frosted/translucent surface if the system allows it, solid otherwise;
   - the centre stays free for the object. Nothing else competes with it.

The text stays readable because the object is never behind the small text,
only behind the huge h1 — and the h1 is large enough to read over anything.

## The layout skeleton

A grid with an **empty flexible row** in the middle pushes the headline and
the proof to the bottom, while the object is placed absolutely on the stage:

```css
.stage {
	position: relative;
	display: flex;
	flex-direction: column;
	min-height: 100svh;
	overflow: hidden;
}
.stage__inner {
	position: relative;
	flex: 1;
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	grid-template-rows: auto auto 1fr auto auto; /* the 1fr row is the empty stage */
	grid-template-areas:
		"lead  tags"
		"cta   tags"
		".     ."
		"title title"
		"proof proof";
	padding-block: calc(var(--header-height) + 6vh) 8vh;
}
.stage__inner > :not(.stage__object) { position: relative; z-index: 1; } /* text in front */
.stage__object {
	position: absolute;
	bottom: 0;
	left: 50%;
	height: 90%;            /* scales with the screen's height */
	aspect-ratio: <w> / <h>; /* of the cut-out */
	max-width: 52vw;
	translate: -50% 0;
	pointer-events: none;
}
.stage__object img { width: 100%; height: 100%; object-fit: contain; object-position: bottom; }
```

## The entrance

The screen **assembles itself once** when the page opens — the ground, then
the object, then the text, the headline last and strongest. CSS only (it
runs before any script), and then everything is still.

| Order | What | Starts | How |
| --- | --- | --- | --- |
| 1 | ground | 0 s | fades in, ~1.4 s |
| 2 | object | 0.1 s | rises from ~90 px below, from 92 % scale and a few degrees of turn, ~1.4 s |
| 3 | lead, action | 0.3 s, 0.42 s | rise ~32 px out of a light blur into focus, ~1.1 s |
| 4 | tags | from 0.5 s, every 80 ms | the same rise |
| 5 | h1: lead-in, promise, tail | 0.55 s, 0.68 s, 0.85 s | the promise rises further (~60 px) and from a stronger blur |
| 6 | proof plates | from 0.95 s, every 100 ms | rise, no blur (a blurred translucent surface looks broken) |
| 7 | (optional) | after ~1.7 s | one soft light sweep across the promise word — once |

```css
@keyframes stage-rise {
	from { opacity: 0; translate: 0 var(--rise, 32px); filter: blur(var(--blur, 8px)); }
	to { opacity: 1; translate: none; filter: none; }
}
@keyframes stage-object-in {
	from { opacity: 0; translate: -50% 90px; scale: 0.92; rotate: -4deg; }
}
.stage__object { animation: stage-object-in 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both; }
.stage__lead, .stage__cta, .stage__tag, .stage__title > *, .stage__plate {
	animation: stage-rise 1.1s cubic-bezier(0.22, 1, 0.36, 1) var(--d, 0s) both;
}
/* …a --d per element, as in the table */
@media (prefers-reduced-motion: reduce) {
	.stage * { animation: none !important; }
}
```

Why it feels expensive: one easing for everything (fast start, long soft
landing — `cubic-bezier(0.22, 1, 0.36, 1)`), small staggers, motion that
**comes into focus** rather than just fading, the biggest element moving the
most, and nothing moving after the entrance. Only `opacity`, `translate`,
`scale`, `rotate` and `filter` — never layout properties. Use the separate
`translate`/`scale`/`rotate` properties so they don't fight a `transform`
that positions the element.

## On the phone

Not the desktop shrunk — the order changes to read top-down, and the action
stays on the first screen:

```
h1 (lead-in / promise / tail, still big: ~10 vw for the promise)
lead (1–2 lines)
the object — its row takes whatever height is left, but no less than ~170 px
   tags sit ON the object, scattered at fixed positions of its frame
[ action — full width, bottom of the first screen ]
proof plates (may fall just below the fold)
```

The object's row is a flexible grid row (`minmax(<min>, <natural>)`), so on a
short phone the object shrinks and the action is still within reach of the
thumb.

## When this concept fits, and when it doesn't

Fits: the business has **one thing to show** that photographs well on its
own — a product, a dish, an instrument, a piece of work — and a cut-out
photo of it exists or can be found (stock with a clean background, the
client's own shot). Doesn't fit: the value is a place or an atmosphere
(then a full-bleed photo carries it better), or there is no strong object
(then a type-led first screen does). It's one concept among many; the
research decides.
