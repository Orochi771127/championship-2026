// Partner life on the ranch (OWNER_APPROVED_ADAPTATION, Owner 2026-10-28).
// Mood, habitat fit and affection READ the original individual fields and the
// original cage like/dislike table (raising-activity.r1.json); they add no
// second hunger, affection or timer. Stroll finds and greetings are product
// rewards, paid through the existing Shop inventory and logged in one optional
// child of the canonical Raising save (`strollLog`).
import {TAXONOMY_HABITAT_BONUS} from '../contracts/speciesTaxonomy.js';
import data from '../../data/championship/catalogs/raising-activity.r1.json' with {type:'json'};
import {productBaseSpeciesIndex} from '../contracts/productSpeciesData.js';
import {ranchEcologyType} from '../cage/ranchEcology.js';
import {RAISING_TOOL_SHOP_RECORDS} from '../shop/shopCatalog.js';

const deepFreeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')deepFreeze(v);return Object.freeze(o);};

/** Emote and label per mood; the order is the priority of the reading. */
export const PARTNER_MOODS=deepFreeze({
  unwell:{icon:'mood-unwell',label:'環境不適'},
  hungry:{icon:'mood-hungry',label:'肚子餓了'},
  sleepy:{icon:'mood-sleepy',label:'疲勞想睡'},
  happy:{icon:'mood-happy',label:'心情愉悅'},
  love:{icon:'mood-love',label:'親密撒嬌'},
  energetic:{icon:'mood-energetic',label:'精神百倍'},
  calm:{icon:'mood-calm',label:'心情平穩'},
  gloomy:{icon:'mood-gloomy',label:'心情低落'}
});
export const PARTNER_HABITATS=deepFreeze({
  cozy:{icon:'home-cozy',label:'適居愉悅'},
  neutral:{icon:'home-neutral',label:'普通'},
  poor:{icon:'home-poor',label:'不太適應'}
});

/** Shop records behind the four Training tools (RAISING_TOOL_SHOP_RECORDS: 傷藥 is record 2, 藥品 record 3). */
export const STROLL_REWARDS=deepFreeze({
  feed:{record:RAISING_TOOL_SHOP_RECORDS.feed,tool:'feed',label:'食物'},
  protein:{record:RAISING_TOOL_SHOP_RECORDS.protein,tool:'protein',label:'蛋白質'},
  medicine:{record:RAISING_TOOL_SHOP_RECORDS.medicine,tool:'medicine',label:'藥品'},
  woundMedicine:{record:RAISING_TOOL_SHOP_RECORDS.woundMedicine,tool:'woundMedicine',label:'傷藥'},
  bits:{bits:30,tool:null,label:'位元幣'}
});
export const STROLL_KINDS=Object.freeze(Object.keys(STROLL_REWARDS));

export const PARTNER_LIFE_RULES=deepFreeze({
  // Native frames (60 a second) a partner must stroll before it may find something
  // (Owner 2026-11-03: 15–30 minutes, was 1.5–3).
  findIntervalFrames:[54000,108000],
  findChance:{cozy:.85,neutral:.6,poor:.3},
  // Per in-game day across the ranch, so the economy keeps its shape.
  dailyFinds:8,dailyGreetings:4,
  greetingFrames:90,
  // Ranch-wide quiet frames before (and between) greetings: partners who
  // start out side by side in one cage do not all greet at once. Owner 2026-11-03:
  // a random 15–30 minutes of ranch time between two greetings (was 30 s).
  greetingGapFrames:[54000,108000],
  // Real time between two greetings of the same pair (Owner 2026-11-03: 30 min), and between affection taps.
  pairCooldownMs:30*60*1000,tapCooldownMs:10*60*1000,tapAffection:1,
  logCap:40,nameMax:12
});

const fieldOf=(fields,key)=>Number(fields?.[key]??0)|0;

