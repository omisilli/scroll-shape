/*
 * scroll-shape — edges that bend.
 *
 *   - bendEdge(section, { gsap, from, to }): a section's edge that bends
 *     like an arch with the scroll — a section whose top comes in curved
 *     and flattens as it rises, or a footer whose top comes in flat and
 *     bends as the page ends. The arch rises out of the section, over the
 *     one before; the section keeps its place and its size, and nothing in
 *     it is cut off.
 *   - revealEdge(panel, { gsap, to }): a panel that opens with its edge
 *     moving across it — flat as it starts, most bent halfway, flat as it
 *     lands. A full-screen menu.
 *
 * Both return a GSAP tween: put it on your own timeline, with your own
 * ScrollTrigger — or play it as it is. GSAP is yours: pass it in, no second
 * copy. With Lenis, connect the two with gsap-connector.
 *
 * Three ways to draw the edge, chosen in CSS with --pg-scroll-shape-way —
 * so each screen size can have its own:
 *   - shape (default): CSS clip-path: shape(); the script only writes a
 *     number. Over anything — a picture, a gradient. Where the browser has
 *     no shape() (before Safari 18.4, Chrome 135, Firefox 148), clip.
 *   - clip: an SVG clipPath whose path the script writes each frame. Over
 *     anything, in every browser; the heaviest.
 *   - cap: nothing clipped — an arch of the section's colour, squashed and
 *     stretched by transform alone. The lightest; a plain colour only
 *     (--pg-scroll-shape-color, or the section's background colour).
 *
 * How far an edge bends at most: --pg-scroll-shape-depth (bendEdge).
 * States on the element: data-pg-scroll-shape (the way drawing it),
 * data-pg-scroll-shape-side (bendEdge: top or bottom),
 * data-pg-scroll-shape-reveal (revealEdge: where it opens from).
 *
 * Reduced motion: a bending edge rests as it ends; a panel opens and
 * closes at once.
 *
 * React: call them inside useGSAP and return releaseScrollShape(element)
 * as the cleanup — what was added taken away, the element as it was.
 */

type Vars = { [key: string]: unknown };

export type GsapLike<T> = { to(target: object, vars: Vars): T };

export type BendEdgeOptions<T> = Vars & {
    gsap: GsapLike<T>;
    /* The bend to start from: 0 flat, 1 the full arch; below 0 the edge
       sags into the section instead (not with cap). Default 1. */
    from?: number;
    /* The bend to end at. Default 0. */
    to?: number;
    /* The edge that bends: the section's top (the arch rises over the
       section before) or its bottom (it swells over the one after).
       Default "top". */
    side?: "top" | "bottom";
};

export type RevealEdgeOptions<T> = Vars & {
    gsap: GsapLike<T>;
    /* 1 open, 0 closed — from wherever the panel is now. */
    to: number;
    /* Where it opens from: its edge comes down from the top, or up from
       the bottom. Default "top". */
    origin?: "top" | "bottom";
};

type Way = "shape" | "clip" | "cap";
type Kind = { type: "bend"; side: "top" | "bottom" } | { type: "reveal"; origin: "top" | "bottom" };

type Live = {
    el: HTMLElement;
    kind: Kind;
    way: Way;
    /* What the tweens move: the bend, or how far open. */
    target: { value: number };
    width: number;
    height: number;
    depth: number;
    /* clip: the clipPath and its path. */
    clip: SVGClipPathElement | null;
    path: SVGPathElement | null;
    /* cap: the arch, and (revealEdge) the panel's fill. */
    parts: Element[];
    /* The element's own inline values, put back on release. */
    inline: { clipPath: string; background: string };
    observer: ResizeObserver;
};

const WAY = "data-pg-scroll-shape";
const SIDE = "data-pg-scroll-shape-side";
const REVEAL = "data-pg-scroll-shape-reveal";
const CAP = "data-pg-scroll-shape-cap";
const FILL = "data-pg-scroll-shape-fill";
const BEND = "--pg-scroll-shape-bend";
const PROGRESS = "--pg-scroll-shape-progress";
const HEIGHT = "--pg-scroll-shape-height";
const SVG = "http://www.w3.org/2000/svg";

