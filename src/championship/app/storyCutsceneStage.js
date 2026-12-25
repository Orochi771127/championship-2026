// StoryCutsceneStage (Owner 2026-10-28): a one-screen cinematic stage that plays
// a validated story chapter (futureSystemsPort.js) beat by beat. The opening
// prologue uses it today; story-mode chapters reuse it unchanged.
//
// DOM only: no save, RNG, router or ticker. Motion is CSS (panel entry, Ken
// Burns, typewriter); the stage only flips states and keeps two timers, one
// for "typing finished" and one optional auto-advance hold per beat.

const TYPE_MS = 34;

function graphemes(text) {
  if (typeof Intl?.Segmenter === "function") return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map(s => s.segment);
  return Array.from(text);
}

/**
 * host       element the stage replaces its children with
 * chapter    validated chapter ({ chapterId, beats:[{ speaker, text, illustration, cameraEffect, choices, autoAdvanceMs }] })
 * labels     { chapter, skip, tapToContinue, narrator, ariaLabel }
 * resolveText / resolveSpeaker   locale hooks applied when a beat is shown
 * onComplete(result)  after the last beat (result.choices holds picked choice ids)
 * onSkip()    the skip key; defaults to onComplete
 * rootClass   extra classes on the root (the opening keeps .cm-opening-story)
 * panels      false: the chapter brings its own backdrop, so no comic panels
 *             or signal glyph are drawn (the New Game opening, 2026-11-03)
 * startAt     the beat to open on (an interrupted reading resumes there)
 * onBeat(index, beat)            after a beat is shown
 * onChoice(id, beat, index)      when a choice is picked, before advancing
 * skipTo(index) => index | null  a later beat the skip key must still show
 *             (a choice the player has not made yet); null finishes
 * paceOf(index) => { start, line2 }   milliseconds the words (and their second line) wait, so a
 *             picture can land before the sentence about it; a tap still shows everything at once
 */
