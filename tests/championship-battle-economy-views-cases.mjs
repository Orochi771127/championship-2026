import assert from "node:assert/strict";
import test from "node:test";
import { BATTLE_RESULT_CEREMONY_DELAY_MS, createBattleResultView, createBattleSelectView } from "../src/championship/app/vs5Screens.js";

// A small DOM boundary for financial display/intent tests. Real layout,
// accessibility geometry and canvas ownership are verified in the browser.
class Node {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.textContent = "";
    this.className = "";
    this.style = { setProperty() {} };
    this.classList = { add: (name) => { this.className += ` ${name}`; }, contains: (name) => this.className.split(" ").includes(name) };
  }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  get firstChild() { return this.children[0] ?? null; }
  get childElementCount() { return this.children.length; }
  querySelectorAll(selector) { if (!/^\s*\.cm-rc/.test(selector)) return []; const names = selector.split(",").map((part) => part.trim().slice(1)); return this.children.flatMap(descendants).filter((node) => names.some((name) => node.className.split(" ").includes(name))); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
  click() { if (!this.disabled) this.listeners.click?.(); }
}

function descendants(node) {
  return [node, ...node.children.flatMap(descendants)];
}

function findByClass(root, name) {
  return descendants(root).find((node) => node.className.split(" ").includes(name));
}

function textOf(root) {
  return descendants(root).map((node) => node.textContent).filter(Boolean).join(" ");
}

function useDocument(t) {
  const original = globalThis.document;
  globalThis.document = {
    createElement: (tag) => new Node(tag),
    createDocumentFragment: () => new Node("fragment")
  };
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  return new Node("main");
}

const outcome = { ended: true, verdict: "TEAM_ZERO_AHEAD", reason: "TEAM_DOWN", winningTeam: 0 };

test('Data Arena is an additional battle-menu entry and hands the actual trigger to its owner', (t) => {
  const root = useDocument(t);
  let trigger = null;
  const view = createBattleSelectView({ root, matches: [], onEnter() {}, onOpenDataArena(button) { trigger = button; },
    menuCopy: { menu: '對戰', chooseMatch: '選擇對戰', availableMatches: '賽事' } });
  const button = descendants(root).find(node => node.id === 'cm-data-arena');
  assert.ok(button);
  assert.match(textOf(button), /數據競技場|Data Arena/);
  button.click();
  assert.equal(trigger, button);
  assert.equal(view.inspect().screen, 'BATTLE_SELECT');
  view.dispose();
});

test('a new rank and a new title are shown on the one page only for newly committed winning progress',(t)=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const root=useDocument(t),receipt={status:'SETTLED',won:true,credited:7000,walletAfter:7100};
  const progression={rankBefore:0,rankAfter:1,rankBeforeName:'綠階',rankAfterName:'藍階',earnedTitles:[{id:4,name:'測試頭銜'}]};
  const order=[];let medalDone=null;
  const ceremonies={medal:options=>{order.push('medal');medalDone=options.onDone;return {dispose(){}};},rankUp:options=>{order.push(options.host);return null;}};
  const view=createBattleResultView({root,outcome,receipt,progression,ceremonies});
  assert.deepEqual(view.inspect().shown,['RESULT','PRIZE','RANK','TITLE']);
  assert.match(textOf(root),/馴獸師升階 綠階 → 藍階/);assert.match(textOf(root),/測試頭銜/);
  // RANK_UP_CEREMONY_20261216: the card lands first, then the medal, then the rank, each once.
  assert.deepEqual(order,[]);t.mock.timers.tick(BATTLE_RESULT_CEREMONY_DELAY_MS);
  assert.deepEqual(order,['medal']);medalDone();assert.deepEqual(order,['medal',root]);
  t.mock.timers.tick(10000);assert.equal(order.length,2,'once');view.dispose();
  // A page left before its card has landed plays nothing.
  const left=createBattleResultView({root,outcome,receipt,progression,ceremonies});left.dispose();t.mock.timers.tick(10000);assert.equal(order.length,2);
  // Without names (an older caller) the page still shows the numbers rather than nothing.
  const plain=createBattleResultView({root,outcome,receipt,progression:{rankBefore:0,rankAfter:1,earnedTitles:[]}});
  assert.match(textOf(root),/0 → 1/);plain.dispose();
  for(const absent of [null,{...receipt,status:'ABANDONED'},{...receipt,won:false}])
    assert.deepEqual(createBattleResultView({root,outcome,receipt:absent,progression}).inspect().shown,['RESULT','PRIZE']);
  assert.deepEqual(createBattleResultView({root,outcome,receipt,progression:{rankBefore:1,rankAfter:1,earnedTitles:[]}}).inspect().shown,['RESULT','PRIZE']);
});

