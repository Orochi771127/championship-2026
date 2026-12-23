// FRIENDS_20261219 (Owner: 「別人加好友會不會正常加好友、加了好友以後可以幹嘛」). What two accounts on the live site and
// an independent review found, held here: requests are told, failures are told, one bad card hides nobody, a request
// can be taken back, a friend is removed on the second press, and the player chooses the partners that fight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ONLINE_COPY, onlineReasonText, onlineText } from '../src/championship/text/onlineText.js';
import { localTamerRankName, tamerRankName } from '../src/championship/text/zhHant.js';
import { TAMER_RANK_NAMES_JA } from '../src/championship/text/gameText.ja.js';
import { createFriendRequestWatch, createFriendsDrawer, FRIENDS_DRAWER_IDLE_POLL_MS, FRIENDS_DRAWER_POLL_MS, FRIENDS_REMOVE_CONFIRM_MS, FRIEND_REQUEST_FIRST_LOOK_MS, FRIEND_REQUEST_LOOK_MS } from '../src/championship/app/friendsDrawer.js';
import { teamPicker } from '../src/championship/app/onlineBattleLobby.js';
import { createChampionshipCloudService } from '../src/championship/online/championshipCloudService.js';
import { resolveOnlineServiceConfig } from '../src/championship/online/onlineServiceConfig.js';
import { createSupabaseAdapter } from '../src/championship/online/supabaseMode.js';
import { createPvpRoomSession, PVP_EXCHANGE_MS, PVP_READY_RETRY_MS, PVP_READY_TRIES } from '../src/championship/online/pvpRoomSession.js';
import { createChampionshipOnlineSessionPort } from '../src/championship/app/ChampionshipPersistentSavePort.js';
import { decodeChampionshipPasswordTeam } from '../src/championship/battle/nativePasswordBattle.js';

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const walk = node => [node, ...(node.children ?? []).flatMap(walk)];
const textOf = node => node.children?.length ? node.children.map(textOf).join('') : (node.textContent ?? '');
function fakeDocument() {
  const make = tag => ({ tag, className: '', textContent: '', title: '', value: '', dataset: {}, attributes: {}, children: [], hidden: false, disabled: false, open: false, listeners: {},
    setAttribute(k, v) { this.attributes[k] = String(v); }, getAttribute(k) { return this.attributes[k]; },
    append(...items) { for (const item of items) this.children.push(typeof item === 'string' ? { tag: '#text', textContent: item, children: [] } : item); },
    replaceChildren(...items) { this.children = []; this.append(...items); },
    addEventListener(k, fn) { (this.listeners[k] ??= []).push(fn); },
    fire(k, event = {}) { for (const fn of this.listeners[k] ?? []) fn({ preventDefault() {}, target: null, ...event }); },
    querySelectorAll(selector) { return walk(this).filter(n => n !== this && n.tag === selector); }, showModal() { this.open = true; }, close() { this.open = false; }, remove() {} });
  return { hidden: false, createElement: make, body: make('body'), addEventListener() {}, removeEventListener() {} };
}
function timers() {
  const queue = new Map(); let next = 1;
  return { queue, setTimer: (fn, ms) => { const id = next++; queue.set(id, { fn, ms }); return id; }, clearTimer: id => { queue.delete(id); },
    run(ms) { for (const [id, t] of [...queue]) if (ms === undefined || t.ms === ms) { queue.delete(id); t.fn(); } } };
}
const friend = (extra = {}) => ({ friendshipId: 'f-1', userId: 'u-2', tamerCode: '100222222', tamerName: '測試丁', rankTitle: '綠階', acePartner: { name: '電狐' }, hasDefenseTeam: true, status: 'accepted', direction: 'incoming', ...extra });
const PARTNERS = ['a', 'b', 'c', 'd'].map((id, i) => ({ instanceId: id, displayName: `拍檔${id}`, level: 10 + i, admission: { ok: id !== 'a' } }));

