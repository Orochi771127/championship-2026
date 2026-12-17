// World map: the HUD for batch 3's map events (worldEvents.js), 2026-12-01.
//
// Owner 2026-12-01 asked batch 3 for map events (spring, merchant, shrine, cursed chest, trial); this is
// how the player meets them:
//  - an action key, bottom centre over the supplies, while the tamer stands at a spring, shrine, cursed
//    chest or trial: what it does, numbers first (a shrine's price in life). F on a keyboard. A refusal
//    (not enough life) shakes it with the game's 'denied' cue.
//  - a merchant's stall, while the tamer stands by it: up to four wares with their price in carried
//    coins, grey when sold or too dear; a tap buys.
//  - a red banner and a countdown when the tamer steps out of a trial's ring.
//  - the game's own cm-fx cues for each event (no new sound kinds).
// It reads the state and events the session hands it each frame; it never decides anything.

import { uiText as T } from '../text/uiText.js';
import { setCoinText } from './worldCoinMark.js';

const GLYPH = name => `assets/production/ui/battle-glyphs-r1/${name}_64.webp`;
// ITEM_ICON_STYLE_20261214: what the tamer picks up is drawn as the item itself, in the supplement style.
const LOOT = name => `assets/production/ui/world-loot-r1/${name}_128.webp`;
const ACTION = Object.freeze({
  SPRING: { art: GLYPH('skill_heal'), words: () => T('喝水') },
  SHRINE: { art: GLYPH('skill_sense'), words: event => T('供奉 −{n}% 生命', { n: Math.round((event.cost ?? 0.25) * 100) }) },
  CURSED: { art: GLYPH('status_cursed'), words: () => T('開啟') },
  TRIAL: { art: GLYPH('skill_attack_up'), words: () => T('挑戰') }
});
export const WORLD_WARE_VIEW = Object.freeze({
  'supply:vigor': { art: 'assets/production/partner-supplements-r1/vigor.png', name: () => T('元氣飲') },
  'field:medkit': { art: LOOT('first-aid-kit'), name: () => T('急救包') },
  'field:revive': { art: LOOT('revive-needle'), name: () => T('喚醒針') },
  'card:charge': { art: LOOT('card-plus'), name: () => T('卡片 +1') },
  'patch:both': { art: LOOT('duo-salve'), name: () => T('雙人藥膏') },
  'boon:choice': { art: LOOT('blessing-pick'), name: () => T('祝福三選一') }
});
const CUES = Object.freeze({
  EVENT_NEAR: 'toggle', SHRINE_PAID: 'world-hurt', CURSE: 'world-curse', TRIAL_START: 'open', TRIAL_WAVE: 'snap', TRIAL_OUTSIDE: 'denied',
  TRIAL_BACK: 'snap', BOUGHT: 'purchase', SHOP_OPEN: 'open', SHOP_CLOSE: 'close', EVENT_REFUSED: 'denied'
});

const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };
const shake = node => { node.classList.remove('wm-shake'); void node.offsetWidth; node.classList.add('wm-shake'); };

/** The action key's words for the event the tamer stands at, or null (pure: the tests read it). */
export function worldEventAction(event) {
  if (!event || event.status !== 'READY' || !ACTION[event.kind]) return null;
  return { kind: event.kind, art: ACTION[event.kind].art, words: ACTION[event.kind].words(event) };
}

/** Can a ware be bought now: not sold, and the tamer carries enough coins. */
export const worldWareOpen = (ware, carriedCoins) => !ware.sold && carriedCoins >= ware.price;

