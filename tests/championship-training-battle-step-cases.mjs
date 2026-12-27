// TRAINING_BATTLE_STEP_20261213 (Owner 2026-12-13 「透過訓練增加數值以後會反映在自動對戰包括3v3」): a battle stat with 35 of
// its 50 training points stands one curve step higher in the auto battle's copy of the partner, and nowhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TRAINING_BUDGET,TRAINING_BATTLE_STATS,TRAINING_BATTLE_STEP_POINTS,TRAINING_BATTLE_STEP_MAX_STATS,BATTLE_ACTION_STEP,trainedBattleStats,
  partnerTrainingPoints,
  trainingBattleSteps,trainingBattleProfile,applyPartnerStatRules} from '../src/championship/contracts/productPartnerStats.js';
import {GRADE_STATS} from '../src/championship/contracts/productLineFusion.js';
import {boostSyncNativeProfile,restoreSyncNativeProfile} from '../src/championship/contracts/productSyncLevel.js';
import {moodBattleProfile} from '../src/championship/raising/ranchPartnerLife.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {buildOwnedBattleCreature} from '../src/championship/battle/battleParty.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';
import {appendCreatureDetail} from '../src/championship/app/partnerListScreen.js';

const source=p=>fs.readFileSync(p,'utf8');
const hex=n=>n.toString(16).padStart(3,'0');
const upperKey=i=>hex(0xa8+i*8),lowerKey=i=>hex(0xac+i*8);
const STAT={ATK:2,DEF:3,WIS:4,SPD:5};
/** A real caught individual (species 34, a 成長期) with the named stats at the given share of their range (1 = the bound). */
function individual(trained=[],share=1){
  const profile=structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(34),rng:{next:()=>11}})));
  for(const id of trained){const i=STAT[id],lower=profile.fields[lowerKey(i)],upper=profile.fields[upperKey(i)];
    profile.fields[GRADE_STATS[i].key]=lower+Math.ceil(share*(upper-lower));}
  return profile;
}

test('the rule reads four battle stats; wisdom and speed share the one speed word the battle reads',()=>{
  assert.deepEqual(TRAINING_BATTLE_STATS.map(entry=>[entry.id,entry.stat,entry.step]),[['ATK',2,'084'],['DEF',3,'088'],['WIS',4,'08c'],['SPD',5,'08c']]);
  assert.equal(BATTLE_ACTION_STEP,'08c');
  assert.ok(TRAINING_BATTLE_STATS.every(entry=>entry.step!=='090'),'no step is put on a word the ported battle never reads');
  assert.equal(TRAINING_BATTLE_STEP_POINTS,35);assert.equal(TRAINING_BUDGET.perStat,50);
  assert.equal(TRAINING_BATTLE_STEP_MAX_STATS,Math.floor(TRAINING_BUDGET.total/TRAINING_BATTLE_STEP_POINTS));
  assert.equal(TRAINING_BATTLE_STEP_MAX_STATS,2);
});

test('a stat counts from 35 of its 50 points, and never more stats than the budget pays for',()=>{
  const fresh=individual();
  assert.deepEqual(trainedBattleStats(fresh.fields),[]);
  assert.deepEqual(trainingBattleSteps(fresh.fields),{'084':0,'088':0,'08c':0});
  // Species 34: attack runs 30..53, so 35 points are 16.1 of its 23: 46 is short, 47 has the step.
  const atk=value=>{const p=individual();p.fields['060']=value;return trainedBattleStats(p.fields);};
  assert.deepEqual([fresh.fields[lowerKey(2)],fresh.fields[upperKey(2)]],[30,53]);
  assert.deepEqual(atk(46),[]);assert.deepEqual(atk(47),['ATK']);assert.deepEqual(atk(53),['ATK']);assert.deepEqual(atk(60),['ATK'],'a boost above the bound counts');
  assert.deepEqual(trainingBattleSteps(individual(['DEF'],.7).fields),{'084':0,'088':1,'08c':0});
  assert.deepEqual(trainingBattleSteps(individual(['WIS']).fields),{'084':0,'088':0,'08c':1});
  assert.deepEqual(trainingBattleSteps(individual(['SPD']).fields),{'084':0,'088':0,'08c':1});
  assert.deepEqual(trainingBattleSteps(individual(['WIS','SPD']).fields),{'084':0,'088':0,'08c':2});
  assert.deepEqual(trainingBattleSteps(individual(['ATK','DEF']).fields),{'084':1,'088':1,'08c':0});
  // More than two can only stand when the budget is not applied (or a chip sits above a bound): the furthest along
  // go first, then ATK, DEF, WIS, SPD.
  const all=individual(['ATK','DEF','WIS','SPD']);
  assert.deepEqual(trainedBattleStats(all.fields),['ATK','DEF']);
  all.fields['06c']+=9;
  assert.deepEqual(trainedBattleStats(all.fields),['SPD','ATK']);
  // HP and TP at their bound are the partner's HP and TP already: no step.
  const vital=individual();vital.fields['058']=vital.fields[upperKey(0)];vital.fields['05c']=vital.fields[upperKey(1)];
  assert.deepEqual(trainedBattleStats(vital.fields),[]);
  for(const bad of [null,undefined,{}])assert.deepEqual(trainedBattleStats(bad),[]);
  // A stat with no range to train (bounds equal) never counts.
  assert.deepEqual(trainedBattleStats({'0b8':30,'0bc':30,'060':30}),[]);
});

