// NUMBERS_RESTRAINT_20261213 (Owner 2026-12-13 「好，繼續」): fewer numbers on screen, no rule changed.
//   1. one tamer level: the overdrive levels past Lv.50 read as Lv.51..70 (no second "OD" number);
//   2. the roster sheet opens on what a player reads before a fight; the rest waits behind one key.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tamerShownLevel,TAMER_SHOWN_LEVEL_MAX,TAMER_LEVEL_MAX,TAMER_OVERDRIVE_MAX,normalizeTamerTalents,
  feedTamerOverdrive,talentPresetLock} from '../src/championship/contracts/productTamerTalents.js';
import {journeyText} from '../src/championship/text/journeyText.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';
import {appendCreatureDetail,foldPartnerDetail} from '../src/championship/app/partnerListScreen.js';

const source=p=>fs.readFileSync(p,'utf8');
const LOCALES=['zh-Hant','en','ja','th','vi'];

test('the level a player reads runs 1..70 and counts the overdrive only at Lv.50',()=>{
  assert.equal(TAMER_SHOWN_LEVEL_MAX,TAMER_LEVEL_MAX+TAMER_OVERDRIVE_MAX);
  assert.equal(TAMER_SHOWN_LEVEL_MAX,70);
  assert.equal(tamerShownLevel(1,0),1);
  assert.equal(tamerShownLevel(49,5),49,'below Lv.50 there is no overdrive to count');
  assert.equal(tamerShownLevel(50,0),50);
  assert.equal(tamerShownLevel(50,7),57);
  assert.equal(tamerShownLevel(50,20),70);
  assert.equal(tamerShownLevel(50,99),70);
  assert.equal(tamerShownLevel(50),50);
  for(const bad of [undefined,null,NaN,'x',-3])assert.equal(tamerShownLevel(bad,bad),1);
});

test('the save, the costs and the gates still keep level and overdrive apart',()=>{
  const state=normalizeTamerTalents({version:1,level:50,exp:0,nodes:{},keystones:{},respecs:0,overdriveLevel:4,overdriveExp:0});
  assert.equal(state.level,50);assert.equal(state.overdriveLevel,4);
  assert.equal(talentPresetLock(state,2),'OD5','the third build still opens at overdrive 5 (read as Lv.55)');
  const fed=feedTamerOverdrive(state,1e9,1e9);
  assert.equal(fed.state.level,50,'pouring never moves the stored level past 50');
  assert.equal(fed.state.overdriveLevel,TAMER_OVERDRIVE_MAX);
  assert.equal(tamerShownLevel(fed.state.level,fed.state.overdriveLevel),70);
});

