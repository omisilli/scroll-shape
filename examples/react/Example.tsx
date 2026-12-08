"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { useGSAP } from "@gsap/react";
import { useLenis } from "lenis/react";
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
function useScrub() {
    return useLenis() ? true : 0.5;
}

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
    className,
    children,
}: {
    way?: Way;
    early?: string;
    className?: string;
    children: ReactNode;
}) {
    const section = useRef<HTMLElement>(null);
    const scrub = useScrub();

    useGSAP(
        () => {
            const el = section.current;
            if (!el) return;
            gsap.timeline({ scrollTrigger: { trigger: el, start: "top bottom", end: "top 20%", scrub } }).add(
                bendEdge(el, { gsap, from: 1, to: 0 }),
                0,
            );
            return () => releaseScrollShape(el);
        },
        { dependencies: [way, scrub], revertOnUpdate: true },
    );

    return (
        <section
            ref={section}
            className={className}
            data-pg-scroll-shape-early={early}
            style={{ "--pg-scroll-shape-way": way } as Vars}
        >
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
    children,
}: {
    way?: Way;
    className?: string;
    children: ReactNode;
}) {
    const footer = useRef<HTMLElement>(null);
    const scrub = useScrub();

    useGSAP(
        () => {
            const el = footer.current;
            if (!el) return;
            // Flat until its top is 20px in, bent the most when the page ends.
            gsap.timeline({ scrollTrigger: { trigger: el, start: "top+=20 bottom", end: "bottom bottom", scrub } }).add(
                bendEdge(el, { gsap, from: 0, to: 1 }),
                0,
            );
            return () => releaseScrollShape(el);
        },
        { dependencies: [way, scrub], revertOnUpdate: true },
    );

    return (
        <footer
            ref={footer}
            className={className}
            data-pg-scroll-shape-early="footer"
            style={{ "--pg-scroll-shape-way": way } as Vars}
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
}: {
    shape: "side" | "wave" | "band" | "blob" | Shape;
    src: string;
    alt?: string;
    className?: string;
}) {
    const box = useRef<HTMLDivElement>(null);
    const scrub = useScrub();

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
    children,
}: {
    top: "arch" | "dip" | "ripple" | Shape;
    bottom: "arch" | "dip" | "ripple" | Shape;
    src: string;
    alt?: string;
    children?: ReactNode;
}) {
    const section = useRef<HTMLElement>(null);
    const scrub = useScrub();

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
export function SpeedEdge({ way = "shape", children }: { way?: Way; children: ReactNode }) {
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
        <section ref={section} className="edge-speed" style={{ "--pg-scroll-shape-way": way } as Vars}>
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
 * it never scrolls while it is open:
 *
 *   .menu { visibility: hidden; }
 *   .menu[data-open] { visibility: visible; }
 *   html:has(.menu[data-open]) { overflow: clip; }
 *
 * One button per way, as in the static example: another way lets the panel
 * go, so the package reads the new --pg-scroll-shape-way.
 */
export function RevealMenu({ links }: { links: { href: string; label: string }[] }) {
    const menu = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const close = useRef<HTMLButtonElement>(null);
    const wanted = useRef(false);
    const [way, setWay] = useState<Way>("shape");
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
        lenis.current?.stop();
        revealEdge(el, {
            gsap,
            to: 1,
            duration: 1,
            ease: "poppr",
            // A close's fade, if one was on its way: the words back.
            onStart() {
                gsap.killTweensOf(inner.current);
                gsap.set(inner.current, { clearProps: "opacity" });
            },
        });
        close.current?.focus({ preventScroll: true });
    });

    const closeMenu = contextSafe(() => {
        const el = menu.current;
        if (!el || !wanted.current) return;
        wanted.current = false;
        revealEdge(el, {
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
                lenis.current?.start();
            },
        });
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
                data-way={{ clip: "a", shape: "b", cap: "c" }[way]}
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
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
                </div>
                <button ref={close} type="button" className="close" onClick={closeMenu}>
                    Close
                </button>
            </div>
        </>
    );
}
