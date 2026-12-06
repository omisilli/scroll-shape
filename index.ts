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
 *     lands — and closes by going on the way it came: its other edge
 *     follows and it leaves at the far side (poppr.be's menu). Asked
 *     while it moves, it waits for the move to end. A full-screen menu.
 *
 *   - morphClip(picture, { gsap, viewBox, from, to }): a picture (or any
 *     element) clipped by a shape that turns into another — its sides
 *     curve, wave, fold. The shape is in the element's own box: no
 *     measuring, any size.
 *   - morphBand(section, { gsap, side, viewBox, from, to }): a band in the
 *     ground's colour at the element's top or bottom, its edge turning from
 *     one shape into another — the picture under it seems to bend.
 *   Ready shapes for both, after Codrops' On-Scroll Path Animations (MIT):
 *   shapes.side, .wave, .band, .blob (pictures); .arch, .dip, .ripple (bands).
 *   - leanWithSpeed(targets, { gsap, ScrollTrigger }): elements that lean
 *     with the scroll's speed — one way going down, the other coming back
 *     — and straighten as it slows.
 *   - bendWithSpeed(section, { gsap, ScrollTrigger, side }): an edge that
 *     bends with the speed, as if it lagged behind — flat at rest.
 *   Both: one ScrollTrigger, returned; kill() stops it.
 *
 * All return a GSAP tween: put it on your own timeline, with your own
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
 * A reload low down (bendEdge): the edge shows flat until the script has
 * run — with React or Next, until the page has hydrated. Mark the element
 * data-pg-scroll-shape-early="a-name" and put early.js in <head>: the edge
 * is drawn from the first frame as it was left, and bendEdge takes over.
 *
 * Reduced motion: a bending edge rests as it ends; a panel opens and
 * closes at once.
 *
 * A morph: from and to drawn with the same commands, only the numbers
 * differing (as Codrops draws them) — each number goes from one to the
 * other. Else the shape jumps half way, and the console says why. A band's
 * path is drawn for the top; at the bottom it is mirrored.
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
    /* 1 open, 0 closed. Asked while it moves, it waits for that move to
       end (of calls made meanwhile, the last counts). */
    to: number;
    /* Where it opens from: its edge comes down from the top, or up from
       the bottom. Default "top". */
    origin?: "top" | "bottom";
};

/* A shape that turns into another: two paths drawn in one viewBox, with
   the same commands. */
export type Shape = { viewBox: string; from: string; to: string };

export type MorphClipOptions<T> = Vars & Shape & { gsap: GsapLike<T> };

export type MorphBandOptions<T> = Vars &
    Shape & {
        gsap: GsapLike<T>;
        /* Where the band sits: the element's top or its bottom. The path
           is drawn for the top; at the bottom, mirrored. Default "top". */
        side?: "top" | "bottom";
    };

/* --- Speed --- */

export type ScrollTriggerLike<S> = { create(vars: Vars): S };

export type SpeedOptions<T, S> = {
    gsap: GsapLike<T>;
    /* Your ScrollTrigger: it measures the speed. */
    ScrollTrigger: ScrollTriggerLike<S>;
    /* The speed, in pixels a second, at which it leans (or bends) the
       most. Default 3000. */
    speed?: number;
    /* Seconds to straighten as the scroll slows. Default 0.8. */
    settle?: number;
};

export type BendWithSpeedOptions<T, S> = SpeedOptions<T, S> & {
    /* The edge that bends. Default "top". */
    side?: "top" | "bottom";
};

type Way = "shape" | "clip" | "cap";

/* What revealEdge needs of a GSAP tween. */
type Playable = { play(): unknown; kill(): unknown; isActive(): boolean };
type Kind = { type: "bend"; side: "top" | "bottom" } | { type: "reveal"; origin: "top" | "bottom" };

