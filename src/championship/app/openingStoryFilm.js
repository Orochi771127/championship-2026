// The picture of the New Game opening: silent films and stills behind the words, in the shape of the screen.
//
// One frame holds everything that belongs to the picture. Its own units are the film's (1080 x 1920; the
// sideways films show more on both sides of the same middle), so anything the game lays on the film (the
// poster's words, the eight eggs, the egg in the player's hands) is placed once and fits every screen.
// The films are muted and carry no words. Nothing here knows the save, the router or a game ticker.
import {OPENING_EGG_NESTS, OPENING_FILM_CLIPS, OPENING_FILM_HEIGHT as HEIGHT, OPENING_FILM_WIDTH, openingFilmSrc, openingStillSrc} from './openingStoryScript.js';

/** The picture fills the screen up to this enlargement; a squarer screen keeps a dark edge instead of losing more of it. */
export const OPENING_FILM_MAX_ZOOM = 1.4;
/** How much closer a sideways picture may come to put its subject beside the words. */
const ASIDE_ZOOM = 1.25;
/** A quiet page turns itself after this long when its film cannot play. */
const STILL_MS = 2600;
/** No new frame for this long on a quiet page: the line is too slow, the story goes on. */
const STALL_MS = 9000;

export const openingFilmShape = (width, height) => width >= height ? 'landscape' : 'portrait';

/** Where the frame lies on a screen: scale and offset of the 1080 x 1920 middle. `focus` = { rect, free } puts a part of the picture in the free part of the screen. */
export function openingFilmPlace({width, height, shape, focus = null}) {
  const wide = OPENING_FILM_WIDTH[shape];
  const fit = Math.min(width / wide, height / HEIGHT), cover = Math.max(width / wide, height / HEIGHT);
  let scale = Math.min(cover, fit * OPENING_FILM_MAX_ZOOM), x = (width - 1080 * scale) / 2;
  const spare = HEIGHT * scale - height;
  let y = spare > 0 ? -spare * .3 : -spare / 2;
  if (focus) {
    const [x0, y0, x1, y1] = focus.rect, [left, top, right, bottom] = focus.free;
    scale = Math.max(scale, Math.min((right - left) / (x1 - x0), (bottom - top) / (y1 - y0)));
    // Sideways the subject moves aside for the words; a little closer, so the picture still reaches both edges.
    const middle = (left + right) / 2, centre = (x0 + x1) / 2, far = 540 + wide / 2;
    if (shape === 'landscape') scale = Math.max(scale, Math.min(cover * ASIDE_ZOOM, (width - middle) / (far - centre)));
    x = middle - centre * scale;
    if (shape === 'landscape') x = Math.min(Math.max(x, width - far * scale), (wide / 2 - 540) * scale);
    // The picture never leaves a gap above itself; the panel covers what is under it.
    y = Math.min(0, bottom - y1 * scale - Math.max(0, (bottom - top - (y1 - y0) * scale) / 2));
    if (shape === 'landscape') y = Math.max(y, height - HEIGHT * scale);
  }
  return {scale, x, y};
}

/** The egg's name, the key and the words under the box, in pixels: they do not shrink with a small phone. */
const BOX_WORDS = 282;
/** The camera on the box of eggs, for the page that brings it and the choice that follows: sideways the words stand on the right. */
export function openingBoxLook(form) {
  const {box, eyes} = OPENING_EGG_NESTS[form === 'catgirl' ? 'catgirl' : 'cat'];
  return (width, height, shape) => shape === 'landscape' ? {rect: box, free: [0, 0, width * .54, height]}
    : {rect: [box[0], eyes - 140, box[2], box[3]], free: [0, 0, width, Math.min(height * .72, height - BOX_WORDS)]};
}

/**
 * form()       'cat' | 'catgirl', for the clips that exist once per look
 * reduced()    true: nothing moves, each page shows its own last picture
 * listen({ onTime, onEnd, onFailed }) replaces who hears it:
 *   onTime(clip, seconds)  every shown frame (the sounds and the live words hang on it)
 *   onEnd(film, {seen})    the asked range is over; seen: false when its film could not play (a still stood there instead)
 *   onShown()              a film is on the screen again
 *   onFailed()             a film could not be loaded; the story stays readable
 */