test('one page: every key is there at once, nothing is behind a next key, and the details start folded',(t)=>{
  const root=useDocument(t),pressed=[];
  const loss={ended:true,verdict:'TEAM_ONE_AHEAD',reason:'TIME_UP',winningTeam:1};
  const view=createBattleResultView({root,outcome:loss,receipt:{status:'SETTLED',won:false,credited:0,walletAfter:850},matchTitle:'深夜巡迴賽',
    diagnosis:{items:[{kind:'early-ko',text:'先換耐打的拍檔'},{kind:'tp-dry',text:'沒有 TP'}]},brag:{label:'炫耀',onOpen(){}},onExit:()=>pressed.push('exit'),
    loopActions:[{id:'battle',label:'重戰',primary:true,onClick:()=>pressed.push('battle')},{id:'roster',label:'強化',onClick:()=>pressed.push('roster')}]});
  const buttons=descendants(root).filter(node=>node.tagName==='button');
  assert.equal(buttons.some(node=>node.textContent==='下一頁'),false);
  assert.deepEqual(buttons.map(node=>node.textContent),['重戰','強化','返回牧場'],'the retry is the main key; a loss has no brag card');
  assert.match(buttons[0].className,/cm-vs5-action--primary/);
  for(const button of buttons)button.click();assert.deepEqual(pressed,['battle','roster','exit']);
  assert.equal(findByClass(root,'cm-vs5-result__tip').children.concat(findByClass(root,'cm-vs5-result__tip')).some(node=>/先換耐打的拍檔/.test(node.textContent)),true,'one piece of advice');
  const fold=findByClass(root,'cm-vs5-result__more');assert.equal(fold.tagName,'details');assert.notEqual(fold.open,true);
  assert.match(textOf(fold),/沒有 TP/);assert.doesNotMatch(textOf(fold),/先換耐打的拍檔/);
  view.dispose();for(const button of buttons)button.click();assert.equal(pressed.length,3,'a page that was left presses nothing');
});