type Live = {
    el: HTMLElement;
    kind: Kind;
    way: Way;
    /* What the tweens move: the bend, or how far open. */
    target: { value: number };
    /* bendEdge on a reload: the bend early.js drew, drawn until the first
       value is written. */
    early: number | null;
    /* revealEdge: closing by going on — the panel held at the far side,
       its other edge moving. */
    leaving: boolean;
    /* revealEdge: the move playing, where it goes, and the one waiting
       for it to end. */
    moving: Playable | null;
    movingTo: number;
    waiting: { move: Playable; begin: () => void } | null;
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
const LEAVING = "data-pg-scroll-shape-leaving";
const CAP = "data-pg-scroll-shape-cap";
const FILL = "data-pg-scroll-shape-fill";
const BEND = "--pg-scroll-shape-bend";
const PROGRESS = "--pg-scroll-shape-progress";
const HEIGHT = "--pg-scroll-shape-height";
const MORPH = "data-pg-scroll-shape-morph";
const BAND = "data-pg-scroll-shape-band";
const GROUND = "--pg-scroll-shape-ground";
const LEAN = "--pg-scroll-shape-lean";
const LEANS = "data-pg-scroll-shape-lean";
const EARLY = "data-pg-scroll-shape-early";
/* What early.js reads on a reload: per address, each marked edge's side
   and bend as the page was left. */
const EARLY_STORE = "pg-scroll-shape-early";
const EARLY_STYLE = "pg-scroll-shape-early";
const SVG = "http://www.w3.org/2000/svg";

const lives = new WeakMap<HTMLElement, Live>();
/* bendEdge's edges marked for early.js: noted as the page is left. */
const earlies = new Set<HTMLElement>();
let noting = false;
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
    stopLean(element);
    bendSpeeds.get(element)?.kill();
    bendSpeeds.delete(element);
    morphs.get(element)?.forEach((morph) => dropMorph(morph));
    releaseEdge(element);
}

/* An edge (bendEdge, revealEdge) let go of. */
function releaseEdge(element: HTMLElement): void {
    const live = lives.get(element);
    if (!live) return;
    live.observer.disconnect();
    earlies.delete(element);
    takeDown(live);
    element.removeAttribute(SIDE);
    element.removeAttribute(REVEAL);
    element.removeAttribute(LEAVING);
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

/* A clipPath of its own, with one path, in a hidden SVG shared by all. */
function newClip(units: "userSpaceOnUse" | "objectBoundingBox"): [SVGClipPathElement, SVGPathElement] {
    if (!defs) {
        defs = document.createElementNS(SVG, "svg");
        defs.setAttribute("width", "0");
        defs.setAttribute("height", "0");
        defs.setAttribute("aria-hidden", "true");
        defs.style.position = "absolute";
    }
    if (!defs.isConnected) document.body.append(defs);
    const clip = document.createElementNS(SVG, "clipPath");
    clip.id = `pg-scroll-shape-${++clipCount}`;
    clip.setAttribute("clipPathUnits", units);
    const path = document.createElementNS(SVG, "path");
    clip.append(path);
    defs.append(clip);
    return [clip, path];
}

/* The side a revealing panel is held at: where it opens from — the far
   side while it leaves. */
function anchorOf(live: Live): "top" | "bottom" {
    if (live.kind.type !== "reveal") return "top";
    const { origin } = live.kind;
    return live.leaving ? (origin === "top" ? "bottom" : "top") : origin;
}

/* cap's arch for a panel: on the moving edge, swelling away from the
   panel — down under a panel held at the top, up over one at the bottom. */
const ARCH_UNDER = "M0 0 Q50 200 100 0 Z";
const ARCH_OVER = "M0 100 Q50 -100 100 100 Z";

/* Leaving, or not: CSS and cap's arch told. */
function setLeaving(live: Live, leaving: boolean): void {
    if (live.leaving === leaving) return;
    live.leaving = leaving;
    if (leaving) live.el.setAttribute(LEAVING, "");
    else live.el.removeAttribute(LEAVING);
    if (live.way === "cap") {
        live.parts[1]?.querySelector("path")?.setAttribute("d", anchorOf(live) === "top" ? ARCH_UNDER : ARCH_OVER);
    }
}

/* The way's parts, in. */
function setUp(live: Live): void {
    const { el, kind, way } = live;
    el.setAttribute(WAY, way);
    if (way === "clip") {
        const [clip, path] = newClip("userSpaceOnUse");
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
            live.parts = [fill, arch(anchorOf(live) === "top" ? ARCH_UNDER : ARCH_OVER)];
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
    const v = live.early ?? live.target.value;
    // Written in every way — clip too: yours to move other things by.
    el.style.setProperty(kind.type === "bend" ? BEND : PROGRESS, String(v));
    if (way !== "clip") return;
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
        // The edge at v of the height, bent by half the height × min(v, 1 − v),
        // swelling away from the panel.
        const p = Math.min(1, Math.max(0, v));
        const k = 0.5 * h * Math.min(p, 1 - p);
        if (anchorOf(live) === "top") {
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
    if (known) releaseEdge(el);
    // An edge clips the element: a morphClip on it gives way.
    const clipped = morphs.get(el)?.get("clip");
    if (clipped) dropMorph(clipped);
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
                live.early = null;
                // Let go of: a tween still running draws nothing on it.
                if (lives.get(el) === live) draw(live);
            },
        },
        early: null,
        leaving: false,
        moving: null,
        movingTo: 0,
        waiting: null,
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
    if (element.hasAttribute(EARLY)) takeEarly(live, side);
    return tween(gsap, live, to, { ease: "none", ...vars });
}

/* --- early.js ---
   An edge marked data-pg-scroll-shape-early: noted as the page is left;
   on a reload, held where early.js drew it until the first value is
   written — the tween still starts from its own `from`. */
function takeEarly(live: Live, side: "top" | "bottom"): void {
    const el = live.el;
    earlies.add(el);
    if (!noting) {
        noting = true;
        addEventListener("pagehide", noteEarlies);
    }
    if (!document.documentElement.hasAttribute(EARLY)) return;
    const raw = getComputedStyle(el).getPropertyValue(`--pg-scroll-shape-early-${side}`).trim();
    // Its rule taken out: let go of later, the element is not drawn as it
    // was left.
    dropEarlyRule(el.getAttribute(EARLY) || "");
    if (!raw) return;
    const bend = Number(raw);
    if (!Number.isFinite(bend)) return;
    live.early = bend;
    draw(live);
}

function dropEarlyRule(name: string): void {
    const sheet = (document.getElementById(EARLY_STYLE) as HTMLStyleElement | null)?.sheet;
    if (!sheet) return;
    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
        const rule = sheet.cssRules[i];
        if (rule instanceof CSSStyleRule && rule.selectorText.includes(`"${name}"`)) sheet.deleteRule(i);
    }
}

