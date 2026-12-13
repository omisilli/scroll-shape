# scroll-shape

Shapes that move with the scroll. Edges that bend: a section whose top
comes into view curved like an arch and flattens as you scroll on, a
footer whose top comes in flat and bends as the page ends, a full-screen
menu whose edge sweeps down curved and lands straight. Shapes that turn
into others: a picture whose sides curve and wave, a band at a picture's
edge that makes it seem to bend. Things that move with the scroll's
speed: cards that lean as the page goes by fast, an edge that lags
behind. Driven by your own GSAP — on your own ScrollTrigger, with or
without Lenis.

```sh
npm install gsap
npm install @plusguard/scroll-shape
npm install @plusguard/gsap-connector   # with Lenis
```

```ts
import {
    bendEdge,
    revealEdge,
    morphClip,
    morphBand,
    shapes,
    leanWithSpeed,
    bendWithSpeed,
    releaseScrollShape,
} from "@plusguard/scroll-shape";
import "@plusguard/scroll-shape/index.css";
```

GSAP is not in this package: you pass in the GSAP your site already has,
so the page has one copy. On a page with Lenis, connect the two with
[gsap-connector](https://github.com/omisilli/gsap-connector).

### Without a build step

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@1.0.2/index.css" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/ScrollTrigger.min.js"></script>
<script type="module">
    import { bendEdge } from "https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@1.0.2/dist/index.js";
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

Its words can follow the bend in CSS — a little higher while it is flat,
in place at the end. By the variable, not a tween of their own, they stay
with the edge on a reload too (`early.js`, below):

```css
footer .inner {
    /* At most 0.6 of the room above them: nothing is cut off. */
    translate: 0 calc(-0.6 * 6rem * (1 - var(--pg-scroll-shape-bend, 0)));
}
```

### On a reload — `early.js`

The browser puts a reloaded page back where it was at once, but the edge
is drawn once the script has run — with React or Next, once the page has
hydrated. Until then a footer that was bent at the page's end shows flat,
and then bends.

Give the element a name with `data-pg-scroll-shape-early` (letters,
digits, `-` and `_`; each name once on a page) and put `early.js` in
`<head>`:

```html
<head>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@1.0.2/index.css" />
    <script src="https://cdn.jsdelivr.net/npm/@plusguard/scroll-shape@1.0.2/early.js"></script>
</head>
…
<footer data-pg-scroll-shape-early="footer">…</footer>
```

As the page is left, `bendEdge` notes each named edge's side and bend in
`sessionStorage`. On a reload or Back/Forward — where the browser restores
the scroll — `early.js`, a small classic script, reads that before
anything is drawn: it marks `<html>` with `data-pg-scroll-shape-early` and
writes each edge's bend in a `<style id="pg-scroll-shape-early">` of its
own in `<head>`. `index.css` draws the edge from the first frame, with
`shape()` whatever the way (in a browser without `shape()`, it stays flat
until the script). Then `bendEdge` takes the element, holds the edge there
until its tween writes the first value, and takes the rule out. The tween
still runs from its own `from`. A fresh visit draws as before.

Only `bendEdge` notes edges; `bendWithSpeed` rests flat, and a panel
(`revealEdge`) is closed on a reload anyway.

In React or Next, `early.js` goes in the root layout's `<head>` — inline,
so the page waits for no extra file. It marks `<html>` only, never the
element, so only `<html>` needs `suppressHydrationWarning`; React leaves
the `<style>` it adds to `<head>` alone. In Next, a server component can
read the file's text:

```tsx
import { readFileSync } from "node:fs";
import path from "node:path";

// From the app's folder, where next runs.
const early = readFileSync(path.join(process.cwd(), "node_modules/@plusguard/scroll-shape/early.js"), "utf8");

// in the root layout:
<html suppressHydrationWarning>
    <head>
        <script dangerouslySetInnerHTML={{ __html: early }} />
    </head>
```

## A panel that opens with a bending edge — `revealEdge`

```ts
const menu = document.querySelector(".menu");
const open = () => revealEdge(menu, { gsap, to: 1, duration: 1 });
const close = () => revealEdge(menu, { gsap, to: 0, duration: 0.5 });
```

The panel's edge comes down across it: flat as it starts, most bent
halfway, flat as it lands, swelling away from the panel. Closing, it goes
**on** the way it came, as poppr.be's menu does: its top edge follows
down and it leaves at the bottom. A call while it moves waits for the
move to end, as poppr.be's menu does: a close asked while it opens lets
it open fully, then sends it on its way — and of the calls made
meanwhile, the last one counts; asked for where it is already going, it
returns the move on its way. So the shape never jumps. The bend's height
is an eighth of the panel's.

| Option | |
| ------ | --- |
| `gsap` | Your GSAP. Required. |
| `to` | `1` open, `0` closed. Required. |
| `origin` | `"top"` (default): the edge comes down from the top. `"bottom"`: up from the bottom. |
| anything else | GSAP's own. Defaults: `duration: 1`, `ease: "power3.inOut"`. `onStart` runs when the move really starts — after the one before it, if it waited. |

Showing the panel, locking the page's scroll, moving the focus: yours. A
closed panel is fully clipped, but it still sits on the page — hide it
(`visibility: hidden`) in `onComplete` of the close, unless it was asked
open again meanwhile (the example keeps that in one `wanted` flag).

poppr.be's timing: `duration: 1` in, `0.5` out, its ease
`cubic-bezier(0.4, 0, 0, 1)` — with GSAP's CustomEase,
`CustomEase.create("poppr", "M0,0 C0.4,0 0,1 1,1")` and `ease: "poppr"`.
Closing, its words fade out over 0.3 s, `ease: "none"` — a tween of your
own beside the close.

## A shape that turns into another — `morphClip`, `morphBand`

The way Codrops' "How to Animate SVG Shapes on Scroll" does it: a shape to
start from and one to end at, turning into each other while the element
crosses the screen.

```ts
const crossing = (el) =>
    gsap.timeline({ scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });

// The picture itself clipped by the shape: its sides wave.
crossing(picture).add(morphClip(picture, { gsap, ...shapes.wave }));

// A band in the ground's colour at a wide picture's top and bottom.
crossing(section)
    .add(morphBand(section, { gsap, side: "top", ...shapes.dip }), 0)
    .add(morphBand(section, { gsap, side: "bottom", ...shapes.arch }), 0);
```

**`morphClip`** clips the element (a picture's box, a video, a card) by
the shape, in the element's own box: drawn for one size, it fits any —
nothing is measured, nothing drawn again on a resize. Each element gets a
`clipPath` of its own, so one shape serves many pictures.

**`morphBand`** lays a band across the element's top or bottom, over its
content, in the colour of the ground — the picture under it seems to
bend. Its height: `--pg-scroll-shape-depth`. Its colour:
`--pg-scroll-shape-color`, else the colour behind the element (the first
ancestor with a background colour). Content that should stay above the
band: `position: relative; z-index: 2`.

| Option | |
| ------ | --- |
| `gsap` | Your GSAP. Required. |
| `viewBox` | The box the paths are drawn in, as in SVG: `"0 0 500 750"`. Required. |
| `from` | The path to start from. Required. |
| `to` | The path to end at. Required. |
| `side` | `morphBand`: `"top"` (default) or `"bottom"`. |
| anything else | GSAP's own; `ease` defaults to `"none"`. |

Both return a GSAP tween from `from` (0) to `to` (1).

### Your own shapes

Two paths in one `viewBox`, drawn with **the same commands** — only the
numbers differ; each number goes from its value in one to its value in
the other (no MorphSVG needed). Drawn otherwise, the shape jumps half way
and the console says why. Draw the two in a vector tool from one path,
moving points, not adding them.

A band's path is drawn **for the top**: the ground at y = 0, the edge
hanging down into the box. At the bottom the package turns it upside
down.

```ts
morphBand(section, {
    gsap,
    side: "top",
    viewBox: "0 0 100 10",
    from: "M 0 0 C 37 0 70 0 100 0 L 0 0 Z",
    to: "M 0 0 C 35 21 70 0 100 0 L 0 0 Z",
});
```

### Ready shapes

`shapes` — each `{ viewBox, from, to }`, spread into the options. After
Codrops' [On-Scroll Path
Animations](https://github.com/codrops/OnScrollPathAnimations) (MIT).

| For `morphClip` | | Box |
| --- | --- | --- |
| `shapes.side` | straight sides that curve in, unevenly | 2 : 3 |
| `shapes.wave` | both sides waving, the wave turning over | 2 : 3 |
| `shapes.band` | a band arched up that sags down — stacked, each fits into the one above | 1000 : 715 |
| `shapes.blob` | a round blob that stretches and turns | 1 : 1 |

| For `morphBand` | |
| --- | --- |
| `shapes.arch` | the edge rises like an arch: the ground comes in at the corners |
| `shapes.dip` | the edge dips: the ground hangs down in the middle |
| `shapes.ripple` | two dips side by side |

A clip shape fits best on an element of its box's proportions
(`aspect-ratio`); on another, it stretches.

## Moving with the scroll's speed — `leanWithSpeed`, `bendWithSpeed`

Not where the page is, but how fast it goes: the way GSAP's "skew on
scroll" does it. ScrollTrigger measures the speed; faster than now, it
is taken at once, then it settles back to nothing — so it never
trembles. With Lenis (through gsap-connector), the speed is Lenis's,
already smooth.

```ts
// Cards that lean as the page goes by fast, and straighten as it slows.
leanWithSpeed(".card", { gsap, ScrollTrigger });

// An edge that lags behind: flat at rest.
bendWithSpeed(section, { gsap, ScrollTrigger, side: "top" });
```

**`leanWithSpeed`** leans the elements — going down, their right side
rises; coming back, the other way. The script writes one number,
`--pg-scroll-shape-lean` (-1 going up fast, 1 going down fast); CSS
leans them with `skewY`, up to `--pg-scroll-shape-lean-max` (default
`8deg` — a media query can make it less on a phone). The element's
`transform` is taken: lean a wrapper of its own. Its
`transform-origin` is yours.

**`bendWithSpeed`** bends an edge as if it lagged behind: going down
fast, a top edge's middle stays back and sags in (a bottom edge's swells
out); coming back up, the other way round. The same edge as `bendEdge`
— the same three ways, `--pg-scroll-shape-depth` and all; with `cap` it
only arches out. Not with `bendEdge` on the same edge.

| Option | |
| ------ | --- |
| `gsap` | Your GSAP. Required. |
| `ScrollTrigger` | Your ScrollTrigger: it measures the speed. Required. |
| `speed` | The speed, in pixels a second, at which it leans (bends) the most. Default `3000`. |
| `settle` | Seconds to straighten as the scroll slows. Default `0.8`. |
| `side` | `bendWithSpeed`: `"top"` (default) or `"bottom"`. |

Both return the ScrollTrigger they made: `.kill()` stops it.
`releaseScrollShape(element)` does too, for that element.

## Three ways to draw an edge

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
| `--pg-scroll-shape-depth` | How far a bending edge goes out at most; a band's height. Default `clamp(1rem, 4vw, 4rem)`. |
| `--pg-scroll-shape-lean-max` | How far `leanWithSpeed` leans at most. Default `8deg`. |
| `--pg-scroll-shape-color` | `cap`'s colour (default: the element's background colour); a band's (default: the colour behind the element). |
| `data-pg-scroll-shape-early` | In your markup: the edge's name, for `early.js`. |

