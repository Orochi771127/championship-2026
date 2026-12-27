// Official-site test 2026-12-18 (Codex on cyberpartnergame.com): seven small faults, fixed together.
//  N03  two players who add each other both read "friends": the second request's reply and the first player's
//       open drawer, which reads the list again while its request waits.
//  N01  a failed room join says "加入失敗", not "開房失敗", in light words on the dark lobby card.
//  F01  ranch dock and partner-card keys are pressed over 44px columns on a 375px phone.
//  F06  desktop ranch: the hint starts to the right of the mail key.
//  F05  the battle skill hand spreads its cards so every name shows.
//  F11  world map: the view may run under the top HUD at a zone's north edge.
//  N02  /favicon.ico ships at the site root, made from the existing app icon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ONLINE_COPY, onlineText } from '../src/championship/text/onlineText.js';
import { createFriendsDrawer, FRIENDS_DRAWER_IDLE_POLL_MS, FRIENDS_DRAWER_POLL_MS } from '../src/championship/app/friendsDrawer.js';
import { mountRoomLobby } from '../src/championship/app/onlineBattleLobby.js';
import { permittedCopyPath } from '../scripts/lib/web-build-plan.mjs';

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(resolve => setTimeout(resolve, 0)); };

// A small DOM: enough for the drawer's dialog and the room lobby.
function fakeDocument() {
  const docListeners = {};
  const make = tag => {
    const node = { tag, className: '', textContent: '', title: '', value: '', dataset: {}, attributes: {}, children: [], hidden: false, disabled: false, open: false, listeners: {},
      setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'open') this.open = true; }, getAttribute(k) { return this.attributes[k]; },
      append(...items) { for (const item of items) this.children.push(typeof item === 'string' ? { tag: '#text', textContent: item, children: [] } : item); },
      prepend(...items) { this.children.unshift(...items); },
      insertBefore(item, ref) { const at = this.children.indexOf(ref); this.children.splice(at < 0 ? this.children.length : at, 0, item); },
      replaceChildren(...items) { this.children = []; this.append(...items); },
      addEventListener(k, fn) { (this.listeners[k] ??= []).push(fn); },
      fire(k, event = {}) { for (const fn of this.listeners[k] ?? []) fn({ preventDefault() {}, target: null, ...event }); },
      querySelectorAll(selector) { return walk(this).filter(n => n !== this && n.tag === selector); },
      showModal() { this.open = true; }, close() { this.open = false; }, remove() {} };
    return node;
  };
  return { createElement: make, body: make('body'),
    addEventListener(k, fn) { (docListeners[k] ??= []).push(fn); }, removeEventListener(k, fn) { docListeners[k] = (docListeners[k] ?? []).filter(f => f !== fn); } };
}
const walk = node => [node, ...(node.children ?? []).flatMap(walk)];
const textOf = node => node.children?.length ? node.children.map(textOf).join('') : (node.textContent ?? '');
const statusOf = root => walk(root).find(n => n.className === 'cm-online__status');

test('N01/N03 copy: join failure and "now friends" in every shipped language; zh-Hans is derived', () => {
  for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
    assert.match(ONLINE_COPY[locale].joinFailed, /\{reason\}/, `${locale} joinFailed`);
    assert.match(ONLINE_COPY[locale].friendAdded, /\{code\}/, `${locale} friendAdded`);
    assert.notEqual(ONLINE_COPY[locale].joinFailed, ONLINE_COPY[locale].roomFailed, `${locale}: joining is not opening`);
    assert.notEqual(ONLINE_COPY[locale].friendAdded, ONLINE_COPY[locale].requestSent, locale);
  }
  assert.equal(onlineText('joinFailed', { reason: '找不到這個房號' }, 'zh-Hant'), '加入失敗：找不到這個房號');
  assert.doesNotMatch(ONLINE_COPY['zh-Hant'].joinFailed, /開房/);
  assert.equal(onlineText('friendAdded', { code: '100 222 222' }, 'zh-Hant'), '已和 100 222 222 成為好友！');
  // Simplified Chinese comes from the Traditional text at run time, never a hand-written copy.
  assert.ok(ONLINE_COPY['zh-Hans'].joinFailed.startsWith('加入失败'), ONLINE_COPY['zh-Hans'].joinFailed);
  assert.ok(!/joinFailed|friendAdded/.test(read('src/championship/text/zhHans.terms.js')));
});