test('no screen says "OD": the station, the talent sheet and their styles show one level',()=>{
  const journey=source('src/championship/app/journeyScreen.js'),talents=source('src/championship/app/tamerTalentPanel.js');
  assert.match(journey,/tamerLevelBadge\(\{ level: tamerShownLevel\(tamer\.level, od\.level\)/);
  assert.match(journey,/t\("feed\.done", \{ before: tamerShownLevel\(tamer\.level, result\.gain\.before\.level\), after: tamerShownLevel\(tamer\.level, result\.gain\.after\.level\)/);
  assert.match(talents,/const shownLevel = tamerShownLevel\(now\.level, now\.overdrive\?\.level \?\? 0\);/);
  assert.match(talents,/"cm-talents__root-level", `Lv\.\$\{shownLevel\}`/);
  for(const text of [journey,talents])assert.doesNotMatch(text,/"OD"\)|OD\$\{|od-medal|od-badges|cm-talents__od|t\("od\.(?:title|level|done|pourDone|max)"/);
  assert.doesNotMatch(source('src/championship/app/ui/journey.css'),/od-medal|od-badges/);
  assert.doesNotMatch(source('src/championship/app/styles.css'),/cm-talents__od/);
});

test('the retired words are gone in five languages and the third build says Lv.55',()=>{
  for(const locale of LOCALES){
    for(const key of ['od.title','od.level','od.done','od.pourDone','od.max'])assert.equal(journeyText(key,{},locale),'',`${locale} ${key}`);
    assert.match(journeyText('preset.OD5',{},locale),/Lv\.55/,locale);
    assert.doesNotMatch(journeyText('preset.OD5',{},locale),/OD|超載|超過/,locale);
    assert.ok(journeyText('od.point',{},locale),locale);
    assert.match(journeyText('feed.done',{before:57,after:58,spent:'74,800'},locale),/Lv\.57.*Lv\.58/,locale);
  }
  assert.doesNotMatch(source('src/championship/text/tamerTalentText.js'),/'overdrive':/);
});

// ---- the roster sheet ----
class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.style={setProperty(){}};this.className='';this.textContent='';this.listeners={};this.parentNode=null;}
  append(...nodes){for(const node of nodes){if(typeof node==='string')continue;node.parentNode=this;this.children.push(node);}}
  prepend(...nodes){for(const node of nodes){node.parentNode=this;}this.children.unshift(...nodes);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this.attributes[name]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  click(){for(const fn of this.listeners.click??[])fn({});}
  get classList(){const self=this;return {add(...names){self.className=[self.className,...names].filter(Boolean).join(' ');},contains:name=>self.className.split(' ').includes(name)};}
}
function withDocument(run){
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Node(tag),createElementNS:(ns,tag)=>new Node(tag),createTextNode:text=>Object.assign(new Node('#text'),{textContent:text})};
  try{return run();}finally{globalThis.document=before;}
}
const ENTRY={displayName:'熔岩龍',identity:{speciesName:'熔岩龍',generationIndex:3},grade:'A',
  stats:{currentHp:37,maxHp:240,currentTp:12,maxTp:80,capacityG:7,attack:52,defense:31,wisdom:44,speed:29,battleCount:18,rebirthCount:2,
    winPercent:33.3,source12C:0,source130:0,personalityIndex:1,
    resistanceGraph:[{id:'HEAT',pixels:20},{id:'COLD',pixels:10},{id:'THUNDER',pixels:8},{id:'LIGHT',pixels:20},{id:'DARK',pixels:20}]}};
const rowsOf=detail=>detail.children.map(child=>child.dataset.row??child.className);

test('the sheet marks the weight, the record, empty skill slots, a repeated species name and the resistance bar',()=>withDocument(()=>{
  const detail=new Node('dl');appendCreatureDetail(detail,ENTRY);
  const folded=detail.children.filter(child=>child.dataset.fold==='more').map(child=>child.dataset.row??child.className);
  assert.deepEqual(folded,['species','size','sp1','sp2','num_battle','win_rate','digitama','cm-partner-resistance']);
  for(const kept of ['nickname','grade','HP','TP','gen','mind'])assert.ok(detail.children.some(child=>child.dataset.row===kept&&child.dataset.fold===undefined),kept);
  // A nickname keeps the species name in view.
  const named=new Node('dl');appendCreatureDetail(named,{...ENTRY,displayName:'小火'});
  assert.equal(named.children.find(child=>child.dataset.row==='species').dataset.fold,undefined);
}));

test('one key holds the folded rows at the end of the sheet; closed by default, a press opens them',()=>withDocument(()=>{
  setLocale('zh-Hant');
  const detail=new Node('dl');appendCreatureDetail(detail,ENTRY);
  const count=detail.children.length,seen=[];
  const key=foldPartnerDetail(detail,{onToggle:open=>seen.push(open)});
  assert.equal(detail.children.length,count+1,'rows are moved, never copied or dropped');
  const rows=rowsOf(detail),at=detail.children.indexOf(key);
  assert.deepEqual(rows.slice(at+1),['species','size','sp1','sp2','num_battle','win_rate','digitama','cm-partner-resistance']);
  assert.ok(detail.children.slice(0,at).every(child=>child.dataset.fold!=='more'));
  assert.equal(key.className,'cm-partner-more');assert.equal(key.type,'button');
  assert.equal(detail.dataset.more,'closed');assert.equal(key.getAttribute('aria-expanded'),'false');assert.equal(key.textContent,'詳細資料');
  key.click();
  assert.equal(detail.dataset.more,'open');assert.equal(key.getAttribute('aria-expanded'),'true');assert.equal(key.textContent,'收起');
  key.click();
  assert.equal(detail.dataset.more,'closed');assert.deepEqual(seen,[true,false]);
  // The roster remembers the choice for the next partner; a sheet with nothing to fold gets no key.
  const again=new Node('dl');appendCreatureDetail(again,ENTRY);
  assert.equal(foldPartnerDetail(again,{open:true}).getAttribute('aria-expanded'),'true');assert.equal(again.dataset.more,'open');
  const bare=new Node('dl');bare.dataset.more='open';appendCreatureDetail(bare,{displayName:'舊存檔'});
  assert.equal(foldPartnerDetail(bare),null);assert.equal(bare.dataset.more,undefined);
}));

test('the roster folds its sheet, the ranch sheet does not, and closed rows are not drawn',()=>{
  const screen=source('src/championship/app/partnerListScreen.js');
  assert.match(screen,/detail\.append\(note\);\s+foldPartnerDetail\(detail, \{ open: detailMore, onToggle: \(open\) => \{ detailMore = open; \} \}\);/);
  assert.equal(screen.match(/foldPartnerDetail\(/g).length,2,'the definition and the roster: no other caller');
  assert.doesNotMatch(source('src/championship/app/raisingHomeP1RView.js'),/foldPartnerDetail/);
  const css=source('src/championship/app/ui/screenLayout.css');
  assert.match(css,/\.cm-partner-root \.cm-partner-detail:not\(\[data-more="open"\]\) > \[data-fold="more"\] \{ display: none; \}/);
  assert.match(css,/\.cm-partner-root \.cm-partner-more \{[^}]*min-height: 44px;/,'a finger-sized key');
});

test('the key says what it does in five languages, briefly',()=>{
  const said={};
  for(const locale of LOCALES){setLocale(locale);said[locale]=[uiText('PARTNER_MORE'),uiText('PARTNER_LESS')];}
  setLocale('zh-Hant');
  assert.deepEqual(said['zh-Hant'],['詳細資料','收起']);
  for(const locale of LOCALES)for(const word of said[locale]){assert.ok(word&&!/^PARTNER_/.test(word),locale);assert.ok([...word].length<=14,`${locale}: ${word}`);}
  assert.equal(new Set(LOCALES.map(locale=>said[locale][0])).size,5,'each language has its own word');
});