/** Original type bits (field18) of a species; 0 when the species has none. */
export function partnerTypeBits(speciesIndex){
  try{return data.species[productBaseSpeciesIndex(speciesIndex)]?.field18??0;}catch{return 0;}
}

/**
 * Habitat fit from the original cage table: column 2 is the type mask a cage
 * pleases (reaction 9), column 3 the mask it displeases (reaction 22). A hurt
 * partner is at home in an infirmary; litter makes any cage one step worse.
 */
export function partnerHabitatFit({speciesIndex,cageDefinitionIndex,dirty=false,hpRatio=1}={}){
  const row=Number.isInteger(cageDefinitionIndex)?data.cage[cageDefinitionIndex]:null;
  const bits=partnerTypeBits(speciesIndex);
  let fit='neutral';
  if(row&&bits&row[3])fit='poor';
  else if(row&&bits&row[2])fit='cozy';
  if(hpRatio<.6&&ranchEcologyType(cageDefinitionIndex)==='infirmary')fit='cozy';
  if(dirty)fit=fit==='cozy'?'neutral':'poor';
  return fit;
}

/** 0–5 hearts from the original affection (field 020, 0–100). */
export function partnerAffectionHearts(fields){
  return Math.max(0,Math.min(5,Math.round(fieldOf(fields,'020')/20)));
}

/**
 * One mood from the original state: wound/illness (134/138) and stress
 * (growth 404) first, then hunger (growth 418), sleepiness (state 4, the 13c
 * exhaustion flag or 00c near its 178 threshold), the stroke's music, affection.
 */
export function partnerMood({fields,growth={},state=1,statusMusic=0,habitat='neutral'}={}){
  if(fieldOf(fields,'134')||fieldOf(fields,'138')||growth['404'])return 'unwell';
  if(growth['418'])return 'hungry';
  const sleepAt=fieldOf(fields,'178');
  if(state===4||fieldOf(fields,'13c')||(sleepAt>0&&fieldOf(fields,'00c')>=sleepAt*.8))return 'sleepy';
  if(statusMusic)return 'happy';
  if(fieldOf(fields,'020')>=80)return 'love';
  if(habitat==='cozy')return 'happy';
  if(habitat==='poor')return 'unwell';
  const hp=fieldOf(fields,'050'),max=fieldOf(fields,'058');
  return max>0&&hp>=max*.9?'energetic':'calm';
}

/**
 * Mood score (OWNER_APPROVED_ADAPTATION, Owner 2026-11-16): one number, -100..100, read
 * again whenever it is shown and never stored. Affection (020) lifts it; the original
 * illness pressure (01c: 90 is the stress flag 404, 100 makes the partner ill) and injury
 * pressure (040: over 30 a training may wound) weigh it down, with the same needs,
 * habitat and recent partner-life moments the emotes already show.
 */
export const PARTNER_MOOD_TIERS=deepFreeze([
  {id:'superb',min:45,label:'心情絕佳',segments:5},
  {id:'good',min:15,label:'心情好',segments:4},
  {id:'normal',min:-14,label:'心情普通',segments:3},
  {id:'low',min:-44,label:'心情差',segments:2},
  {id:'awful',min:-100,label:'心情很差',segments:1}
]);
/** Recent partner-life moments, by kind, and how long one counts. */
export const PARTNER_MOOD_MOMENTS=deepFreeze({greeted:8,found:5,disturbed:-15});
export const PARTNER_MOOD_MOMENT_MS=30*60*1000;
/** What the detail line names, in the order it names them. */
export const PARTNER_MOOD_REASONS=deepFreeze({
  hurt:'受傷或生病',hungry:'肚子餓',sleepy:'想睡',stressed:'壓力大',strained:'疲勞',dirty:'籠子髒',poor:'籠舍不適應',
  disturbed:'剛被吵醒',cozy:'住得舒服',affection:'很親近',greeted:'剛和朋友打招呼',found:'剛撿到東西'
});