function friendsService() {
  const state = { list: [], calls: 0, addReply: { ok: true, status: 'pending', friendshipId: 'f-1' } };
  return { state, getIdentitySummary: async () => ({ tamerCode: '100111111', simulated: false }),
    listFriends: async () => { state.calls++; return state.list.map(f => ({ ...f })); }, addFriend: async () => state.addReply };
}
function timers() {
  const queue = new Map(); let next = 1;
  return { queue, setTimer: (fn, ms) => { const id = next++; queue.set(id, { fn, ms }); return id; }, clearTimer: id => { queue.delete(id); },
    runAll() { const due = [...queue.values()]; queue.clear(); for (const { fn } of due) fn(); } };
}
const D = { friendshipId: 'f-1', userId: 'u-2', tamerCode: '100222222', tamerName: '測試丁', rankTitle: '', hasDefenseTeam: false };

test('N03: the second of two players who add each other reads "now friends", not "request sent"', async () => {
  const doc = fakeDocument(), service = friendsService(), clock = timers();
  const drawer = createFriendsDrawer({ service, doc, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  drawer.open(); await flush();
  const form = walk(drawer.element).find(n => n.tag === 'form'), input = walk(form).find(n => n.tag === 'input');
  service.state.addReply = { ok: true, status: 'accepted', friendshipId: 'f-1' };
  service.state.list = [{ ...D, status: 'accepted', direction: 'incoming' }];
  input.value = '100222222'; form.fire('submit'); await flush();
  assert.equal(statusOf(drawer.element).textContent, '已和 100 222 222 成為好友！');
  assert.equal(statusOf(drawer.element).dataset.tone, 'ok');
  // FRIENDS_20261219: an open drawer keeps looking, slower, so a friend's request shows up without reopening it.
  assert.deepEqual([...clock.queue.values()].map(t => t.ms), [FRIENDS_DRAWER_IDLE_POLL_MS], 'nothing of ours waits: the slow look only');
  drawer.dispose();
});

test('N03: an open drawer with a waiting request reads the list again until the friend answers, then slows down', async () => {
  const doc = fakeDocument(), service = friendsService(), clock = timers();
  const drawer = createFriendsDrawer({ service, doc, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  drawer.open(); await flush();
  const form = walk(drawer.element).find(n => n.tag === 'form'), input = walk(form).find(n => n.tag === 'input');
  service.state.list = [{ ...D, status: 'pending', direction: 'outgoing' }];
  input.value = '100222222'; form.fire('submit'); await flush();
  assert.equal(statusOf(drawer.element).textContent, '已送出好友邀請給 100 222 222！');
  assert.equal(clock.queue.size, 1);
  assert.equal([...clock.queue.values()][0].ms, FRIENDS_DRAWER_POLL_MS);
  // Nothing changed: the poll reads, keeps the same rows (no redraw) and waits again.
  const requests = walk(drawer.element).find(n => n.dataset?.list === 'requests'), rowBefore = requests.children[0];
  const calls = service.state.calls; clock.runAll(); await flush();
  assert.equal(service.state.calls, calls + 1);
  assert.equal(requests.children[0], rowBefore, 'an unchanged list is not redrawn');
  assert.equal(clock.queue.size, 1);
  // The friend adds us back: the row moves to the friend list and the line says so.
  service.state.list = [{ ...D, status: 'accepted', direction: 'outgoing' }];
  clock.runAll(); await flush();
  const friends = walk(drawer.element).find(n => n.dataset?.list === 'friends');
  assert.match(textOf(friends), /測試丁/);
  assert.equal(requests.hidden, true);
  assert.equal(statusOf(drawer.element).textContent, '已和 測試丁 成為好友！');
  assert.deepEqual([...clock.queue.values()].map(t => t.ms), [FRIENDS_DRAWER_IDLE_POLL_MS], 'no request waits: the slow look');
  drawer.dispose();
});

test('N03: closing the drawer stops the polling', async () => {
  const doc = fakeDocument(), service = friendsService(), clock = timers();
  service.state.list = [{ ...D, status: 'pending', direction: 'outgoing' }];
  const drawer = createFriendsDrawer({ service, doc, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  drawer.open(); await flush();
  assert.equal(clock.queue.size, 1);
  drawer.close();
  assert.equal(clock.queue.size, 0);
  clock.runAll(); await flush();
  drawer.dispose();
});

test('N01: a guest whose room number is gone reads "加入失敗", a host who cannot open one reads "開房失敗"', async () => {
  const candidates = [{ instanceId: 'championship:2026:instance:0001', speciesId: 'species-092', displayName: '小角', level: 5, admission: { ok: true } }];
  const adapter = { createRoom: async () => ({ ok: false, reason: 'NETWORK' }), joinRoom: async () => ({ ok: false, reason: 'ROOM_NOT_FOUND' }), cancelRoom: async () => ({ ok: true }) };
  const service = { getIdentitySummary: async () => ({ tamerCode: '100222222', online: true }), listFriends: async () => [], setActiveRoom() {}, roomAdapter: async () => adapter };
  const game = { candidates: async () => candidates, createInvite: async () => ({ ok: true, inviteCode: 'CM26-LINK-test' }),
    prepareGuest: async () => ({ ok: false, reason: 'UNEXPECTED' }), prepareHost: async () => ({ ok: false, reason: 'UNEXPECTED' }) };
  for (const [role, expected] of [['joinRoom', '加入失敗：找不到這個房號'], ['createRoom', /^開房失敗：/]]) {
    const doc = fakeDocument(), panel = doc.createElement('section');
    const lobby = mountRoomLobby(panel, { service, game, doc, start() {}, setTimer: () => 0, clearTimer() {} });
    await flush();
    walk(lobby.element).find(n => n.className === 'cm-online__input cm-online__input--code').value = '4821';
    walk(lobby.element).find(n => n.dataset?.onlineAction === role).fire('click'); await flush();
    const status = statusOf(lobby.element);
    if (typeof expected === 'string') assert.equal(status.textContent, expected); else assert.match(status.textContent, expected);
    assert.equal(status.dataset.tone, 'error');
    lobby.dispose();
  }
});

test('N01: a failed line on the dark lobby card keeps light words in every theme', () => {
  const online = read('src/championship/app/ui/online.css');
  assert.ok(online.includes(':root .cm-online .cm-online__status[data-tone="error"] { background: rgba(255, 92, 92, 0.22); color: #ffc9c6; }'));
  assert.match(online, /\.cm-online \{[^}]*background: linear-gradient\(180deg, rgba\(14, 22, 30, 0\.96\)/, 'the card it sits on is dark');
});

const RANCH = ':root[data-theme="arcade"] body:has(#cm-root[data-active-screen="RAISING_HOME"]:not([hidden]))';
const ruleOf = (css, selector) => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return css.slice(at, css.indexOf('}', at)); };

test('F01: on a 375px phone every dock column and partner-card key is pressed over 44px', () => {
  const arcade = read('src/championship/app/ui/arcade.css');
  const rail = ruleOf(arcade, `${RANCH} .cm-toolbar[data-mode="1"] > .cm-toolbar__rail`);
  const px = name => Number(new RegExp(`${name}: (-?[0-9.]+)px`).exec(rail)?.[1]);
  assert.equal(px('gap'), 4);
  assert.match(rail, /margin: 0 -4px;/); assert.match(rail, /max-width: calc\(100% \+ 8px\);/); assert.match(rail, /padding: 4px 4px 6px;/);
  const cell = ruleOf(arcade, `${RANCH} .cm-toolbar[data-mode="1"] .cm-toolbar__cell`);
  const [, fixed, keys] = /--key-size: clamp\(36px, calc\(\(100 \* var\(--cm-vw, 1vw\) - (\d+)px\) \/ (\d+)\), 44px\);/.exec(cell) ?? [];
  // The rail's eight keys, seven 4px gaps, the 5px group step, 4px padding and 2px border each side fill the toolbar
  // (100vw - 16px) plus the rail's 4px reach past each side.
  const key = (375 - Number(fixed)) / Number(keys);
  assert.ok(2 * 2 + 2 * 4 + 8 * key + 7 * 4 + 5 <= 375 - 16 + 8 + 0.01, 'the rail fits');
  assert.ok(key + 4 >= 44, `column ${key + 4}px`);
  assert.ok(key <= 40.4, 'the keys are not drawn larger than before');
  const card = read('src/championship/app/ui/screenLayout.css');
  assert.ok(card.includes(':root[data-theme="arcade"] body .int-rh2-root .int-rh2-companion__actions { gap: 7px; }\n  /* Round keys: one size'), '38px round keys 7px apart: 45px columns');
  assert.match(card, /\.int-rh2-companion\s*\{[^}]*column-gap: 6px;/);
});

test('F06: on a desktop ranch the hint starts to the right of a waiting letter, before the short-landscape rule', () => {
  const sets = read('src/championship/app/ui/layoutSets.css');
  const selector = ':root body[data-desktop-raising]:has(#cm-root[data-active-screen="RAISING_HOME"]:not([hidden])) .int-rh2-root:has(.int-rh2-mail-icon:not([hidden])) .int-rh2-hint';
  const rule = ruleOf(sets, selector);
  assert.match(rule, /left: calc\(8px \+ var\(--safe-left\) \+ 64px\);/);
  assert.ok(sets.indexOf(selector) < sets.indexOf('@media (max-height: 500px) and (orientation: landscape) {\n  :root[data-theme="arcade"] body:has(#cm-root[data-active-screen="RAISING_HOME"]:not([hidden])) .int-rh2-hint'));
  // The mail key it steps past: 48px wide at the same left edge.
  assert.match(read('src/championship/app/intRh2Styles.css'), /body\[data-responsive-raising\]\[data-desktop-raising\] \.int-rh2-mail-icon \{\s*left: calc\(8px \+ var\(--safe-left\)\)/);
});

test('F05: skill cards sit 54px apart, wide enough for a four-character name under the 9° tilt', () => {
  const styles = read('src/championship/app/styles.css');
  const rule = ruleOf(styles, '.cm-skill-card');
  assert.match(rule, /left: calc\(42% - 32px \+ var\(--fan\) \* 54px\);/);
  assert.match(rule, /rotate\(calc\(var\(--fan\) \* 9deg\)\)/);
  assert.match(rule, /width: 64px; height: 92px;/); assert.match(rule, /transform-origin: 50% 120%;/);
  // Each card turns about a point 110px under its top. The right end of a card's name box (54px wide, 40-53px above
  // that point) must stay left of the next card's left edge at the same height.
  const rot = (x, y, deg) => { const r = deg * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
  const clear = spacing => [-1, 0].every(fan => [40, 53].every(h => {
    const [nameX, nameY] = rot(27, -h, fan * 9), r = (fan + 1) * 9 * Math.PI / 180;
    const t = (-nameY - 32 * Math.sin(r)) / Math.cos(r), edge = spacing - 32 * Math.cos(r) + t * Math.sin(r);
    return nameX <= edge;
  }));
  assert.equal(clear(Number(/var\(--fan\) \* (\d+)px/.exec(rule)[1])), true, 'every name clear of the next card');
  assert.equal(clear(44), false, 'the old 44px spacing covered them');
});

test('F11: the world view may run under the top HUD at a zone\'s north edge; walkability and entry inset untouched', () => {
  const scene = read('src/championship/worldMap/worldZoneScene.js');
  assert.match(scene, /const NORTH_EDGE_UNDER_HUD_PX = Object\.freeze\(\{ UPRIGHT: 112, WIDE: 64 \}\);/);
  assert.match(scene, /const over = \(upright \? NORTH_EDGE_UNDER_HUD_PX\.UPRIGHT : NORTH_EDGE_UNDER_HUD_PX\.WIDE\) \/ camera\.scale;/);
  assert.match(scene, /camera\.cy = clamp\([^;]*, spanY \/ 2 - over, WORLD_ZONE_SIZE - spanY \/ 2 \+ under\);/);
  assert.match(read('src/championship/worldMap/worldRun.js'), /ENTRY_INSET_TILES = 4\b/);
  // 375x812: a tamer 4 tiles in from the north (64 world px, 40 tall) now stands below a 60px HUD with room for a notch.
  const scale = 375 / 512, spanY = 812 / scale, top = -(112 / scale);
  const foot = (64 - top) * scale, head = foot - 40 * scale;
  assert.ok(head > 100, `head at ${head.toFixed(0)}px`);
  assert.ok(spanY / 2 - 112 / scale > 0, 'the view still covers the map');
});

test('N02: favicon.ico is the existing app icon, published at the site root and listed with its bytes', () => {
  const bytes = readFileSync(new URL('../favicon.ico', import.meta.url));
  assert.deepEqual([...bytes.subarray(0, 4)], [0, 0, 1, 0], 'an ICO file');
  assert.equal(bytes.readUInt16LE(4), 3, '16, 32 and 48 px');
  assert.ok(permittedCopyPath('favicon.ico'));
  const hash = createHash('sha256').update(bytes).digest('hex');
  const inputs = JSON.parse(read('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json'));
  const allow = JSON.parse(read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json'));
  assert.ok(inputs.files.includes('favicon.ico'));
  assert.equal(inputs.publicPlaytest.files.find(row => row.path === 'favicon.ico')?.sha256, hash);
  assert.equal(allow.files.find(row => row.path === 'favicon.ico')?.sha256, hash);
});

test('the edited stylesheets carry a new version string', () => {
  const page = read('championship.html');
  for (const sheet of ['app/styles.css', 'ui/online.css', 'ui/layoutSets.css']) assert.ok(page.includes(`${sheet}?v=site-fixes-20261218`), sheet);
  // The Dex picture's one key (DEX_ONE_VIEW_KEY_20261219).
  assert.ok(page.includes('ui/screenLayout.css?v=dex-one-key-20261219'), 'ui/screenLayout.css');
  // The ranch dock waits for the ranch (RANCH_AWAY_TIME_20261218).
  assert.ok(page.includes('ui/arcade.css?v=growth-compass-20261227'), 'ui/arcade.css');
});