/** The drawer over a list the test owns; every service call is recorded. */
function openDrawer({ list = [], answers = {}, hooks = {}, identity = {} } = {}) {
  const doc = fakeDocument(), clock = timers(), calls = [];
  const state = { list, answers: { ...answers }, identity: { tamerCode: '100111111', ...identity } };
  const call = (name, ...args) => { calls.push([name, ...args]); const a = state.answers[name]; const out = typeof a === 'function' ? a(...args) : a; if (out instanceof Error) throw out; return out ?? { ok: true }; };
  const service = { getIdentitySummary: async () => state.identity, listFriends: async () => { const a = state.answers.listFriends; calls.push(['listFriends']); if (a instanceof Error) throw a; return state.list; },
    addFriend: async code => call('addFriend', code), respondFriendRequest: async (id, yes) => call('respond', id, yes), removeFriend: async id => call('remove', id), getFriendDefenseTeam: async id => call('defense', id) };
  const drawer = createFriendsDrawer({ service, doc, setTimer: clock.setTimer, clearTimer: clock.clearTimer, clipboard: null, ...hooks });
  const find = key => walk(drawer.element).filter(n => n.dataset?.onlineAction === key);
  return { doc, clock, calls, state, drawer, find, press: async (key, at = 0) => { const b = find(key)[at]; assert.ok(b, `key ${key}`); assert.equal(b.disabled, false, `${key} can be pressed`); b.fire('click'); await flush(); },
    status: () => walk(drawer.element).find(n => n.className === 'cm-online__status'), list: name => walk(drawer.element).find(n => n.dataset?.list === name),
    polls: () => [...clock.queue.values()].map(t => t.ms), start: async () => { drawer.open(); await flush(); } };
}
const refused = (reason, message = reason) => Object.assign(new Error(message), { reason });

test('a request that arrives while the drawer is open shows up and is announced, without reopening', async () => {
  const seen = [], t = openDrawer({ hooks: { onRequests: list => seen.push(list.length) } }); await t.start();
  assert.deepEqual(t.polls(), [FRIENDS_DRAWER_IDLE_POLL_MS]);
  t.state.list = [friend({ status: 'pending' })];
  t.clock.run(); await flush();
  assert.equal(t.status().textContent, '測試丁 想加你好友！');
  assert.equal(t.list('requests').hidden, false); assert.equal(t.find('accept').length, 1);
  assert.deepEqual(seen, [0, 1], 'the mark outside the drawer follows the same read');
  await t.press('accept');
  assert.deepEqual(t.calls.filter(c => c[0] === 'respond'), [['respond', 'f-1', true]]);
  assert.equal(t.status().textContent, '已和 測試丁 成為好友！');
});

test('a request answered with no leaves no "request sent" behind, and one of ours can be taken back', async () => {
  const t = openDrawer({ list: [friend({ status: 'pending', direction: 'outgoing' })] }); await t.start();
  assert.deepEqual(t.polls(), [FRIENDS_DRAWER_POLL_MS], 'ours waits: the quick look');
  t.status().textContent = '已送出好友邀請給 100 222 222！'; t.status().hidden = false;
  t.state.list = []; t.clock.run(); await flush();
  assert.equal(t.status().hidden, true, 'the row is gone and so is the old line');
  t.state.list = [friend({ status: 'pending', direction: 'outgoing' })]; t.clock.run(); await flush();
  await t.press('withdraw');
  assert.deepEqual(t.calls.filter(c => c[0] === 'remove'), [['remove', 'f-1']]); assert.equal(t.status().textContent, '已取消邀請');
});

test('a failed read is an error over the list as it was, and the drawer keeps looking', async () => {
  const t = openDrawer({ list: [friend()] }); await t.start();
  t.state.answers.listFriends = refused('NETWORK');
  t.state.list = []; t.find('copy')[0].fire('click'); await flush();
  t.clock.run(); await flush();
  assert.match(textOf(t.list('friends')), /測試丁/, 'a quiet failure keeps the cards');
  assert.deepEqual(t.polls(), [FRIENDS_DRAWER_IDLE_POLL_MS], 'and looks again');
  await t.press('remove'); await t.press('remove');
  assert.equal(t.status().textContent, '網路連線中斷'); assert.match(textOf(t.list('friends')), /測試丁/);
  assert.doesNotMatch(textOf(t.list('friends')), /好友名單還是空的/);
});

test('a refused accept, decline or removal says so', async () => {
  const t = openDrawer({ list: [friend({ status: 'pending' })], answers: { respond: { ok: false, reason: 'REQUEST_NOT_FOUND' } } }); await t.start();
  await t.press('accept'); assert.equal(t.status().textContent, '這個邀請已經不在了'); assert.equal(t.status().dataset.tone, 'error');
  t.state.answers.respond = { ok: false, reason: 'RPC_ERROR' }; await t.press('decline'); assert.equal(t.status().textContent, '網路連線中斷');
});