export function createStoryCutsceneStage({ host, chapter, labels = {}, onComplete = () => {}, onSkip = null,
  resolveText = text => text, resolveSpeaker = speaker => speaker, rootClass = "", doc = globalThis.document,
  panels: showPanels = true, startAt = 0, onBeat = null, onChoice = null, skipTo = null, paceOf = null } = {}) {
  if (!host || !chapter?.beats?.length) throw new TypeError("STORY_STAGE_REQUIRES_HOST_AND_CHAPTER");
  const el = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const root = el("section", `cm-cutscene ${rootClass}`.trim());
  root.tabIndex = 0;
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", labels.ariaLabel ?? labels.chapter ?? chapter.chapterId);
  root.dataset.chapterId = chapter.chapterId;
  root.dataset.storyStage = "playing";

  const sky = el("div", "cm-cutscene__sky");
  sky.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 10; i++) { const spark = el("i", "cm-cutscene__spark"); spark.style.setProperty("--s", String(i)); sky.append(spark); }

  const top = el("header", "cm-cutscene__top");
  const kicker = el("p", "cm-cutscene__chapter cm-vn__chapter", labels.chapter ?? "");
  const controls = el("div", "cm-cutscene__controls cm-vn__controls");
  const skip = el("button", "cm-cutscene__skip cm-vn__key cm-vn__key--skip");
  skip.type = "button";
  skip.dataset.storyAction = "skip";
  skip.append(el("span", "", labels.skip ?? "Skip"));
  controls.append(skip);
  top.append(kicker, controls);

  const panels = el("div", "cm-cutscene__panels");
  // The dialogue box, the name plate, the keys and the choices are story mode's own (ui/storyVn.css).
  const dialogue = el("div", "cm-cutscene__dialogue cm-vn__box");
  const plate = el("div", "cm-vn__plate"), speaker = el("p", "cm-cutscene__speaker cm-vn__name");
  plate.append(speaker);
  const line = el("p", "cm-cutscene__line cm-vn__line");
  line.setAttribute("aria-live", "polite");
  const choiceRow = el("div", "cm-cutscene__choices cm-vn__choices");
  // The words "tap to continue" stay until the reader has turned one page; the arrow says the rest.
  const hint = el("span", "cm-cutscene__hint", labels.tapToContinue ?? ""), cue = el("span", "cm-vn__cue");
  hint.setAttribute("aria-hidden", "true"); cue.setAttribute("aria-hidden", "true");
  dialogue.append(plate, line, hint, cue);
  root.append(sky, top, panels, dialogue, choiceRow);
  host.replaceChildren(root);
  host.hidden = false;

  let index = -1, disposed = false, finishing = false, typingTimer = null, holdTimer = null;
  const picked = [];
  const clearTimers = () => { clearTimeout(typingTimer); clearTimeout(holdTimer); typingTimer = holdTimer = null; };
  const beat = () => chapter.beats[index];

  function renderPanels(art, effect) {
    if (!showPanels) { panels.dataset.count = "0"; panels.dataset.backdrop = "external"; panels.setAttribute("aria-hidden", "true"); panels.replaceChildren(); return; }
    // A text-only beat keeps the stage alive with a signal rather than a void.
    const figures = art.length ? art.map((picture, i) => {
      const figure = el("figure", "cm-cutscene__panel");
      figure.style.setProperty("--i", String(i));
      if (picture.slot) figure.dataset.slot = picture.slot;
      const frame = el("div", "cm-cutscene__frame"), img = el("img", "");
      img.src = picture.src; img.alt = ""; img.draggable = false; img.decoding = "async";
      if (picture.width) img.width = picture.width;
      if (picture.height) img.height = picture.height;
      if (picture.slot) img.dataset.comicSlot = picture.slot;
      frame.append(img); figure.append(frame);
      return figure;
    }) : [(() => { const signal = el("div", "cm-cutscene__signal"); signal.append(el("span", "cm-cutscene__signal-ring"), el("span", "cm-cutscene__signal-ring"), el("span", "cm-cutscene__signal-glyph", "✉")); return signal; })()];
    panels.dataset.count = String(art.length);
    panels.dataset.camera = effect;
    panels.setAttribute("aria-hidden", "true");
    panels.replaceChildren(...figures);
  }

  /** Returns when the last character appears, in typing steps. */
  function renderLine(text, { start = 0, line2 = 0 } = {}) {
    line.replaceChildren();
    line.setAttribute("aria-label", text);
    const characters = graphemes(text);
    let step = start / TYPE_MS;
    characters.forEach(character => {
      if (character === "\n") { line.append(el("br")); step = Math.max(step, line2 / TYPE_MS); return; }
      const glyph = el("span", "cm-cutscene__char", character);
      glyph.style.setProperty("--c", String(Number(step.toFixed(2)))); step += 1;
      glyph.setAttribute("aria-hidden", "true");
      line.append(glyph);
    });
    return step;
  }

  function show(next) {
    if (disposed) return;
    clearTimers();
    index = next;
    const current = beat();
    root.dataset.beat = String(index);
    root.dataset.typing = "true"; dialogue.dataset.phase = "typing";
    root.dataset.lastBeat = String(index === chapter.beats.length - 1);
    const holdMs = current.autoAdvanceMs ?? 0;
    root.style.setProperty("--beat-ms", `${Math.max(4000, holdMs + 1500)}ms`);
    renderPanels(current.illustration, current.cameraEffect);
    const who = current.speaker ? resolveSpeaker(current.speaker) : labels.narrator ?? "";
    speaker.textContent = who;
    plate.hidden = !who;
    const count = renderLine(resolveText(current.text), paceOf?.(index) ?? undefined);
    choiceRow.replaceChildren(...current.choices.map(choice => {
      const button = el("button", "cm-cutscene__choice cm-vn__choice", resolveText(choice.label));
      button.type = "button";
      button.dataset.storyChoice = choice.id;
      button.addEventListener("click", event => {
        event.stopPropagation();
        if (root.dataset.typing === "true" || disposed || finishing) return;
        picked.push(choice.id); onChoice?.(choice.id, current, index); advance(choice.next);
      });
      return button;
    }));
    choiceRow.hidden = current.choices.length === 0;
    typingTimer = setTimeout(finishTyping, count * TYPE_MS + 240);
    onBeat?.(index, current);
  }

  function finishTyping() {
    if (disposed || index < 0) return;
    clearTimeout(typingTimer); typingTimer = null;
    root.dataset.typing = "false"; dialogue.dataset.phase = "done";
    const current = beat();
    if (current.autoAdvanceMs && !current.choices.length && !doc.hidden) holdTimer = setTimeout(() => advance(), current.autoAdvanceMs);
  }

  function advance(target = null) {
    if (disposed || finishing) return;
    const next = target ?? index + 1;
    if (next >= chapter.beats.length) { finish(onComplete); return; }
    show(next);
  }

  function tap() {
    if (disposed || finishing || index < 0) return;
    if (root.dataset.typing === "true") { finishTyping(); return; }
    if (beat().choices.length) return;
    hint.remove();
    advance();
  }

  function finish(callback) {
    if (finishing) return;
    finishing = true;
    clearTimers();
    root.dataset.storyStage = "leaving";
    // The fade is CSS; the callback runs once it has had time to play.
    setTimeout(() => { if (disposed) return; dispose(); callback({ chapterId: chapter.chapterId, choices: Object.freeze([...picked]) }); }, 360);
  }

  function visibility() {
    if (doc.hidden) { clearTimeout(holdTimer); holdTimer = null; }
    else if (root.dataset.typing === "false" && !holdTimer && !finishing && index >= 0) finishTyping();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimers();
    doc.removeEventListener("visibilitychange", visibility);
    root.remove();
  }

  root.addEventListener("click", event => { if (!event.target.closest?.("button")) tap(); });
  root.addEventListener("keydown", event => {
    if (event.target.closest?.("button")) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tap(); }
  });
  skip.addEventListener("click", () => {
    if (disposed || finishing) return;
    const target = skipTo?.(index);
    if (Number.isInteger(target) && target > index && target < chapter.beats.length) { show(target); return; }
    finish(onSkip ?? onComplete);
  });
  doc.addEventListener("visibilitychange", visibility);

  return Object.freeze({
    root,
    /** Start at the first beat (callers may hold the stage while art loads). */
    start() {
      if (disposed || index >= 0) return;
      root.focus({ preventScroll: true });
      show(Number.isInteger(startAt) && startAt > 0 && startAt < chapter.beats.length ? startAt : 0);
    },
    tap,
    /** Show a beat directly: the previous page, or the first one on replay. */
    goTo(next) { if (!disposed && !finishing && index >= 0 && Number.isInteger(next) && next >= 0 && next < chapter.beats.length) show(next); },
    getBeatIndex: () => index,
    dispose
  });
}