test('two stats fit the 100-point budget beside a caught partner\'s starting points; a third takes the steps away',()=>{
  // This fixture starts with 36 points, the most a catch rolls.
  assert.equal(partnerTrainingPoints(individual().fields).total,36);
  const two=applyPartnerStatRules(individual(['ATK','DEF'],.7),null);
  assert.ok(partnerTrainingPoints(two.fields).total<=TRAINING_BUDGET.total);
  assert.deepEqual(trainedBattleStats(two.fields),['ATK','DEF'],'35 + 35 and the largest starting points stay inside the budget');
  const one=applyPartnerStatRules(individual(['ATK']),null);
  assert.deepEqual(trainedBattleStats(one.fields),['ATK'],'one stat at its bound');
  const three=applyPartnerStatRules(individual(['ATK','DEF','WIS']),null);
  assert.equal(partnerTrainingPoints(three.fields).total,TRAINING_BUDGET.total);
  assert.ok(trainedBattleStats(three.fields).length<=TRAINING_BATTLE_STEP_MAX_STATS);
  assert.deepEqual(trainedBattleStats(three.fields),[],'150 points scaled back to 100 leave each of the three under 35');
});

test('the step sits on the battle copy only: the saved partner is untouched and the result restore takes it back',()=>{
  const fresh=individual();
  assert.equal(trainingBattleProfile(fresh),fresh,'nothing trained to its bound: the same object');
  const saved=individual(['ATK','SPD']),copy=trainingBattleProfile(saved);
  assert.notEqual(copy,saved);
  assert.deepEqual([copy.fields['084'],copy.fields['088'],copy.fields['08c'],copy.fields['090']],
    [saved.fields['084']+1,saved.fields['088'],saved.fields['08c']+1,saved.fields['090']]);
  assert.deepEqual({...copy.fields,'084':0,'08c':0},{...saved.fields,'084':0,'08c':0},'only the curve words move');
  assert.equal(saved.fields['084'],fresh.fields['084'],'the saved profile keeps its own step');
  // The battle reads the step: the creature built from the copy stands one attack level higher.
  const built=buildOwnedBattleCreature({instanceId:'p1',nativeProfile:copy}),plain=buildOwnedBattleCreature({instanceId:'p1',nativeProfile:saved});
  assert.equal(built.levels.field18,plain.levels.field18+1);assert.equal(built.levels.field1C,plain.levels.field1C);
  assert.equal(built.levels.field20,plain.levels.field20+1,'the action cooldown reads field20 (+0x8C)');
  // Stacked like the app stacks them (training, Sync, mood), then restored from the saved profile.
  const battle=moodBattleProfile(boostSyncNativeProfile(copy,30),'superb');
  const back=restoreSyncNativeProfile({fields:{...battle.fields,'020':73}},saved);
  for(const key of ['058','05c','084','088','08c','090'])assert.equal(back.fields[key],saved.fields[key],key);
  assert.equal(back.fields['020'],73,'what the battle wrote stays');
  // A step never passes the last curve row.
  const top={fields:{...individual(['ATK']).fields,'084':26}};
  assert.equal(trainingBattleProfile(top).fields['084'],26);
});

test('the app builds every local battle copy through the training step, first',()=>{
  const app=source('src/championship/app/championshipStandaloneApp.js');
  assert.match(app,/return supplyBattleProfile\(moodBattleProfile\(boostSyncNativeProfile\(trainingBattleProfile\(profile\),syncLevel,syncStar,syncStarPoints\),moodTier\?\?'normal'\),supplyIds\);/);
  assert.equal(app.split('boostBattleProfile(').length-1,4,'one definition and three callers: the prepared party and its two freshness checks');
  assert.match(app,/battleSteps:trainedBattleStats\(fields\)/);
  // Password, link and online battles build their creatures apart from it.
  assert.doesNotMatch(source('src/championship/battle/nativePasswordBattle.js'),/trainingBattleProfile/);
  assert.doesNotMatch(source('src/championship/battle/battleParty.js'),/trainingBattleProfile/);
});