const lives = new WeakMap<HTMLElement, Live>();
let defs: SVGSVGElement | null = null;
let clipCount = 0;
let shapeSupport: boolean | null = null;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function shapeWorks(): boolean {
    if (shapeSupport === null) {
        shapeSupport = typeof CSS !== "undefined" && CSS.supports("clip-path", "shape(from 0 0, line to 10px 10px)");
    }
    return shapeSupport;
}

/* The way CSS asks for — shape where the browser cannot. */
function wayOf(el: HTMLElement): Way {
    const asked = getComputedStyle(el).getPropertyValue("--pg-scroll-shape-way").trim();
    if (asked === "clip" || asked === "cap") return asked;
    return shapeWorks() ? "shape" : "clip";
}

/* The colour cap draws in: --pg-scroll-shape-color, else the element's own. */
function colourOf(el: HTMLElement): string {
    const style = getComputedStyle(el);
    return style.getPropertyValue("--pg-scroll-shape-color").trim() || style.backgroundColor;
}

/* Let go of an element: what was added taken away, the element as it was. */
export function releaseScrollShape(element: HTMLElement): void {
    const live = lives.get(element);
    if (!live) return;
    live.observer.disconnect();
    takeDown(live);
    element.removeAttribute(SIDE);
    element.removeAttribute(REVEAL);
    element.style.removeProperty(BEND);
    element.style.removeProperty(PROGRESS);
    element.style.removeProperty(HEIGHT);
    lives.delete(element);
}

/* The way's own parts, out — the element as it was, but for its kind. */
function takeDown(live: Live): void {
    const { el } = live;
    live.clip?.remove();
    live.clip = live.path = null;
    live.parts.forEach((part) => part.remove());
    live.parts = [];
    el.style.clipPath = live.inline.clipPath;
    el.style.background = live.inline.background;
    el.removeAttribute(WAY);
}

/* The way's parts, in. */
function setUp(live: Live): void {
    const { el, kind, way } = live;
    el.setAttribute(WAY, way);
    if (way === "clip") {
        if (!defs) {
            defs = document.createElementNS(SVG, "svg");
            defs.setAttribute("width", "0");
            defs.setAttribute("height", "0");
            defs.setAttribute("aria-hidden", "true");
            defs.style.position = "absolute";
            document.body.append(defs);
        }
        if (!defs.isConnected) document.body.append(defs);
        const clip = document.createElementNS(SVG, "clipPath");
        clip.id = `pg-scroll-shape-${++clipCount}`;
        clip.setAttribute("clipPathUnits", "userSpaceOnUse");
        const path = document.createElementNS(SVG, "path");
        clip.append(path);
        defs.append(clip);
        live.clip = clip;
        live.path = path;
        el.style.clipPath = `url(#${clip.id})`;
    }
    if (way === "cap") {
        const colour = colourOf(el);
        // The arch: a quadratic curve in a 0–100 box, stretched to the band.
        const arch = (d: string) => {
            const svg = document.createElementNS(SVG, "svg");
            svg.setAttribute(CAP, "");
            svg.setAttribute("viewBox", "0 0 100 100");
            svg.setAttribute("preserveAspectRatio", "none");
            svg.setAttribute("aria-hidden", "true");
            const path = document.createElementNS(SVG, "path");
            path.setAttribute("d", d);
            svg.append(path);
            svg.style.fill = colour;
            return svg;
        };
        if (kind.type === "bend") {
            live.parts = [arch(kind.side === "top" ? "M0 100 Q50 -100 100 100 Z" : "M0 0 Q50 200 100 0 Z")];
        } else {
            // The panel's colour moves to a fill that grows across it; the
            // arch rides the fill's edge. The panel itself goes clear.
            const fill = document.createElement("div");
            fill.setAttribute(FILL, "");
            fill.setAttribute("aria-hidden", "true");
            fill.style.background = colour;
            const top = kind.origin === "top";
            live.parts = [fill, arch(top ? "M0 0 Q50 200 100 0 Z" : "M0 100 Q50 -100 100 100 Z")];
            el.style.background = "transparent";
        }
        el.prepend(...live.parts);
    }
}

function measure(live: Live): void {
    const { el, kind } = live;
    live.width = el.offsetWidth;
    live.height = el.offsetHeight;
    if (kind.type === "bend") {
        // The band's height: the pseudo-element CSS sizes by the depth.
        const band = getComputedStyle(el, kind.side === "top" ? "::before" : "::after");
        live.depth = parseFloat(band.height) || 0;
    } else {
        el.style.setProperty(HEIGHT, `${live.height}px`);
    }
}

