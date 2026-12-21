// World map: the hunt's own way in and way out, for this mode (2026-12-01).
//
// Owner 2026-12-01: 「這模式可以用狩獵模式的出發跟開門動畫 還有結算也是」. So the mode borrows, unchanged:
//  - way in: the hunt's 傳送門連線 (ceremonyScenes buildGateEntry) over the hunt's loading dashboard
//    (vs2 .cm-vs2-field__loading: where, a partner walking the bar, a bar). The download charges the
//    portal (--portal-progress) and, once the first zone is ready, it splits open onto the field
//    ([data-breach], screenLayout.css). The overlay carries the hunt viewport's class, so the hunt's own
//    rules style it; it is a layer of this mode's root and leaves once open.
//  - between zones: the hunt's end gate (huntGateCurtain.js) closes on the next zone's name and opens.
//  - way out: the same gate closes and its plate becomes the trip's result (showResult), then opens
//    onto the game behind.
// Presentation only: it covers the session's own steps, never decides them.

import { playCeremony } from '../presentation/ceremony/ceremonyRunner.js';
import { buildGateEntry } from '../presentation/ceremony/ceremonyScenes.js';
import { createHuntGateCurtain } from '../app/ui/huntGateCurtain.js';
import { mountLoadingWalker } from '../app/ui/loadingWalker.js';
import { uiText as T } from '../text/uiText.js';
import { setCoinText } from './worldCoinMark.js';

const BREACH_MS = 900;   // the breach in screenLayout.css
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const cue = (node, kind) => { try { node.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } })); } catch { /* sound is optional */ } };

/** The way in: returns { progress(share, words), open() } where open() splits the portal and goes. */
export function openWorldPortal({ host, zoneName, doc = host.ownerDocument }) {
  const viewport = doc.createElement('div');
  viewport.className = 'cm-vs2-field__viewport wm-portal';
  const loading = doc.createElement('div');
  loading.className = 'cm-vs2-field__loading'; loading.setAttribute('role', 'status');
  const title = doc.createElement('p'); title.className = 'cm-vs2-field__loading-title';
  const gate = doc.createElement('strong'); gate.className = 'cm-vs2-field__loading-gate'; gate.textContent = zoneName;
  const limit = doc.createElement('span'); limit.className = 'cm-vs2-field__loading-limit'; limit.textContent = T('大地圖');
  title.append(gate, limit);
  const lane = doc.createElement('span'); lane.className = 'cm-vs2-field__walk-lane'; lane.setAttribute('aria-hidden', 'true');
  const words = doc.createElement('p'); words.className = 'cm-vs2-field__loading-text'; words.textContent = T('正在準備大地圖…');
  const bar = doc.createElement('span'); bar.className = 'cm-vs2-field__progress'; bar.setAttribute('role', 'progressbar');
  const fill = doc.createElement('span'); fill.className = 'cm-vs2-field__progress-fill';
  bar.append(fill);
  loading.append(title, lane, words, bar);
  viewport.append(loading);
  host.append(viewport);
  const walker = mountLoadingWalker(lane, { doc });
  const entry = playCeremony({ host: viewport, kind: 'gate-entry', cue: 'gate', autoDismiss: false, doc,
    label: T('傳送門連線：{gate}', { gate: zoneName }),
    build: (stage, env) => buildGateEntry(stage, env, { kicker: T('傳送門連線'), gateName: zoneName, hint: T('輕觸略過') }) });
  let gone = false;
  function progress(share, text = null) {
    const value = Math.max(0, Math.min(1, share));
    viewport.style.setProperty('--portal-progress', String(value));
    fill.style.width = `${Math.round(value * 100)}%`;
    walker.setProgress?.(value);
    if (text) words.textContent = text;
  }
  progress(0.05);
  return Object.freeze({
    progress,
    /** Split the orb and open onto the field; resolves when the overlay is gone. */
    async open() {
      if (gone) return;
      gone = true;
      progress(1);
      loading.remove();
      const node = entry?.element;
      if (node && node.dataset.motion !== 'reduced') {
        node.dataset.breach = 'true';
        cue(viewport, 'open');
        await wait(BREACH_MS);
      }
      entry?.dispose(); walker.dispose?.(); viewport.remove();
    },
    dispose() { gone = true; entry?.dispose(); walker.dispose?.(); viewport.remove(); }
  });
}

const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const gateCurtain = () => createHuntGateCurtain({ text: T, reducedMotion: reduced(), fx: cue });

/** Between zones: the gate closes on the next zone's name, `work` runs behind it, the gate opens. */
export async function crossWorldGate(label, work) {
  const gate = gateCurtain();
  try {
    await gate.close({ label });
    await work();
  } finally { await gate.open(); gate.dispose(); }
}

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** What the result plate says for a trip's end (pure: the tests read it). */
export function worldResultCard(result, summary) {
  const home = summary?.banked?.coins ?? 0, carried = summary?.carried?.coins ?? 0;
  const lostCarry = result !== 'EXTRACTED' && carried > 0;
  return {
    kicker: result === 'EXTRACTED' ? T('撤離成功') : result === 'DEFEATED' ? T('馴獸師倒下') : T('離開大地圖'),
    count: `◆${home}`,
    countLabel: T('帶回'),
    tone: result === 'EXTRACTED' ? 'good' : 'bad',
    notes: [
      T('Lv {n} · 擊倒 {k}', { n: summary?.level ?? 1, k: summary?.kills ?? 0 }),
      T('時間 {t}', { t: clock(summary?.time ?? 0) }),
      lostCarry ? T('失去 ◆{n}', { n: carried }) : null
    ],
    button: T('返回')
  };
}

/** The way out: the gate closes, shows the trip's result and, once tapped, `leave` runs behind it; it opens. */
export async function closeWorldTrip({ result, summary, leave }) {
  const gate = gateCurtain();
  const label = result === 'EXTRACTED' ? T('撤離成功') : result === 'DEFEATED' ? T('馴獸師倒下') : T('離開大地圖');
  try {
    await gate.close({ label });
    await gate.showResult({ ...worldResultCard(result, summary), paint: setCoinText });
    await leave();
  } finally { await gate.open(); gate.dispose(); }
}
