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
export declare function releaseScrollShape(element: HTMLElement): void;
export declare function bendEdge<T>(element: HTMLElement, options: BendEdgeOptions<T>): T;
export declare function revealEdge<T>(element: HTMLElement, options: RevealEdgeOptions<T>): T;
export {};