/* Leaving the page (a reload too): each marked edge's side and bend, as
   drawn, for early.js. */
function noteEarlies(): void {
    const note: { [name: string]: { side: string; bend: number } } = {};
    earlies.forEach((el) => {
        const live = lives.get(el);
        const name = el.getAttribute(EARLY) || "";
        if (!live || live.kind.type !== "bend" || !/^[\w-]+$/.test(name)) return;
        const bend = live.early ?? live.target.value;
        note[name] = { side: live.kind.side, bend: Number(bend.toFixed(4)) };
    });
    try {
        const notes = JSON.parse(sessionStorage.getItem(EARLY_STORE) || "{}");
        const key = location.pathname + location.search;
        delete notes[key];
        if (Object.keys(note).length) notes[key] = note;
        // The newest 20 addresses are enough for Back and reloads.
        const keys = Object.keys(notes);
        keys.slice(0, Math.max(0, keys.length - 20)).forEach((k) => delete notes[k]);
        sessionStorage.setItem(EARLY_STORE, JSON.stringify(notes));
    } catch {
        // Storage full or blocked: the edge comes a moment later, as before.
    }
}

export function revealEdge<T>(element: HTMLElement, options: RevealEdgeOptions<T>): T {
    const { gsap, to, origin = "top", ...vars } = options;
    const live = liveOf(element, { type: "reveal", origin }, 0);
    const { onComplete } = vars;
    // Asked again for where it is already going: the move on its way.
    if (live.moving?.isActive() && live.movingTo === to) {
        live.waiting?.move.kill();
        live.waiting = null;
        return live.moving as unknown as T;
    }
    // Made paused: played now — or, a move on its way, when that one ends.
    const made = gsap.to(live.target, {
        duration: 1,
        ease: "power3.inOut",
        ...vars,
        ...(reduced() ? { duration: 0 } : {}),
        value: to,
        paused: true,
        overwrite: false,
        onComplete(this: unknown, ...args: unknown[]) {
            if (live.moving === move) live.moving = null;
            if (typeof onComplete === "function") onComplete.apply(this, args);
            const next = live.waiting;
            live.waiting = null;
            if (next && lives.get(element) === live) next.begin();
        },
    });
    const move = made as unknown as Playable;
    // Fully open and closing: it goes on, and leaves at the far side.
    // Fully closed and opening: it comes in from its own side. Each move
    // starts from one of the two, so the shape never jumps.
    const begin = () => {
        const now = live.target.value;
        if (now >= 1 && to < 1) setLeaving(live, true);
        else if (now <= 0 && to > 0) setLeaving(live, false);
        live.moving = move;
        live.movingTo = to;
        move.play();
    };
    live.waiting?.move.kill();
    live.waiting = null;
    // A move on its way: this one waits for it to end, as poppr.be's menu
    // does — and of those asked meanwhile, the last.
    if (live.moving?.isActive()) live.waiting = { move, begin };
    else begin();
    return made;
}