| `early.js` writes, on a reload | |
| ------------------------------ | --- |
| `data-pg-scroll-shape-early` | On `<html>`: it found edges to draw. |
| `--pg-scroll-shape-early-top`, `-bottom` | On a named edge, from its own `<style>`: the bend it was left at. |

| The script writes, on the element | |
| --------------------------------- | --- |
| `--pg-scroll-shape-bend` | `bendEdge`, `bendWithSpeed`: the bend now (0 flat, 1 the full arch, below 0 sagging in) — in every way, `clip` too. Move your own things by it in CSS, and on a reload `early.js` sets it from the first frame as well. |
| `--pg-scroll-shape-lean` | `leanWithSpeed`: -1 to 1, going up fast to going down fast. |
| `data-pg-scroll-shape-lean` | `leanWithSpeed` is on it. |
| `--pg-scroll-shape-progress` | `revealEdge`: how far open, 0–1. Usable for your own fades. |
| `data-pg-scroll-shape` | The way drawing it: `shape`, `clip`, `cap`. |
| `data-pg-scroll-shape-side` | `bendEdge`: `top` or `bottom`. |
| `data-pg-scroll-shape-reveal` | `revealEdge`: `top` or `bottom` — where it opens from. |
| `data-pg-scroll-shape-leaving` | `revealEdge`: on while a panel closes by going on — held at the far side. |
| `data-pg-scroll-shape-morph` | `morphClip` or `morphBand` is on it. |
| `data-pg-scroll-shape-band` | On a band's `<svg>`: `top` or `bottom`. |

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
- An element takes one clip: `morphClip` and an edge (`bendEdge`,
  `revealEdge`) on the same element — the later one wins. A band and an
  edge can share one.