export function partnerMoodTier(score){
  return PARTNER_MOOD_TIERS.find(t=>score>=t.min)??PARTNER_MOOD_TIERS[PARTNER_MOOD_TIERS.length-1];
}

/** `soothePercent` is the breeder talent 安撫 (TAMER_TALENTS_T5_20261118): everything that pulls the mood down pulls that much less (at most 30 %). */
export function partnerMoodScore({fields,growth={},state=1,habitat='neutral',dirty=false,moments=[],soothePercent=0}={}){
  const found=new Set(),ease=1-Math.max(0,Math.min(30,Number.isFinite(soothePercent)?soothePercent:0))/100;
  const affection=fieldOf(fields,'020'),illness=fieldOf(fields,'01c'),injury=fieldOf(fields,'040');
  let score=affection*.4-10;
  if(affection>=60)found.add('affection');
  if(illness>30){score-=(illness-30)*.7*ease;if(illness>=60)found.add('stressed');}
  if(injury>30){score-=(injury-30)*.5*ease;if(injury>=60)found.add('strained');}
  if(fieldOf(fields,'134')||fieldOf(fields,'138')){score-=40*ease;found.add('hurt');}
  if(growth['418']){score-=25*ease;found.add('hungry');}
  const sleepAt=fieldOf(fields,'178');
  if(state===4||fieldOf(fields,'13c')||(sleepAt>0&&fieldOf(fields,'00c')>=sleepAt*.8)){score-=15*ease;found.add('sleepy');}
  if(dirty){score-=10*ease;found.add('dirty');}
  if(habitat==='cozy'){score+=20;found.add('cozy');}
  else if(habitat==='poor'){score-=20*ease;found.add('poor');}
  const hp=fieldOf(fields,'050'),max=fieldOf(fields,'058');
  if(max>0&&hp>=max*.9)score+=5;
  for(const kind of moments){const delta=PARTNER_MOOD_MOMENTS[kind];if(delta){score+=delta<0?delta*ease:delta;found.add(kind);}}
  score=Math.max(-100,Math.min(100,Math.round(score)));
  const reasons=Object.keys(PARTNER_MOOD_REASONS).filter(key=>found.has(key));
  return Object.freeze({score,tier:partnerMoodTier(score).id,reasons:Object.freeze(reasons)});
}

/**
 * Mood in battle (OWNER_APPROVED_ADAPTATION, Owner 2026-11-16). Like Sync Level it is a
 * modifier on the battle copy only: opening TP (max and current) and curve steps move a
 * little, and the result restore puts the saved vitals and steps back. Title matches and
 * championships read a capped tier (normal..good); password, link and online battles,
 * which take no Sync, take no mood either.
 */
export const PARTNER_MOOD_BATTLE=deepFreeze({
  superb:{tp:10,steps:{'084':1},arena:.04},
  good:{tp:5,steps:{},arena:.02},
  normal:{tp:0,steps:{},arena:0},
  low:{tp:-5,steps:{},arena:-.02},
  awful:{tp:-10,steps:{'08c':-1},arena:-.04}
});
export function cappedMoodTier(tier){
  if(tier==='superb')return 'good';
  if(tier==='low'||tier==='awful')return 'normal';
  return PARTNER_MOOD_BATTLE[tier]?tier:'normal';
}
/** `capBonus` is the commander talent 好心情: the best mood's TP share is that many points larger (10 % up to 13 %). */
export function moodBattleProfile(profile,tier,capBonus=0){
  const effect=PARTNER_MOOD_BATTLE[tier];
  if(!effect||(!effect.tp&&!Object.keys(effect.steps).length))return profile;
  const next=structuredClone(profile),f=next.fields;
  if(effect.tp){
    const factor=1+(effect.tp+(tier==='superb'&&capBonus>0?Math.min(3,capBonus):0))/100;
    f['05c']=Math.max(1,Math.min(32767,Math.round((f['05c']|0)*factor)));
    f['054']=Math.max(0,Math.min(f['05c'],Math.round((f['054']|0)*factor)));
  }
  for(const [key,delta] of Object.entries(effect.steps))f[key]=Math.max(0,Math.min(26,(f[key]|0)+delta));
  return next;
}
/** Data Arena partner power multiplier for a mood tier. */
export function moodArenaPower(tier){return 1+(PARTNER_MOOD_BATTLE[tier]?.arena??0);}