export function mountWorldEventHud({ hud, battle, signal }) {
  const doc = hud.ownerDocument;
  const key = doc.createElement('button');
  key.type = 'button'; key.className = 'cm-arcade-key wm-btn wm-event-key'; key.hidden = true; key.title = 'F';
  key.innerHTML = '<img alt=""><span></span>';
  const stall = doc.createElement('div');
  stall.className = 'wm-stall'; stall.hidden = true;
  stall.innerHTML = `<b class="wm-stall__title">${T('商人')}</b><div class="wm-stall__wares"></div>`;
  const banner = doc.createElement('div');
  banner.className = 'wm-trial-warn'; banner.hidden = true;
  hud.append(key, stall, banner);
  let shownKind = null, stallKey = '', lostAt = null;

  function act() {
    const fight = battle();
    if (!fight || key.hidden) return false;
    if (!fight.activateEvent()) { shake(key); return false; }
    return true;
  }
  key.addEventListener('click', act, { signal });
  stall.addEventListener('click', event => {
    const ware = event.target.closest('.wm-ware');
    if (!ware) return;
    if (!battle()?.buy(Number(ware.dataset.index))) shake(ware);
  }, { signal });

  function paintStall(state) {
    const shop = state.shop;
    stall.hidden = !shop;
    if (!shop) { stallKey = ''; return; }
    const coins = state.carried?.coins ?? state.coins ?? 0;
    const next = `${shop.eventId}|${coins}|${shop.wares.map(ware => `${ware.sold ? 1 : 0}`).join('')}`;
    if (next === stallKey) return;
    stallKey = next;
    stall.querySelector('.wm-stall__wares').replaceChildren(...shop.wares.map(ware => {
      const view = WORLD_WARE_VIEW[ware.id];
      const node = doc.createElement('button');
      node.type = 'button'; node.className = 'wm-ware'; node.dataset.index = String(ware.index);
      node.disabled = !worldWareOpen(ware, coins);
      node.dataset.sold = String(Boolean(ware.sold));
      node.innerHTML = '<img alt=""><span class="wm-ware__name"></span><b class="wm-ware__price"></b>';
      node.querySelector('img').src = view?.art ?? GLYPH('skill_none');
      node.querySelector('.wm-ware__name').textContent = view?.name() ?? ware.id;
      setCoinText(node.querySelector('.wm-ware__price'), ware.sold ? T('已售') : `◆${ware.price}`);
      return node;
    }));
  }

  return Object.freeze({
    /** Every frame: the battle's state and this frame's events. */
    frame(state, events) {
      for (const event of events) {
        const kind = CUES[event.type];
        if (kind) cue(event.type === 'BOUGHT' || event.type.startsWith('SHOP') ? stall : key, kind);
        if (event.type === 'EVENT_REFUSED') shake(event.reason === 'COINS' ? stall : key);
        else if (event.type === 'EVENT_DONE') cue(key, event.result === 'FAILED' ? 'denied' : 'levelup');
        else if (event.type === 'TRIAL_OUTSIDE') lostAt = event.lostAt;
        else if (event.type === 'TRIAL_BACK' || (event.type === 'EVENT_DONE' && event.kind === 'TRIAL')) lostAt = null;
      }
      const near = state.nearEvent != null ? (state.events ?? []).find(event => event.id === state.nearEvent) : null;
      const action = worldEventAction(near);
      key.hidden = !action;
      if (action && shownKind !== `${action.kind}|${action.words}`) {
        shownKind = `${action.kind}|${action.words}`;
        key.dataset.kind = action.kind;
        key.querySelector('img').src = action.art;
        key.querySelector('span').textContent = action.words;
        key.classList.remove('wm-event-key--in'); void key.offsetWidth; key.classList.add('wm-event-key--in');
      } else if (!action) shownKind = null;
      paintStall(state);
      banner.hidden = lostAt === null;
      if (lostAt !== null) banner.textContent = T('回到圈內！{s}', { s: Math.max(0, lostAt - state.time).toFixed(1) });
    },
    /** F on a keyboard: the action key, when it shows. */
    key(pressed) { return pressed === 'f' && !key.hidden ? (act(), true) : false; },
    reset() { key.hidden = true; stall.hidden = true; banner.hidden = true; lostAt = null; shownKind = null; stallKey = ''; }
  });
}