- **Reduced motion:** a bending edge rests as it ends, a morph as its
  second shape; a panel opens and closes at once; nothing leans or bends
  with the speed.
- **React:** call them inside `useGSAP`, and return
  `() => releaseScrollShape(element)` as the cleanup — what was added
  taken away, the element as it was. Call it too before changing the way
  on an element that has already been drawn.

## The example

[`examples/static`](examples/static/index.html) — open by double-clicking.
The three ways one under the other, a footer in poppr.be's manner, a menu
for each way; with and without Lenis (`?lenis=1`), one way alone
(`?way=a|b|c`), the footer's way (`?footer=a|b|c`). Below, pictures whose
shapes change with the scroll: every ready shape, and bands of the
page's own. Then cards that lean with the speed, and an edge that lags
behind.

[`examples/react/Example.tsx`](examples/react/Example.tsx) — the same
page, as components for Next (App Router): a bending section, the footer,
a picture that morphs, a picture with bands, leaning cards, an edge that
lags, and the menu — each calling the package inside `useGSAP`, with
`releaseScrollShape` as its cleanup — with the same switches in the
address and the same status panel.

The picture sections follow Codrops' [On-Scroll Path
Animations](https://github.com/codrops/OnScrollPathAnimations) (MIT).
Pictures: Unsplash.

MIT License.