/* --- Morphs: a path turning into another --- */

type Place = "clip" | "top" | "bottom";

type Morph = {
    el: HTMLElement;
    place: Place;
    /* The clipPath (morphClip) or the band's svg (morphBand). */
    node: Element;
    /* What the tween moves: 0 the first shape, 1 the second. */
    target: { value: number };
    /* morphClip: the element's own inline clip-path, put back on release. */
    inline: string;
};

const morphs = new WeakMap<HTMLElement, Map<Place, Morph>>();

/* A path's commands and numbers, in order. */
const TOKEN = /[a-zA-Z]|-?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?/g;
const isCommand = (token: string) => /^[a-zA-Z]$/.test(token);

/* The path between two: each number from its value in one to its value in
   the other. Drawn with other commands, it cannot be — it jumps half way. */
function between(from: string, to: string): (v: number) => string {
    const a = from.match(TOKEN) ?? [];
    const b = to.match(TOKEN) ?? [];
    const same = a.length === b.length && a.every((t, i) => (isCommand(t) ? t === b[i] : !isCommand(b[i])));
    if (!same) {
        console.warn(
            "scroll-shape: `from` and `to` are not drawn with the same commands, so one cannot turn into the other — the shape jumps half way instead.",
            { from, to },
        );
        return (v) => (v < 0.5 ? from : to);
    }
    const start = a.map(Number);
    const end = b.map(Number);
    return (v) =>
        a.map((t, i) => (isCommand(t) ? t : String(Math.round((start[i] + (end[i] - start[i]) * v) * 1000) / 1000))).join(" ");
}

/* The ground a band is drawn in: the colour behind the element — the first
   ancestor with a background colour of its own. */
function groundOf(el: HTMLElement): string {
    for (let at = el.parentElement; at; at = at.parentElement) {
        const colour = getComputedStyle(at).backgroundColor;
        if (colour && colour !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(colour)) return colour;
    }
    return "Canvas";
}

function dropMorph(morph: Morph): void {
    const { el, place } = morph;
    morph.node.remove();
    if (place === "clip") el.style.clipPath = morph.inline;
    const all = morphs.get(el);
    all?.delete(place);
    if (!all?.size) {
        morphs.delete(el);
        el.removeAttribute(MORPH);
    }
}

function morphOf(el: HTMLElement, place: Place, shape: Shape): Morph {
    const known = morphs.get(el)?.get(place);
    if (known) dropMorph(known);
    // A morphClip clips the element: an edge on it gives way.
    if (place === "clip") releaseEdge(el);
    const [x = 0, y = 0, w = 1, h = 1] = shape.viewBox.trim().split(/[\s,]+/).map(Number);
    const path = document.createElementNS(SVG, "path");
    let node: Element;
    if (place === "clip") {
        // In the element's own 0–1 box: the path scaled down from its viewBox.
        const [clip, clipPath] = newClip("objectBoundingBox");
        clip.replaceChild(path, clipPath);
        path.setAttribute("transform", `scale(${1 / w} ${1 / h}) translate(${-x} ${-y})`);
        node = clip;
    } else {
        const svg = document.createElementNS(SVG, "svg");
        svg.setAttribute(BAND, place);
        svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("aria-hidden", "true");
        svg.style.setProperty(GROUND, groundOf(el));
        // Drawn for the top: at the bottom, turned upside down in its box.
        if (place === "bottom") path.setAttribute("transform", `matrix(1 0 0 -1 0 ${2 * y + h})`);
        svg.append(path);
        node = svg;
    }
    const shapeAt = between(shape.from, shape.to);
    let value = 0;
    const morph: Morph = {
        el,
        place,
        node,
        target: {
            get value() {
                return value;
            },
            set value(next: number) {
                value = next;
                // Let go of: a tween still running draws nothing.
                if (morphs.get(el)?.get(place) === morph) path.setAttribute("d", shapeAt(next));
            },
        },
        inline: el.style.clipPath,
    };
    if (!morphs.has(el)) morphs.set(el, new Map());
    morphs.get(el)!.set(place, morph);
    el.setAttribute(MORPH, "");
    if (place === "clip") el.style.clipPath = `url(#${node.id})`;
    else el.append(node);
    return morph;
}

