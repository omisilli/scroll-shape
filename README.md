# scroll-shape

Shapes that move with the scroll: section edges that curve as they come
into view and flatten as the page goes on, and SVG paths that morph from
one shape to another. Driven by your own GSAP ScrollTrigger, with or
without Lenis; the shape is CSS, so each screen size can set its own.

> **In development.** 0.1.0 holds the package's place on npm — there is
> nothing to call yet. The first working release will be 1.0.0.

What it will do:

- **An edge that follows the scroll** — a footer whose top is curved as it
  comes into view and flattens as the page reaches its end.
- **An edge that bends as a panel opens** — a full-screen menu whose edge
  sweeps down curved and settles straight.
- **A shape that morphs** — an SVG divider between sections, or a picture's
  outline, going from one shape to another with the scroll.

```sh
npm install gsap
npm install @plusguard/gsap-connector
npm install @plusguard/scroll-shape
```

GSAP is not in this package: it takes the GSAP your site already has, so
the page has one copy. On a page with Lenis, connect the two with
[gsap-connector](https://github.com/omisilli/gsap-connector).

MIT License.