/** A need-free mood (calm, energetic, cozy happiness) follows the score's tier. */
export function partnerMoodForTier(mood,tier){
  if(!['calm','energetic','happy'].includes(mood))return mood;
  if(tier==='superb')return 'energetic';
  if(tier==='low'||tier==='awful')return 'gloomy';
  if(tier==='good'&&mood==='calm')return 'happy';
  if(tier==='normal'&&mood==='energetic')return 'calm';
  return mood;
}

/** Chance that one stroll interval ends with a find. */
export function strollFindChance(habitat,mood,{raceHabitat=false}={}){
  let chance=PARTNER_LIFE_RULES.findChance[habitat]??PARTNER_LIFE_RULES.findChance.neutral;
  if(mood==='unwell'||mood==='sleepy')chance*=.5;
  else if(mood==='gloomy')chance*=.75;
  else if(mood==='happy'||mood==='love')chance=Math.min(.95,chance*1.1);
  // Race habitat (Owner 2026-10-29): finds +25%, under the same 95% ceiling.
  if(raceHabitat)chance=Math.min(.95,chance*TAXONOMY_HABITAT_BONUS.findPercent/100);
  return chance;
}

/** What a cage tends to turn up: its ecology tilts the weights. */
export function strollFindWeights(cageDefinitionIndex){
  const weights={feed:5,protein:2,medicine:1.5,woundMedicine:1.5,bits:1};
  switch(ranchEcologyType(cageDefinitionIndex)){
    case 'infirmary':weights.medicine=4;weights.woundMedicine=4;weights.feed=2;break;
    case 'gym':case 'sports':weights.protein=5;break;
    case 'forest':case 'garden':case 'grassland':weights.feed=8;weights.medicine=2.5;break;
    case 'beach':case 'volcano':case 'desert':case 'snowfield':case 'mountain':weights.bits=2.5;weights.woundMedicine=2;break;
    default:break;
  }
  return Object.freeze(weights);
}

/** Pick a reward kind with a [0,1) draw; quantity doubles for a greeting. */
export function rollStrollFind(draw,cageDefinitionIndex,{greeting=false}={}){
  const weights=strollFindWeights(cageDefinitionIndex),total=Object.values(weights).reduce((a,b)=>a+b,0);
  let at=Math.max(0,Math.min(.999999,draw))*total,kind=STROLL_KINDS[0];
  for(const key of STROLL_KINDS){if(at<weights[key]){kind=key;break;}at-=weights[key];}
  return Object.freeze({kind,quantity:greeting?2:1});
}

/** Next stroll interval in native frames from a [0,1) draw. */
export function strollIntervalFrames(draw){
  const [low,high]=PARTNER_LIFE_RULES.findIntervalFrames;
  return low+Math.floor(Math.max(0,Math.min(.999999,draw))*(high-low));
}

/**
 * Greeting tone after the original peer reading (OVL18 idle selector): the
 * same species, type bits or attribute greet as friends (🎵); opposed type
 * pairs or two Vaccine/Data attributes square up as rivals (⚡). The original
 * generation order only decides who walks over, so it is left out here.
 */
export function partnerPeerRelation(a,b){
  if(a.speciesIndex===b.speciesIndex)return 'friendly';
  if(a.typeBits===b.typeBits||(a.attribute===b.attribute&&a.attribute!==undefined))return 'friendly';
  const opposed={1:16,16:1,8:32,32:8,2:4,4:2,128:64,64:128}[a.typeBits]===b.typeBits;
  if(opposed||([1,2].includes(a.attribute)&&[1,2].includes(b.attribute)))return 'rival';
  return 'friendly';
}

