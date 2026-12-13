"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { useGSAP } from "@gsap/react";
import { ReactLenis, useLenis } from "lenis/react";
import "lenis/dist/lenis.css";
import { connectGsap } from "@plusguard/gsap-connector";
import {
    bendEdge,
    bendWithSpeed,
    leanWithSpeed,
    morphBand,
    morphClip,
    releaseScrollShape,
    revealEdge,
    shapes,
    type Shape,
} from "@plusguard/scroll-shape";
import "@plusguard/scroll-shape/index.css";

/*
 * Next (App Router). GSAP is the site's own — npm install gsap @gsap/react —
 * registered once. With Lenis, mount gsap-connector's GsapConnector once in
 * the root layout (see its example): ScrollTrigger then moves with Lenis.
 *
 * On a reload low down, early.js draws the named edges as they were left
 * from the first frame — inline in the root layout's <head>:
 *
 *   import { readFileSync } from "node:fs";
 *   import path from "node:path";
 *   const early = readFileSync(path.join(process.cwd(), "node_modules/@plusguard/scroll-shape/early.js"), "utf8");
 *
 *   <html suppressHydrationWarning>
 *       <head>
 *           <script dangerouslySetInnerHTML={{ __html: early }} />
 *       </head>
 *
 * Every component below: the package called inside useGSAP, and
 * releaseScrollShape as the cleanup — what was added taken away, the
 * element as it was. Where a prop can change (the way, Lenis coming or
 * going), revertOnUpdate: true — without it useGSAP keeps the old
 * ScrollTrigger and its cleanup waits for the unmount.
 */
gsap.registerPlugin(ScrollTrigger, CustomEase, useGSAP);

/* poppr.be's timing for the menu: cubic-bezier(0.4, 0, 0, 1). */
CustomEase.create("poppr", "M0,0 C0.4,0 0,1 1,1");

/* The way an edge is drawn: an SVG clipPath (A), CSS shape() (B, the
   default), or an arch of the same colour, squashed (C). */
export type Way = "clip" | "shape" | "cap";

/* Settings are CSS variables: a style prop here, a class or a media query
   in a stylesheet just the same. */
type Vars = CSSProperties & Record<`--pg-scroll-shape${string}`, string | number>;

/* One smoothing: the site's Lenis glides already, so the edge follows it
   as it is; the browser's own scroll is smoothed by scrub: 0.5. useLenis
   is undefined on a page without Lenis. */
function useScrub(asked?: true | number) {
    const lenis = useLenis();
    return asked ?? (lenis ? true : 0.5);
}

/* The tween an edge is drawn by: its target holds the value, as drawn.
   Only the example's status panel reads it. */
export type BendTween = gsap.core.Tween;

/*
 * A section whose top bends like an arch as it comes into view, and
 * flattens as it goes up: bent the most as its top comes in at the
 * screen's bottom, flat when its top is a fifth from the screen's top.
 *
 * The arch rises out of the section's top, over the one before; the
 * section keeps its place and its size. It must not hide its overflow —
 * clip an inner box instead. A new way: the cleanup lets the old one go,
 * and the package reads --pg-scroll-shape-way again.
 *
 * early: the edge's name for early.js — each name once on a page.
 */
