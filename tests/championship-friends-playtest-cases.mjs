import {createGateHuntPresentationSource} from '../src/championship/app/gateHuntPresentationSource.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {FRIENDS_PLAYTEST_POLICY as policy,purchaseTestRanchRow,grantFriendsPlaytestCoins,migrateFriendsPlaytestDiamonds} from '../src/championship/app/friendsPlaytestPolicy.js';
import {medalCollection} from '../src/championship/app/medalCollection.js';
import {createShopRuntime} from '../src/championship/shop/shopRuntime.js';
import {listShopRecords} from '../src/championship/shop/shopCatalog.js';
import {huntToolFamilyOfRecord,migrateHuntToolQuantities} from '../src/championship/shop/huntToolTiers.js';
import {gateAdmission} from '../src/championship/gate/gateAdmission.js';
import {listChampionshipGates} from '../src/championship/gate/gateCatalog.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
function setup(){const data=new Map();let blocked=false;const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(blocked)throw Error('DISK_FULL');data.set(k,v)},removeItem:k=>data.delete(k)};const create=(extra={})=>createChampionshipStandaloneApp({playtestPolicy:policy,storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,...extra});return {create,data,block:v=>blocked=v};}
test('new local save exact8000000 coins/20000 test diamonds; spend/save/reload never regrants',async()=>{
 const h=setup();let a=h.create();try{await a.newGame();assert.equal(a.getShopFrame().bits,8000000);assert.equal(a.getCageEditFrame().testDiamonds,20000);assert.deepEqual(a.getBattleBadges(),[]);assert.equal(a.getTamerRank(),0);
 const row=a.getShopFrame().listings.find(x=>x.owned<x.maxOwned&&x.unitPriceBits>0);a.openShop();const r=a.buyShopItem(row.shopRecordIndex);assert.equal(r.ok,true);const bits=a.getShopFrame().bits;assert.equal(bits,8000000-row.unitPriceBits);assert.equal(a.save().phase,'SAVED');await a.dispose();a=h.create();await a.continueGame();assert.equal(a.getShopFrame().bits,bits);assert.equal(a.getCageEditFrame().testDiamonds,20000);assert.equal(a.save().phase,'SAVED');}finally{await a.dispose();}
});
test('existing save receives no top-up without changing coins, badges or rank',async()=>{const h=setup();let a=h.create({playtestPolicy:null});try{await a.newGame();a.creditBits(1234);a.setBattleBadges([0,2]);a.save();await a.dispose();a=h.create();await a.continueGame();assert.equal(a.getShopFrame().bits,1234);assert.equal(a.getCageEditFrame().testDiamonds,0);assert.deepEqual(a.getBattleBadges(),[0,2]);}finally{await a.dispose();}});
test('all shop records visible with real prices, stock, insufficiency and no free ownership',()=>{
 const shop=createShopRuntime({bits:100000,allItemsVisible:true});assert.equal(shop.getFrame().listings.length,listShopRecords().length);const before=shop.toSave();// A hunt tool family's rows buy through the family (HUNT_TOOL_TIERS_20261103), so the probe takes a plain row.
 const row=listShopRecords().find(r=>before.visibility[r.shopRecordIndex]===0&&r.unitPriceBits>0&&r.maxOwned>0&&!huntToolFamilyOfRecord(r.shopRecordIndex));assert.ok(row);const r=shop.buy(row.shopRecordIndex);assert.equal(r.ok,true);assert.equal(shop.getBits(),100000-row.unitPriceBits);assert.equal(shop.buy(row.shopRecordIndex,0).ok,false);const poor=createShopRuntime({allItemsVisible:true,bits:0});assert.equal(poor.buy(row.shopRecordIndex).reason,'INSUFFICIENT_FUNDS');assert.deepEqual(poor.toSave().quantities,createShopRuntime().toSave().quantities);assert.deepEqual(poor.toSave().cageOwned,createShopRuntime().toSave().cageOwned);
});
test('all map unlock overrides preserve exact fees and insufficient funds',()=>{for(const gate of listChampionshipGates()){let a=gateAdmission(gate,100000,{playtestUnlocks:true});assert.equal(a.canEnter,true);assert.equal(a.chargeBits,gate.entranceFeeBits);assert.equal(a.afterBits,100000-gate.entranceFeeBits);if(gate.entranceFeeBits>0)assert.equal(gateAdmission(gate,0,{playtestUnlocks:true}).reason,'INSUFFICIENT_FUNDS');}});
test('full Dex is display-only; genuine discovery and collection counts do not change',async()=>{const h=setup(),a=h.create();try{await a.newGame();const f=a.getDatabaseFrame();assert.equal(f.fullView,true);assert.ok(f.entries.every(x=>x.viewable));assert.ok(f.registeredCount<f.slotCount);assert.ok(f.entries.some(x=>x.state==='UNDISCOVERED'&&x.instanceCount===0));assert.deepEqual(a.getBattleBadges(),[]);a.save();const save=JSON.parse([...h.data.values()][0]);assert.equal(save.progression.registeredSpecies.length,0);assert.equal(save.progression.battleBadges.length,0);}finally{await a.dispose();}});
test('31 advanced medals preview only; early remain natural, existing earned retained, production off restores view',()=>{const rows=medalCollection([0],policy);assert.equal(rows.filter(x=>x.testPreview).length,31);assert.ok(rows.filter(x=>x.requiredRank<=2&&x.titleId!==0).every(x=>!x.acquired));assert.equal(rows[0].earned,true);assert.equal(rows[0].testPreview,false);assert.equal(medalCollection([],null).filter(x=>x.acquired).length,0);assert.equal(medalCollection([2],null)[2].earned,true);});
test('test diamonds purchase idempotent, bounded and never affects game coins',()=>{const g=grantFriendsPlaytestCoins(0,null,9999999);let s=g.state;for(let row=2;row<5;row++){const p=purchaseTestRanchRow(s,row);assert.equal(p.ok,true);s=p.state;assert.equal(purchaseTestRanchRow(s,row).ok,false);}assert.equal(s.diamonds,17000);assert.equal(g.bits,8000000);assert.equal(purchaseTestRanchRow(null,2).reason,'INSUFFICIENT_TEST_DIAMONDS');assert.equal(purchaseTestRanchRow(s,10).ok,false);});
test('three row purchases atomically deduct the step prices (200, 400, 600), survive reload, duplicate no charge',async()=>{const h=setup();let a=h.create();try{await a.newGame();a.openCageEdit();for(let row=2;row<5;row++){const r=a.buyRanchTestRow(row);assert.equal(r.ok,true,JSON.stringify(r));const duplicate=a.buyRanchTestRow(row);assert.equal(duplicate.ok,false);}assert.equal(a.getCageEditFrame().testDiamonds,18800);assert.equal(a.getShopFrame().bits,8000000);await a.dispose();a=h.create();await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,18800);assert.deepEqual(a.getCageEditFrame().gridAccess.testUnlockedRows,[2,3,4]);}finally{await a.dispose();}});
test('failed row save rolls back entitlement and diamonds; generic retry cannot commit hidden purchase',async()=>{const h=setup(),a=h.create();try{await a.newGame();a.save();a.openCageEdit();const before=JSON.stringify(a.getCageEditFrame().gridAccess),stored=[...h.data.values()][0];h.block(true);const r=a.buyRanchTestRow(2);assert.equal(r.ok,false);assert.equal(a.getCageEditFrame().testDiamonds,20000);assert.equal(JSON.stringify(a.getCageEditFrame().gridAccess),before);h.block(false);a.savePort.retry();assert.equal([...h.data.values()][0],stored);assert.equal(a.buyRanchTestRow(2).ok,true);assert.equal(a.getCageEditFrame().testDiamonds,19800);}finally{await a.dispose();}});
test('hunt cancelled at loadout costs nothing; entry charges exactly once; field exit keeps normal no-refund',async()=>{const h=setup(),a=h.create({huntCaptureReplay:{},huntRuntimeFactory:({world})=>({world,hasPendingCaptureAnimation:()=>false,abortEnclosureStroke(){},getOnCardEntries:()=>[]})});try{await a.newGame();const gate=a.getGates().find(g=>g.entranceFeeBits>0&&g.unlockKind!==0);assert.ok(gate);a.openGate();a.selectGate(gate.gateId);a.confirmGate();assert.equal(a.getShopFrame().bits,8000000);a.leaveScreen();assert.equal(a.getShopFrame().bits,8000000);a.selectGate(gate.gateId);a.confirmGate();await a.beginHunt();assert.equal(a.getScreen(),'HUNT_FIELD',a.getHuntEntryError());assert.equal(a.getShopFrame().bits,8000000-gate.entranceFeeBits);await a.beginHunt();assert.equal(a.getShopFrame().bits,8000000-gate.entranceFeeBits);a.exitHunt();assert.equal(a.getShopFrame().bits,8000000-gate.entranceFeeBits);}finally{await a.dispose();}});
test('test row purchase preserves live unconfirmed edit draft and selected module',async()=>{const h=setup(),a=h.create();try{await a.newGame();a.openCageEdit();const moduleId='championship:2026:cage:0';a.removeCagePlacement(moduleId);a.selectCageModule(moduleId);const before=a.getCageEditFrame();assert.equal(before.dirty,true);assert.equal(a.buyRanchTestRow(2).ok,true);const after=a.getCageEditFrame();assert.equal(after.dirty,true);assert.equal(after.selectedModuleId,before.selectedModuleId);assert.deepEqual(after.placements,before.placements);assert.equal(after.testDiamonds,19800);}finally{await a.dispose();}});
test('Dex preview exposes routes/conditions without inventing route or capture history',async()=>{const h=setup(),a=h.create();try{await a.newGame();a.openDatabase();a.selectDatabaseSpecies(17);const f=a.getDatabaseFrame();assert.equal(f.selected.viewable,true);assert.ok(f.selected.evolutionRoutes.length>0);assert.ok(f.selected.evolutionRoutes.every(r=>r.revealed&&r.displayPreview&&r.historyState!=='RECORDED'));assert.ok(f.selected.evolutionRoutes.some(r=>r.conditions));assert.equal(f.selected.instanceCount,0);}finally{await a.dispose();}});