test('the battle box is disposed whether its lazily-imported mount lands before or after the screen closes', async (t) => {
  // The application injects an async wrapper around the Three.js mount, so the
  // presentation can arrive after the view is built and even after it is torn
  // down. Both orders must release it: a renderer, its textures and its pointer
  // listeners leak otherwise, once per visit to this screen.
  const menuCopy = {menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'};
  const build = (mountCube) => createBattleSelectView({
    root: useDocument(t), matches: [{recordIndex:0,entryFee:150,payout:7000}],
    menuCopy, mountCube, onEnter: () => ({ok:true}), getPartySelection: () => ({limit:1,candidates:[]})
  });

  let disposals = 0;
  const presentation = { dispose() { disposals += 1; } };

  const settled = build(() => Promise.resolve(presentation));
  await Promise.resolve(); await Promise.resolve();
  settled.dispose();
  assert.equal(disposals, 1, 'a mount that lands first is disposed on close');

  disposals = 0;
  const racing = build(() => Promise.resolve(presentation));
  racing.dispose();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(disposals, 1, 'a mount that lands after close is disposed on arrival');

  // A synchronous injector keeps working exactly as before.
  disposals = 0;
  const direct = build(() => presentation);
  direct.dispose();
  assert.equal(disposals, 1, 'a synchronous mount is unchanged');
});

test('party selection enforces eligibility and slot limit; cancel never enters or charges', async (t) => {
  const root = useDocument(t), entered = [];
  createBattleSelectView({root, matches:[{recordIndex:0,entryFee:150,payout:7000}],
    menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:()=>({dispose(){}}), onEnter:(...args)=>{entered.push(args);return {ok:true};},
    getPartySelection:()=>({limit:1,candidates:[
      {instanceId:'a',displayName:'甲',admission:{ok:true}},
      {instanceId:'b',displayName:'乙',admission:{ok:true}},
      {instanceId:'young',displayName:'幼年',admission:{ok:false,message:'尚未符合參賽資格'}}]})});
  const button = name => descendants(root).find(n=>n.tagName==='button'&&n.textContent===name);
  const match = findByClass(root,'cm-vs5-match__enter');
  // The party list is fetched now, so the panel arrives a microtask later.
  match.click();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(button('決定').disabled,true);
  assert.equal(findByClass(root,'cm-vs5-cube').hidden,true);
  button('幼年').click();assert.equal(button('決定').disabled,true);
  button('甲').click();assert.equal(button('乙').disabled,true);
  button('乙').click();assert.deepEqual(entered,[]);
  button('返回賽事選擇').click();assert.deepEqual(entered,[]);
  assert.equal(findByClass(root,'cm-vs5-cube').hidden,false);
  match.click(); await Promise.resolve(); await Promise.resolve();
  assert.equal(button('決定').disabled,true,'cancel discards the selection');
  button('甲').click();button('甲').click();assert.equal(button('決定').disabled,true);
  button('乙').click();button('決定').click();assert.deepEqual(entered,[[0,['b'],'TITLE_MATCH']]);
});

function showPrize(root, receipt) {
  return createBattleResultView({ root, outcome, receipt, matchTitle: "MATCH 00" });
}

test('Practice selection requires two distinct owned teams and passes the selected arena',async t=>{
  const root=useDocument(t),entered=[];let cube;
  const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},getModeMatches:()=>[],onEnter:(...args)=>{entered.push(args);return {ok:true};},
    arenaChoices:[{index:1,identifier:'BATTLE_GRASS'}],getPracticeSelection:()=>({candidates:[
      {instanceId:'a',displayName:'甲',admission:{ok:true}},{instanceId:'b',displayName:'乙',admission:{ok:true}}]})});
  cube.onSelect('PRACTICE_BATTLE');await Promise.resolve();await Promise.resolve();
  const find=name=>descendants(root).find(n=>n.attributes['aria-label']===name);
  const confirm=descendants(root).find(n=>n.textContent==='開始練習');assert.equal(confirm.disabled,true);
  find('甲 A 隊').click();assert.equal(find('甲 B 隊').disabled,true);assert.equal(confirm.disabled,true);
  find('乙 B 隊').click();assert.equal(confirm.disabled,false);
  // Owner 2026-11-03: the arena is a row of chips, not a native <select>.
  descendants(root).find(n=>n.className.includes('cm-vs5-arena-chip')&&n.dataset.index==='1').click();confirm.click();
  assert.deepEqual(entered,[[-1,[['a'],['b']],'PRACTICE_BATTLE',1]]);assert.equal(confirm.disabled,true);
  await Promise.resolve();view.dispose();
});

test('Password selection requires two bounded passwords and passes no owned party or arena',async t=>{
  const root=useDocument(t),entered=[];let cube;
  const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},getModeMatches:()=>[],getPasswordSelection:()=>({maxLength:22}),
    onEnter:(...args)=>{entered.push(args);return {ok:true};}});
  assert.deepEqual([...cube.available],['TITLE_MATCH','FREE_BATTLE','PASSWORD_BATTLE']);
  cube.onSelect('PASSWORD_BATTLE');await Promise.resolve();await Promise.resolve();
  const input=label=>descendants(root).find(node=>node.attributes['aria-label']===label);
  const confirm=descendants(root).find(node=>node.textContent==='開始密碼對戰');assert.equal(confirm.disabled,true);
  input('A 隊密碼').value='密碼甲';input('A 隊密碼').listeners.input();assert.equal(confirm.disabled,true);
  input('B 隊密碼').value='密碼乙';input('B 隊密碼').listeners.input();assert.equal(confirm.disabled,false);
  confirm.click();assert.deepEqual(entered,[[-1,['密碼甲','密碼乙'],'PASSWORD_BATTLE']]);
  // Still bounded, with room for copied spaces: a 22-symbol cap that counted a
  // leading space cut the last symbol and failed the checksum on the live site.
  // The decoder enforces the real 22-symbol length.
  assert.equal(input('A 隊密碼').maxLength,66);assert.equal(confirm.disabled,true);
  await Promise.resolve();view.dispose();
});

