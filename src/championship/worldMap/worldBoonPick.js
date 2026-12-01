// World map: pick one boon of three (batch 1 screen for batch 3's roguelike rules, 2026-12-01).
//
// Batch 3 offers boons at each trip level, sometimes for an elite and always for a boss (worldBoons.js,
// state.offer, battle.chooseBoon). The fight waits while the player chooses (boonChoice 'PAUSE', the
// Owner's call through batch 3). Three cards deal in, each the game's own icon, a short name and its
// numbers first; rarity is the card's colour. Tap one (or 1 2 3): it jumps, the others drop away, and
// it flies to the trip level badge. Offers can queue (a boss's prize, then its levels): the next one
// deals in at once. Taken boons sit as small icons under the level badge.
// DOM and Web Animations only; it reads the state the session hands it each frame.

import { uiText as T } from '../text/uiText.js';
import { worldBoon } from './worldBoons.js';

const UI = 'assets/production/ui/';
const glyph = name => `${UI}battle-glyphs-r1/${name}_64.webp`;
// Name, one line (numbers first) and picture of each boon. The numbers are the rules' own (worldBoons.js mods).
export const WORLD_BOON_VIEW = Object.freeze({
  'partner.might': { name: () => T('猛攻'), line: () => T('搭檔傷害 +12%'), art: glyph('skill_attack_up') },
  'partner.swift': { name: () => T('連擊'), line: () => T('普攻加快 20%'), art: glyph('style_attack') },
  'partner.vital': { name: () => T('堅韌'), line: () => T('搭檔生命 +18% · 身旁減傷 8%'), art: glyph('style_support') },
  'partner.ultimate': { name: () => T('大招充能'), line: () => T('大招 +35% · 能量 +15%'), art: glyph('style_skill') },
  'partner.leech': { name: () => T('吸取'), line: () => T('擊倒敵人時回復'), art: glyph('status_rage') },
  'partner.secondWind': { name: () => T('不屈'), line: () => T('搭檔倒下自動站起 1 次'), art: glyph('skill_revive') },
  'tamer.vital': { name: () => T('強壯'), line: () => T('馴獸師生命 +20%'), art: glyph('skill_courage') },
  'tamer.swift': { name: () => T('疾行'), line: () => T('移動速度 +8%'), art: glyph('skill_haste') },
  'tamer.roll': { name: () => T('翻滾'), line: () => T('閃避冷卻 -20%'), art: glyph('skill_cleanse') },
  'tamer.ward': { name: () => T('護身'), line: () => T('子彈傷害 -25%'), art: glyph('skill_guard') },
  'tamer.nearMiss': { name: () => T('驚險'), line: () => T('好險閃過 · 能量 +25'), art: glyph('skill_sense') },
  'card.deck': { name: () => T('多一張'), line: () => T('每張卡 +1 次'), art: `${UI}skill-cards-r1/basic.focus_128.webp` },
  'supply.strong': { name: () => T('特效藥'), line: () => T('補品效果 +50%'), art: glyph('skill_heal') },
  'trip.magnet': { name: () => T('磁鐵'), line: () => T('撿取範圍 +25%'), art: `${UI}wave-run-r1/drop-coin-heap.webp` },
  'trip.greed': { name: () => T('貪財'), line: () => T('金幣 +25%'), art: `${UI}wave-run-r1/drop-coins.webp` },
  'trip.curse': { name: () => T('詛咒'), line: () => T('金幣 +45% · 敵人生命 +25%'), art: glyph('status_cursed') },
  'trip.glass': { name: () => T('玻璃大砲'), line: () => T('傷害 +40% · 馴獸師生命 -20%'), art: glyph('status_electrified') }
});
const REASON = Object.freeze({ LEVEL: () => T('升級！選一個'), ELITE: () => T('精英獎勵'), BOSS: () => T('王的獎勵'),
  SHRINE: () => T('神殿的祝福'), CURSED: () => T('詛咒寶箱'), TRIAL: () => T('試煉獎勵'), MERCHANT: () => T('商人的祝福') });

const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };

/** host: the HUD; badge: the level badge the chosen card flies to; battle(): the current zone's. */
export function mountWorldBoonPick({ host, badge, battle, signal, reducedMotion = false }) {
  const doc = host.ownerDocument;
  const panel = doc.createElement('div');
  panel.className = 'wm-boons'; panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.innerHTML = '<b class="wm-boons__title"></b><div class="wm-boons__cards"></div>';
  const owned = doc.createElement('div');
  owned.className = 'wm-boons__owned';
  host.append(panel);
  badge?.after(owned);
  let shownId = null, taking = false, ownedKey = '';

  function choose(index) {
    const fight = battle(), offer = fight?.state.offer;
    if (!offer || taking || offer.id !== shownId) return false;
    const card = panel.querySelectorAll('.wm-boon')[index];
    if (!card || !fight.chooseBoon(index)) return false;
    taking = true;
    cue(card, 'levelup');
    const others = [...panel.querySelectorAll('.wm-boon')].filter(node => node !== card);
    const done = () => { taking = false; shownId = null; panel.hidden = true; frame(fight.state); };
    if (reducedMotion || !card.animate) { done(); return true; }
    for (const node of others) node.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(40px) scale(.9)' }], { duration: 220, fill: 'forwards' });
    const from = card.getBoundingClientRect(), to = badge?.getBoundingClientRect();
    const dx = to ? to.left + to.width / 2 - (from.left + from.width / 2) : 0, dy = to ? to.top + to.height / 2 - (from.top + from.height / 2) : -200;
    card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15) translateY(-10px)', offset: 0.3 },
      { transform: `translate(${dx}px, ${dy}px) scale(.18)`, opacity: 0.2 }], { duration: 560, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' })
      .addEventListener('finish', () => { badge?.classList.remove('wm-level--up'); void badge?.offsetWidth; badge?.classList.add('wm-level--up'); done(); });
    return true;
  }
  panel.addEventListener('click', event => {
    const card = event.target.closest('.wm-boon');
    if (card) choose(Number(card.dataset.index));
  }, { signal });

  function deal(offer, state) {
    shownId = offer.id;
    panel.querySelector('.wm-boons__title').textContent = (REASON[offer.reason] ?? REASON.LEVEL)();
    panel.dataset.reason = offer.reason;
    const cards = panel.querySelector('.wm-boons__cards');
    cards.replaceChildren(...offer.options.map((id, index) => {
      const rule = worldBoon(id), view = WORLD_BOON_VIEW[id], have = state.boons?.find(boon => boon.id === id)?.stacks ?? 0;
      const card = doc.createElement('button');
      card.type = 'button'; card.className = 'wm-boon'; card.dataset.index = String(index); card.dataset.rarity = String(rule?.rarity ?? 1);
      card.dataset.family = rule?.family ?? 'TRIP';
      card.innerHTML = '<span class="wm-boon__art"><img alt="" decoding="async"></span><b class="wm-boon__name"></b><span class="wm-boon__line"></span><span class="wm-boon__stack"></span><kbd></kbd>';
      card.querySelector('img').src = view?.art ?? glyph('skill_none');
      card.querySelector('.wm-boon__name').textContent = view?.name() ?? id;
      card.querySelector('.wm-boon__line').textContent = view?.line() ?? '';
      card.querySelector('.wm-boon__stack').textContent = rule ? `${have}/${rule.max}` : '';
      card.querySelector('kbd').textContent = String(index + 1);
      if (!reducedMotion && card.animate) card.animate([{ opacity: 0, transform: 'translateY(60px) rotate(-8deg) scale(.7)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, delay: 90 * index, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'backwards' });
      return card;
    }));
    panel.hidden = false;
    cue(panel, 'open');
  }

  function paintOwned(state) {
    const boons = state.boons ?? [], key = boons.map(boon => `${boon.id}:${boon.stacks}`).join(',');
    if (key === ownedKey) return;
    ownedKey = key;
    owned.replaceChildren(...boons.map(boon => {
      const chip = doc.createElement('span');
      chip.className = 'wm-boons__chip'; chip.dataset.rarity = String(boon.rarity ?? 1);
      chip.title = WORLD_BOON_VIEW[boon.id]?.name() ?? boon.id;
      chip.innerHTML = '<img alt=""><i></i>';
      chip.querySelector('img').src = WORLD_BOON_VIEW[boon.id]?.art ?? glyph('skill_none');
      chip.querySelector('i').textContent = boon.stacks > 1 ? String(boon.stacks) : '';
      return chip;
    }));
  }

  function frame(state) {
    paintOwned(state);
    const offer = state.offer;
    if (!offer) { if (!taking) { panel.hidden = true; shownId = null; } return; }
    if (offer.id !== shownId && !taking) deal(offer, state);
  }
  return Object.freeze({
    frame,
    /** 1 2 3 while a choice is open; true when the key was used. */
    key(key) { if (panel.hidden || !/^[1-3]$/.test(key)) return false; choose(Number(key) - 1); return true; },
    get open() { return !panel.hidden; },
    reset() { panel.hidden = true; shownId = null; taking = false; }
  });
}