export function strollDayKey(calendar){
  return calendar&&Number.isInteger(calendar.season)&&Number.isInteger(calendar.day)?`${calendar.season}:${calendar.day}`:'0:0';
}

const integer=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const idOk=id=>typeof id==='string'&&/^[a-z0-9:_-]{3,96}$/i.test(id);
const nameOk=n=>typeof n==='string'&&n.length>0&&n.length<=PARTNER_LIFE_RULES.nameMax&&!/[\p{Cc}\p{Cf}]/u.test(n);

export function emptyStrollLog(){
  return deepFreeze({version:1,sequence:0,entries:[],day:{key:'0:0',finds:0,greetings:0},taps:{},pairs:{}});
}

export function normalizeStrollLog(raw){
  if(raw==null)return null;
  const fail=()=>{throw new TypeError('INVALID_STROLL_LOG');};
  if(raw.version!==1||!integer(raw.sequence,1000000000)||!Array.isArray(raw.entries)||raw.entries.length>PARTNER_LIFE_RULES.logCap
    ||!raw.day||typeof raw.day.key!=='string'||!/^\d{1,2}:\d{1,4}$/.test(raw.day.key)||!integer(raw.day.finds,1000)||!integer(raw.day.greetings,1000)
    ||!raw.taps||typeof raw.taps!=='object'||Array.isArray(raw.taps)||!raw.pairs||typeof raw.pairs!=='object'||Array.isArray(raw.pairs))fail();
  let previous=0;
  const entries=raw.entries.map(e=>{
    if(!integer(e.id,raw.sequence)||e.id<=previous||!integer(e.at)||!['find','greeting'].includes(e.kind)||!STROLL_KINDS.includes(e.reward)
      ||!integer(e.quantity,2)||e.quantity<1||!idOk(e.partnerId)||!nameOk(e.partnerName)
      ||(e.cage!==null&&!integer(e.cage,63))||!integer(e.season,3)||!integer(e.day,999)||!integer(e.minute,1439))fail();
    if(e.kind==='greeting'&&(!idOk(e.partnerB)||!nameOk(e.partnerBName)||!['friendly','rival'].includes(e.relation)))fail();
    if(e.claimed!==undefined&&typeof e.claimed!=='boolean')fail();
    previous=e.id;
    // Owner 2026-11-03: a find waits in the journal (claimed:false) until 收下發現; older entries were paid at once.
    return Object.freeze({id:e.id,at:e.at,kind:e.kind,reward:e.reward,quantity:e.quantity,partnerId:e.partnerId,partnerName:e.partnerName,
      cage:e.cage,season:e.season,day:e.day,minute:e.minute,...(e.claimed===false?{claimed:false}:{}),
      ...(e.kind==='greeting'?{partnerB:e.partnerB,partnerBName:e.partnerBName,relation:e.relation}:{})});
  });
  const stamps=(map,keyOk)=>{if(Object.keys(map).length>64)fail();
    return Object.freeze(Object.fromEntries(Object.entries(map).map(([k,v])=>{if(!keyOk(k)||!integer(v))fail();return [k,v];})));};
  return Object.freeze({version:1,sequence:raw.sequence,entries:Object.freeze(entries),
    day:Object.freeze({key:raw.day.key,finds:raw.day.finds,greetings:raw.day.greetings}),
    taps:stamps(raw.taps,idOk),pairs:stamps(raw.pairs,k=>k.split('|').length===2&&k.split('|').every(idOk))});
}

/** Today's counters, reset when the in-game day changes. */
export function strollLogForDay(log,dayKey){
  const state=log??emptyStrollLog();
  return state.day.key===dayKey?state:normalizeStrollLog({...state,day:{key:dayKey,finds:0,greetings:0}});
}

export function strollPairKey(a,b){return a<b?`${a}|${b}`:`${b}|${a}`;}