export function BendingSection({
    way = "shape",
    early,
    scrub: asked,
    onBend,
    children,
    style,
    ...rest
}: {
    way?: Way;
    early?: string;
    scrub?: true | number;
    onBend?: (tween: BendTween) => void;
    children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
    const section = useRef<HTMLElement>(null);
    const scrub = useScrub(asked);

    useGSAP(
        () => {
            const el = section.current;
            if (!el) return;
            const bend = bendEdge(el, { gsap, from: 1, to: 0 }) as BendTween;
            gsap.timeline({ scrollTrigger: { trigger: el, start: "top bottom", end: "top 20%", scrub } }).add(bend, 0);
            onBend?.(bend);
            return () => releaseScrollShape(el);
        },
        { dependencies: [way, scrub], revertOnUpdate: true },
    );

    return (
        <section {...rest} ref={section} data-pg-scroll-shape-early={early} style={{ ...style, "--pg-scroll-shape-way": way } as Vars}>
            {children}
        </section>
    );
}

/*
 * The page's footer, the way poppr.be does it: the other way round — its
 * edge comes in flat and bends as you scroll on, most at the very end of
 * the page. A shallow band, so the arch reaches only a little into the
 * page before it, never into the footer.
 *
 * Its words can rise a little slower than the page, moved by the bend
 * itself — so on a reload early.js puts them where they were too:
 *
 *   .footer { --pg-scroll-shape-depth: clamp(1rem, 3vw, 3rem); }
 *   .footer-body { overflow: hidden; }
 *   .footer-inner {
 *       --room: 6rem;
 *       padding-top: var(--room);
 *       translate: 0 calc(-0.6 * var(--room) * (1 - var(--pg-scroll-shape-bend, 0)));
 *   }
 */
export function BendingFooter({
    way = "shape",
    className = "footer",
    scrub: asked,
    onBend,
    children,
    style,
    ...rest
}: {
    way?: Way;
    className?: string;
    scrub?: true | number;
    onBend?: (tween: BendTween) => void;
    children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
    const footer = useRef<HTMLElement>(null);
    const scrub = useScrub(asked);

    useGSAP(
        () => {
            const el = footer.current;
            if (!el) return;
            // Flat until its top is 20px in, bent the most when the page ends.
            const bend = bendEdge(el, { gsap, from: 0, to: 1 }) as BendTween;
            gsap.timeline({ scrollTrigger: { trigger: el, start: "top+=20 bottom", end: "bottom bottom", scrub } }).add(bend, 0);
            onBend?.(bend);
            return () => releaseScrollShape(el);
        },
        { dependencies: [way, scrub], revertOnUpdate: true },
    );

    return (
        <footer
            {...rest}
            ref={footer}
            className={className}
            data-pg-scroll-shape-early="footer"
            style={{ ...style, "--pg-scroll-shape-way": way } as Vars}
        >
            <div className="footer-body">
                <div className="footer-inner">{children}</div>
            </div>
        </footer>
    );
}

/* A shape turning into another while the element crosses the screen. */
function crossing(el: Element, scrub: true | number) {
    return gsap.timeline({ scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub } });
}

/*
 * A picture clipped by a shape that changes as it crosses the screen — its
 * sides curve, wave, turn: morphClip. Over anything. The shape is in the
 * picture's own 0–1 box, so it follows its size.
 *
 * shape: one of the package's ready ones (side, wave, band, blob), or
 * your own: two paths in one viewBox, with the same commands.
 */
export function MorphPicture({
    shape,
    src,
    alt = "",
    className,
    scrub: asked,
}: {
    shape: "side" | "wave" | "band" | "blob" | Shape;
    src: string;
    alt?: string;
    className?: string;
    scrub?: true | number;
}) {
    const box = useRef<HTMLDivElement>(null);
    const scrub = useScrub(asked);

    useGSAP(
        () => {
            const el = box.current;
            if (!el) return;
            crossing(el, scrub).add(morphClip(el, { gsap, ...(typeof shape === "string" ? shapes[shape] : shape) }));
            return () => releaseScrollShape(el);
        },
        { dependencies: [shape, scrub], revertOnUpdate: true },
    );

    return (
        <div ref={box} className={`pg-imageGroup ${className ?? ""}`}>
            <img src={src} alt={alt} loading="lazy" />
        </div>
    );
}

/*
 * A wide picture with a band at its top and its bottom, in the ground's
 * colour, changing shape as it crosses the screen: the picture seems to
 * bend — morphBand. A plain ground only. The paths are drawn for the top;
 * at the bottom, mirrored. Ready ones: arch, dip, ripple.
 */
export function BandedPicture({
    top,
    bottom,
    src,
    alt = "",
    scrub: asked,
    children,
}: {
    top: "arch" | "dip" | "ripple" | Shape;
    bottom: "arch" | "dip" | "ripple" | Shape;
    src: string;
    alt?: string;
    scrub?: true | number;
    children?: ReactNode;
}) {
    const section = useRef<HTMLElement>(null);
    const scrub = useScrub(asked);

    useGSAP(
        () => {
            const el = section.current;
            if (!el) return;
            const shape = (s: typeof top) => (typeof s === "string" ? shapes[s] : s);
            crossing(el, scrub)
                .add(morphBand(el, { gsap, side: "top", ...shape(top) }), 0)
                .add(morphBand(el, { gsap, side: "bottom", ...shape(bottom) }), 0);
            return () => releaseScrollShape(el);
        },
        { dependencies: [top, bottom, scrub], revertOnUpdate: true },
    );

    return (
        <section ref={section} className="bleed">
            <div className="pg-imageGroup">
                <img src={src} alt={alt} loading="lazy" />
            </div>
            {children}
        </section>
    );
}

/* Bands of one's own: two paths in one viewBox, with the same commands. */
export const ownBands: { top: Shape; bottom: Shape } = {
    top: {
        viewBox: "0 0 100 10",
        from: "M 0 0 C 37 0 70 0 100 0 L 0 0 Z",
        to: "M 0 0 C 35 21 70 0 100 0 L 0 0 Z",
    },
    bottom: {
        viewBox: "0 0 100 10",
        from: "M 0 10 C 18 9 61 1 100 10 L 100 0 H 0 Z",
        to: "M 0 10 C 29 4 78 -7 100 10 L 100 0 H 0 Z",
    },
};

/*
 * Cards that lean as the page goes by fast — one way going down, the
 * other coming back — and straighten as it slows: leanWithSpeed. The
 * script writes one number, --pg-scroll-shape-lean; CSS leans them, up to
 * --pg-scroll-shape-lean-max. One ScrollTrigger for all of them.
 */
export function LeaningCards({ cards }: { cards: { src: string; label: string }[] }) {
    const row = useRef<HTMLDivElement>(null);

    useGSAP(
        () => {
            const els = Array.from(row.current?.querySelectorAll<HTMLElement>(".lean") ?? []);
            leanWithSpeed(els, { gsap, ScrollTrigger });
            return () => els.forEach(releaseScrollShape);
        },
        { scope: row },
    );

    return (
        <div ref={row} className="lean-row">
            {cards.map((c) => (
                <div key={c.label} className="lean">
                    <div className="pg-imageGroup">
                        <img src={c.src} alt="" loading="lazy" />
                    </div>
                    <p>{c.label}</p>
                </div>
            ))}
        </div>
    );
}

/*
 * An edge that lags behind: flat at rest; going down fast its middle stays
 * back and sags in, coming back up it arches out — then settles. Only the
 * speed moves it: bendWithSpeed. Drawn the same three ways.
 */
export function SpeedEdge({ way = "shape", id, children }: { way?: Way; id?: string; children: ReactNode }) {
    const section = useRef<HTMLElement>(null);

    useGSAP(
        () => {
            const el = section.current;
            if (!el) return;
            bendWithSpeed(el, { gsap, ScrollTrigger });
            return () => releaseScrollShape(el);
        },
        { dependencies: [way], revertOnUpdate: true },
    );

    return (
        <section ref={section} id={id} className="edge-speed" style={{ "--pg-scroll-shape-way": way } as Vars}>
            {children}
        </section>
    );
}

/*
 * A full-screen menu whose lower edge comes down from the top: flat as it
 * starts, most bent halfway, flat as it lands — revealEdge, the same edge
 * on a clock (poppr.be's: 1 s in, 0.5 s out). Closing, it goes on down and
 * leaves at the bottom, the words fading out over 0.3 s.
 *
 * A move on its way: revealEdge waits for it to end — a close asked while
 * it opens still leaves at the bottom; of calls made meanwhile, the last
 * counts.
 *
 * Its showing, its lock and its focus are the page's own. The page behind
 * it never scrolls while it is open (and Lenis is stopped):
 *
 *   .menu { visibility: hidden; }
 *   .menu[data-open] { visibility: visible; }
 *   html[data-menu-open] { overflow: clip; }
 *
 * One button per way, as in the static example: another way lets the panel
 * go, so the package reads the new --pg-scroll-shape-way.
 */
const NOTES: Record<Way, string> = {
    clip: "A — clip: an SVG clipPath, its path written each frame.",
    shape: "B — shape: CSS shape(); the script writes only the progress.",
    cap: "C — cap: a fill grown by scaleY, an arch riding its edge; the words fade in, nothing clips them.",
};

export function RevealMenu({ links, onBend }: { links: { href: string; label: string }[]; onBend?: (tween: BendTween, way: Way) => void }) {
    const menu = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const close = useRef<HTMLButtonElement>(null);
    const wanted = useRef(false);
    const [way, setWay] = useState<Way | null>(null);
    // Read when it opens and closes — the Escape listener is set once.
    const current = useLenis();
    const lenis = useRef(current);
    lenis.current = current;

    const { contextSafe } = useGSAP(() => {
        const el = menu.current;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeMenu();
        addEventListener("keydown", onKey);
        return () => {
            removeEventListener("keydown", onKey);
            if (el) releaseScrollShape(el);
        };
    });

    const openMenu = contextSafe((next: Way) => {
        const el = menu.current;
        if (!el || wanted.current) return;
        wanted.current = true;
        if (el.style.getPropertyValue("--pg-scroll-shape-way") !== next) {
            releaseScrollShape(el);
            el.style.setProperty("--pg-scroll-shape-way", next);
            setWay(next);
        }
        el.setAttribute("data-open", "");
        el.setAttribute("aria-hidden", "false");
        document.documentElement.setAttribute("data-menu-open", "");
        lenis.current?.stop();
        const bend = revealEdge(el, {
            gsap,
            to: 1,
            duration: 1,
            ease: "poppr",
            // A close's fade, if one was on its way: the words back.
            onStart() {
                gsap.killTweensOf(inner.current);
                gsap.set(inner.current, { clearProps: "opacity" });
            },
        }) as BendTween;
        onBend?.(bend, next);
        close.current?.focus({ preventScroll: true });
    });

    const closeMenu = contextSafe(() => {
        const el = menu.current;
        if (!el || !wanted.current) return;
        wanted.current = false;
        const bend = revealEdge(el, {
            gsap,
            to: 0,
            duration: 0.5,
            ease: "poppr",
            onStart() {
                gsap.to(inner.current, { opacity: 0, duration: 0.3, ease: "none" });
            },
            onComplete() {
                gsap.set(inner.current, { clearProps: "opacity" });
                // Asked open again meanwhile: left open.
                if (wanted.current) return;
                el.removeAttribute("data-open");
                el.setAttribute("aria-hidden", "true");
                document.documentElement.removeAttribute("data-menu-open");
                lenis.current?.start();
            },
        }) as BendTween;
        onBend?.(bend, el.style.getPropertyValue("--pg-scroll-shape-way") as Way);
    });

    return (
        <>
            <div className="launch" role="group" aria-label="Open the menu">
                <button type="button" data-open-menu="a" onClick={() => openMenu("clip")}>
                    Menu · A
                </button>
                <button type="button" data-open-menu="b" onClick={() => openMenu("shape")}>
                    Menu · B
                </button>
                <button type="button" data-open-menu="c" onClick={() => openMenu("cap")}>
                    Menu · C
                </button>
            </div>

            {/* data-way only picks the menu's look in the example's CSS (C fades its words in). */}
            <div
                ref={menu}
                className="menu"
                id="menu"
                data-way={way ? { clip: "a", shape: "b", cap: "c" }[way] : undefined}
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                aria-hidden="true"
            >
                <div ref={inner} className="menu-inner">
                    {links.map((l) => (
                        <a
                            key={l.label}
                            href={l.href}
                            onClick={(e) => {
                                e.preventDefault();
                                closeMenu();
                            }}
                        >
                            {l.label}
                        </a>
                    ))}
                    <p className="note">{way && NOTES[way]}</p>
                </div>
                <button ref={close} type="button" className="close" onClick={closeMenu}>
                    Close
                </button>
            </div>
        </>
    );
}

/* ---------------------------------------------------------------------
 * The example page, as the static one. gsap-connector's GsapConnector
 * joins ScrollTrigger to the page and to Lenis where there is one; this
 * page has its own copy. The switches are links to this page, each keeping
 * the others; they are read once the page is on screen, and the sections
 * are drawn only then.
 * ------------------------------------------------------------------- */

export function GsapConnector() {
    const lenis = useLenis();
    useEffect(() => connectGsap({ gsap, ScrollTrigger, lenis }), [lenis]);
    return null;
}

function useQuery(): URLSearchParams | null {
    const [query, setQuery] = useState<URLSearchParams | null>(null);
    useEffect(() => setQuery(new URLSearchParams(location.search)), []);
    return query;
}

function Switch({ query, name, value, children }: { query: URLSearchParams; name: string; value: string; children: ReactNode }) {
    const next = new URLSearchParams(query);
    if (value) next.set(name, value);
    else next.delete(name);
    return (
        <a href={`?${next}`} aria-current={(query.get(name) ?? "") === value ? "true" : undefined}>
            {children}
        </a>
    );
}

const WAYS: Record<"a" | "b" | "c", Way> = { a: "clip", b: "shape", c: "cap" };

/* What is running, and how smoothly: each edge's value as drawn, frames in
   the last second, and the longest gap between two. */
function Status({ bends, scrub, footer }: { bends: Record<string, BendTween | undefined>; scrub: true | number; footer: string }) {
    const box = useRef<HTMLDivElement>(null);
    const lenis = useLenis();
    const on = useRef(false);
    on.current = !!lenis;

    useEffect(() => {
        const shapeWorks = CSS.supports("clip-path", "shape(from 0 0, line to 10px 10px)");
        const fmt = (t?: BendTween) => (t ? (t.targets()[0] as { value: number }).value.toFixed(3) : "  –  ");
        const num = (el: Element | null, name: string) => (+((el as HTMLElement | null)?.style.getPropertyValue(name) ?? 0) || 0).toFixed(3);
        let frames = 0;
        let fps = 0;
        let worst = 0;
        let worstShown = 0;
        let since = performance.now();
        let last = since;
        let raf = 0;
        const show = (now: number) => {
            frames++;
            worst = Math.max(worst, now - last);
            last = now;
            if (now - since >= 1000) {
                fps = Math.round((frames * 1000) / (now - since));
                worstShown = worst;
                frames = 0;
                worst = 0;
                since = now;
            }
            const menu = document.getElementById("menu");
            if (box.current)
                box.current.textContent =
                    `Lenis   : ${on.current ? "on, via gsap-connector" : "off"}\n` +
                    `scrub   : ${scrub}\n` +
                    `shape() : ${shapeWorks ? "yes" : "no"}\n` +
                    `edge A  : ${fmt(bends.a)}\n` +
                    `edge B  : ${fmt(bends.b)}\n` +
                    `edge C  : ${fmt(bends.c)}\n` +
                    `footer  : ${fmt(bends.footer)} (${footer.toUpperCase()})\n` +
                    `lean    : ${num(document.querySelector(".lean"), "--pg-scroll-shape-lean")}\n` +
                    `speed   : ${num(document.getElementById("speed-edge"), "--pg-scroll-shape-bend")}\n` +
                    `menu    : ${fmt(bends.menu)}${menu?.dataset.way ? ` (${menu.dataset.way.toUpperCase()})` : ""}\n` +
                    `fps     : ${fps} · longest ${worstShown.toFixed(1)} ms`;
            raf = requestAnimationFrame(show);
        };
        raf = requestAnimationFrame(show);
        return () => cancelAnimationFrame(raf);
    }, [bends, scrub, footer]);

    return <div className="status" ref={box} />;
}

function ToTop() {
    const lenis = useLenis();
    return (
        <a
            href="#top"
            onClick={(e) => {
                e.preventDefault();
                if (lenis) lenis.scrollTo(0);
                else scrollTo({ top: 0, behavior: "smooth" });
            }}
        >
            Back to top ↑
        </a>
    );
}

export default function Example() {
    const query = useQuery();
    const bends = useRef<Record<string, BendTween | undefined>>({}).current;
    const [shapeWorks, setShapeWorks] = useState(true);
    useEffect(() => setShapeWorks(CSS.supports("clip-path", "shape(from 0 0, line to 10px 10px)")), []);
    if (!query) return null;

    const withLenis = query.get("lenis") === "1";
    const only = (["a", "b", "c"] as const).find((w) => w === query.get("way"));
    const footer = (["a", "c"] as const).find((w) => w === query.get("footer")) ?? "b";
    const asked = query.get("scrub");
    const scrub: true | number = asked === "true" ? true : asked === "0.5" ? 0.5 : withLenis ? true : 0.5;
    const explain =
        scrub === 0.5
            ? "scrub: 0.5 — the edge catches up with the scroll over half a second: soft, a little elastic." +
              (withLenis ? " On top of Lenis's glide that is twice: heavy." : "")
            : "scrub: true — the edge is exactly where the scroll is." +
              (withLenis ? " Lenis smooths the scroll itself." : " Without Lenis, a mouse wheel's steps show.");
    const keep = (name: string) => (tween: BendTween) => (bends[name] = tween);
    const edge = (w: "a" | "b" | "c") => !only || only === w;

    return (
        <>
            {withLenis && <ReactLenis root options={{ autoRaf: true }} />}
            <GsapConnector />
            <Status bends={bends} scrub={scrub} footer={footer} />

            <main className="page">
                <h1>scroll-shape — edges that bend</h1>
                <p>
                    Each coloured section below has a top edge that bends like an arch as it comes into view, and
                    flattens as you scroll it up: <code>bendEdge</code> on a ScrollTrigger timeline. The same edge, drawn
                    three ways — <code>--pg-scroll-shape-way</code> picks one. The footer bends the other way round: flat
                    as it comes, most bent at the page&apos;s end. The buttons at the bottom left open a menu whose edge
                    does it on a clock: <code>revealEdge</code>. The panel at the top right counts frames a second.
                </p>
                <div className="switches">
                    <div>
                        <span>Smooth scroll</span>
                        <Switch query={query} name="lenis" value="">
                            without Lenis
                        </Switch>
                        <Switch query={query} name="lenis" value="1">
                            with Lenis (and gsap-connector)
                        </Switch>
                    </div>
                    <div>
                        <span>Way</span>
                        <Switch query={query} name="way" value="">
                            all three, one under the other
                        </Switch>
                        <Switch query={query} name="way" value="a">
                            A
                        </Switch>
                        <Switch query={query} name="way" value="b">
                            B
                        </Switch>
                        <Switch query={query} name="way" value="c">
                            C
                        </Switch>
                    </div>
                    <div>
                        <span>The footer, drawn by</span>
                        <Switch query={query} name="footer" value="a">
                            A
                        </Switch>
                        <Switch query={query} name="footer" value="">
                            B
                        </Switch>
                        <Switch query={query} name="footer" value="c">
                            C
                        </Switch>
                    </div>
                    <div>
                        <span>The edge follows</span>
                        <Switch query={query} name="scrub" value="">
                            once smoothed — true with Lenis, 0.5 without
                        </Switch>
                        <Switch query={query} name="scrub" value="0.5">
                            scrub: 0.5
                        </Switch>
                        <Switch query={query} name="scrub" value="true">
                            scrub: true
                        </Switch>
                    </div>
                </div>
                <p>{explain}</p>
                <p>↓ Scroll</p>
            </main>

            <div className="before">
                <h2>Before the first section</h2>
                <p>
                    The page&apos;s own ground. The section coming up reaches into this band from below: the arch rises
                    over these lines and settles as you go.
                </p>
            </div>

            {edge("a") && (
                <BendingSection way="clip" early="edge-a" className="edge" data-way="a" scrub={scrub} onBend={keep("a")}>
                    <div className="inner">
                        <span className="badge">A — clip</span>
                        <h2>An SVG clipPath, its path written every frame</h2>
                        <p>
                            <code>--pg-scroll-shape-way: clip</code> — the package makes an SVG <code>&lt;clipPath&gt;</code>{" "}
                            for the section and writes its path in the section&apos;s pixels as the scroll moves, and again
                            when the section changes size. poppr.be draws it this way. Works over anything — a picture, a
                            video, a gradient — in every browser; the heaviest of the three.
                        </p>
                    </div>
                </BendingSection>
            )}
            {edge("b") && (
                <BendingSection way="shape" early="edge-b" className="edge" data-way="b" scrub={scrub} onBend={keep("b")}>
                    <div className="inner">
                        <span className="badge">{shapeWorks ? "B — shape (the default)" : "B — shape · not in this browser: drawn as A"}</span>
                        <h2>CSS draws the curve; the script writes one number</h2>
                        <p>
                            <code>--pg-scroll-shape-way: shape</code> — <code>clip-path: shape()</code> in the package&apos;s
                            CSS, in the section&apos;s own percentages, so it follows its size by itself. The script writes
                            only <code>--pg-scroll-shape-bend</code>, from 0 (flat) to 1 (the full arch). Works over
                            anything, like A; a browser from 2025 on (Safari 18.4, Chrome 135, Firefox 148) — before that,
                            the package draws it as A.
                        </p>
                    </div>
                </BendingSection>
            )}
            {edge("c") && (
                <BendingSection way="cap" early="edge-c" className="edge" data-way="c" scrub={scrub} onBend={keep("c")}>
                    <div className="inner">
                        <span className="badge">C — cap</span>
                        <h2>Nothing clipped: an arch of the same colour, squashed</h2>
                        <p>
                            <code>--pg-scroll-shape-way: cap</code> — above the section sits an SVG arch of its colour, and{" "}
                            <code>transform: scaleY()</code> flattens it: the graphics card&apos;s work alone, no shape
                            redrawn. The lightest; but the section must be one plain colour, or the arch shows.
                        </p>
                    </div>
                </BendingSection>
            )}

            {/* Pictures whose shape changes on scroll. */}
            <div className="tea" id="pictures">
                <div className="tea-intro">
                    <h2 className="serif">Pictures that bend</h2>
                    <p>
                        The same idea on pictures, the way Codrops&apos; &quot;How to Animate SVG Shapes on Scroll&quot;
                        does it: a shape to start from and one to end at, turning into each other while the picture
                        crosses the screen. <code>morphBand</code>: a band in the ground&apos;s colour at a picture&apos;s
                        edge — the picture seems to bend. <code>morphClip</code>: the picture itself clipped by the shape
                        — its sides curve, wave, turn. The shapes here are the package&apos;s ready ones,{" "}
                        <code>shapes</code>; the first picture&apos;s bands are paths of its own.
                    </p>
                    <p className="note">Pictures: Unsplash, by way of the Codrops demo — kept beside this page, not linked.</p>
                </div>

                <BandedPicture top={ownBands.top} bottom={ownBands.bottom} src="/images/tea-01.jpg" scrub={scrub} />

                <section className="sides">
                    <div className="sides-text">
                        <h2 className="serif">
                            Brewed
                            <br />
                            slowly
                        </h2>
                        <p>
                            Its sides curve in as it rises: the picture is clipped by a shape in its own box, and the
                            scroll moves that shape from straight to bent. It works over anything — the ground here could
                            be a picture too.
                        </p>
                    </div>
                    <MorphPicture shape="side" src="/images/tea-02.jpg" className="clip-tall" scrub={scrub} />
                </section>

                <BandedPicture top="dip" bottom="arch" src="/images/tea-03.jpg" scrub={scrub}>
                    <div className="bleed-title serif">
                        <span>A study of</span>
                        <strong>Patience</strong>
                    </div>
                </BandedPicture>

                <section className="pairs">
                    {["04", "05", "06", "07"].map((n) => (
                        <MorphPicture key={n} shape="wave" src={`/images/tea-${n}.jpg`} className="clip-tall" scrub={scrub} />
                    ))}
                </section>

                <BandedPicture top="ripple" bottom="ripple" src="/images/tea-03.jpg" scrub={scrub}>
                    <div className="bleed-title serif">
                        <span>The language of</span>
                        <strong>Steam</strong>
                    </div>
                </BandedPicture>

                <section className="stacked">
                    <p className="interlude serif">slow · warm · still</p>
                    {["08", "09", "10"].map((n) => (
                        <MorphPicture key={n} shape="band" src={`/images/tea-${n}.jpg`} className="clip-wide" scrub={scrub} />
                    ))}
                </section>

                <section className="dark">
                    <MorphPicture shape="blob" src="/images/tea-11.jpg" className="clip-square" scrub={scrub} />
                    <h2 className="serif">
                        Still
                        <br />
                        water
                    </h2>
                </section>
            </div>

            {/* Speed: leanWithSpeed and bendWithSpeed. */}
            <section className="speed" id="speed">
                <div className="speed-intro">
                    <h2>Leaning with the speed</h2>
                    <p>
                        <code>leanWithSpeed</code>: the cards lean as the page goes by fast — one way going down, the other
                        coming back — and straighten as it slows. Scroll hard, then stop. The script writes one number,{" "}
                        <code>--pg-scroll-shape-lean</code>; CSS leans them, up to <code>--pg-scroll-shape-lean-max</code>.
                    </p>
                </div>
                <LeaningCards
                    cards={[
                        { src: "/images/tea-04.jpg", label: "Steep" },
                        { src: "/images/tea-06.jpg", label: "Pour" },
                        { src: "/images/tea-09.jpg", label: "Wait" },
                        { src: "/images/tea-05.jpg", label: "Sip" },
                    ]}
                />
            </section>

            <SpeedEdge id="speed-edge">
                <div className="inner">
                    <span className="badge">bendWithSpeed</span>
                    <h2>An edge that lags behind</h2>
                    <p>
                        Flat at rest. Going down fast, its middle stays back and sags in; coming back up, it arches out —
                        then settles. The same edge as above, drawn the same three ways; only the speed moves it.
                    </p>
                </div>
            </SpeedEdge>

            <div className="after">
                <h2>After the sections</h2>
                <p>
                    Scroll back up: each edge bends again as its section goes down the screen. Open the menu with each of
                    the three buttons. And keep going: the page ends in a footer, the way poppr.be&apos;s does — its edge
                    comes in flat and bends a little as you go on, most at the very end; its words rise a little slower
                    than the page.
                </p>
            </div>

            {/* An example footer: made-up studio, made-up address. */}
            <BendingFooter way={WAYS[footer]} className="edge footer" id="footer" data-way={footer} scrub={scrub} onBend={keep("footer")}>
                <div>
                    <p className="big">
                        Got an idea?
                        <br />
                        Let&apos;s build it.
                    </p>
                    <a className="mail" href="mailto:hello@example.com">
                        hello@example.com
                    </a>
                </div>
                <div className="cols">
                    <div>
                        <h3>Pages</h3>
                        <ul>
                            {["Work", "About", "Services", "Contact"].map((l) => (
                                <li key={l}>
                                    <a href="#">{l}</a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h3>Follow</h3>
                        <ul>
                            {["Instagram", "LinkedIn", "Behance"].map((l) => (
                                <li key={l}>
                                    <a href="#">{l}</a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h3>Studio</h3>
                        <address>
                            Example Street 1
                            <br />
                            1000 Example City
                        </address>
                    </div>
                </div>
                <div className="legal">
                    <span>© 2026 Example Studio</span>
                    <ToTop />
                </div>
            </BendingFooter>

            <RevealMenu
                links={["Work", "About", "Services", "Contact"].map((label) => ({ href: "#", label }))}
                onBend={(tween) => (bends.menu = tween)}
            />
        </>
    );
}
