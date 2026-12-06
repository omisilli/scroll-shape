# scroll-shape

Edges that bend: a section whose top comes into view curved like an arch
and flattens as you scroll on, a footer whose top comes in flat and bends
as the page ends, a full-screen menu whose edge sweeps down curved and
lands straight. Driven by your own GSAP — on your own ScrollTrigger, with
or without Lenis — and drawn three ways, chosen in CSS, so each screen
size can have its own.

> **In development.** 0.2.0 has the edges. Next: shapes that morph with
> the scroll — an SVG divider, a picture's outline (0.3.0), then edges
> that lean with the scroll's speed (0.4.0). The first stable release
> will be 1.0.0.

```sh
npm install gsap
npm install @plusguard/scroll-shape
npm install @plusguard/gsap-connector   # with Lenis
```

```ts
import { bendEdge, revealEdge, releaseScrollShape } from "@plusguard/scroll-shape";
import "@plusguard/scroll-shape/index.css";
```

GSAP is not in this package: you pass in the GSAP your site already has,
so the page has one copy. On a page with Lenis, connect the two with
[gsap-connector](https://github.com/omisilli/gsap-connector).

### Without a build step

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@0.2.0/index.css" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/ScrollTrigger.min.js"></script>
<script type="module">
    import { bendEdge } from "https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@0.2.0/dist/index.js";
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    // …
</script>
```

## A section whose top bends with the scroll — `bendEdge`

```ts
document.querySelectorAll(".curved").forEach((section) => {
    gsap.timeline({
        scrollTrigger: { trigger: section, start: "top bottom", end: "top 20%", scrub: true },
    }).add(bendEdge(section, { gsap, from: 1, to: 0 }));
});
```

```css
.curved {
    background: #5b3df5;
    --pg-scroll-shape-depth: clamp(4rem, 14vw, 12rem); /* the arch's height at most */
}
```

The arch rises **out of** the section, over the one before it: the
section keeps its place and its size, and nothing in it is cut off.
`bendEdge` returns a GSAP tween of the bend — 0 flat, 1 the full arch —
so it goes on your own timeline, beside your own tweens, with your own
ScrollTrigger.

| Option | |
| ------ | --- |
| `gsap` | Your GSAP. Required. |
| `from` | The bend to start from. Default `1`. Below 0 the edge sags into the section instead (not with `cap`). |
| `to` | The bend to end at. Default `0`. |
| `side` | `"top"` (default): the arch rises over the section before. `"bottom"`: it swells over the one after. |
| anything else | GSAP's own: `duration`, `ease` (default `"none"`), `onUpdate`, `onComplete`… |

### A footer, the other way round

poppr.be's footer: it comes in flat, bends a little as you scroll on, and
is most bent when the page ends.

```ts
const footer = document.querySelector("footer");
gsap.timeline({
    // Flat until its top is 20px in; most bent at the page's end.
    scrollTrigger: { trigger: footer, start: "top+=20 bottom", end: "bottom bottom", scrub: true },
}).add(bendEdge(footer, { gsap, from: 0, to: 1 }));
```

```css
footer {
    background: #ff7eb3;
    --pg-scroll-shape-depth: clamp(1rem, 3vw, 3rem);
    /* Footer and arch fill the screen together at the page's end. */
    min-height: calc(100svh - var(--pg-scroll-shape-depth));
}
```

## A panel that opens with a bending edge — `revealEdge`

```ts
const menu = document.querySelector(".menu");
const open = () => revealEdge(menu, { gsap, to: 1, duration: 1 });
const close = () => revealEdge(menu, { gsap, to: 0, duration: 0.5 });
```

The panel's edge comes down across it: flat as it starts, most bent
halfway, flat as it lands; closing, it goes back up. Each call goes from
wherever the panel is now — a close in the middle of an opening turns it
round. The bend's height is an eighth of the panel's.

| Option | |
| ------ | --- |
| `gsap` | Your GSAP. Required. |
| `to` | `1` open, `0` closed. Required. |
| `origin` | `"top"` (default): the edge comes down from the top. `"bottom"`: up from the bottom. |
| anything else | GSAP's own. Defaults: `duration: 1`, `ease: "power3.inOut"`, `overwrite: true`. |

Showing the panel, locking the page's scroll, moving the focus: yours. A
closed panel is fully clipped, but it still sits on the page — hide it
(`visibility: hidden`) in `onComplete` of the close.

poppr.be's timing: `duration: 1` in, `0.5` out, its ease
`cubic-bezier(0.4, 0, 0, 1)` — with GSAP's CustomEase,
`CustomEase.create("poppr", "M0,0 C0.4,0 0,1 1,1")` and `ease: "poppr"`.

## Three ways to draw it

`--pg-scroll-shape-way`, on the element or any ancestor, in your CSS — a
media query can pick another for another screen.

| | How | Over | Weight |
| --- | --- | --- | --- |
| `shape` (default) | CSS `clip-path: shape()`; the script writes one number. | anything — a picture, a gradient | light |
| `clip` | an SVG `<clipPath>`; the script writes its path every frame. | anything, in every browser | the heaviest |
| `cap` | nothing clipped: an arch of the element's colour, squashed and stretched by `transform` alone. | a plain colour only | the lightest |

`shape()` is in Safari 18.4, Chrome 135 and Firefox 148 on; in a browser
without it, `shape` is drawn as `clip`. `cap` takes its colour from
`--pg-scroll-shape-color`, else the element's background colour; for a
panel (`revealEdge`) it grows a fill of that colour behind the content
and makes the element's own background transparent while it runs — the
content is not clipped, so fade it in yourself if it should not show
early:

```css
.menu .inner { opacity: calc(var(--pg-scroll-shape-progress, 0) * 2 - 1); }
```

## CSS

| You set | |
| ------- | --- |
| `--pg-scroll-shape-way` | `shape` (default), `clip` or `cap`. |
| `--pg-scroll-shape-depth` | How far a bending edge goes out at most. Default `clamp(1rem, 4vw, 4rem)`. |
| `--pg-scroll-shape-color` | `cap`'s colour. Default: the element's background colour. |

| The script writes, on the element | |
| --------------------------------- | --- |
| `--pg-scroll-shape-bend` | `bendEdge`: the bend now, 0–1. |
| `--pg-scroll-shape-progress` | `revealEdge`: how far open, 0–1. Usable for your own fades. |
| `data-pg-scroll-shape` | The way drawing it: `shape`, `clip`, `cap`. |
| `data-pg-scroll-shape-side` | `bendEdge`: `top` or `bottom`. |
| `data-pg-scroll-shape-reveal` | `revealEdge`: `top` or `bottom`. |

## Good to know

- **The element must not hide its overflow** — the arch is drawn outside
  it. Clip an inner box instead.
- **Its `::before` (top) or `::after` (bottom) is taken**: the band the
  edge bends into, in the element's background (`background: inherit`).
  With `cap`, an SVG arch goes in as the element's first child.
- The element gets `position: relative` (a position of your own wins). It
  paints over the section before it by the page's order; a `z-index` on
  that section can cover the arch.
- On a new size — the window's, or the element's — it measures again, and
  reads `--pg-scroll-shape-way` again.
- **Reduced motion:** a bending edge rests as it ends; a panel opens and
  closes at once.
- **React:** call them inside `useGSAP`, and return
  `() => releaseScrollShape(element)` as the cleanup — what was added
  taken away, the element as it was. Call it too before changing the way
  on an element that has already been drawn.

## The example

[`examples/static`](examples/static/index.html) — open by double-clicking.
The three ways one under the other, a footer in poppr.be's manner, a menu
for each way; with and without Lenis (`?lenis=1`), one way alone
(`?way=a|b|c`), the footer's way (`?footer=a|b|c`). Below, pictures whose
shapes change with the scroll — what 0.3.0 will package.

The picture sections follow Codrops' [On-Scroll Path
Animations](https://github.com/codrops/OnScrollPathAnimations) (MIT).
Pictures: Unsplash.

MIT License.