test('one damaged card never hides the others or their keys', async () => {
  const bad = friend({ friendshipId: 'f-9', status: 'pending', tamerName: { toString: 1 }, rankTitle: 7, acePartner: { name: { toString: 1, valueOf: 1 } } });
  const t = openDrawer({ list: [bad, friend(), null] }); await t.start();
  assert.equal(t.status().hidden, true); assert.match(textOf(t.list('friends')), /測試丁/);
  assert.match(textOf(t.list('requests')), /100 222 222/); await t.press('decline');
  assert.deepEqual(t.calls.filter(c => c[0] === 'respond'), [['respond', 'f-9', false]]);
});

test('a friend is removed on the second press only, and the first press wears off', async () => {
  const t = openDrawer({ list: [friend()] }); await t.start();
  await t.press('remove'); const key = t.find('remove')[0];
  assert.equal(key.textContent, '確定移除？'); assert.equal(t.calls.some(c => c[0] === 'remove'), false);
  t.clock.run(FRIENDS_REMOVE_CONFIRM_MS); assert.equal(key.textContent, '移除');
  await t.press('remove'); await t.press('remove');
  assert.equal(t.status().textContent, '已移除 測試丁'); assert.equal(t.calls.filter(c => c[0] === 'remove').length, 1);
});

test('a friend without a defense team reads so on the card and offers no spar key, also after another key was pressed', async () => {
  const t = openDrawer({ list: [friend({ hasDefenseTeam: false })] }); await t.start();
  assert.equal(t.find('spar').length, 0); assert.match(textOf(t.list('friends')), /對方還沒派出防守隊伍/);
  // The friend registers one: it shows up by itself.
  t.state.list = [friend()]; t.clock.run(); await flush(); assert.equal(t.find('spar').length, 1);
});

test('the player chooses the partners: the spar and the defense team both send that choice', async () => {
  const spars = [], teams = [];
  const t = openDrawer({ list: [friend()], answers: { defense: { defenseTeam: { passwordCode: 'CODE' } } }, hooks: { teamCandidates: async () => PARTNERS,
    onSpar: async o => { spars.push(o); return { ok: false, reason: 'DEFENSE_OUTDATED' }; }, onSetDefense: async ids => { teams.push(ids); return { ok: true, members: PARTNERS.filter(p => ids.includes(p.instanceId)) }; } } });
  await t.start(); await t.press('spar');
  const pick = walk(t.drawer.element).find(n => n.dataset?.onlinePanel === 'pick-team'); assert.equal(pick.hidden, false); assert.equal(t.list('friends').hidden, true, 'one question at a time');
  const member = id => walk(pick).find(n => n.dataset?.instanceId === id); assert.equal(member('a'), undefined, 'a partner that cannot fight is not offered');
  assert.equal(member('b').getAttribute('aria-pressed'), 'true'); member('b').fire('click'); member('c').fire('click');
  await t.press('pickConfirm');
  assert.deepEqual(spars[0].instanceIds, ['d']); assert.equal(spars[0].defense.passwordCode, 'CODE');
  assert.equal(t.status().textContent, '無法開戰：對方的隊伍是舊版，請對方重新登錄'); assert.equal(t.drawer.isOpen, true, 'the player stays with the reason'); assert.equal(pick.hidden, true);
  await t.press('spar'); assert.equal(member.call(null, 'd').getAttribute('aria-pressed'), 'true'); assert.equal(walk(pick).find(n => n.dataset?.instanceId === 'b').getAttribute('aria-pressed'), 'false', 'the last choice is offered again');
  await t.press('pickBack'); assert.equal(spars.length, 1); assert.equal(t.drawer.isOpen, true);
  await t.press('setDefense'); await t.press('pickConfirm');
  assert.deepEqual(teams, [['b', 'c', 'd']]); assert.match(textOf(t.drawer.element), /防守隊伍：拍檔b Lv\.11 · 拍檔c Lv\.12 · 拍檔d Lv\.13/);
});

