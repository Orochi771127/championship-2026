// World map: the HUD's supplies, card hand, trip level and news (batch 1, 2026-12-01).
//
// Batches 2-3 made the rules (worldItems.js, worldTeams.js); this is how a player reaches them.
//  - Supplies: over the card hand, one round arcade key per supply the tamer holds, its count on a badge and the
//    1.5 s gap between two uses as a sweep. A key that would do nothing (a full bar, a partner
//    still standing for the wake-up shot) refuses with a shake; the wake-up shot pulses while
//    the partner is down. Keys 1, 2, 3 (Q is recall, Space dodge).
//  - Cards: the tamer's hand of three at the bottom, the auto battle's cards and art
//    (skill-cards-r1, skillCardText). A card is thrown at a point of the ground, as the
//    Owner asked for the hand (2026-11-18: lift it and throw it): drag it up onto the field
//    and let go where it should land, or tap it (it lifts and shows where it would land)
//    and tap the ground, or tap it again to throw it at the nearest foe (a foe card) or at
//    your own feet (the others). The scene draws the reach and the landing ring while you
//    aim. Keys Z, X, C throw at the mouse.
//  - Trip level: a badge and its experience bar, top left; a level-up pops it.
//  - News: three short lines under it (other entrants, pick-ups, a boss down), gone after 5 s.
//  - Who is left (WORLD_SIXTEEN_20261218): a count beside the zone's name, "12/16". It drops with a
//    bump and a click each time an entrant falls or gets out, wherever on the trip that happens.
//    An entrant's name is shown as it is, never translated: it is a player's name.
// Sound is the game's own cm-fx cues. Everything runs on the frames the session hands over:
// no timers, no frame callbacks of its own (migration firewall).

import { uiText as T } from '../text/uiText.js';
import { skillCardText } from '../text/skillCardText.js';
import { WORLD_ITEMS, WORLD_ITEM_RULES, WORLD_FOE_CARDS, worldCardRadius } from './worldItems.js';
import { worldEntrantsLeft } from './worldEntrants.js';

const CARD_ART_BASE = 'assets/production/ui/skill-cards-r1/';
// ITEM_ICON_STYLE_20261214: the three quick items are drawn as the items themselves (the same pictures the pick-up shows).
const SUPPLY_VIEW = Object.freeze({
  'supply:vigor': Object.freeze({ art: 'assets/production/partner-supplements-r1/vigor.png', key: '1', name: () => T('元氣飲') }),
  'field:medkit': Object.freeze({ art: 'assets/production/ui/world-loot-r1/first-aid-kit_128.webp', key: '2', name: () => T('急救包') }),
  'field:revive': Object.freeze({ art: 'assets/production/ui/world-loot-r1/revive-needle_128.webp', key: '3', name: () => T('喚醒針') })
});
const LOOT_NAME = Object.freeze({ ...Object.fromEntries(Object.entries(SUPPLY_VIEW).map(([id, view]) => [id, view.name])),
  'shop:wound': () => T('傷藥'), 'shop:medicine': () => T('藥品') });
export const WORLD_CARD_KEYS = Object.freeze(['z', 'x', 'c']);
const THROW_LIFT_PX = 48;      // a card dragged this far above where it was pressed is on the field
const FEED_SECONDS = 5, FEED_LINES = 3;

/** What a news line says for an event, or null. tone: good | bad | info. */
export function worldNewsLine(event) {
  const name = event.name ?? '';
  switch (event.type) {
    case 'RIVAL_ENTER': return { text: T('{name} 來了', { name }), tone: 'info' };
    case 'RIVAL_HOSTILE': return { text: T('{name} 盯上你了', { name }), tone: 'bad' };
    case 'RIVAL_CALM': return { text: T('{name} 走了', { name }), tone: 'info' };
    case 'RIVAL_DEFEATED': return event.by === 'P' ? { text: T('擊倒 {name}', { name }), tone: 'good' }
      : event.byName ? { text: T('{a} 擊倒 {b}', { a: event.byName, b: name }), tone: 'info' } : { text: T('{name} 倒下', { name }), tone: 'info' };
    case 'RIVAL_EXTRACTED': return { text: T('{name} 撤離了', { name }), tone: 'info' };
    case 'PICKUP': return event.kind === 'CHARGE' ? { text: T('卡片 +1'), tone: 'good' }
      : LOOT_NAME[event.itemId] ? { text: `+ ${LOOT_NAME[event.itemId]()}`, tone: 'good' } : null;
    case 'BOSS_DOWN': return { text: T('王倒下了'), tone: 'good' };
    case 'PARTNER_DOWN': return { text: T('搭檔倒下'), tone: 'bad' };
    case 'PARTNER_UP': return { text: T('搭檔醒了'), tone: 'good' };
    case 'LEVEL_UP': return { text: T('Lv {n}！', { n: event.level }), tone: 'good' };
    default: return null;
  }
}