test('Password panel makes a copyable code for up to three of the player’s own Digimon',async t=>{
  const root=useDocument(t),made=[];let cube;
  const candidates=[['a','甲'],['b','乙'],['c','丙'],['d','丁']].map(([instanceId,displayName])=>({instanceId,displayName,admission:{ok:true}}))
    .concat([{instanceId:'egg',displayName:'蛋',admission:{ok:false,message:'這隻拍檔還不能密碼化。'}}]);
  const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},getModeMatches:()=>[],onEnter:()=>({ok:true}),
    getPasswordSelection:()=>({maxLength:22,candidates,createPassword:ids=>{made.push(ids);return {ok:true,password:'四ぬ体石た'};}})});
  cube.onSelect('PASSWORD_BATTLE');await Promise.resolve();await Promise.resolve();
  const pick=id=>descendants(root).find(node=>node.dataset?.instanceId===id);
  const button=text=>descendants(root).find(node=>node.tagName==='button'&&node.textContent===text);
  const output=descendants(root).find(node=>node.attributes['aria-label']==='我的隊伍密碼');
  assert.equal(button('產生密碼').disabled,true);assert.equal(pick('egg').disabled,true);
  for(const id of ['a','b','c'])pick(id).click();
  assert.equal(pick('d').disabled,true,'a fourth member is refused');assert.equal(button('產生密碼').disabled,false);
  button('產生密碼').click();await Promise.resolve();await Promise.resolve();
  assert.deepEqual(made,[['a','b','c']]);assert.equal(output.value,'四ぬ体石た');assert.equal(output.readOnly,true);
  assert.equal(button('複製密碼').hidden,false);
  const own=descendants(root).find(n=>n.attributes['aria-label']==='A 隊密碼');assert.equal(own.value,output.value);
  pick('a').click();assert.equal(own.value,'');assert.equal(output.value,'','changing the team clears the old code');assert.equal(button('複製密碼').hidden,true);
  view.dispose();
});

test('Link selection exposes host and guest code exchange before starting',async t=>{
  const root=useDocument(t),entered=[];let cube;
  const prepared={ok:true,replyCode:'CM26-LINK-REPLY',parties:[[{instanceId:'host'}],[{instanceId:'guest'}]],arenaIndex:7};
  const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},getModeMatches:()=>[],onEnter:(...args)=>{entered.push(args);return {ok:true};},
    getLinkSelection:()=>({candidates:[{instanceId:'guest',displayName:'乙',admission:{ok:true}}],
      createInvite:()=>({ok:true,inviteCode:'CM26-LINK-INVITE',arenaIndex:7}),prepareHost:()=>prepared,prepareGuest:()=>prepared})});
  cube.onSelect('LINK_BATTLE');await Promise.resolve();await Promise.resolve();
  const button=text=>descendants(root).find(node=>node.tagName==='button'&&node.textContent===text);
  button('加入邀請').click();const invite=descendants(root).find(node=>node.attributes['aria-label']==='對方邀請碼');
  invite.value='CM26-LINK-INVITE';invite.listeners.input();button('乙').click();button('產生回覆碼').click();
  await Promise.resolve();await Promise.resolve();
  const reply=descendants(root).find(node=>node.attributes['aria-label']==='回覆碼');assert.equal(reply.value,'CM26-LINK-REPLY');
  button('通訊碼確認完畢，立刻開戰！').click();await Promise.resolve();
  assert.deepEqual(entered,[[-1,prepared,'LINK_BATTLE']]);view.dispose();
});