/* The tween: 0 → 1, the first shape to the second, drawn by the setter.
   Reduced motion: the second shape, still. */
function morphTween<T>(gsap: GsapLike<T>, morph: Morph, vars: Vars): T {
    const start = reduced() ? 1 : 0;
    morph.target.value = start;
    return gsap.to(morph.target, { ease: "none", ...vars, value: 1 });
}

export function morphClip<T>(element: HTMLElement, options: MorphClipOptions<T>): T {
    const { gsap, viewBox, from, to, ...vars } = options;
    return morphTween(gsap, morphOf(element, "clip", { viewBox, from, to }), vars);
}

export function morphBand<T>(element: HTMLElement, options: MorphBandOptions<T>): T {
    const { gsap, viewBox, from, to, side = "top", ...vars } = options;
    return morphTween(gsap, morphOf(element, side, { viewBox, from, to }), vars);
}

/* --- Ready shapes ---
   After Codrops' "On-Scroll Path Animations" (Manoela Ilic, MIT):
   github.com/codrops/OnScrollPathAnimations. */
export const shapes: {
    /* Pictures (morphClip). */
    side: Shape;
    wave: Shape;
    band: Shape;
    blob: Shape;
    /* Bands (morphBand). Drawn for the top. */
    arch: Shape;
    dip: Shape;
    ripple: Shape;
} = {
    // Straight sides that curve in, unevenly, as it goes. Tall: 2 by 3.
    side: {
        viewBox: "0 0 500 750",
        from: "M 0 0 L 500 0 C 500 599.6 500 677.1 500 750 L 0 750 C 0 205 0 105 0 0 Z",
        to: "M 0 0 L 500 0 C 331 608 485 551 500 750 L 0 750 C 120 281 7 296 0 0 Z",
    },
    // Both sides waving, the wave turning over. Tall: 2 by 3.
    wave: {
        viewBox: "0 0 500 751",
        from: "M 50 0 L 500 1 C 397.3 110.7 380.7 235.5 450 375.5 C 519.3 515.5 519.3 640.7 450 751 L 0 751 C 100.7 624.7 120.7 499.5 60 375.5 C -0.7 251.5 -4 126.3 50 0 Z",
        to: "M 0 0 L 450 1 C 508 97 508 221.8 450 375.5 C 392 529.2 408.7 654.3 500 751 L 50 751 C -6.7 600.3 -3.3 475.2 60 375.5 C 123.3 275.8 103.3 150.7 0 0 Z",
    },
    // A band arched up that sags down — so each fits into the one above.
    // Wide: 1000 by 715.
    band: {
        viewBox: "0 0 1000 715",
        from: "M 0 169 C 174 56.3 343.7 0 509 0 C 674.3 0 838 46.3 1000 169 L 1000 525 C 831.3 383 664.6 312 500 312 C 335.4 312 168.7 383 0 525 L 0 169 Z",
        to: "M 0 169 C 186.7 325 362.7 403 528 403 C 693.3 403 850.7 315 1000 169 L 1000 525 C 843.9 651.7 683.6 715 519 715 C 354.4 715 181.4 651.7 0 525 L 0 169 Z",
    },
    // A round blob that stretches and turns. Square.
    blob: {
        viewBox: "0 0 600 600",
        from: "M494.246 145.646c25 39 10.2 103.8-1.2 157.2-11.4 53.4-19.5 95.3-44.5 129.3-25 34-66.9 60.1-120.6 71.7-53.6 11.7-118.9 9-163.7-25-44.8-34-69.2-99.3-71.9-167.3-2.7-68 16.2-138.7 61-177.7 44.9-39 115.6-46.3 183.4-43.4 67.7 3 132.5 16.2 157.5 55.2",
        to: "M422.248 192.542c44.2 49.2 94.8 86.9 111.3 141.1 16.5 54.2-1.1 124.9-45.3 161.8-44.2 36.8-114.9 39.7-167.9 22.1-53.1-17.7-88.4-56-137.1-92.9-48.6-36.8-110.6-72.1-121.2-118.1-10.6-46 30.1-102.5 78.8-151.7 48.7-49.2 105.2-90.9 152.4-81.5 47.1 9.4 84.8 70 129 119.2",
    },
    // The edge rises like an arch: the ground comes down at the corners.
    arch: {
        viewBox: "0 0 100 10",
        from: "M 0 0 L 100 0 L 100 0 C 75 0 25 0 0 0 Z",
        to: "M 0 0 L 100 0 L 100 10 C 75 -3 25 -3 0 10 Z",
    },
    // The edge dips: the ground hangs down in the middle.
    dip: {
        viewBox: "0 0 100 10",
        from: "M 0 0 C 40 0 60 0 100 0 L 0 0 Z",
        to: "M 0 0 C 40 10 60 10 100 0 L 0 0 Z",
    },
    // Two dips side by side.
    ripple: {
        viewBox: "0 0 100 10",
        from: "M 0 0 C 23 0 35 0 50 0 C 65 0 74 0 100 0 L 0 0 Z",
        to: "M 0 0 C 17 21.6 35.2 1.2 50 1.4 C 65.2 1.5 83 21.6 100 0 L 0 0 Z",
    },
};