export function createOpeningStoryFilm({doc = globalThis.document, form = () => 'cat', reduced = () => false} = {}) {
  let heard = {};
  const onTime = (...row) => heard.onTime?.(...row), onEnd = (...row) => heard.onEnd?.(...row), onFailed = () => heard.onFailed?.();
  const win = doc.defaultView;
  const el = (tag, name) => { const node = doc.createElement(tag); node.className = name; return node; };
  const root = el('div', 'cm-film'), frame = el('div', 'cm-film__frame'), layer = el('div', 'cm-film__layer');
  root.dataset.film = 'loading';
  frame.append(layer); root.append(frame);
  let shape = 'portrait', focus = null, film = null, still = null, disposed = false, ended = false, turns = false, queued = null;
  let locked = false, releasing = null, room = null;
  let frameHandle = null, frameKind = null, endTimer = null, stallTimer = null, lastTime = -1, front = null, picture = null;

  // Two players: the one on screen and the next clip, already loading.
  const decks = [0, 1].map(() => {
    const video = el('video', 'cm-film__video');
    video.setAttribute('aria-hidden', 'true'); video.tabIndex = -1;
    video.muted = true; video.defaultMuted = true; video.playsInline = true; video.preload = 'none'; video.disablePictureInPicture = true;
    for (const name of ['muted', 'playsinline', 'webkit-playsinline']) video.setAttribute(name, '');
    const deck = {video, src: '', clip: null, failed: false, wanted: null, asked: null, tries: 0};
    video.addEventListener('loadedmetadata', () => { if (deck.wanted !== null) go(deck, deck.wanted); });
    video.addEventListener('loadeddata', () => { if (!disposed) reveal(deck); });
    video.addEventListener('seeked', () => {
      if (disposed) return;
      // Safari may drop a jump made before the first picture: it answers "there" and stands at 0. Ask again.
      if (deck.asked !== null && Math.abs(video.currentTime - deck.asked) > .5 && deck.tries < 3) { deck.tries += 1; go(deck, deck.asked); return; }
      deck.asked = null; reveal(deck);
    });
    video.addEventListener('error', () => { if (!disposed && deck.src) { deck.failed = true; if (film && deckOf(film) === deck) failed(); } });
    frame.insertBefore(video, layer);
    return deck;
  });
  const empty = video => { video.pause(); if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load?.(); } };
  const srcOf = clip => openingFilmSrc(clip, shape, form());
  function deckOf({clip}) { const src = srcOf(clip); return decks.find(deck => deck.src === src) ?? null; }
  /** A player nobody needs now: neither on screen nor fetching the page's own film. */
  const spare = () => decks.find(item => item !== front && !(film && item.src === srcOf(film.clip)));
  function load(clip, {retry = false} = {}) {
    const src = srcOf(clip), known = decks.find(deck => deck.src === src);
    if (known && !(retry && known.failed)) return known;
    // One lost request must not lose the film: the next page asks again.
    if (known) known.src = '';
    const deck = spare() ?? decks.find(item => item !== front);
    deck.video.pause(); deck.src = src; deck.clip = clip; deck.failed = false; deck.wanted = null; deck.asked = null; delete deck.video.dataset.front;
    deck.video.preload = 'auto'; deck.video.src = src; deck.video.load?.();
    return deck;
  }
  function seek(deck, seconds) { deck.tries = 0; go(deck, seconds); }
  function go(deck, seconds) {
    deck.wanted = seconds;
    if (deck.video.readyState < 1) return;
    try { deck.asked = seconds; deck.video.currentTime = seconds; deck.wanted = null; } catch { /* metadata not ready; applied on loadedmetadata */ }
  }
  /** The asked film comes to the front once it can show its own picture, never a black one. */
  function reveal(deck) {
    if (!film || deckOf(film) !== deck || deck.wanted !== null || deck.video.seeking || deck.video.readyState < 2) return;
    if (front !== deck) { front = deck; for (const item of decks) if (item === deck) item.video.dataset.front = 'true'; else { delete item.video.dataset.front; item.video.pause(); } }
    root.dataset.film = 'ready'; heard.onShown?.();
    clearPicture();
    if (queued) { const clip = queued; queued = null; void preload(clip); }
  }
  function clearPicture() { if (still) return; picture?.remove(); picture = null; }

  const stopTimers = () => { clearTimeout(endTimer); clearTimeout(stallTimer); endTimer = stallTimer = null; };
  function stopWatch() {
    if (frameHandle === null) return;
    if (frameKind === 'video') front?.video.cancelVideoFrameCallback?.(frameHandle); else win?.cancelAnimationFrame?.(frameHandle);
    frameHandle = null; frameKind = null;
  }
  function finish(seen = false) { if (disposed || ended || !film) return; ended = true; stopTimers(); deckOf(film)?.video.pause(); root.dataset.hold = 'true'; onEnd(film, {seen}); }
  function failed() {
    root.dataset.film = 'failed'; onFailed(); stopWatch(); stopTimers();
    endTimer = setTimeout(() => finish(), STILL_MS);
  }
  /** Only a page that turns by itself gives up on a slow film; a page with words simply waits for its picture. */
  function stall() { clearTimeout(stallTimer); if (!ended && turns) stallTimer = setTimeout(() => { if (!doc.hidden) finish(); else stall(); }, STALL_MS); }
  function watch(deck) {
    stopWatch(); if (disposed || !film || ended) return;
    const check = (now, meta) => {
      frameHandle = null; if (disposed || !film || ended || deckOf(film) !== deck) return;
      // While the player jumps, the old picture may still arrive: it says nothing about this page.
      if (deck.video.seeking || deck.wanted !== null) { watch(deck); return; }
      const {clip, range, loop} = film, at = meta?.mediaTime ?? deck.video.currentTime;
      if (front === deck && at !== lastTime && at >= range[0] - .3) {
        lastTime = at; stall(); onTime(clip, at);
      }
      // A frame and a half before the boundary, so the next scene never flashes.
      if (at >= range[1] - .06) {
        if (!loop) {
          deck.video.pause();
          // A phone that hung at the boundary is already in the next scene: back to this page's last picture.
          if (at > range[1] + .1) seek(deck, Math.max(range[0], range[1] - .08));
          finish(true); return;
        }
        seek(deck, range[0]);
      }
      watch(deck);
    };
    if (typeof deck.video.requestVideoFrameCallback === 'function') { frameKind = 'video'; frameHandle = deck.video.requestVideoFrameCallback(check); }
    else { frameKind = 'frame'; frameHandle = win ? win.requestAnimationFrame(() => check()) : null; }
  }
  function start({again = false} = {}) {
    if (disposed || !film) return;
    const deck = load(film.clip, {retry: !again}), [from, to] = film.range, at = deck.video.currentTime, rest = film.still ?? Math.max(from, to - .12);
    if (deck.failed) { failed(); return; }
    root.dataset.hold = String(ended);
    // The page before belongs to another film: it does not play on behind the new words.
    if (front && front !== deck) front.video.pause();
    if (reduced()) {
      deck.video.pause(); seek(deck, rest); reveal(deck);
      if (!ended) { stopTimers(); endTimer = setTimeout(() => finish(), STILL_MS); }
      return;
    }
    // Straight on from the page before; otherwise jump to this page's first picture.
    const inside = deck === front && deck.wanted === null && at >= from - .25 && at < to - .1;
    if (!inside && !(again && (deck.wanted !== null || at >= from && at <= to + .1))) seek(deck, from);
    reveal(deck);
    if (ended || doc.hidden) return;
    stall();
    const playing = deck.video.play();
    // A phone that saves power may refuse to play by itself: show the page's own picture instead.
    if (playing?.then) playing.then(() => watch(deck), error => {
      if (disposed || !film || ended || deckOf(film) !== deck || error?.name === 'AbortError') return;
      seek(deck, rest); stopTimers(); endTimer = setTimeout(() => finish(), STILL_MS);
    });
    watch(deck);
  }

  function place(animate = false) {
    const width = root.clientWidth, height = root.clientHeight; if (!width || !height) return;
    const next = locked ? shape : openingFilmShape(width, height);
    if (next !== shape || !frame.style.width) {
      const before = shape; shape = next; root.dataset.shape = shape;
      const wide = OPENING_FILM_WIDTH[shape];
      frame.style.width = '1080px'; frame.style.height = `${HEIGHT}px`;
      root.style.setProperty('--film-wide', `${wide}px`); root.style.setProperty('--film-left', `${(1080 - wide) / 2}px`);
      if (before !== shape && still) showStill();
      if (before !== shape && film) turn();
    }
    const spot = openingFilmPlace({width, height, shape, focus: focus?.(width, height, shape) ?? null});
    frame.dataset.move = String(animate);
    frame.style.transform = `translate(${spot.x.toFixed(2)}px, ${spot.y.toFixed(2)}px) scale(${spot.scale.toFixed(5)})`;
    root.style.setProperty('--film-scale', spot.scale.toFixed(5));
    // Where the picture ends above the panel, it fades out instead of stopping at a line.
    const end = spot.y + HEIGHT * spot.scale; root.dataset.short = String(end < height - 1); root.style.setProperty('--film-end', `${end.toFixed(1)}px`);
  }
  /** The phone was turned: the same moment, in the other shape. */
  function turn() {
    const [from, to] = film.range, last = Math.max(from, to - .08), at = ended ? last : front?.clip === film.clip ? front.video.currentTime : from;
    seek(load(film.clip), Math.max(from, Math.min(at, last))); start({again: true});
  }
  function showStill() {
    const image = el('img', 'cm-film__still'); image.alt = ''; image.draggable = false; image.decoding = 'async'; image.src = openingStillSrc(still, shape);
    const old = picture; picture = image; frame.insertBefore(image, layer);
    const done = () => { if (old && old !== picture) old.remove(); };
    if (image.decode) image.decode().then(done, done); else done();
  }
  /** The keyboard is closing: the picture may change shape again once the screen has its height back (or after a second). */
  function release() {
    if (!locked || !releasing) return;
    if (root.clientWidth === room.width && root.clientHeight < room.height * .9 && Date.now() < releasing.until) return;
    clearTimeout(releasing.timer); locked = false; releasing = null; room = null; place();
  }
  const resized = () => { place(); release(); };
  const observer = win?.ResizeObserver ? new win.ResizeObserver(resized) : null;
  observer?.observe(root); win?.addEventListener('resize', resized);
  function visibility() {
    if (disposed || !film) return;
    if (doc.hidden) { stopWatch(); for (const {video} of decks) video.pause(); }
    else if (!ended) start({again: true});
  }
  doc.addEventListener('visibilitychange', visibility);

  /**
   * Load a clip ahead, in this screen's shape. A phone fetches nothing for a film that was never played, so it is
   * started and stopped unseen. Resolves when the first picture can be shown (or never will). On a slow line the
   * page's own film comes first: the next one waits its turn.
   */
  function preload(clip, from = 0) {
    place(); if (disposed || !OPENING_FILM_CLIPS[clip]) return Promise.resolve();
    if (!deckOf({clip}) && !spare()) { queued = clip; return Promise.resolve(); }
    const deck = load(clip), {video, src} = deck, shown = () => film && deckOf(film) === deck;
    if (deck.failed || video.readyState >= 3 || shown()) return Promise.resolve();
    return new Promise(resolve => {
      const done = () => { for (const name of ['canplay', 'error']) video.removeEventListener(name, done); resolve(); };
      for (const name of ['canplay', 'error']) video.addEventListener(name, done);
      const started = video.play();
      started?.then(() => { if (!disposed && deck.src === src && !shown()) { video.pause(); seek(deck, from); } done(); }, error => { if (error?.name !== 'AbortError') done(); });
    });
  }

  return Object.freeze({
    root, layer,
    get shape() { return shape; },
    /** Play a page's part of a film; the picture stays on its last frame. `turns`: something waits for its end, so a stuck film ends too. */
    play(next, {turns: waited = false} = {}) { stopWatch(); stopTimers(); turns = waited; queued = null; still = null; film = next; ended = false; lastTime = -1; place(); start(); },
    /** A picture that waits for the player. */
    still(name) { stopWatch(); stopTimers(); film = null; still = name; for (const {video} of decks) video.pause(); place(); showStill(); },
    preload,
    listen(next) { heard = next ?? {}; },
    /** focus(width, height, shape) => { rect, free } | null: the camera moves to a part of the picture. */
    look(next, {animate = false} = {}) { focus = next; place(animate); },
    /** While the player types, the keyboard must not turn the picture sideways. */
    lock(on) {
      if (releasing) { clearTimeout(releasing.timer); releasing = null; }
      if (on) { if (!locked) room = {width: root.clientWidth, height: root.clientHeight}; locked = true; return; }
      if (!locked) { place(); return; }
      releasing = {until: Date.now() + 1000, timer: setTimeout(release, 1010)}; release();
    },
    place,
    /** Only the film on the screen keeps its data; the next `play` or `preload` loads again. */
    trim() { for (const deck of decks) if (deck !== front && deck.src) { deck.src = ''; deck.clip = null; deck.wanted = deck.asked = null; empty(deck.video); } },
    dispose() {
      if (disposed) return; disposed = true; stopWatch(); stopTimers(); clearTimeout(releasing?.timer); observer?.disconnect(); win?.removeEventListener('resize', resized);
      doc.removeEventListener('visibilitychange', visibility);
      for (const {video} of decks) empty(video);
      root.remove();
    }
  });
}
