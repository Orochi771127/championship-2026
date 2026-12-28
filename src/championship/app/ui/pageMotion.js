// PAGE_MOTION_20261224 (Owner: 「讓這個遊戲的這些頁面可以有一些 motion」, layout and words untouched).
// Web Animations on transform (and a clip for a meter), so a phone runs them off the main
// thread. Owner 03:38: the first, small version felt like no motion at all, so cards are thrown and a partner runs in.
// Nothing waits for them, and with reduced motion the page simply appears.
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)"; // --ease-out
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // --ease-spring

export function pageMotionReduced(view = globalThis) {
  return view.document?.documentElement?.dataset?.motion === "reduced" || Boolean(view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

export function createPageMotion({ reduced = pageMotionReduced(), view = globalThis } = {}) {
  let disposed = false;
  // An animation without an end keeps its node, and with it the whole closed page, in memory until it is cancelled (2026-12-27).
  const endless = new Set();
  const run = (node, frames, options) => (reduced || disposed || typeof node?.animate !== "function" ? null : node.animate(frames, { fill: "backwards", ...options }));
  const onScreen = (node) => { const box = node.getBoundingClientRect?.(); return Boolean(box?.width && box.bottom > 0 && box.top < (view.innerHeight ?? 0)); };

  const forever = (node, frames, options) => { const animation = run(node, frames, { ...options, iterations: Infinity }); if (animation) endless.add(animation); };

  /** Two bands sweep across as the page opens. They start and end off the screen, so a slow phone never sits on a covered page. */
  function sweep(root) {
    if (reduced || disposed || !root?.append || !root.ownerDocument) return;
    const wipe = root.ownerDocument.createElement("div");
    wipe.className = "cm-page-wipe"; wipe.setAttribute("aria-hidden", "true");
    const bands = ["a", "b"].map((band) => { const node = root.ownerDocument.createElement("i"); node.dataset.band = band; wipe.append(node); return node; });
    root.append(wipe);
    const runs = bands.map((node, index) => run(node, [{ transform: "translateX(-130%) skewX(-14deg)" }, { transform: "translateX(130%) skewX(-14deg)" }], { duration: 620, delay: index * 90, easing: "cubic-bezier(0.5, 0.1, 0.3, 1)" }));
    if (!runs.at(-1)) wipe.remove(); else runs.at(-1).finished.then(() => wipe.remove(), () => wipe.remove());
  }
  /** The page's name shoots in from the left and settles. */
  const title = (node) => run(node, [{ transform: "translateX(-110%) skewX(-18deg)" }, { transform: "translateX(5%) skewX(8deg)", offset: 0.62 }, { transform: "translateX(-1%) skewX(-2deg)", offset: 0.82 }, { transform: "none" }],
    { duration: 480, delay: 60, easing: EASE_OUT });
  /** The cards on screen are thrown in one after another, from the left and the right by turns. They are never transparent: a phone that needs a moment holds a readable page. */
  function deal(nodes, { delay = 0, step = 45, limit = 14 } = {}) {
    if (reduced) return;
    [...nodes].filter(onScreen).slice(0, limit).forEach((node, index) => {
      const side = index % 2 ? 1 : -1;
      run(node, [{ transform: `translate(${side * 70}px, 46px) rotate(${side * 7}deg) scale(0.72)` }, { transform: "none" }], { duration: 460, delay: delay + index * step, easing: SPRING });
    });
  }
  /** Cards turn over like a departure board, row by row. */
  function flip(nodes, { delay = 0, step = 55, limit = 14 } = {}) {
    if (reduced) return;
    [...nodes].filter(onScreen).slice(0, limit).forEach((node, index) => run(node,
      [{ transform: "perspective(500px) translateY(30px) rotateX(-88deg)" }, { transform: "perspective(500px) rotateX(16deg)", offset: 0.6 }, { transform: "perspective(500px) rotateX(-6deg)", offset: 0.82 }, { transform: "none" }],
      { duration: 520, delay: delay + index * step, easing: EASE_OUT }));
  }
  /** The rows of a sheet whose subject was just changed swing in from the right. */
  function turn(nodes) {
    if (reduced) return;
    [...nodes].filter(onScreen).slice(0, 10).forEach((node, index) => run(node,
      [{ transform: "translateX(56px) rotate(2.5deg) scale(0.92)" }, { transform: "none" }], { duration: 320, delay: index * 30, easing: SPRING }));
  }
  /** Bookmarks shoot up out of the page, one after another. */
  function sprout(nodes, { delay = 0 } = {}) {
    [...nodes].forEach((node, index) => run(node, [{ transform: "translateY(105%)" }, { transform: "none" }], { duration: 380, delay: delay + index * 40, easing: SPRING }));
  }
  /** Another page of a book: the cards in sight fold open from the spine, a column at a time. */
  function leaf(nodes) {
    if (reduced) return;
    const seen = [];
    for (const node of nodes) { if (onScreen(node)) seen.push(node); else if (seen.length) break; }
    const left = Math.min(...seen.map((node) => node.getBoundingClientRect().left));
    for (const node of seen) run(node, [{ transform: "perspective(600px) rotateY(-80deg)", transformOrigin: "0 50%" }, { transform: "perspective(600px) rotateY(10deg)", transformOrigin: "0 50%", offset: 0.65 }, { transform: "none", transformOrigin: "0 50%" }],
      { duration: 380, delay: Math.min(280, (node.getBoundingClientRect().left - left) * 0.6), easing: EASE_OUT });
  }
  /** One thing asks to be seen: a jump with a squash on landing. */
  const hop = (node, { delay = 0, height = 16 } = {}) => run(node, [{ transform: "none" }, { transform: "scale(1.07, 0.88)", offset: 0.16 }, { transform: `translateY(-${height}px) scale(0.96, 1.07)`, offset: 0.46 },
    { transform: "scale(1.08, 0.88)", offset: 0.76 }, { transform: "none" }], { duration: 430, delay, easing: EASE_OUT });
  /** A mark lands hard. */
  const slam = (node, { delay = 0 } = {}) => run(node, [{ transform: "scale(2.4) rotate(-14deg)", opacity: 0 }, { transform: "scale(0.88) rotate(3deg)", opacity: 1, offset: 0.55 }, { transform: "scale(1.06)", offset: 0.78 }, { transform: "none" }],
    { duration: 420, delay, easing: EASE_OUT });
  /** Goes on as long as the page is open: a ring that leaves the node again and again. */
  function beacon(node, { delay = 0 } = {}) {
    if (reduced || !node?.append) return;
    const ring = (node.ownerDocument ?? document).createElement("i");
    ring.className = "cm-page-beacon"; ring.setAttribute("aria-hidden", "true");
    node.append(ring);
    forever(ring, [{ transform: "scale(1)", opacity: 0.95 }, { transform: "scale(1.09, 1.16)", opacity: 0, offset: 0.6 }, { transform: "scale(1.09, 1.16)", opacity: 0 }], { duration: 1500, delay, easing: EASE_OUT });
  }
  /** Goes on as long as the page is open: a light passes over the node every few seconds. */
  function shine(node, { delay = 0 } = {}) {
    if (reduced || !node?.append) return;
    const box = (node.ownerDocument ?? document).createElement("span"), light = (node.ownerDocument ?? document).createElement("i");
    box.className = "cm-page-shine"; box.setAttribute("aria-hidden", "true");
    box.append(light); node.append(box);
    forever(light, [{ transform: "translateX(-160%) skewX(-20deg)" }, { transform: "translateX(560%) skewX(-20deg)", offset: 0.24 }, { transform: "translateX(560%) skewX(-20deg)" }], { duration: 3800, delay, easing: "ease-in-out" });
  }
  const timers = new Set();
  const later = (work, ms) => { const id = view.setTimeout?.(() => { timers.delete(id); if (!disposed) work(); }, ms); timers.add(id); };
  /**
   * A partner runs onto the page from the right, cheers, and stays alive: every few seconds, and whenever it is
   * tapped, it does one of its own moves. `portrait` is a createActionPortrait() result that is already on the page.
   */
  function enter(portrait, { from = 190, delay = 0 } = {}) {
    if (!portrait || reduced) return;
    const act = (move) => { if (portrait.element.isConnected && !portrait.play(move, { loop: false, onEnd: () => portrait.play(0) })) portrait.play(0); };
    let turnOf = 0;
    const again = () => later(() => { if (!portrait.element.isConnected) return; act(turnOf++ % 2 ? 33 : 7); again(); }, 3600);
    portrait.element.addEventListener("click", () => { hop(portrait.element, { height: 26 }); act(7); });
    void portrait.ready.then((ok) => {
      if (!ok || disposed || !portrait.element.isConnected) return;
      portrait.play(2);
      const way = run(portrait.element, [{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 620, delay, easing: "linear" });
      const arrive = () => { if (disposed) return; hop(portrait.element, { height: 30 }); act(33); again(); };
      if (way) way.finished.then(arrive, () => {}); else arrive();
    });
  }
  /** A meter drawn by a pseudo-element fills from the left. */
  const fill = (node, { delay = 0, pseudo = "::after" } = {}) => run(node, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 900, delay, easing: EASE_OUT, pseudoElement: pseudo });
  /** The first number of a text runs up to what it says; every other character stays, and the last frame is the text itself. */
  function count(node, { delay = 0, duration = 900 } = {}) {
    const text = node?.textContent ?? "", digits = /\d{1,3}(?:,\d{3})+|\d+/.exec(text)?.[0], target = Number(digits?.replaceAll(",", ""));
    if (reduced || disposed || !digits || !Number.isSafeInteger(target) || target < 1 || typeof view.requestAnimationFrame !== "function") return;
    const [before, after] = [text.slice(0, text.indexOf(digits)), text.slice(text.indexOf(digits) + digits.length)];
    // "5,100" counts as one figure and keeps its comma on the way.
    const figure = (value) => digits.includes(",") ? String(value).replace(/\B(?=(\d{3})+$)/g, ",") : String(value);
    let start = null, shown = null;
    const step = (now) => {
      if (shown !== null && node.textContent !== shown) return; // the page wrote something newer
      start ??= now + delay;
      const at = Math.min(1, Math.max(0, (now - start) / duration));
      shown = at >= 1 || disposed ? text : before + figure(Math.round(target * (1 - (1 - at) ** 3))).padStart(digits.length, digits.startsWith("0") ? "0" : "\u2007") + after;
      node.textContent = shown;
      if (at < 1 && !disposed) view.requestAnimationFrame(step);
    };
    view.requestAnimationFrame(step);
  }
  // What an icon says by the way it moves, for as long as the page is open.
  const IDLES = {
    power: [900, [{ transform: "none" }, { transform: "scale(1.16) rotate(-5deg)", offset: 0.22 }, { transform: "scale(0.98) rotate(2deg)", offset: 0.4 }, { transform: "none", offset: 0.56 }, { transform: "none" }]],
    time: [3600, [{ transform: "none" }, { transform: "rotate(180deg)", offset: 0.24 }, { transform: "rotate(180deg)", offset: 0.5 }, { transform: "rotate(360deg)", offset: 0.74 }, { transform: "rotate(360deg)" }]],
    thunder: [1600, [{ transform: "none" }, { transform: "translateY(-10px) scale(1.08)", offset: 0.3 }, { transform: "translateY(5px) scale(1.12, 0.9)", offset: 0.4 }, { transform: "none", offset: 0.56 }, { transform: "none" }]],
    speed: [1300, [{ transform: "none" }, { transform: "translateX(-7px) rotate(-6deg)", offset: 0.2 }, { transform: "translateX(9px) rotate(5deg)", offset: 0.38 }, { transform: "none", offset: 0.6 }, { transform: "none" }]],
    heal: [1500, [{ transform: "none" }, { transform: "scale(1.12)", offset: 0.18 }, { transform: "none", offset: 0.34 }, { transform: "scale(1.12)", offset: 0.5 }, { transform: "none", offset: 0.68 }, { transform: "none" }]]
  };
  function idle(node, look, { delay = 0 } = {}) {
    const [duration, frames] = IDLES[look] ?? IDLES.power;
    forever(node, frames, { duration, delay, easing: "cubic-bezier(0.42, 0, 0.58, 1)" });
  }
  /** One card is taken: it comes forward, the others drop out of the page, and the page follows. Resolves when it is over. */
  function take(card, others, page) {
    others.forEach((node, index) => run(node, [{ transform: "none", opacity: 1 }, { transform: `translateY(90px) rotate(${index % 2 ? 9 : -9}deg)`, opacity: 0 }], { duration: 240, fill: "forwards", easing: EASE_OUT }));
    run(card, [{ transform: "none" }, { transform: "scale(0.94)", offset: 0.14 }, { transform: "scale(1.12) rotate(-2deg)", offset: 0.5 }, { transform: "scale(1.08)" }], { duration: 380, fill: "forwards", easing: EASE_OUT });
    const out = run(page, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.04)" }], { duration: 170, delay: 400, fill: "forwards", easing: EASE_OUT });
    return out ? out.finished.then(() => {}, () => {}) : Promise.resolve();
  }
  return Object.freeze({ reduced, idle, take, sweep, title, deal, flip, sprout, leaf, turn, hop, slam, beacon, shine, enter, fill, count,
    dispose() { disposed = true; for (const id of timers) view.clearTimeout?.(id); timers.clear(); for (const animation of endless) animation.cancel?.(); endless.clear(); } });
}

/** A partner that is alive on the page: one cheer when it is met, then its own idle. */
export function greet(portrait, { cheer = 33, idle = 0 } = {}) {
  void portrait?.ready?.then((ok) => { if (ok && !portrait.play(cheer, { loop: false, onEnd: () => portrait.play(idle) })) portrait.play(idle); });
  return portrait;
}