const flushView = () => new Promise(resolve => setImmediate(resolve));
async function linkHarness(t, overrides={}) {
  const root=useDocument(t),entered=[];let cube;
  const candidates=['a','b'].map((instanceId,i)=>({instanceId,displayName:i?'乙':'甲',admission:{ok:true}}));
  const prepared={ok:true,replyCode:'REPLY-A',localTeamIndex:1,parties:[[{instanceId:'remote',displayName:'對手'}],[candidates[0]]]};
  const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},getModeMatches:()=>[],onEnter:(...args)=>{entered.push(args);return {ok:true};},
    getLinkSelection:()=>({candidates,createInvite:()=>({ok:true,inviteCode:'INVITE-A',arenaIndex:0}),prepareGuest:()=>prepared,prepareHost:()=>prepared,...overrides})});
  cube.onSelect('LINK_BATTLE');await flushView();
  return {root,view,entered,prepared,button:text=>descendants(root).find(n=>n.tagName==='button'&&n.textContent===text),
    field:label=>descendants(root).find(n=>n.tagName==='textarea'&&n.attributes['aria-label']===label)};
}

test('P0 host changing its selected team revokes the old invitation, reply and start',async t=>{
  const h=await linkHarness(t);h.button('甲').click();h.button('產生邀請碼').click();await flushView();
  assert.equal(h.field('邀請碼').value,'INVITE-A');h.field('對方回覆碼').value='REPLY-A';h.field('對方回覆碼').listeners.input();
  assert.equal(h.button('讀取應戰碼並鎖定陣容').disabled,false);
  h.button('讀取應戰碼並鎖定陣容').click();await flushView();assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,false);
  h.button('乙').click();assert.equal(h.field('邀請碼').value,'');assert.equal(h.field('對方回覆碼').value,'');
  assert.equal(h.button('讀取應戰碼並鎖定陣容').disabled,true);assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,true);h.button('通訊碼確認完畢，立刻開戰！').click();assert.deepEqual(h.entered,[]);h.view.dispose();
});

test('P0 guest changing its selected team revokes the prepared snapshot and both codes',async t=>{
  const h=await linkHarness(t);h.button('加入邀請').click();h.button('甲').click();
  h.field('對方邀請碼').value='INVITE-A';h.field('對方邀請碼').listeners.input();h.button('產生回覆碼').click();await flushView();
  assert.equal(h.field('回覆碼').value,'REPLY-A');assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,false);
  h.button('乙').click();assert.equal(h.field('回覆碼').value,'');assert.equal(h.field('對方邀請碼').value,'');
  assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,true);h.button('通訊碼確認完畢，立刻開戰！').click();assert.deepEqual(h.entered,[]);h.view.dispose();
});

test('mode switching keeps free opponents separate from scheduled titles and rejects stale asynchronous menus',async t=>{
  const root=useDocument(t),entered=[],pending=new Map();let cube;
  const view=createBattleSelectView({root,matches:[{recordIndex:0,entryFee:150,payout:7000}],
    menuCopy:{menu:'對戰',chooseMatch:'選擇對戰',availableMatches:'賽事',faceNotice:'模式'},
    mountCube:options=>{cube=options;return {dispose(){}};},onEnter:(...args)=>{entered.push(args);return {ok:true};},
    getModeMatches:mode=>new Promise((resolve,reject)=>pending.set(mode,{resolve,reject})),
    getPartySelection:()=>({limit:1,candidates:[{instanceId:'a',displayName:'甲',admission:{ok:true}}]})});
  assert.deepEqual([...cube.available],['TITLE_MATCH','FREE_BATTLE']);
  cube.onSelect('FREE_BATTLE');cube.onSelect('TITLE_MATCH');
  pending.get('TITLE_MATCH').resolve([{recordIndex:1,entryFee:100,payout:200}]);await Promise.resolve();await Promise.resolve();
  pending.get('FREE_BATTLE').resolve([{recordIndex:'single:0',title:'自由對手',entryFee:0,payout:25}]);await Promise.resolve();
  assert.equal(view.inspect().mode,'TITLE_MATCH');assert.equal(findByClass(root,'cm-vs5-match').dataset.recordIndex,'1');
  cube.onSelect('FREE_BATTLE');pending.get('FREE_BATTLE').reject(new Error('network'));await Promise.resolve();await Promise.resolve();
  assert.match(textOf(root),/清單載入失敗/);assert.equal(view.inspect().mode,'TITLE_MATCH');
  cube.onSelect('FREE_BATTLE');pending.get('FREE_BATTLE').resolve([{recordIndex:'single:0',title:'自由對手',entryFee:0,payout:25}]);await Promise.resolve();await Promise.resolve();
  view.render({matches:[{recordIndex:2}]});assert.equal(view.inspect().mode,'FREE_BATTLE');assert.equal(findByClass(root,'cm-vs5-match').dataset.recordIndex,'single:0');
  findByClass(root,'cm-vs5-match__enter').click();await Promise.resolve();await Promise.resolve();
  descendants(root).find(n=>n.textContent==='甲').click();descendants(root).find(n=>n.textContent==='決定').click();
  assert.deepEqual(entered,[['single:0',['a'],'FREE_BATTLE',null]]);
  await Promise.resolve();cube.onSelect('TITLE_MATCH');view.dispose();pending.get('TITLE_MATCH').resolve([]);await Promise.resolve();
  assert.deepEqual(root.children,[]);
});

