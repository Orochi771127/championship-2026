// PAGE_MOTION_20261224 (Owner: 「讓這個遊戲的這些頁面可以有一些 motion」, layout and words untouched).
// Web Animations on translate and scale (and a clip for a meter), so a phone runs them off the main
// thread. Nothing waits for them, each plays once, and with reduced motion the page simply appears.
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)"; // --ease-out
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // --ease-spring

export function pageMotionReduced(view = globalThis) {
  return view.document?.documentElement?.dataset?.motion === "reduced" || Boolean(view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

export function createPageMotion({ reduced = pageMotionReduced(), view = globalThis } = {}) {
  let disposed = false;
  const run = (node, frames, options) => (reduced || disposed || typeof node?.animate !== "function" ? null : node.animate(frames, { fill: "backwards", ...options }));
  const onScreen = (node) => { const box = node.getBoundingClientRect?.(); return Boolean(box?.width && box.bottom > 0 && box.top < (view.innerHeight ?? 0)); };

  /** The cards on screen come up one after another. They are fully visible from the first frame: a phone that needs a moment holds a readable page, not a faded one. */
  function deal(nodes, { delay = 0, step = 35, limit = 14 } = {}) {
    if (reduced) return;
    [...nodes].filter(onScreen).slice(0, limit).forEach((node, index) => run(node,
      [{ translate: "0 12px", scale: 0.95 }, { translate: "0 0", scale: 1 }], { duration: 280, delay: delay + index * step, easing: SPRING }));
  }
  /** Rows of a page that was just swapped slide in, quicker than a deal. */
  function turn(nodes) {
    if (reduced) return;
    [...nodes].filter(onScreen).slice(0, 10).forEach((node, index) => run(node,
      [{ translate: "12px 0" }, { translate: "0 0" }], { duration: 180, delay: index * 18, easing: EASE_OUT }));
  }
  /** One thing asks to be seen: a small hop. */
  const hop = (node, { delay = 0 } = {}) => run(node, [{ translate: "0 0", scale: 1 }, { translate: "0 -7px", scale: "0.98 1.05", offset: 0.4 }, { translate: "0 0", scale: "1.04 0.96", offset: 0.75 }, { translate: "0 0", scale: 1 }],
    { duration: 300, delay, easing: EASE_OUT });
  /** A meter drawn by a pseudo-element fills from the left. */
  const fill = (node, { delay = 0, pseudo = "::after" } = {}) => run(node, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 480, delay, easing: EASE_OUT, pseudoElement: pseudo });
  /** The first number of a text runs up to what it says; every other character stays, and the last frame is the text itself. */
  function count(node, { delay = 0, duration = 480 } = {}) {
    const text = node?.textContent ?? "", digits = /\d+/.exec(text)?.[0], target = Number(digits);
    if (reduced || disposed || !digits || !Number.isSafeInteger(target) || target < 1 || typeof view.requestAnimationFrame !== "function") return;
    const [before, after] = [text.slice(0, text.indexOf(digits)), text.slice(text.indexOf(digits) + digits.length)];
    let start = null, shown = null;
    const step = (now) => {
      if (shown !== null && node.textContent !== shown) return; // the page wrote something newer
      start ??= now + delay;
      const at = Math.min(1, Math.max(0, (now - start) / duration));
      shown = at >= 1 || disposed ? text : before + String(Math.round(target * (1 - (1 - at) ** 3))).padStart(digits.length, digits.startsWith("0") ? "0" : "\u2007") + after;
      node.textContent = shown;
      if (at < 1 && !disposed) view.requestAnimationFrame(step);
    };
    view.requestAnimationFrame(step);
  }
  return Object.freeze({ reduced, deal, turn, hop, fill, count, dispose() { disposed = true; } });
}

/** A partner that is alive on the page: one cheer when it is met, then its own idle. */
export function greet(portrait, { cheer = 33, idle = 0 } = {}) {
  void portrait?.ready?.then((ok) => { if (ok && !portrait.play(cheer, { loop: false, onEnd: () => portrait.play(idle) })) portrait.play(idle); });
  return portrait;
}