test('ordinary app defaults retain original economy and grid; public entry explicitly enables test policy',async()=>{
 const h=setup(),a=h.create({playtestPolicy:null});
 try {await a.newGame();assert.equal(a.getShopFrame().bits,0);assert.equal(a.getCageEditFrame().testDiamonds,0);assert.equal(a.getCageEditFrame().unlockedCount,14);assert.equal(a.getCageEditFrame().layoutVersion,'NATIVE_ANCHORS_V1');}
 finally {await a.dispose();}
 const main=readFileSync(new URL('../src/championship/app/main.js',import.meta.url),'utf8');
 assert.match(main,/createChampionshipStandaloneApp\(\{\s*playtestPolicy: FRIENDS_PLAYTEST_POLICY/);
 assert.match(main,/createMedalCollectionView\(\{root, playtestPolicy: FRIENDS_PLAYTEST_POLICY/);
 assert.match(main,/unlockedSlots: cageFrame\?\.unlockedSlots \?\? null/);
 assert.match(main,/productGrid: plan\.productGrid \?\? null/);
});

test('public grid rejects old free expansion grant and preserves balance and open cells',async()=>{
 const h=setup(),a=h.create();try {await a.newGame();a.openCageEdit();const before=a.getCageEditFrame();a.grantRanchExpansionPrototype();const after=a.getCageEditFrame();assert.equal(after.unlockedCount,20);assert.equal(after.testDiamonds,20000);assert.deepEqual(after.unlockedSlots,before.unlockedSlots);assert.deepEqual(after.gridAccess.testUnlockedRows,[]);}finally{await a.dispose();}
});


test('normal presentation intent purchases one row through the app and republishes the balance',async()=>{
 const h=setup(),a=h.create();let unsubscribe;
 try {await a.newGame();const source=createGateHuntPresentationSource(a);let frame;unsubscribe=source.subscribe(f=>frame=f);source.intents.openCageEdit();const result=source.intents.buyRanchTestRow(2);assert.equal(result.ok,true);assert.equal(a.getCageEditFrame().testDiamonds,19800);assert.equal(a.getCageEditFrame().unlockedCount,30);assert.equal(source.intents.buyRanchTestRow(2).ok,false);assert.equal(a.getCageEditFrame().testDiamonds,19800);assert.ok(frame);}
 finally {unsubscribe?.();await a.dispose();}
});

test('header always shows the diamond figure, 0 too, in all locales, and a tap opens nothing',async()=>{
 const {createControlledDocument}=await import('./helpers/controlled-database-dom.mjs');
 const {createChampionshipStatusBar}=await import('../src/championship/app/championshipStatusBar.js');
 const {LOCALES,setLocale,formatNumber}=await import('../src/championship/text/locale.js');
 const previous=globalThis.document,doc=createControlledDocument();const create=doc.createElement.bind(doc);doc.createElement=tag=>{const n=create(tag);n.offsetHeight=44;return n;};globalThis.document=doc;
 const host=doc.createElement('main');doc.body.append(host);let bar;
 try {bar=createChampionshipStatusBar({root:host});const diamond=host.querySelector('.cm-status-bar__diamond');
  // Owner 2026-12-24: 「你要寫零」, and no top-up dialog behind it. The figure stands twice: the full one and the phone's short one.
  const figures=()=>diamond.children.filter(n=>/diamond-text|compact-value/.test(n.className)).map(n=>n.textContent);
  assert.deepEqual(figures(),['0','0']);
  for(const missing of [null,undefined,NaN,-1]){bar.render({testDiamonds:missing});assert.deepEqual(figures(),['0','0']);}
  assert.notEqual(diamond.tagName.toLowerCase(),'button');assert.equal(diamond.getAttribute('aria-haspopup'),null);
  diamond.click();assert.equal(doc.querySelector('dialog'),null);
  for(const locale of LOCALES){setLocale(locale);for(const amount of [10000,9000,8000,7000,0]){bar.render({testDiamonds:amount});bar.relabel();assert.equal(Number(diamond.getAttribute('aria-label').replace(/[^0-9]/g,'')),amount);assert.equal(figures()[0],String(formatNumber(amount)));}}
 }finally{bar?.dispose();setLocale('zh-Hant');globalThis.document=previous;}
});

// Owner 2026-12-24, on the evening the game opened: 「全部改成鑽石」.
test('no language calls the diamonds test diamonds, or talks about real payment',async()=>{
 const {readdirSync,readFileSync}=await import('node:fs');
 const words=/測試鑽|測試價|真實付款|test diamond|real (?:money|payment)|テスト(?:用)?ダイヤ|実際の支払い|เพชรทดสอบ|จ่ายเงินจริง|ชำระเงินจริง|จ่ายจริง|kim cương thử nghiệm|tiền thật/i;
 const files=readdirSync('src/championship/text').filter(name=>/^uiText(?:\.\w+)?\.js$/.test(name));assert.ok(files.length>=5);
 for(const name of files)for(const line of readFileSync(`src/championship/text/${name}`,'utf8').split('\n'))if(/鑽|diamond|ダイヤ|เพชร|kim cương/i.test(line))assert.doesNotMatch(line,words,name);
});

test('version2 legacy diamond allocation is idempotent and never replenishes initialized wallets',()=>{
 const old=migrateFriendsPlaytestDiamonds(null);assert.equal(old.granted,0);assert.equal(old.state.version,2);
 assert.deepEqual(migrateFriendsPlaytestDiamonds(old.state),{state:old.state,changed:false,granted:0});
 for(const prior of [
  {version:1,grants:[policy.grantId],diamonds:0,purchases:[2,3,4]},
  {version:1,grants:[policy.grantId],diamonds:7000,purchases:[2,3,4]},
  {version:1,grants:[],diamonds:4567,purchases:[2]},
  {version:1,grants:[],diamonds:0,purchases:[2,3,4]}
 ]){const m=migrateFriendsPlaytestDiamonds(prior);assert.equal(m.granted,0);assert.equal(m.state.diamonds,prior.diamonds);assert.deepEqual(m.state.purchases,prior.purchases);assert.equal(migrateFriendsPlaytestDiamonds(m.state).changed,false);}
 assert.equal(migrateFriendsPlaytestDiamonds(null,null).changed,false);
});
test('legacy QA migration preserves shop and40cells then row buy/reload never regrants',async()=>{
 const h=setup(),key='championshipModernSave:v1',fixture=read('qa/championship-full-qa-save.json');fixture.cageEdit.placements.push({moduleId:'championship:2026:cage:23',slotIndex:32});fixture.flags.friendsPlaytest={version:2,grants:[policy.grantId],diamonds:10000,purchases:[]};h.data.set(key,JSON.stringify(fixture));let a=h.create();
 try {await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,10000);assert.equal(a.getCageEditFrame().unlockedCount,40);
  const migrated=JSON.parse(h.data.get(key));assert.deepEqual(migrated.shop,fixture.shop);
  // The next shop save folds the hunt tools onto one row per family (HUNT_TOOL_TIERS_20261103); nothing else moves.
  const quantities=[...fixture.shop.quantities],toolTiers=migrateHuntToolQuantities(quantities),expectedShop={...fixture.shop,quantities,toolTiers};assert.deepEqual(migrated.cageEdit.placements,fixture.cageEdit.placements);assert.deepEqual(migrated.progression.battleBadges,fixture.progression.battleBadges);
  a.openCageEdit();assert.equal(a.buyRanchTestRow(4).ok,true);assert.equal(a.getCageEditFrame().testDiamonds,9400);await a.dispose();a=h.create();await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,9400);assert.equal(a.getCageEditFrame().unlockedCount,50);const {cageQuantities,...legacyShop}=JSON.parse(h.data.get(key)).shop;assert.deepEqual(legacyShop,expectedShop);
 }finally{await a.dispose();}
});
test('failed legacy migration leaves bytes intact, grants nothing and can safely retry',async()=>{
 const h=setup(),key='championshipModernSave:v1',fixture=JSON.stringify(read('qa/championship-full-qa-save.json'));h.data.set(key,fixture);const a=h.create();
 try{h.block(true);await assert.rejects(a.continueGame(),/TEST_DIAMOND_MIGRATION_SAVE_FAILED/);assert.equal(h.data.get(key),fixture);h.block(false);await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,0);assert.equal(JSON.parse(h.data.get(key)).flags.friendsPlaytest.version,2);}finally{await a.dispose();}
});

test('previous version1 new-save spend survives migration/reload without another grant',async()=>{
 const h=setup(),key='championshipModernSave:v1';let a=h.create();
 try {await a.newGame();a.openCageEdit();assert.equal(a.buyRanchTestRow(2).ok,true);await a.dispose();const prior=JSON.parse(h.data.get(key));prior.flags.friendsPlaytest.version=1;h.data.set(key,JSON.stringify(prior));a=h.create();await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,19800);assert.deepEqual(a.getCageEditFrame().gridAccess.testUnlockedRows,[2]);const after=JSON.parse(h.data.get(key));assert.deepEqual(after.shop,prior.shop);assert.deepEqual(after.flags.friendsPlaytest.purchases,[2]);assert.equal(after.flags.friendsPlaytest.version,2);await a.dispose();a=h.create();await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,19800);}finally{await a.dispose();}
});
test('disabled public policy never migrates a legacy save on Continue',async()=>{
 const h=setup(),key='championshipModernSave:v1',original=JSON.stringify(read('qa/championship-full-qa-save.json'));h.data.set(key,original);const a=h.create({playtestPolicy:null});try{await a.continueGame();assert.equal(h.data.get(key),original);assert.equal(a.getCageEditFrame().testDiamonds,0);}finally{await a.dispose();}
});

test('post-commit storage read exception preserves durable marker and retry never doubles grant',async()=>{
 const key='championshipModernSave:v1',data=new Map([[key,JSON.stringify(read('qa/championship-full-qa-save.json'))]]);let failRead=false;
 const storage={getItem:k=>{if(failRead&&k===key)throw Error('READ_BLOCKED');return data.get(k)??null;},setItem(k,v){data.set(k,v);if(k===key)failRead=true;},removeItem:k=>data.delete(k)};
 const a=createChampionshipStandaloneApp({playtestPolicy:policy,storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages});
 try{await assert.rejects(a.continueGame(),/TEST_DIAMOND_MIGRATION_READ_FAILED/);const durable=JSON.parse(data.get(key));assert.equal(durable.flags.friendsPlaytest.version,2);assert.equal(durable.flags.friendsPlaytest.diamonds,0);failRead=false;await a.continueGame();assert.equal(a.getCageEditFrame().testDiamonds,0);assert.equal(data.get(key),JSON.stringify(durable));}finally{await a.dispose();}
});