test('no partner that can fight: a plain sentence, never a code or the hidden 密碼對戰', async () => {
  const t = openDrawer({ hooks: { teamCandidates: async () => [PARTNERS[0]] } }); await t.start(); await t.press('setDefense');
  assert.equal(t.status().textContent, '先養出能出戰的拍檔（幼生體以上）');
  for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
    for (const key of ['withdraw', 'withdrawn', 'removeSure', 'removed', 'declined', 'requestArrived', 'requestsWaiting', 'copyByHand', 'changeDefense', 'confirmDefense', 'defenseMembers',
      'reasonTEAM_REQUIRED', 'reasonTOO_MANY_PENDING', 'reasonREQUEST_NOT_FOUND', 'reasonDEFENSE_OUTDATED', 'reasonBATTLE_NOT_READY', 'reasonRETRY']) assert.ok(ONLINE_COPY[locale][key], `${locale} ${key}`);
    assert.doesNotMatch(onlineReasonText('SOMETHING_NEW_FROM_THE_SERVER', locale), /[A-Z]{4,}_/, locale);
  }
  assert.doesNotMatch(onlineText('defenseNeedsTeam', {}, 'zh-Hant'), /密碼對戰/);
});

test('closing the drawer while a spar loads starts no battle', async () => {
  let release; const spars = [];
  const t = openDrawer({ list: [friend()], answers: { defense: () => new Promise(resolve => { release = () => resolve({ defenseTeam: { passwordCode: 'CODE' } }); }) }, hooks: { teamCandidates: async () => PARTNERS, onSpar: async o => { spars.push(o); return { ok: true }; } } });
  await t.start(); await t.press('spar'); t.drawer.close(); release(); await flush();
  assert.equal(spars.length, 0);
  // Closed while the team is being chosen: the same.
  t.drawer.open(); await flush(); t.clock.run(400); await flush(); t.state.answers.defense = { defenseTeam: { passwordCode: 'CODE' } };
  await t.press('spar'); t.drawer.close(); await flush(); assert.equal(spars.length, 0);
  // Closed during the hook itself: the hook is told.
  let cancelled; const u = openDrawer({ list: [friend()], answers: { defense: { defenseTeam: { passwordCode: 'CODE' } } }, hooks: { onSpar: async o => { u.drawer.close(); cancelled = o.isCancelled(); return { ok: false, reason: 'CANCELLED' }; } } });
  await u.start(); await u.press('spar'); assert.equal(cancelled, true);
  const main = read('src/championship/app/main.js'), body = main.slice(main.indexOf('async function startFriendSpar'), main.indexOf('function ensureFriendsDrawer'));
  assert.ok(body.indexOf('isCancelled()') > 0 && body.indexOf('isCancelled()') < body.indexOf('pendingSpar = Object.freeze'), 'checked before the battle is handed over');
  assert.ok(body.indexOf('defenseCodePlays') < body.indexOf('createTeamPassword'), "the friend's code is read before the player leaves the drawer");
});

test('a defense code this version cannot read throws at once, so the drawer can say "ask them to set it again"', () => {
  assert.throws(() => decodeChampionshipPasswordTeam('CM26-PASSWORD-9.' + 'x'.repeat(400)));
  assert.throws(() => decodeChampionshipPasswordTeam('   '));
});

test('cards of another account, or of a page that signed out, are taken down', async () => {
  const t = openDrawer({ list: [friend()] }); await t.start();
  t.state.identity = { tamerCode: '100999999' }; t.state.answers.listFriends = refused('NETWORK'); t.clock.run(); await flush();
  assert.equal(t.list('friends').children.length, 0);
  const u = openDrawer({ list: [friend()] }); await u.start();
  u.state.identity = { tamerCode: '100111111', error: 'SIGNED_OUT' }; u.state.answers.listFriends = refused('SIGNED_OUT'); u.clock.run(); await flush();
  assert.equal(u.list('friends').children.length, 0);
});

test('copy says "copied" only when it was', async () => {
  const t = openDrawer(); await t.start(); await t.press('copy'); assert.equal(t.status().textContent, '長按代碼就能複製');
  const written = [], u = openDrawer({ hooks: { clipboard: { writeText: async v => { written.push(v); } } } }); await u.start(); await u.press('copy');
  assert.equal(u.status().textContent, '已複製'); assert.deepEqual(written, ['100 111 111']);
  const v = openDrawer({ hooks: { clipboard: { writeText: async () => { throw new Error('denied'); } } } }); await v.start(); await v.press('copy'); assert.equal(v.status().textContent, '長按代碼就能複製');
});