test("a missing receipt cannot display the advertised reward as money received", (t) => {
  const root = useDocument(t);
  const view = showPrize(root, null);
  assert.doesNotMatch(textOf(root), /位元幣/);
  assert.match(textOf(root), /獎金尚未入帳/);
  assert.equal(view.inspect().settlement, "NOT_CREDITED");
  assert.equal(view.inspect().credited, null);
});

test("the prize page displays the actual credit and resulting wallet when capped", (t) => {
  const root = useDocument(t);
  const view = showPrize(root, {
    status: "SETTLED", rewardBits: 7000, credited: 1, walletAfter: 9999999, clamped: true
  });
  assert.match(textOf(root), /\+1 位元幣/);
  assert.doesNotMatch(textOf(root), /7,000/, "never the advertised figure");
  assert.match(textOf(root), /持有 9,999,999 位元幣/);
  assert.match(textOf(root), /持有金額已達上限/);
  assert.equal(view.inspect().credited, 1);
});

test("the held figure is what the app holds now, sponsor payout included, and the folded lines carry their headings", (t) => {
  const root = useDocument(t);
  createBattleResultView({ root, outcome, receipt: { status: "SETTLED", won: true, rewardBits: 700, credited: 700, walletAfter: 1700, clamped: false }, walletNow: 10700,
    sponsor: { met: true, contractId: "SWIFT", payout: 9000, stake: 3000, lines: ["gain"] }, tacticRecord: { title: "record title", lines: ["one"] }, onExit() {} });
  assert.match(textOf(root), /持有 10,700 位元幣/);
  assert.match(textOf(root), /record title one .*gain/);
});

test("a settled win without a prize says so, distinct from an unsettled reward", (t) => {
  const root = useDocument(t);
  showPrize(root, { status: "SETTLED", rewardBits: 0, credited: 0, walletAfter: 850, clamped: false });
  assert.match(textOf(root), /持有 850 位元幣/);
  assert.match(textOf(root), /本場沒有獲得獎金/);
  assert.doesNotMatch(textOf(root), /獎金尚未入帳/);
});

test("the menu distinguishes fee and prize, and explains insufficient funds", async (t) => {
  const root = useDocument(t);
  const entries = [];
  let cubeAvailable = null;
  createBattleSelectView({
    root,
    matches: [{ recordIndex: 0, title: "MATCH 00", entryFee: 150, payout: 7000 }],
    onEnter(recordIndex) {
      entries.push(recordIndex);
      return { ok: false, reason: "INSUFFICIENT_BITS", entryFee: 150, wallet: 149 };
    },
    mountCube({ available }) {
      cubeAvailable = [...available];
      return {};
    },
    menuCopy: {
      menu: "Battle", kicker: "Battle", chooseMatch: "Choose", availableMatches: "Matches",
      faceNotice: "Modes pending", noPayout: "No prize"
    }
  });
  assert.equal(findByClass(root, "cm-vs5-match__fee").textContent, "報名費 150 位元幣");
  assert.equal(findByClass(root, "cm-vs5-match__payout").textContent, "獎金 7,000 位元幣");
  // Entering is async now: the battle runtime is fetched when the menu asks for
  // one rather than at startup, so the refusal arrives a microtask later.
  findByClass(root, "cm-vs5-match__enter").click();
  await Promise.resolve();
  assert.deepEqual(entries, [0]);
  const notice = findByClass(root, "cm-vs5-entry-notice");
  assert.equal(notice.hidden, false);
  assert.equal(notice.attributes.role, "status");
  assert.match(notice.textContent, /150 位元幣.*149 位元幣/);
  assert.deepEqual(cubeAvailable, ['TITLE_MATCH'], "only modes supplied by the application can be entered");
});


