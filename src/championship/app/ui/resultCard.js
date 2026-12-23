// One compact battle result card (Owner 2026-12-24: 「結算頁面簡單易懂也不會那麼大一張」, with the win / loss
// effects and the partners' own result actions of the normal battle).
//
// Plain data in, nodes out: this module knows no arena, no save and no rule. The caller hands over the
// verdict word, up to three partners, short chips and its own keys, and calls play() once the card is on
// the page. A partner plays the same pose in every battle's result (Sub 9
// for a win, Sub 5 for a loss) and hops when it won. DOM and Web Animations only: no canvas, no ticker.
import { createPageMotion } from "./pageMotion.js";
import { loadShowcaseMotion, createSpriteMotion, showcaseMotionAvailable, showcaseSpeciesId, showcaseSharedNative, showcaseDensity } from "../../presentation/juicy/spriteMotionPlayer.js";

export const RESULT_POSES = Object.freeze({ win: Object.freeze(["sub:9", 33, 0]), lose: Object.freeze(["sub:5", 15, 0]) });
export const RESULT_CONFETTI = 26;
export const RESULT_TAP_GUARD_MS = 350;
const HOP_MS = 1800, HOP_STAGGER_MS = 230, HOP_PX = 20;
const CONFETTI_COLOURS = Object.freeze(["#ffd23f", "#ff4d5e", "#35c9ff", "#3ddc84", "#ff8ad4", "#fff8e7"]);
/** A fixed spread: the same card looks the same each time, in a film and in a check. */
const spread = (index, salt) => { const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };

/** The first pose this partner has drawings for. */
export function resultPoseOf(motion, won) {
  return RESULT_POSES[won ? "win" : "lose"].find((id) => motion?.sequences?.get?.(id)?.length) ?? null;
}

/**
 * @param {object} options
 * @param {boolean} options.won
 * @param {string} options.title            the verdict word
 * @param {string} [options.titleClass]     extra class for the caller's own hooks
 * @param {number|null} [options.stars]     0-3; none are drawn at 0
 * @param {string|null} [options.stamp]     a word in place of the stars (a harder tier)
 * @param {Array<{key?:string, species?:string|number|null, name:string, growth?:Element|null}>} [options.party]
 *   `growth` is the caller's own level / EXP row; without one only the name is shown
 * @param {Array<{text:string, tone?:'gold'|'up'|'down'|'plain', icon?:Element|null, data?:object}>} [options.chips]
 * @param {string|null} [options.caption]   one short line
 * @param {Element[]} [options.extra]       the caller's own blocks (a cup's rounds, an unlock)
 * @param {Element|null} [options.actions]
 * @param {boolean} [options.reducedMotion]
 */