test("a friend's rank reads in the player's own language", () => {
  assert.equal(localTamerRankName(TAMER_RANK_NAMES_JA[2]), tamerRankName(2)); assert.equal(localTamerRankName('my own title'), 'my own title'); assert.equal(localTamerRankName(''), '');
});

test('taking a request back never removes a friend who has just said yes', async () => {
  const t = openDrawer({ list: [friend({ status: 'pending', direction: 'outgoing' })] }); await t.start();
  t.state.list = [friend({ direction: 'outgoing' })]; await t.press('withdraw');
  assert.equal(t.calls.some(c => c[0] === 'remove'), false); assert.equal(t.status().textContent, '已和 測試丁 成為好友！'); assert.equal(t.find('spar').length, 1);
});

test('a slow look never puts an answered request back', async () => {
  let release = null; const t = openDrawer({ list: [friend({ status: 'pending' })] }); await t.start();
  const service = t.drawer, old = t.state.list; let slow = true;
  Object.defineProperty(t.state, 'list', { configurable: true, get() { if (!slow) return []; slow = false; return { filter: fn => old.filter(fn), then: (ok) => { release = () => ok(old); } }; } });
  t.clock.run(); await flush(); assert.ok(release, 'the look is on its way');
  await t.press('decline'); assert.equal(t.find('accept').length, 0);
  release(); await flush(); assert.equal(t.find('accept').length, 0); assert.ok(service.isOpen);
});

test('the offline line goes once the list can be read again; an answer to a press stays', async () => {
  const t = openDrawer({ list: [friend()], answers: { listFriends: refused('NETWORK') } }); await t.start(); assert.equal(t.status().textContent, '網路連線中斷');
  t.state.answers.listFriends = undefined; t.clock.run(); await flush(); assert.equal(t.status().hidden, true); assert.match(textOf(t.list('friends')), /測試丁/);
  await t.press('setDefense'); const said = t.status().textContent; t.clock.run(); await flush(); assert.equal(t.status().textContent, said);
});

test('another account: cards, mark and last team of the old one are gone at once', async () => {
  const t = openDrawer({ list: [friend()] }); await t.start(); t.drawer.forget(); assert.equal(t.list('friends').children.length, 0);
  const counts = [], watch = createFriendRequestWatch({ service: { pendingFriendRequests: async () => [friend({ status: 'pending' })] }, isHidden: () => false, setTimer: () => 1, clearTimer() {}, onChange: n => counts.push(n) });
  await watch.look(); watch.reset(); assert.deepEqual(counts, [1, 0]);
  const main = read('src/championship/app/main.js'); assert.match(main, /friendRequestWatch\.reset\(\); friendsDrawer\?\.forget\(\);/);
});

test('the last team comes back in the order it was chosen, and a poll leaves 確定移除？ alone', async () => {
  const picker = teamPicker(fakeDocument(), PARTNERS, null, { preselected: ['d', 'a', 'b'] }); assert.deepEqual(picker.selected, ['d', 'b']);
  const t = openDrawer({ list: [friend()] }); await t.start(); await t.press('remove'); t.state.list = [friend({ rankTitle: '藍階' })]; t.clock.run(FRIENDS_DRAWER_IDLE_POLL_MS); await flush();
  assert.equal(t.find('remove')[0].dataset.armed, 'true'); t.clock.run(FRIENDS_REMOVE_CONFIRM_MS); t.clock.run(FRIENDS_DRAWER_IDLE_POLL_MS); await flush(); assert.match(textOf(t.list('friends')), /藍階/);
});

test('the stage the team needs is the one the battle asks for, in each language', async () => {
  const names = { 'zh-Hant': '幼生體', en: (await import('../src/championship/text/gameText.en.js')).GENERATIONS_EN[2], ja: (await import('../src/championship/text/gameText.ja.js')).GENERATIONS_JA[2], th: (await import('../src/championship/text/gameText.th.js')).GENERATIONS_TH[2], vi: (await import('../src/championship/text/gameText.vi.js')).GENERATIONS_VI[2] };
  assert.match(read('src/championship/battle/nativePasswordBattle.js'), /generation>=2/);
  for (const [locale, name] of Object.entries(names)) for (const key of ['defenseNeedsTeam', 'reasonTEAM_REQUIRED']) assert.ok(ONLINE_COPY[locale][key].includes(name), `${locale} ${key}`);
});

