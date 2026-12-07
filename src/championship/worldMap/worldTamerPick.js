// World map: choose the tamer you walk as (WORLD_TAMER_LOOK_20261207).
//
// The 16 CC0 Townspeople characters the Owner chose (worldTamerArt.js). The first time the player
// opens the world map this screen comes before "who comes along"; afterwards a small chip on that
// screen (the chosen tamer walking in place) opens it again. Sixteen cards show each character
// standing; the chosen one walks on a lit stage above the grid, turning every few steps, so the
// player sees the very sprite the field will use. OK saves at once (the session's onChoose).
// DOM and Web Animations only; sound is the game's own cm-fx kinds.

import { uiText as T } from '../text/uiText.js';
import { worldTamerAvatar, worldTamerPortrait, WORLD_TAMER_COUNT, WORLD_TAMER_DEFAULT } from './worldTamerArt.js';

const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };
const SCALE = { stage: 4, chip: 2 };
// The stage turns the walker: down, right, up, left, every TURN_MS (three-frame walk at WALK_MS a frame).
const TURN = Object.freeze(['D', 'R', 'U', 'L']), TURN_MS = 1800, WALK_MS = 170;

/** Paint one walker frame (column 0..2, row letter) into a box drawn at `scale` px per art px. */
export function paintWalker(node, index, { row = 'D', column = 1, scale = SCALE.stage } = {}) {
  const avatar = worldTamerAvatar(index), rowIndex = Math.max(0, avatar.rows.indexOf(row));
  node.style.width = `${avatar.cellWidth * scale}px`; node.style.height = `${avatar.cellHeight * scale}px`;
  node.style.backgroundImage = `url("${avatar.url}")`;
  node.style.backgroundSize = `${216 * scale}px ${416 * scale}px`;
  node.style.backgroundPosition = `${-(avatar.originX + column * avatar.cellWidth) * scale}px ${-(avatar.originY + rowIndex * avatar.cellHeight) * scale}px`;
}

function paintPortrait(node, index, size) {
  const art = worldTamerPortrait(index), scale = size / art.size;
  node.style.backgroundImage = `url("${art.url}")`;
  node.style.backgroundSize = `${art.sheet * scale}px ${art.sheet * scale}px`;
  node.style.backgroundPosition = `${-art.x * scale}px ${-art.y * scale}px`;
}

/**
 * host: the world map root. current(): the saved index or null (never chosen). onChoose(index): saves,
 * returns { ok }. chip: the button on the partner screen to refresh. Returns { open({ first }), close(), refreshChip() }.
 */
export function mountWorldTamerPick({ host, current, onChoose, chip = null, onClosed = () => {}, signal, reducedMotion = false }) {
  const doc = host.ownerDocument;
  const panel = doc.createElement('div');
  panel.className = 'wm-tamers'; panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', T('選你的馴獸師'));
  panel.innerHTML = `
    <h2>${T('選你的馴獸師')}</h2>
    <div class="wm-tamers__stage"><i class="wm-tamers__shadow"></i><span class="wm-tamers__walker"></span></div>
    <div class="wm-tamers__grid"></div>
    <div class="wm-tamers__foot">
      <button type="button" class="cm-arcade-key wm-btn wm-btn--quiet" data-tamer-back>${T('返回')}</button>
      <button type="button" class="cm-arcade-key wm-btn" data-tamer-ok>${T('確定')}</button>
    </div>`;
  host.append(panel);
  const grid = panel.querySelector('.wm-tamers__grid'), walker = panel.querySelector('.wm-tamers__walker'), stage = panel.querySelector('.wm-tamers__stage');
  const back = panel.querySelector('[data-tamer-back]'), ok = panel.querySelector('[data-tamer-ok]');
  const cards = [];
  for (let index = 0; index < WORLD_TAMER_COUNT; index++) {
    const card = doc.createElement('button');
    card.type = 'button'; card.className = 'wm-tamer';
    card.setAttribute('aria-label', `${T('馴獸師')} ${index + 1}`);
    card.innerHTML = '<span class="wm-tamer__art"></span>';
    paintPortrait(card.firstElementChild, index, 64); // the 64 px portrait at 1:1 (whole px)
    card.addEventListener('click', () => select(index, true), { signal });
    grid.append(card); cards.push(card);
  }
  let selected = WORLD_TAMER_DEFAULT, walkTimer = 0, step = 0, saving = false, stageScale = SCALE.stage;

  function walk() {
    clearInterval(walkTimer);
    if (reducedMotion) { paintWalker(walker, selected, { row: 'D', column: 1, scale: stageScale }); return; }
    step = 0;
    const frame = () => {
      const row = TURN[Math.floor(step * WALK_MS / TURN_MS) % TURN.length], column = [0, 1, 2, 1][step % 4];
      paintWalker(walker, selected, { row, column, scale: stageScale }); step++;
    };
    frame(); walkTimer = setInterval(frame, WALK_MS);
  }
  function select(index, byTap = false) {
    selected = index;
    cards.forEach((card, i) => card.setAttribute('aria-pressed', String(i === index)));
    walk();
    if (byTap) {
      cue(cards[index], 'toggle');
      if (!reducedMotion) walker.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-14px) scale(1.06)' }, { transform: 'translateY(0) scale(1)' }],
        { duration: 260, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }
  }
  function refreshChip() {
    if (!chip) return;
    const art = chip.querySelector('.wm-tamer-chip__walk');
    if (art) paintWalker(art, current() ?? WORLD_TAMER_DEFAULT, { row: 'D', column: 1, scale: SCALE.chip });
  }
  function open({ first = false } = {}) {
    selected = current() ?? WORLD_TAMER_DEFAULT;
    back.hidden = first;
    panel.hidden = false;
    // Whole art px only, the body (26 art px) and its shadow inside the stage whatever its size.
    stageScale = Math.max(2, Math.min(SCALE.stage, Math.floor((stage.clientHeight - 40) / 26)));
    select(selected);
    cue(panel, 'open');
    if (!reducedMotion) cards.forEach((card, i) => card.animate([{ opacity: 0, transform: 'translateY(18px) scale(.9)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, delay: i * 18, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' }));
    cards[selected].focus({ preventScroll: true });
  }
  function close(kind = 'close') {
    if (panel.hidden) return;
    clearInterval(walkTimer); panel.hidden = true;
    cue(host, kind); refreshChip(); onClosed();
  }
  ok.addEventListener('click', () => {
    if (saving) return;
    saving = true;
    let result = null;
    try { result = onChoose(selected); } catch (error) { console.warn('WORLD_MAP_TAMER_SAVE', error); }
    saving = false;
    if (result?.ok === false) { cue(ok, 'denied'); return; }
    close('snap');
  }, { signal });
  back.addEventListener('click', () => close('close'), { signal });
  signal?.addEventListener('abort', () => { clearInterval(walkTimer); panel.remove(); }, { once: true });
  refreshChip();
  return { open, close, refreshChip };
}