/** Would a supply do anything now (the battle refuses the same cases). */
export function worldSupplyHelps(id, state) {
  const use = WORLD_ITEMS[id]?.use, tamer = state.tamer, mate = state.partner;
  if (use === 'HEAL_PARTNER') return mate.hp > 0 && mate.hp < mate.maxHp;
  if (use === 'HEAL_TAMER') return tamer.hp < tamer.maxHp;
  if (use === 'REVIVE') return mate.hp <= 0;
  return false;
}

/**
 * Where a card lands when it is not aimed: a foe card at the target the partner is told to hit,
 * else the nearest foe in reach, else just ahead; another card at the tamer, or between tamer and
 * partner when both fit in its ring.
 */
export function worldCardAutoTarget(card, state, rules = WORLD_ITEM_RULES) {
  const tamer = state.tamer, reach = rules.cards.reach;
  if (WORLD_FOE_CARDS.includes(card.kind)) {
    const alive = state.enemies.filter(body => body.hp > 0 && Math.hypot(body.x - tamer.x, body.y - tamer.y) <= reach);
    const focus = alive.find(body => body.id === state.focusId);
    const near = focus ?? alive.sort((a, b) => Math.hypot(a.x - tamer.x, a.y - tamer.y) - Math.hypot(b.x - tamer.x, b.y - tamer.y))[0];
    if (near) return { x: near.x, y: near.y };
    return { x: tamer.x, y: tamer.y + 60 };
  }
  const mate = state.partner;
  if (mate.hp > 0 && Math.hypot(mate.x - tamer.x, mate.y - tamer.y) <= worldCardRadius(card.kind, rules) * 1.6)
    return { x: (mate.x + tamer.x) / 2, y: (mate.y + tamer.y) / 2 };
  return { x: tamer.x, y: tamer.y };
}

/** A point clamped to the tamer's throwing reach. */
export function worldCardClamp(point, state, rules = WORLD_ITEM_RULES) {
  const tamer = state.tamer, dx = point.x - tamer.x, dy = point.y - tamer.y, far = Math.hypot(dx, dy), reach = rules.cards.reach;
  if (far <= reach) return { x: point.x, y: point.y };
  return { x: tamer.x + dx / far * reach, y: tamer.y + dy / far * reach };
}

const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };
const nudge = node => { node.classList.remove('wm-shake'); void node.offsetWidth; node.classList.add('wm-shake'); };

/**
 * hud: the session's HUD. battle() / scene(): the current zone's.
 * reducedMotion: keep the state changes, drop the flight.
 */