test('outside the drawer: the mark follows the count, each request is announced once, never in a battle and never for a device without an account', async () => {
  const clock = timers(), counts = [], told = []; let at = 0, quiet = false, list = [friend({ status: 'pending' })], reads = 0;
  const watch = createFriendRequestWatch({ service: { pendingFriendRequests: async () => { reads++; return list; } }, now: () => at, isQuiet: () => quiet, isHidden: () => false, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    onChange: n => counts.push(n), onNew: l => told.push(l.map(f => f.friendshipId)) });
  watch.start(); watch.start(); assert.deepEqual([...clock.queue.values()].map(t => t.ms), [FRIEND_REQUEST_FIRST_LOOK_MS], 'the ranch is drawn first');
  clock.run(); await flush(); assert.deepEqual(counts, [1]); assert.deepEqual(told, [['f-1']]);
  watch.start(); assert.equal([...clock.queue.values()][0].ms, FRIEND_REQUEST_LOOK_MS); await watch.look(); assert.equal(reads, 1, 'not more often than that');
  at += FRIEND_REQUEST_LOOK_MS; clock.run(); await flush(); assert.equal(told.length, 1, 'told once');
  quiet = true; at += FRIEND_REQUEST_LOOK_MS; list = [friend({ status: 'pending' }), friend({ friendshipId: 'f-2', status: 'pending' })]; clock.run(); await flush(); assert.equal(reads, 2, 'no look outside the ranch');
  quiet = false; watch.start(); clock.run(); await flush(); assert.deepEqual(told[1], ['f-2']); assert.deepEqual(counts, [1, 2]);
  watch.adopt([]); assert.deepEqual(counts, [1, 2, 0], 'answered in the drawer: the mark goes'); watch.stop(); assert.equal(clock.queue.size, 0);
  const none = createFriendRequestWatch({ service: { pendingFriendRequests: async () => null }, isHidden: () => false, setTimer: () => 1, clearTimer() {}, onChange: () => assert.fail('nothing to mark') }); await none.look();
});

// ---- the service -----------------------------------------------------------------
const PROJECT = 'https://abcdefghijklmnopqrst.supabase.co';
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
function cloud({ session = null, storage = memory(), rpc = {}, hooks = {} } = {}) {
  const log = []; let current = session;
  const answers = { ensure_tamer_profile: () => ({ userId: 'u1', tamerCode: '555000111', hasDefenseTeam: false }), list_friend_cards: () => [], set_defense_team: () => ({ ok: true }), ...rpc };
  const library = { createClient: () => ({ auth: { async getSession() { return { data: { session: current } }; }, async signInAnonymously() { log.push(['signup']); current = { user: { id: 'u1', is_anonymous: true, identities: [] } }; return { data: current, error: null }; } },
    async rpc(name, args) { log.push([name, args]); const out = answers[name]?.(args); return out instanceof Error ? { data: null, error: { message: out.message } } : { data: out ?? null, error: null }; } }) };
  const service = createChampionshipCloudService({ config: resolveOnlineServiceConfig({ file: { supabaseUrl: PROJECT, supabaseAnonKey: 'sb_publishable_x', accountFeaturesEnabled: true }, runtime: null }), win: { addEventListener() {}, removeEventListener() {} }, nav: { onLine: true },
    sessionStorage: createChampionshipOnlineSessionPort({ storage }), loadLibrary: async () => library, hooks });
  return { service, log, answers, names: () => log.map(e => e[0]) };
}

test('a read the server did not answer is an error, not an empty list or "no team yet"', async () => {
  const a = createSupabaseAdapter({ library: { createClient: () => ({ auth: {}, rpc: async () => ({ data: null, error: { message: 'Failed to fetch' } }) }) }, url: PROJECT, anonKey: 'x', win: {}, setIntervalFn: () => 0, clearIntervalFn() {} });
  await assert.rejects(a.listFriends(), error => onlineReasonText(error.reason, 'zh-Hant') === '網路連線中斷');
  await assert.rejects(a.getFriendDefenseTeam('u-2'), error => onlineReasonText(error.reason, 'zh-Hant') === '網路連線中斷');
  const empty = createSupabaseAdapter({ library: { createClient: () => ({ auth: {}, rpc: async () => ({ data: null, error: null }) }) }, url: PROJECT, anonKey: 'x', win: {}, setIntervalFn: () => 0, clearIntervalFn() {} });
  assert.equal(await empty.getFriendDefenseTeam('u-2'), null, 'a friend with no team is still just that');
});