/* --- Speed: the scroll's, measured by ScrollTrigger --- */

type Killable = { kill(): unknown };

/* One ScrollTrigger over the whole page. Its speed, made -1 to 1 (going up
   to going down, at `speed` and over): faster than now, taken at once;
   then settling back to 0 — so it never trembles. */
function watchSpeed<T, S>(
    gsap: GsapLike<T>,
    ScrollTrigger: ScrollTriggerLike<S>,
    speed: number,
    settle: number,
    draw: (v: number) => void,
): S {
    const still = reduced();
    let value = 0;
    const state = {
        get value() {
            return value;
        },
        set value(next: number) {
            value = next;
            draw(next);
        },
    };
    return ScrollTrigger.create({
        onUpdate(self: { getVelocity(): number }) {
            if (still) return;
            const v = Math.max(-1, Math.min(1, self.getVelocity() / speed));
            if (Math.abs(v) <= Math.abs(value)) return;
            state.value = v;
            gsap.to(state, { value: 0, duration: settle, ease: "power3", overwrite: true });
        },
    });
}

type Lean = { els: Set<HTMLElement>; trigger: Killable };
const leans = new WeakMap<HTMLElement, Lean>();
const bendSpeeds = new WeakMap<HTMLElement, Killable>();

function stopLean(el: HTMLElement): void {
    const lean = leans.get(el);
    if (!lean) return;
    lean.els.delete(el);
    leans.delete(el);
    el.removeAttribute(LEANS);
    el.style.removeProperty(LEAN);
    if (!lean.els.size) lean.trigger.kill();
}

function elementsOf(targets: string | Element | ArrayLike<Element>): HTMLElement[] {
    if (typeof targets === "string") return Array.from(document.querySelectorAll<HTMLElement>(targets));
    if (targets instanceof Element) return [targets as HTMLElement];
    return Array.from(targets) as HTMLElement[];
}

export function leanWithSpeed<T, S>(targets: string | Element | ArrayLike<Element>, options: SpeedOptions<T, S>): S {
    const { gsap, ScrollTrigger, speed = 3000, settle = 0.8 } = options;
    const els = elementsOf(targets);
    // Leaning already: this call's lean, not the one before.
    els.forEach(stopLean);
    const lean = { els: new Set(els) } as Lean;
    els.forEach((el) => {
        el.setAttribute(LEANS, "");
        leans.set(el, lean);
    });
    const trigger = watchSpeed(gsap, ScrollTrigger, speed, settle, (v) => {
        const at = String(Math.round(v * 1000) / 1000);
        lean.els.forEach((el) => el.style.setProperty(LEAN, at));
    });
    lean.trigger = trigger as unknown as Killable;
    return trigger;
}

export function bendWithSpeed<T, S>(element: HTMLElement, options: BendWithSpeedOptions<T, S>): S {
    const { gsap, ScrollTrigger, speed = 3000, settle = 0.8, side = "top" } = options;
    bendSpeeds.get(element)?.kill();
    const live = liveOf(element, { type: "bend", side }, 0);
    live.target.value = 0;
    // As if it lagged behind: going down, a top edge's middle stays back —
    // it sags in; a bottom edge's swells out. Coming back, the other way.
    const sign = side === "top" ? -1 : 1;
    const trigger = watchSpeed(gsap, ScrollTrigger, speed, settle, (v) => {
        if (lives.get(element) === live) live.target.value = sign * v;
    });
    bendSpeeds.set(element, trigger as unknown as Killable);
    return trigger;
}