export function createResultCard({ won, title, titleClass = "", stars = null, stamp = null, party = [], chips = [], caption = null, extra = [], actions = null,
  reducedMotion = false, doc = globalThis.document } = {}) {
  const el = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined && text !== null) node.textContent = text; return node; };
  const element = el("div", "cm-rc");
  element.dataset.won = String(Boolean(won));
  if (reducedMotion) element.dataset.motion = "reduced";

  const stage = el("div", "cm-rc__stage"), fx = el("div", "cm-rc__fx");
  fx.setAttribute("aria-hidden", "true");
  fx.append(el("i", "cm-rc__rays"), el("i", "cm-rc__ring"));
  const head = el("div", "cm-rc__head"), word = el("h2", `cm-rc__word${titleClass ? ` ${titleClass}` : ""}`, title);
  if ([...String(title)].length > 6) word.dataset.long = "true";
  head.append(word);
  const starNodes = [];
  if (stamp) head.append(el("p", "cm-rc__stamp", stamp));
  else if (stars > 0) {
    const row = el("p", "cm-rc__stars");
    row.dataset.stars = String(stars); row.setAttribute("role", "img"); row.setAttribute("aria-label", `${stars} / 3`);
    for (let i = 0; i < 3; i++) { const star = el("span", "cm-rc__star", "★"); star.dataset.on = String(i < stars); row.append(star); if (i < stars) starNodes.push(star); }
    head.append(row);
  }
  const shown = party.slice(0, 3);
  const line = el("div", "cm-rc__party"), info = el("div", "cm-rc__growth");
  for (const node of [line, info]) node.style.setProperty("--members", String(Math.max(1, shown.length)));
  const bodies = shown.map((member) => {
    const slot = el("div", "cm-rc__body"), lift = el("div", "cm-rc__lift");
    slot.setAttribute("aria-hidden", "true");
    slot.append(el("i", "cm-rc__shadow"), lift); line.append(slot);
    const cell = el("div", "cm-rc__member");
    if (member.key) cell.dataset.member = member.key;
    cell.append(member.growth ?? el("strong", "cm-rc__name", member.name));
    info.append(cell);
    return { member, slot, lift, shadow: slot.firstChild, sprite: null, pose: null };
  });
  stage.append(fx, head, line);

  const main = el("div", "cm-rc__main");
  main.append(stage); if (shown.length) main.append(info);
  const side = el("div", "cm-rc__side");
  if (caption) side.append(el("p", "cm-rc__caption", caption));
  if (chips.length) {
    const row = el("div", "cm-rc__chips");
    for (const chip of chips) {
      const node = el("span", "cm-rc__chip", chip.text);
      node.dataset.tone = chip.tone ?? "plain";
      Object.assign(node.dataset, chip.data ?? {});
      if (chip.icon) node.prepend(chip.icon);
      row.append(node);
    }
    side.append(row);
  }
  side.append(...extra.filter(Boolean));
  if (actions) { actions.classList.add("cm-rc__actions"); side.append(actions); }
  element.append(main, side);

  let played = false, disposed = false;
  const running = new Set(), abort = new AbortController();
  const animate = (node, frames, options) => {
    if (reducedMotion || disposed || typeof node.animate !== "function") return null;
    const animation = node.animate(frames, options);
    running.add(animation);
    const done = () => running.delete(animation);
    animation.finished.then(done, done);
    return animation;
  };

  /** All three bodies share one zoom, so a small partner stays small beside a large one. */
  const ready = Promise.all(bodies.map(async (body) => {
    const speciesId = showcaseSpeciesId(typeof body.member.species === "string" ? (/species-\d+$/.exec(body.member.species)?.[0] ?? body.member.species) : body.member.species);
    if (!speciesId || !showcaseMotionAvailable(speciesId)) return null;
    try { return await loadShowcaseMotion(speciesId, { signal: abort.signal, sequences: [...RESULT_POSES[won ? "win" : "lose"]] }); } catch { return null; }
  }));
  async function stand() {
    const motions = await ready;
    if (disposed) return;
    const present = motions.map((motion, index) => ({ motion, body: bodies[index], pose: resultPoseOf(motion, won) })).filter((row) => row.motion && row.pose !== null);
    if (!present.length) { line.dataset.empty = "true"; return; }
    const box = present[0].body.slot, width = (box.offsetWidth || 96) * 1.35, height = (box.offsetHeight || 104) - 12;
    const native = Math.min(...present.map(({ motion, pose }) => showcaseSharedNative([motion], { width, height, maxNative: 3, minNative: 0.5, sequences: [pose] })));
    for (const { motion, body, pose } of present) {
      body.sprite = createSpriteMotion({ doc, motion, scale: native / showcaseDensity(motion), reducedMotion });
      body.pose = pose;
      body.lift.append(body.sprite.element);
      body.slot.dataset.pose = String(pose);
      body.sprite.play(pose, { loop: false });
    }
    if (played) act();
  }
  const standing = stand();

  /** One hop and one play of the pose, again and again; a loss plays its pose once and stays down. */
  function cheer(body, delay) {
    if (disposed || !body.sprite) return;
    body.sprite.play(body.pose, { loop: false });
    const lift = (y, sx, sy, offset, easing) => ({ transform: `translateY(${y}px) scale(${sx}, ${sy})`, offset, easing });
    const hop = animate(body.lift, [lift(0, 1, 1, 0, "ease-out"), lift(0, 1.08, .9, .06, "cubic-bezier(.2,.7,.4,1)"), lift(-HOP_PX, .97, 1.05, .15, "cubic-bezier(.6,0,.8,.3)"),
      lift(0, 1.09, .89, .24, "ease-out"), lift(0, 1, 1, .32, "linear"), lift(0, 1, 1, 1)], { duration: HOP_MS, delay });
    animate(body.shadow, [{ transform: "scale(1)", offset: 0 }, { transform: "scale(1)", offset: .06 }, { transform: "scale(.65)", offset: .15 }, { transform: "scale(1)", offset: .24 }, { transform: "scale(1)", offset: 1 }], { duration: HOP_MS, delay });
    hop?.finished.then(() => cheer(body, 0), () => {});
  }
  let acted = false;
  function act() {
    if (acted || reducedMotion) return;
    const live = bodies.filter((body) => body.sprite);
    if (!live.length) return;
    acted = true;
    live.forEach((body, index) => {
      if (won) { cheer(body, 260 + index * HOP_STAGGER_MS); return; }
      body.sprite.play(body.pose, { loop: false });
      animate(body.lift, [{ transform: "translateY(-14px)" }, { transform: "translateY(0) scale(1.06, .92)", offset: .6 }, { transform: "none" }], { duration: 460, delay: index * 110, easing: "ease-in", fill: "backwards" });
    });
  }
  /** The rest of the card follows the word: bodies, their rows, what was earned, then the keys. */
  function follow() {
    const spring = "cubic-bezier(0.34, 1.56, 0.64, 1)", out = "cubic-bezier(0.22, 1, 0.36, 1)", late = { fill: "backwards" };
    bodies.forEach((body, index) => animate(body.slot, [{ transform: "translateY(34px) scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...late, duration: 300, delay: 140 + index * 70, easing: spring }));
    [...info.children].forEach((cell, index) => animate(cell, [{ transform: "translateY(14px)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...late, duration: 260, delay: 520 + index * 60, easing: out }));
    const earned = [...side.querySelectorAll(".cm-rc__caption, .cm-rc__chip")];
    const motion = createPageMotion({ reduced: reducedMotion });
    earned.forEach((node, index) => {
      const delay = 680 + index * 90;
      animate(node, [{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1.1)", opacity: 1, offset: .65 }, { transform: "none", opacity: 1 }], { ...late, duration: 280, delay, easing: out });
      if (node.classList.contains("cm-rc__chip") && !node.childElementCount) motion.count(node, { delay, duration: 420 });
    });
    if (actions) [...actions.children].forEach((key, index) => animate(key, [{ transform: "translateY(26px)" }, { transform: "none" }], { ...late, duration: 280, delay: 760 + index * 50, easing: spring }));
    // The light behind the card turns by script: the arena's low quality tier (a phone's default) stops style sheet animations.
    if (won) animate(fx.querySelector(".cm-rc__rays"), [{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], { duration: 26000, iterations: Infinity });
    else animate(fx.querySelector(".cm-rc__rays"), [{ transform: "translateY(0)" }, { transform: "translateY(214px)" }], { duration: 2600, iterations: Infinity });
  }
  function celebrate() {
    animate(word, [{ transform: "scale(2.6)", opacity: 0 }, { transform: "scale(.9)", opacity: 1, offset: .55 }, { transform: "scale(1.08)", offset: .78 }, { transform: "scale(1)" }], { duration: 460, easing: "cubic-bezier(.2,.8,.3,1)" });
    animate(stage, [{ transform: "none" }, { transform: "translate(3px,-2px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(2px,1px)" }, { transform: "none" }], { duration: 260, delay: 230 });
    animate(fx.querySelector(".cm-rc__ring"), [{ transform: "scale(.2)", opacity: .9 }, { transform: "scale(2.6)", opacity: 0 }], { duration: 700, delay: 230, easing: "ease-out", fill: "backwards" });
    for (let i = 0; i < RESULT_CONFETTI && !reducedMotion; i++) {
      const piece = el("i", "cm-rc__confetti");
      piece.style.cssText = `left:${Math.round(spread(i, 1) * 100)}%;background:${CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]}`;
      fx.append(piece);
      const drift = Math.round((spread(i, 2) - .5) * 80), turn = Math.round(360 + spread(i, 3) * 540);
      const fall = animate(piece, [{ transform: "translate(0,-20px) rotate(0)", opacity: 1 }, { opacity: 1, offset: .8 }, { transform: `translate(${drift}px,240px) rotate(${turn}deg)`, opacity: 0 }],
        { duration: 1500 + spread(i, 4) * 1100, delay: 200 + spread(i, 5) * 500, easing: "cubic-bezier(.3,.2,.6,1)", fill: "both" });
      fall?.finished.then(() => piece.remove(), () => {});
    }
  }
  function mourn() {
    animate(word, [{ transform: "translateY(-90px) rotate(5deg)", opacity: 0 }, { transform: "translateY(0) rotate(-5deg)", opacity: 1, offset: .5 }, { transform: "translateY(-12px) rotate(-1deg)", offset: .7 }, { transform: "translateY(0) rotate(-3deg)" }],
      { duration: 720, easing: "cubic-bezier(.5,0,.7,1)" });
    animate(stage, [{ filter: "brightness(1.5) saturate(1)" }, { filter: "none" }], { duration: 620, easing: "ease-out" });
  }

  return Object.freeze({
    element, standing,
    /** The entrance: call it once the card is on the page. */
    play() {
      if (played || disposed) return;
      played = true;
      element.dataset.played = "true";
      // A finger still tapping attack must not press a key that has just come up under it. The keyboard is not held back.
      if (actions) {
        actions.style.pointerEvents = "none"; setTimeout(() => { actions.style.pointerEvents = ""; }, RESULT_TAP_GUARD_MS);
        // The same finger may lift just after the guard: a click counts only when its press began on the keys.
        let pressed = false; const until = Date.now() + RESULT_TAP_GUARD_MS * 3;
        actions.addEventListener?.("pointerdown", () => { pressed = true; }, true);
        actions.addEventListener?.("click", (event) => { if (event.detail > 0 && !pressed && Date.now() < until) { event.preventDefault(); event.stopPropagation(); } }, true);
      }
      if (won) celebrate(); else mourn();
      follow();
      starNodes.forEach((star, index) => animate(star, [{ transform: "scale(.4) rotate(-90deg)", opacity: 0 }, { transform: "scale(1.5) rotate(8deg)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }],
        { duration: 380, delay: 420 + index * 120, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" }));
      act();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      abort.abort();
      for (const animation of [...running]) animation.cancel();
      running.clear();
      for (const body of bodies) { body.sprite?.dispose(); body.sprite = null; }
    }
  });
}