test('looking for requests never makes an account: not on a new device, not where the session ended', async () => {
  const fresh = cloud(); assert.equal(await fresh.service.pendingFriendRequests(), null); assert.deepEqual(fresh.log, []);
  const storage = memory(), first = cloud({ storage, rpc: { list_friend_cards: () => [friend({ status: 'pending' }), friend({ friendshipId: 'f-2', status: 'pending', direction: 'outgoing' }), friend({ friendshipId: 'f-3' })] } });
  await first.service.listFriends(); assert.deepEqual((await first.service.pendingFriendRequests()).map(f => f.friendshipId), ['f-1']);
  const later = cloud({ storage }); assert.equal(await later.service.pendingFriendRequests(), null); assert.equal(later.names().includes('signup'), false);
});

test('the card friends read: nothing about rank before the save is open, and again once it changed', async () => {
  let name = '', rank = '綠階';
  const t = cloud({ hooks: { tamerName: () => name, rankTitle: () => rank, acePartner: () => ({ name: '電狐' }) } });
  const sent = () => t.log.filter(e => e[0] === 'ensure_tamer_profile').map(e => [e[1].p_tamer_name, e[1].p_rank_title, e[1].p_ace_partner]);
  await t.service.getIdentitySummary(); assert.deepEqual(sent(), [['', '', null]], 'the title screen never writes the lowest rank over the real one');
  name = '小光'; rank = '大師'; await t.service.listFriends(); assert.deepEqual(sent()[1], ['小光', '大師', { name: '電狐' }]);
  await t.service.listFriends(); assert.equal(sent().length, 2, 'unchanged: not sent again');
  assert.equal((await t.service.getIdentitySummary()).hasDefenseTeam, false); await t.service.setDefenseTeam({ passwordCode: 'X' }); assert.equal((await t.service.getIdentitySummary()).hasDefenseTeam, true);
});