function draw(live: Live): void {
    const { el, kind, way } = live;
    const v = live.target.value;
    if (way !== "clip") {
        el.style.setProperty(kind.type === "bend" ? BEND : PROGRESS, String(v));
        return;
    }
    const w = live.width;
    const h = live.height;
    let d: string;
    if (kind.type === "bend") {
        // The control point twice the arch's height out, so the arch's top
        // is the arch's height out.
        const out = 2 * live.depth * v;
        d =
            kind.side === "top"
                ? `M0,0 Q${w / 2},${-out} ${w},0 L${w},${h} L0,${h} Z`
                : `M0,0 L${w},0 L${w},${h} Q${w / 2},${h + out} 0,${h} Z`;
    } else {
        // The edge at v of the height, bent by half the height × min(v, 1 − v).
        const p = Math.min(1, Math.max(0, v));
        const k = 0.5 * h * Math.min(p, 1 - p);
        if (kind.origin === "top") {
            const y = h * p;
            d = `M0,0 L${w},0 L${w},${y} Q${w / 2},${y + k} 0,${y} Z`;
        } else {
            const y = h * (1 - p);
            d = `M0,${h} L${w},${h} L${w},${y} Q${w / 2},${y - k} 0,${y} Z`;
        }
    }
    live.path?.setAttribute("d", d);
}

function sameKind(a: Kind, b: Kind): boolean {
    if (a.type === "bend" && b.type === "bend") return a.side === b.side;
    if (a.type === "reveal" && b.type === "reveal") return a.origin === b.origin;
    return false;
}

/* The element's live state — made once, or again for another kind. */
function liveOf(el: HTMLElement, kind: Kind, start: number): Live {
    const known = lives.get(el);
    if (known && sameKind(known.kind, kind)) return known;
    if (known) releaseScrollShape(el);
    if (kind.type === "bend") el.setAttribute(SIDE, kind.side);
    else el.setAttribute(REVEAL, kind.origin);
    // The value draws itself whenever it is written: by a tween's render,
    // its first lazy one and the ones ScrollTrigger makes without events
    // (a page opened low down) too — not only when onUpdate runs.
    let value = start;
    const live: Live = {
        el,
        kind,
        way: wayOf(el),
        target: {
            get value() {
                return value;
            },
            set value(next: number) {
                value = next;
                // Let go of: a tween still running draws nothing on it.
                if (lives.get(el) === live) draw(live);
            },
        },
        width: 0,
        height: 0,
        depth: 0,
        clip: null,
        path: null,
        parts: [],
        inline: { clipPath: el.style.clipPath, background: el.style.background },
        // On a new size: measured again — and the way read again, for CSS
        // may ask for another at this size.
        observer: new ResizeObserver(() => {
            const way = wayOf(el);
            if (way !== live.way) {
                takeDown(live);
                live.way = way;
                setUp(live);
            }
            measure(live);
            draw(live);
        }),
    };
    lives.set(el, live);
    setUp(live);
    measure(live);
    draw(live);
    live.observer.observe(el);
    return live;
}

/* The tween: the target's value to `to` — drawn by its setter as it goes;
   the caller's vars (onUpdate and all) as they are. */
function tween<T>(gsap: GsapLike<T>, live: Live, to: number, vars: Vars): T {
    return gsap.to(live.target, { ...vars, value: to });
}

export function bendEdge<T>(element: HTMLElement, options: BendEdgeOptions<T>): T {
    const { gsap, from = 1, to = 0, side = "top", ...vars } = options;
    // Reduced motion: as it ends, from the start.
    const start = reduced() ? to : from;
    const live = liveOf(element, { type: "bend", side }, start);
    live.target.value = start;
    return tween(gsap, live, to, { ease: "none", ...vars });
}

export function revealEdge<T>(element: HTMLElement, options: RevealEdgeOptions<T>): T {
    const { gsap, to, origin = "top", ...vars } = options;
    const live = liveOf(element, { type: "reveal", origin }, 0);
    // From wherever it is now; a tween already on it gives way.
    return tween(gsap, live, to, {
        duration: 1,
        ease: "power3.inOut",
        overwrite: true,
        ...vars,
        ...(reduced() ? { duration: 0 } : {}),
    });
}
