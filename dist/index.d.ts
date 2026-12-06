type Vars = {
    [key: string]: unknown;
};
export type GsapLike<T> = {
    to(target: object, vars: Vars): T;
};
export type BendEdgeOptions<T> = Vars & {
    gsap: GsapLike<T>;
    from?: number;
    to?: number;
    side?: "top" | "bottom";
};
export type RevealEdgeOptions<T> = Vars & {
    gsap: GsapLike<T>;
    to: number;
    origin?: "top" | "bottom";
};
export type Shape = {
    viewBox: string;
    from: string;
    to: string;
};
export type MorphClipOptions<T> = Vars & Shape & {
    gsap: GsapLike<T>;
};
export type MorphBandOptions<T> = Vars & Shape & {
    gsap: GsapLike<T>;
    side?: "top" | "bottom";
};
export declare function releaseScrollShape(element: HTMLElement): void;
export declare function bendEdge<T>(element: HTMLElement, options: BendEdgeOptions<T>): T;
export declare function revealEdge<T>(element: HTMLElement, options: RevealEdgeOptions<T>): T;
export declare function morphClip<T>(element: HTMLElement, options: MorphClipOptions<T>): T;
export declare function morphBand<T>(element: HTMLElement, options: MorphBandOptions<T>): T;
export declare const shapes: {
    side: Shape;
    wave: Shape;
    band: Shape;
    blob: Shape;
    arch: Shape;
    dip: Shape;
    ripple: Shape;
};
export {};