export function mountWorldHud({ hud, battle, scene, signal, reducedMotion = false }) {
  const doc = hud.ownerDocument;
  const make = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  // ---- Trip level and news ------------------------------------------------------------------
  const level = make('div', 'wm-level');
  level.append(make('b', '', ''), make('i'));
  level.querySelector('i').append(make('s'));
  const feed = make('ol', 'wm-feed');
  feed.setAttribute('aria-live', 'polite');
  hud.append(level, feed);
  const lines = [];
  function news(event, now) {
    const line = worldNewsLine(event);
    if (!line) return;
    const node = make('li', `wm-feed__line wm-feed__line--${line.tone}`, line.text);
    feed.append(node); lines.push({ node, until: now + FEED_SECONDS });
    while (lines.length > FEED_LINES) lines.shift().node.remove();
  }

  // ---- Who is left ---------------------------------------------------------------------------
  const leftChip = hud.querySelector('.wm-left'), leftCount = leftChip?.querySelector('[data-left]'), leftOf = leftChip?.querySelector('[data-seats]');
  let leftShown = null;
  function paintLeft(state) {
    if (!leftChip) return;
    const left = worldEntrantsLeft(state.rivals, state.tamer.hp > 0);
    if (left === leftShown) return;
    if (leftShown !== null && left < leftShown) {
      cue(leftChip, 'toggle');
      if (!reducedMotion) { leftChip.classList.remove('wm-left--drop'); void leftChip.offsetWidth; leftChip.classList.add('wm-left--drop'); }
    }
    leftShown = left; leftCount.textContent = String(left); leftOf.textContent = String((state.rivals?.length ?? 0) + 1);
    leftChip.hidden = !(state.rivals?.length > 0);
  }

  // ---- Supplies -----------------------------------------------------------------------------
  // Over the card hand, bottom centre: the right side of the field stays clear for the fight.
  const supplies = make('div', 'wm-items');
  hud.append(supplies);
  const supplyKeys = new Map();
  function useSupply(id) {
    const fight = battle(), key = supplyKeys.get(id);
    if (!fight || !key) return false;
    const done = fight.useItem(id);
    if (done) { cue(key, 'sparkle'); key.classList.remove('wm-item--used'); void key.offsetWidth; key.classList.add('wm-item--used'); }
    else { cue(key, 'denied'); nudge(key); }
    return done;
  }
  supplies.addEventListener('click', event => {
    const id = event.target.closest('[data-item]')?.dataset.item;
    if (id) useSupply(id);
  }, { signal });
  function paintSupplies(state) {
    const shown = new Set();
    for (const row of state.items ?? []) {
      const view = SUPPLY_VIEW[row.id];
      if (!view || !row.usable || !(row.count > 0)) continue;
      shown.add(row.id);
      let key = supplyKeys.get(row.id);
      if (!key) {
        key = make('button', 'cm-arcade-key wm-btn wm-item');
        key.type = 'button'; key.dataset.item = row.id;
        const art = make('img'); art.alt = ''; art.decoding = 'async'; art.draggable = false; art.src = view.art;
        key.append(art, make('b', 'wm-item__count'));
        key.setAttribute('aria-label', view.name());
        key.title = `${view.name()} (${view.key.toUpperCase()})`;
        supplyKeys.set(row.id, key);
        // Always in the same order: partner, tamer, wake-up.
        const order = Object.keys(SUPPLY_VIEW);
        const after = [...supplies.children].find(other => order.indexOf(other.dataset.item) > order.indexOf(row.id));
        supplies.insertBefore(key, after ?? null);
        key.classList.add('wm-item--new');
      }
      key.querySelector('.wm-item__count').textContent = String(row.count);
      const wait = Math.max(0, (row.readyAt ?? 0) - state.time);
      key.style.setProperty('--cd', String(Math.min(1, wait / WORLD_ITEM_RULES.useGap)));
      const helps = worldSupplyHelps(row.id, state);
      key.classList.toggle('wm-item--idle', !helps);
      key.classList.toggle('wm-item--urgent', helps && WORLD_ITEMS[row.id].use === 'REVIVE');
    }
    for (const [id, key] of supplyKeys) if (!shown.has(id)) { key.remove(); supplyKeys.delete(id); }
  }

  // ---- Card hand ----------------------------------------------------------------------------
  const hand = make('div', 'wm-hand');
  hand.setAttribute('role', 'group');
  hud.append(hand);
  const cards = [];
  let lifted = -1, mouse = null;
  const reach = WORLD_ITEM_RULES.cards.reach;
  function aimAt(index, point) {
    const fight = battle(), view = scene(), card = fight?.state.hand?.[index];
    if (!card || !view) { view?.setAim(null); return null; }
    const spot = worldCardClamp(point ?? worldCardAutoTarget(card, fight.state), fight.state);
    view.setAim({ ...spot, radius: worldCardRadius(card.kind), reach, foe: WORLD_FOE_CARDS.includes(card.kind) });
    return spot;
  }
  function drop() { lifted = -1; scene()?.setAim(null); for (const node of cards) node.dataset.lifted = 'false'; }
  function throwAt(index, point) {
    const fight = battle(), node = cards[index], card = fight?.state.hand?.[index];
    if (!fight || !node || !card) return false;
    const spot = worldCardClamp(point ?? worldCardAutoTarget(card, fight.state), fight.state);
    const done = fight.throwCard(index, spot.x, spot.y);
    drop();
    if (!done) { cue(node, 'denied'); nudge(node); return false; }
    cue(node, 'levelup');
    if (!reducedMotion && node.animate) {
      node.animate([{ transform: 'translateY(-40px) scale(1.15)', opacity: 1 }, { transform: 'translateY(-34vh) rotate(-12deg) scale(.6)', opacity: 0 },
        { transform: 'translateY(16px) scale(.9)', opacity: 0, offset: 0.62 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
      { duration: 640, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
    return true;
  }
  function bindCard(node, index) {
    let start = null, dragging = false, armed = false;
    node.addEventListener('pointerdown', event => {
      event.stopPropagation();
      start = { x: event.clientX, y: event.clientY }; dragging = armed = false;
      try { node.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
    }, { signal });
    node.addEventListener('pointermove', event => {
      if (!start) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!dragging && Math.hypot(dx, dy) > 10) { dragging = true; lifted = index; node.dataset.dragging = 'true'; }
      if (!dragging) return;
      node.style.setProperty('--dx', `${dx}px`); node.style.setProperty('--dy', `${Math.min(0, dy)}px`);
      armed = dy <= -THROW_LIFT_PX;
      node.dataset.armed = String(armed);
      if (armed) aimAt(index, scene()?.groundAt(event.clientX, event.clientY)); else scene()?.setAim(null);
    }, { signal });
    const end = (event, cancel) => {
      if (!start) return;
      const wasDragging = dragging, wasArmed = armed && !cancel;
      start = null; dragging = armed = false;
      delete node.dataset.dragging; delete node.dataset.armed; node.style.removeProperty('--dx'); node.style.removeProperty('--dy');
      if (!wasDragging) return;
      node.dataset.dragged = 'true';
      if (wasArmed) throwAt(index, scene()?.groundAt(event.clientX, event.clientY)); else drop();
    };
    node.addEventListener('pointerup', event => end(event, false), { signal });
    node.addEventListener('pointercancel', event => end(event, true), { signal });
    node.addEventListener('contextmenu', event => event.preventDefault(), { signal });
    node.addEventListener('click', () => {
      if (node.dataset.dragged) { delete node.dataset.dragged; return; }
      if (lifted === index) { throwAt(index, null); return; }
      const card = battle()?.state.hand?.[index];
      if (!card || card.charges <= 0 || battle().state.time < card.readyAt) { cue(node, 'denied'); nudge(node); return; }
      drop(); lifted = index; node.dataset.lifted = 'true'; cue(node, 'open');
      aimAt(index, null);
    }, { signal });
  }
  function paintHand(state) {
    const rows = state.hand ?? [];
    while (cards.length < rows.length) {
      const index = cards.length, node = make('button', 'wm-card');
      node.type = 'button';
      const art = make('span', 'wm-card__art'), image = make('img');
      image.alt = ''; image.decoding = 'async'; image.draggable = false;
      image.addEventListener('error', () => { image.remove(); art.dataset.drawn = 'true'; }, { once: true });
      art.append(image);
      node.append(art, make('span', 'wm-card__ring'), make('b', 'wm-card__wait'), make('span', 'wm-card__name'), make('span', 'wm-card__tip'), make('span', 'wm-card__pips'));
      bindCard(node, index);
      hand.append(node); cards.push(node);
    }
    cards.forEach((node, index) => {
      const card = rows[index];
      node.hidden = !card;
      if (!card) return;
      if (node.dataset.card !== card.id) {
        node.dataset.card = card.id;
        node.querySelector('img')?.setAttribute('src', `${CARD_ART_BASE}${card.id}_128.webp`);
        node.querySelector('.wm-card__name').textContent = skillCardText(`${card.id}.name`);
        node.querySelector('.wm-card__tip').textContent = skillCardText(`${card.id}.effect`);
        node.setAttribute('aria-label', `${skillCardText(`${card.id}.name`)} (${WORLD_CARD_KEYS[index]?.toUpperCase() ?? ''})`);
      }
      node.style.setProperty('--fan', String(index - (rows.length - 1) / 2));
      const wait = Math.max(0, card.readyAt - state.time), empty = card.charges <= 0;
      node.dataset.state = empty ? 'EMPTY' : wait > 0 ? 'WAIT' : 'READY';
      node.style.setProperty('--wait', String(wait > 0 ? 1 - wait / WORLD_ITEM_RULES.cards.gap : 1));
      node.querySelector('.wm-card__wait').textContent = !empty && wait > 0 ? String(Math.ceil(wait)) : '';
      const pips = node.querySelector('.wm-card__pips');
      if (pips.dataset.count !== `${card.charges}/${card.max}`) {
        pips.dataset.count = `${card.charges}/${card.max}`;
        pips.replaceChildren(...Array.from({ length: card.max }, (_, at) => make('i', at < card.charges ? 'wm-pip wm-pip--on' : 'wm-pip')));
      }
    });
    if (lifted >= 0 && cards[lifted]?.dataset.state !== 'READY' && !cards[lifted]?.dataset.dragging) drop();
  }

  // ---- The frame ----------------------------------------------------------------------------
  let paintAt = 0, now = 0, levelShown = null;
  return Object.freeze({
    /** Every frame: the battle's state and this frame's events. */
    frame(state, events, dt) {
      now += dt;
      for (const event of events) {
        news(event, now);
        if (event.type === 'LEVEL_UP') { level.classList.remove('wm-level--up'); void level.offsetWidth; level.classList.add('wm-level--up'); cue(level, 'levelup'); }
        else if (event.type === 'PICKUP' && event.kind === 'ITEM' && SUPPLY_VIEW[event.itemId]) supplyKeys.get(event.itemId)?.classList.add('wm-item--new');
      }
      while (lines.length && lines[0].until <= now) lines.shift().node.remove();
      // A lifted card keeps its ring on the moving mouse (desktop); on a phone it waits for a tap.
      if (lifted >= 0 && mouse && !cards[lifted]?.dataset.dragging) aimAt(lifted, scene()?.groundAt(mouse.x, mouse.y));
      paintAt -= dt;
      if (paintAt > 0) return;
      paintAt = 0.1;
      if (levelShown !== `${state.level}|${state.xp}`) {
        levelShown = `${state.level}|${state.xp}`;
        level.querySelector('b').textContent = T('Lv {n}', { n: state.level });
        level.querySelector('s').style.width = `${state.xpToNext > 0 ? Math.min(100, state.xp / state.xpToNext * 100) : 100}%`;
      }
      paintSupplies(state); paintHand(state); paintLeft(state);
    },
    /** A tap on the field with a card lifted throws it there; true when the tap was used. */
    tapField(event) {
      if (lifted < 0) return false;
      throwAt(lifted, scene()?.groundAt(event.clientX, event.clientY));
      return true;
    },
    /** The mouse over the field (desktop aim), or null when it leaves. */
    pointAt(point) { mouse = point; },
    /** A key: 1 2 3 use a supply, Z X C throw a card at the mouse (or at its own target). */
    key(key) {
      const supply = Object.entries(SUPPLY_VIEW).find(([, view]) => view.key === key)?.[0];
      if (supply) { if (supplyKeys.has(supply)) useSupply(supply); else nudge(supplies); return true; }
      const index = WORLD_CARD_KEYS.indexOf(key);
      if (index < 0) return false;
      throwAt(index, mouse ? scene()?.groundAt(mouse.x, mouse.y) : null);
      return true;
    },
    /** A new zone: no card in the air, no stale lines. */
    reset() { drop(); for (const line of lines) line.node.remove(); lines.length = 0; },
    get lifted() { return lifted; }
  });
}
