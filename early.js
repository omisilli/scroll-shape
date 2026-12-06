/*
 * scroll-shape — early.js: on a reload, a bending edge as it was left.
 *
 * bendEdge draws once the script has run — a moment after the page is
 * drawn; with a framework (React, Next), once the page has hydrated. On a
 * reload low down, the browser puts the page back where it was at once,
 * and an edge that was bent shows flat until then. bendEdge notes, as the
 * page is left, how far each edge marked data-pg-scroll-shape-early="name"
 * was bent; this little script reads that before anything is drawn, marks
 * <html> with data-pg-scroll-shape-early, and writes each edge's bend in a
 * <style> of its own in <head> — index.css draws them from the first frame
 * (with shape(), where the browser has it), and bendEdge takes over.
 *
 * Only on a reload or Back/Forward to the same address, where the browser
 * restores the scroll; a fresh visit draws as the page starts.
 *
 * A classic script in <head> — not deferred, not a module: this file from
 * the CDN as its src, or its text written inline there (README). No
 * dependencies; nothing to call. Nothing here may spell the tag that ends
 * a script, so that the text can be inlined as it is.
 */
(function () {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    var type = nav ? nav.type : "";
    if (type !== "reload" && type !== "back_forward") return;
    if (history.scrollRestoration === "manual") return;
    var saved;
    try {
        saved = JSON.parse(sessionStorage.getItem("pg-scroll-shape-early") || "{}")[location.pathname + location.search];
    } catch (e) {
        return;
    }
    if (!saved) return;
    var rules = "";
    for (var name in saved) {
        var edge = saved[name];
        // A name of letters, digits, - and _ only: it goes into a selector.
        if (!/^[\w-]+$/.test(name) || !edge || typeof edge.bend !== "number") continue;
        if (edge.side !== "top" && edge.side !== "bottom") continue;
        rules +=
            '[data-pg-scroll-shape-early="' + name + '"]{--pg-scroll-shape-early-' + edge.side + ":" + edge.bend + "}";
    }
    if (!rules) return;
    var style = document.createElement("style");
    style.id = "pg-scroll-shape-early";
    style.textContent = rules;
    document.head.appendChild(style);
    document.documentElement.setAttribute("data-pg-scroll-shape-early", "");
})();