// Only collected history can give up its place to another reward.
/** How many more rewards the journal can take: free rows plus collected ones that may give way. */
export function strollRoomLeft(log){
  return log?PARTNER_LIFE_RULES.logCap-log.entries.filter(e=>e.claimed===false).length:PARTNER_LIFE_RULES.logCap;
}
function strollRoom(log){return strollRoomLeft(log)>0;}

/** A full pending journal stays unchanged until the player collects. */
export function appendStrollEntry(log,entry,{dayKey,at}){
  if(!strollRoom(log))return log;
  const state=strollLogForDay(log,dayKey),id=state.sequence+1;
  const entries=[...state.entries];
  if(entries.length===PARTNER_LIFE_RULES.logCap)entries.splice(entries.findIndex(e=>e.claimed!==false),1);
  entries.push({...entry,id,at});
  const day={...state.day,[entry.kind==='greeting'?'greetings':'finds']:state.day[entry.kind==='greeting'?'greetings':'finds']+1};
  const pairs=entry.kind==='greeting'?Object.fromEntries([...Object.entries(state.pairs),[strollPairKey(entry.partnerId,entry.partnerB),at]].slice(-64)):state.pairs;
  return normalizeStrollLog({...state,sequence:id,entries,day,pairs});
}

/** Finds still waiting in the journal for 收下發現. */
export function pendingStrollEntries(log){return (log?.entries??[]).filter(e=>e.claimed===false);}
/** The log with these entry ids marked as collected. */
export function claimStrollEntries(log,ids){
  const set=new Set(ids);if(!log||!set.size)return log;
  return normalizeStrollLog({...log,entries:log.entries.map(e=>set.has(e.id)?{...e,claimed:true}:e)});
}
/** Ranch-wide frames to wait before the next greeting. */
export function greetingGapFrames(random){
  const [low,high]=PARTNER_LIFE_RULES.greetingGapFrames;
  return low+Math.floor(Math.max(0,Math.min(.999999,random))*(high-low+1));
}

export function canStrollFind(log,dayKey){return strollRoom(log)&&strollLogForDay(log,dayKey).day.finds<PARTNER_LIFE_RULES.dailyFinds;}
export function canGreet(log,dayKey,a,b,at){
  if(!strollRoom(log))return false;
  const state=strollLogForDay(log,dayKey),last=state.pairs[strollPairKey(a,b)];
  return state.day.greetings<PARTNER_LIFE_RULES.dailyGreetings&&(last===undefined||at-last>=PARTNER_LIFE_RULES.pairCooldownMs);
}
export function canTapAffection(log,partnerId,at){
  const last=log?.taps?.[partnerId];
  return last===undefined||at-last>=PARTNER_LIFE_RULES.tapCooldownMs;
}
export function recordTap(log,partnerId,at,dayKey){
  const state=strollLogForDay(log,dayKey);
  return normalizeStrollLog({...state,taps:Object.fromEntries([...Object.entries(state.taps).filter(([k])=>k!==partnerId),[partnerId,at]].slice(-64))});
}

/** Short display name for the log (the save keeps it if the partner leaves). */
export function strollLogName(name,fallback='拍檔'){
  const text=typeof name==='string'?name.replace(/[\p{Cc}\p{Cf}]/gu,'').trim():'';
  return [...(text||fallback)].slice(0,PARTNER_LIFE_RULES.nameMax).join('');
}

/** The log with every saved partner name passed through `rename`; the same object when no name changes. */
export function renameStrollLogPartners(log,rename){
  if(!log?.entries?.length)return log;
  let changed=false;
  const fix=name=>{const next=strollLogName(rename(name),name);if(next!==name)changed=true;return next;};
  const entries=log.entries.map(e=>({...e,partnerName:fix(e.partnerName),...(e.kind==='greeting'?{partnerBName:fix(e.partnerBName)}:{})}));
  return changed?normalizeStrollLog({...log,entries}):log;
}