// ---- the room ---------------------------------------------------------------------
function room({ readyAnswers, replies = [{ ok: true }], row = null, cancels = [] }) {
  const clock = timers(), cancelled = []; let push = null;
  const adapter = { createRoom: async () => ({ ok: true, matchId: 'm1', roomCode: '123456' }), joinRoom: async () => ({ ok: true, matchId: 'm1', roomCode: '123456', inviteCode: 'INV' }), submitReply: async () => { const next = replies.length > 1 ? replies.shift() : replies[0]; if (next instanceof Error) throw next; return next; }, getMatch: async () => row,
    subscribeMatch: (id, fn) => { push = fn; return () => {}; }, setReady: async () => { const next = readyAnswers.length > 1 ? readyAnswers.shift() : readyAnswers[0]; if (next instanceof Error) throw next; return next; }, cancelRoom: async id => { cancelled.push(id); return cancels.shift() ?? { ok: true }; } };
  const game = { createInvite: async () => ({ ok: true, inviteCode: 'INV' }), prepareGuest: async () => ({ ok: true, replyCode: 'REP' }), prepareHost: async () => ({ ok: true }) };
  const session = createPvpRoomSession({ adapter, game, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  return { session, clock, cancelled, game, push: match => push(match) };
}
test('a "ready" the server missed is sent again, and a room that cannot start is given back instead of waiting forever', async () => {
  const t = room({ readyAnswers: [{ ok: false, reason: 'RPC_ERROR' }, refused('NETWORK'), { ok: true, status: 'playing' }] });
  await t.session.host({ instanceIds: ['a'] }); t.push({ matchId: 'm1', status: 'joined', guestId: 'g', replyCode: 'REP' }); await flush();
  assert.equal(t.session.state.phase, 'ready'); t.clock.run(PVP_READY_RETRY_MS); await flush(); assert.equal(t.session.state.phase, 'ready'); t.clock.run(PVP_READY_RETRY_MS); await flush(); assert.equal(t.session.state.phase, 'countdown');
  const u = room({ readyAnswers: [{ ok: false, reason: 'RPC_ERROR' }] });
  await u.session.host({ instanceIds: ['a'] }); u.push({ matchId: 'm1', status: 'joined', replyCode: 'REP' }); await flush();
  for (let i = 0; i < PVP_READY_TRIES; i++) { u.clock.run(PVP_READY_RETRY_MS); await flush(); }
  assert.equal(u.session.state.phase, 'failed'); assert.deepEqual(u.cancelled, ['m1']); assert.equal(u.clock.queue.size, 0);
  const v = room({ readyAnswers: [{ ok: true, status: 'ready' }] }); v.game.prepareHost = async () => { throw new Error('boom'); };
  await v.session.host({ instanceIds: ['a'] }); v.push({ matchId: 'm1', status: 'joined', replyCode: 'REP' }); await flush();
  assert.equal(v.session.state.phase, 'failed'); assert.deepEqual(v.cancelled, ['m1']);
});

test('a guest whose reply was answered but never heard joins the battle the server started; a room nobody starts is given back', async () => {
  // The reply arrived, the answer did not, and the host was already in: the row says so.
  const t = room({ replies: [{ ok: false, reason: 'RPC_ERROR' }], readyAnswers: [{ ok: true, status: 'playing' }], row: { matchId: 'm1', status: 'playing', replyCode: 'REP' } });
  await t.session.join({ roomCode: '123456', instanceIds: ['a'] }); assert.equal(t.session.state.phase, 'countdown'); assert.deepEqual(t.cancelled, []);
  // Nothing arrived: it is sent again.
  const u = room({ replies: [refused('NETWORK'), { ok: true }], readyAnswers: [{ ok: true, status: 'ready' }] }), joining = u.session.join({ roomCode: '123456', instanceIds: ['a'] }); await flush();
  u.clock.run(PVP_READY_RETRY_MS); await joining; assert.equal(u.session.state.phase, 'ready');
  // The host never comes back: the guest is not left on 交換陣容中, and a lost "cancel" is sent again.
  const cancels = [{ ok: false, reason: 'RPC_ERROR' }], v = room({ readyAnswers: [{ ok: true, status: 'ready' }], cancels });
  await v.session.join({ roomCode: '123456', instanceIds: ['a'] }); v.clock.run(PVP_EXCHANGE_MS); await flush();
  assert.equal(v.session.state.phase, 'failed'); assert.equal(v.session.state.reason, 'ROOM_EXPIRED'); v.clock.run(PVP_READY_RETRY_MS); await flush(); assert.deepEqual(v.cancelled, ['m1', 'm1']);
  // A refusal with a reason is not repeated.
  const w = room({ replies: [{ ok: false, reason: 'MATCH_NOT_JOINABLE' }], readyAnswers: [] }); await w.session.join({ roomCode: '123456', instanceIds: ['a'] }); assert.equal(w.session.state.reason, 'MATCH_NOT_JOINABLE');
});

test('取消 pressed while the first answer of the server is still on its way stays: nobody is thrown into a battle, and the late room is given back', async () => {
  for (const side of ['host', 'join']) for (const late of ['room', 'identity']) {
    let answer; const wait = new Promise(done => { answer = done; }), given = [], phases = [], found = { ok: true, matchId: 'm9', roomCode: '123456', inviteCode: 'I', host: { userId: 'h' } };
    const reply = async () => { if (late === 'room') await wait; return found; };
    const adapter = { createRoom: reply, joinRoom: reply, currentIdentity: async () => { if (late === 'identity') await wait; return { userId: 'me' }; }, cancelRoom: async id => { given.push(id); return given.length > 1 ? { ok: true } : { ok: false, reason: 'RPC_ERROR' }; },
      subscribeMatch: () => () => {}, setReady: async () => ({ ok: true, status: 'playing' }), submitReply: async () => ({ ok: true }) };
    const game = { createInvite: async () => ({ ok: true, inviteCode: 'I' }), prepareGuest: async () => ({ ok: true, replyCode: 'R' }), prepareHost: async () => ({ ok: true }) };
    const session = createPvpRoomSession({ adapter, game, setTimer: fn => { queueMicrotask(fn); return 1; }, clearTimer: () => {} }); session.subscribe(state => phases.push(state.phase));
    const opening = side === 'host' ? session.host({ instanceIds: ['a'] }) : session.join({ roomCode: '123456', instanceIds: ['a'] });
    await flush(); await session.cancel(); answer(); await opening; await flush();
    assert.equal(session.state.phase, 'cancelled', `${side}, ${late}: ${phases}`); assert.equal(phases.at(-1), 'cancelled'); assert.deepEqual(given, ['m9', 'm9'], `${side}, ${late}: a give-back that got lost is sent again`);
  }
});