// ---- the partner sheet ----
class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.style={setProperty(){}};this.className='';this.textContent='';this.listeners={};this.parentNode=null;}
  append(...nodes){for(const node of nodes){if(typeof node==='string')continue;node.parentNode=this;this.children.push(node);}}
  appendChild(node){this.append(node);return node;}
  prepend(...nodes){for(const node of nodes){node.parentNode=this;}this.children.unshift(...nodes);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this.attributes[name]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  set innerHTML(_){this.firstChild=Object.assign(new Node('svg'),{namespaceURI:'svg'});}
  get classList(){const self=this;return {add(...names){self.className=[self.className,...names].filter(Boolean).join(' ');},contains:name=>self.className.split(' ').includes(name)};}
}
function withDocument(run){
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Node(tag),createElementNS:(ns,tag)=>new Node(tag),createTextNode:text=>Object.assign(new Node('#text'),{textContent:text})};
  try{return run();}finally{globalThis.document=before;}
}
const find=(node,match,out=[])=>{if(match(node))out.push(node);for(const child of node.children??[])find(child,match,out);return out;};
const ENTRY={displayName:'熔岩龍',identity:{speciesName:'熔岩龍',generationIndex:3},grade:'A',
  arenaProfile:{completion:{HP:.4,TP:.2,ATK:1,DEF:.5,WIS:1,SPD:1},raised:.6,stage:1.05,battleSteps:['ATK','SPD']},
  stats:{currentHp:37,maxHp:240,currentTp:12,maxTp:80,capacityG:7,attack:52,defense:31,wisdom:44,speed:29,battleCount:18,rebirthCount:2,
    winPercent:33.3,source12C:0,source130:0,personalityIndex:1,resistanceGraph:[]}};

test('the sheet reads the step where the stat reads 100%, and only for the stats that have it',()=>withDocument(()=>{
  setLocale('zh-Hant');
  const detail=new Node('dl');appendCreatureDetail(detail,ENTRY);
  const items=find(detail,node=>node.className==='cm-growth-stat');
  assert.deepEqual(items.map(item=>item.dataset.axis),['HP','TP','ATK','DEF','WIS','SPD']);
  const read=Object.fromEntries(items.map(item=>[item.dataset.axis,[item.dataset.battleStep??null,item.children.at(-1).textContent]]));
  assert.deepEqual(read.ATK,['1','戰鬥 +1 階']);assert.deepEqual(read.SPD,['1','戰鬥 +1 階']);
  assert.deepEqual(read.WIS,[null,'100%'],'not among the two the budget pays for: still a percentage');
  assert.deepEqual(items.map(item=>item.dataset.stepAt??null),[null,null,'70','70','70','70'],'the four battle stats show the line');
  assert.deepEqual(read.DEF,[null,'50%']);assert.deepEqual(read.HP,[null,'40%']);
  // An older profile without the list draws as before.
  const old=new Node('dl');appendCreatureDetail(old,{...ENTRY,arenaProfile:{...ENTRY.arenaProfile,battleSteps:undefined}});
  assert.ok(find(old,node=>node.className==='cm-growth-stat').every(item=>item.dataset.battleStep===undefined&&item.dataset.stepAt===undefined));
}));

test('the mark is styled on the sheet and worded in five languages',()=>{
  const css=source('src/championship/app/ui/screenLayout.css');
  assert.match(css,/\.cm-growth-stat\[data-battle-step="1"\] small \{[^}]*background: var\(--bar,#3468a0\);/);
  assert.match(css,/\.cm-growth-stat\[data-step-at\] \.cm-growth-stat__meter \{[^}]*var\(--step-at\)/);
  const words={'zh-Hant':'戰鬥 +1 階',en:'Battle +1 step',ja:'バトル +1段階',th:'ต่อสู้ +1 ขั้น',vi:'Chiến đấu +1 bậc'};
  for(const [locale,text] of Object.entries(words)){setLocale(locale);assert.equal(uiText('PARTNER_BATTLE_STEP'),text,locale);}
  setLocale('zh-Hant');
});

test('the measuring script and the Owner record name the rule',()=>{
  assert.match(source('scripts/qa/training-battle-step-measure.mjs'),/TRAINING_BATTLE_STEP_20261213/);
  assert.match(source('docs/coordination/OWNER_DIRECTION.md'),/TRAINING_BATTLE_STEP_20261213/);
});