test('P0 exchange preview shows decoded locked parties and editing a reply revokes start', async t=>{
 const host={ok:true,localTeamIndex:0,parties:[[{instanceId:'actual-own',displayName:'碼內我方'}],[{instanceId:'actual-remote',displayName:'碼內對手'}]]};
 const h=await linkHarness(t,{prepareHost:()=>host});h.button('甲').click();h.button('產生邀請碼').click();await flushView();
 h.field('對方回覆碼').value='REPLY-A';h.field('對方回覆碼').listeners.input();h.button('讀取應戰碼並鎖定陣容').click();await flushView();
 assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,false);
 const own=descendants(h.root).find(n=>n.dataset.teamRole==='local'),opponent=descendants(h.root).find(n=>n.dataset.teamRole==='opponent');
 assert.match(textOf(own),/碼內我方/);assert.match(textOf(opponent),/碼內對手/);assert.doesNotMatch(textOf(own),/甲/);
 h.field('對方回覆碼').value='REPLY-B';h.field('對方回覆碼').listeners.input();
 assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,true);assert.equal(opponent.hidden,true);h.view.dispose();
});

test('P0 exchange preparation failure releases controls and clipboard denial selects the exact code', async t=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');let copied;
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async text=>{copied=text;throw Error('denied');}}}});
 t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;});
 let fail=true;const h=await linkHarness(t,{createInvite:async()=>{if(fail)throw Error('failed');return {ok:true,inviteCode:'FULL-CODE',arenaIndex:0};}});
 h.button('甲').click();h.button('產生邀請碼').click();await flushView();assert.equal(h.button('產生邀請碼').disabled,false);
 assert.equal(h.button('乙').disabled,false);assert.equal(h.button('通訊碼確認完畢，立刻開戰！').disabled,true);
 fail=false;h.button('產生邀請碼').click();await flushView();let selected=false;
 h.field('邀請碼').select=()=>selected=true;h.button('複製通訊碼').click();await flushView();
 assert.equal(copied,'FULL-CODE');assert.equal(selected,true);assert.match(textOf(h.root),/無法自動複製/);h.view.dispose();
});


test('P0 password generation cannot restore a code after its selected team changes', async t=>{
 const root=useDocument(t);let cube,resolve;
 const view=createBattleSelectView({root,matches:[],menuCopy:{menu:'對戰',chooseMatch:'選擇',availableMatches:'賽事',faceNotice:'模式'},
 mountCube:o=>{cube=o;return {dispose(){}};},onEnter:()=>{},getPasswordSelection:()=>({candidates:['a','b'].map(instanceId=>({instanceId,displayName:instanceId,admission:{ok:true}})),createPassword:()=>new Promise(r=>resolve=r)})});
 cube.onSelect('PASSWORD_BATTLE');await flushView();const button=s=>descendants(root).find(n=>n.tagName==='button'&&n.textContent===s);
 button('a').click();button('產生密碼').click();button('b').click();resolve({ok:true,password:'STALE'});await flushView();
 const output=descendants(root).find(n=>n.attributes['aria-label']==='我的隊伍密碼');assert.equal(output.value,'');
 assert.equal(descendants(root).find(n=>n.attributes['aria-label']==='A 隊密碼').value,'');assert.equal(button('產生密碼').disabled,false);view.dispose();
});
