// World map: the way in fills 16 seats (WORLD_SIXTEEN_20261218).
//
// Owner 2026-12-18: a trip is 16 entrants. Before the portal, a board of 16 seats: the player's own
// is taken at once, the others fill one by one, unevenly, as people join a room. Each seat is the
// entrant's walker (the picker's standing portraits) and the name they typed. A seat fills with a
// pop and a click; the sixteenth turns the count gold and the board goes. The trip's loading runs
// behind it, so the board adds no wait of its own beyond its few seconds.
//
// Nothing here says who plays a seat: it shows an entrant's seat, name and look, and reads no more.
// Sound is the game's own cm-fx cues; arcade skin tokens (worldMap.css) dress it.

import { uiText as T } from '../text/uiText.js';
import { worldTamerPortrait } from './worldTamerArt.js';

export const WORLD_LOBBY_MS = Object.freeze({ fill: 3400, hold: 650, quick: 450 });

const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };

/**
 * When each of `count` seats fills, in ms from the start (rising). Uneven on purpose: a few join
 * together, then a gap, as a room fills.
 */
export function worldLobbyTimes(random, count, total = WORLD_LOBBY_MS.fill) {
  const gaps = Array.from({ length: count }, () => (random.chance(0.35) ? random.range(0.05, 0.3) : random.range(0.5, 1.6)));
  const sum = gaps.reduce((all, gap) => all + gap, 0) || 1;
  let at = 0;
  return gaps.map(gap => Math.round((at += gap / sum * total)));
}

/** Which seat of the board each entrant takes: the player's is the first, the others in a shuffled order. */
export function worldLobbySeats(random, count) {
  return random.shuffle(Array.from({ length: count }, (_, index) => index + 1));
}

/** The board itself: a head (title and count) and `total` seats, the player's own in the first. */
function buildBoard({ host, player, total, doc }) {
  const make = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const board = make('div', 'wm-lobby');
  board.setAttribute('role', 'status');
  const head = make('div', 'wm-lobby__head');
  const title = make('b', 'wm-lobby__title', T('配對中'));
  const count = make('span', 'wm-lobby__count');
  const now = make('b', '', '1');
  const of = make('span', '', `/${total}`);
  count.append(now, of);
  head.append(title, count);
  const grid = make('div', 'wm-lobby__grid');
  const cells = Array.from({ length: total }, () => { const cell = make('div', 'wm-lobby__seat'); cell.append(make('i', 'wm-lobby__face'), make('span', 'wm-lobby__name')); grid.append(cell); return cell; });
  board.append(head, grid);
  host.append(board);
  function sit(cell, entrant, own = false) {
    const at = worldTamerPortrait(entrant.look), face = cell.firstElementChild;
    face.style.backgroundImage = `url("${at.url}")`;
    // The sheet is 4 x 4 portraits: a cell's place as a share of the three steps between its edges.
    face.style.backgroundPosition = `${at.x / (at.sheet - at.size) * 100}% ${at.y / (at.sheet - at.size) * 100}%`;
    cell.lastElementChild.textContent = entrant.name;
    cell.dataset.taken = 'true';
    if (own) cell.dataset.own = 'true';
  }
  sit(cells[0], player, true);
  let gone = false, finish = null;
  const timers = new Set();
  const later = (ms, work) => { const id = setTimeout(() => { timers.delete(id); if (!gone) work(); }, ms); timers.add(id); };
  const done = new Promise(resolve => { finish = resolve; });
  function full(quick) {
    title.textContent = T('出發！');
    board.dataset.full = 'true';
    cue(count, 'levelup');
    later(quick ? 120 : WORLD_LOBBY_MS.hold, finish);
  }
  /** The other entrants take their seats at `times` (ms), in `seats` order; the last one fills the board. */
  function fill(entrants, times, seats, quick) {
    let filled = 1;
    entrants.forEach((entrant, index) => {
      later(quick ? Math.round(WORLD_LOBBY_MS.quick * (index + 1) / entrants.length) : times[index], () => {
        const cell = cells[seats[index]] ?? cells[index + 1];
        sit(cell, entrant);
        filled++; now.textContent = String(filled);
        if (!quick) cue(cell, 'toggle');
        if (filled >= total) full(quick);
      });
    });
    if (!entrants.length) later(0, () => full(quick));
  }
  function dispose() { gone = true; for (const id of timers) clearTimeout(id); timers.clear(); board.remove(); finish?.(); }
  return { board, title, count, now, of, fill, done, dispose };
}

/**
 * host: the mode's root. player: { name, look }. entrants: rollWorldEntrants(). times / seats: from the two
 * functions above. quick: QA runs and reduced motion fill the board at once.
 * Returns { done: Promise (the board is full and has been seen), dispose() }.
 */
export function openWorldLobby({ host, player, entrants, times, seats, quick = false, doc = host.ownerDocument }) {
  const board = buildBoard({ host, player, total: entrants.length + 1, doc });
  board.fill(entrants, times, seats, quick);
  return Object.freeze({ done: board.done, dispose: board.dispose });
}

/**
 * The trip server's wait (WORLD_ONLINE_20261218): only "matching" and how long, never who or how many came; when the
 * trip starts, fill(board, ownSeat) seats all of them at once (board: the start's [{ seat, name, look }]).
 * fillBy: when the wait ends, on this device's Date.now (the server says how long is left, not its own time).
 * Returns { fill(board, ownSeat) -> Promise (the full board has been seen), dispose() }.
 */
export function openWorldMatching({ host, player, fillBy = null, seats = 16, quick = false, clock = () => Date.now(), doc = host.ownerDocument }) {
  const board = buildBoard({ host, player, total: seats, doc });
  const countdown = () => {
    const left = fillBy === null ? null : Math.max(0, Math.ceil((fillBy - clock()) / 1000));
    board.now.textContent = left === null ? '…' : `0:${String(Math.min(59, left)).padStart(2, '0')}`;
    board.of.textContent = '';
  };
  countdown();
  const ticker = setInterval(countdown, 250);
  return Object.freeze({
    /** A seat is held: the wait ends at this Date.now. */
    waitUntil(at) { fillBy = at; countdown(); },
    fill(entries, ownSeat) {
      clearInterval(ticker);
      board.now.textContent = '1'; board.of.textContent = `/${entries.length}`;
      const others = entries.filter(entry => entry.seat !== ownSeat);
      board.fill(others, others.map((_, index) => Math.round(900 * (index + 1) / others.length)), others.map((_, index) => index + 1), quick);
      return board.done;
    },
    dispose() { clearInterval(ticker); board.dispose(); }
  });
}
