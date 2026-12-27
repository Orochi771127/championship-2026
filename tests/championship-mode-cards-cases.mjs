// MODE_CARDS_20261212 (plan 「新手引導重整規劃」, batch 3): the seven modes' first-visit cards.
// 「7 個玩法第一次進入時，給 3 張可跳過的圖卡，每張配一句不超過 12 字的說明。」
// 「圖卡用遊戲內的實際畫面加標示，不另外畫新圖。」
// 「沿用數據競技場簡報的做法：看過一次就記住，不再出現。」
// 「說明頁補上這些玩法的條目，並加「再看一次」。」
// What is seen lives in the new player's goal slice; the cards are data (a picture, a line, frames); the
// overlay turns and ends them; the pictures are a recorded pack of this product's own screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {MODE_CARD_IDS,createFirstSteps,normalizeFirstSteps,recordFirstStep,claimFirstStep,modeCardsDue,markModeCardsShown} from '../src/championship/contracts/productFirstSteps.js';
import {MODE_CARD_SETS,MODE_CARD_ART_BASE,MODE_CARDS_PER_SET,modeCardArt} from '../src/championship/app/ui/modeCardSets.js';
import {MODE_CARD_MARKS} from '../src/championship/app/ui/modeCardMarks.js';
import {showModeCards,liveModeCards} from '../src/championship/app/ui/modeCards.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';

const KEY='championshipModernSave:v1';
const text=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const read=path=>JSON.parse(text(path));
const sha=path=>createHash('sha256').update(fs.readFileSync(new URL(`../${path}`,import.meta.url))).digest('hex');
const ALL_ART=Object.values(MODE_CARD_SETS).flatMap(set=>set.cards.map(card=>card.art));

test('the slice names the modes seen, in list order, and only once a set has been shown',()=>{
  assert.deepEqual([...MODE_CARD_IDS],['JOURNEY','GACHA','CAGE_LAYOUT','STORY','TITLE_MATCH','TALENTS','WORLD_MAP']);
  const fresh=createFirstSteps();
  assert.equal('cards' in fresh,false,'a new game carries no list');
  for(const id of MODE_CARD_IDS)assert.equal(modeCardsDue(fresh,id),true,id);
  assert.equal(modeCardsDue(fresh,'SHOP'),false,'a mode with no cards owes none');
  assert.equal(modeCardsDue(null,'JOURNEY'),false,'an older game owes none');

  let state=markModeCardsShown(markModeCardsShown(fresh,'WORLD_MAP'),'JOURNEY');
  assert.deepEqual(state.cards,['JOURNEY','WORLD_MAP']);
  assert.ok(Object.isFrozen(state)&&Object.isFrozen(state.cards));
  assert.equal(modeCardsDue(state,'JOURNEY'),false);assert.equal(modeCardsDue(state,'GACHA'),true);
  assert.equal(markModeCardsShown(state,'JOURNEY'),state,'a second mark changes nothing');
  assert.equal(markModeCardsShown(state,'SHOP'),state);
  assert.equal(markModeCardsShown(null,'JOURNEY'),null);

  // Counting and claiming leave the list alone.
  state=recordFirstStep(state,'catch',2);
  assert.deepEqual(state.cards,['JOURNEY','WORLD_MAP']);
  state=claimFirstStep(state,{chapter1Seen:true}).state;
  assert.deepEqual([state.index,state.cards],[1,['JOURNEY','WORLD_MAP']]);

  // A save is read back as written; anything unknown or repeated is dropped.
  assert.deepEqual(normalizeFirstSteps(JSON.parse(JSON.stringify(state))),state);
  assert.deepEqual(normalizeFirstSteps({...fresh,cards:['GACHA','NOPE','GACHA','JOURNEY',7]}).cards,['JOURNEY','GACHA']);
  for(const junk of [[],'JOURNEY',null,{JOURNEY:true}])assert.equal('cards' in normalizeFirstSteps({...fresh,cards:junk}),false);
  assert.deepEqual(normalizeFirstSteps({version:1,index:11,counts:{}}),{version:1,index:11,counts:{catch:0,train:0,fuse:0,story:0,title:0}},'every goal claimed: the slice stays, so the cards still can');
});

const catalog=read('src/data/championship/catalogs/creature-species.r1.json');
const cages=read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
function open(t,storage=memory(),options={}){
  const app=createChampionshipStandaloneApp({storage,locks:null,catalog,cages,rngClock:()=>({hour:1,minute:2,second:3}),
    now:()=>'2026-09-05T10:00:00.000Z',...options});
  t.after(()=>app.dispose());return {app,storage};
}
const saved=storage=>JSON.parse(storage.getItem(KEY));
async function started(t,options={}){
  const first=open(t,memory(),options);
  await first.app.newGame({trainerName:'Test',eggName:'Egg'});first.app.offerInteractiveTutorial();
  await first.app.chooseInteractiveTutorial(false);first.app.save();
  return first;
}

test('the application: a new player owes each set once, the save keeps it, and an older game owes none',async t=>{
  const {app,storage}=await started(t);
  assert.deepEqual(MODE_CARD_IDS.filter(id=>app.getModeCardsDue(id)),[...MODE_CARD_IDS]);
  assert.equal(app.getModeCardsDue('SHOP'),false);
  assert.equal(app.markModeCardsShown('GACHA'),true);
  assert.equal(app.markModeCardsShown('GACHA'),false,'once');
  assert.equal(app.markModeCardsShown('SHOP'),false);
  assert.equal(app.getModeCardsDue('GACHA'),false);
  app.save();
  assert.deepEqual(saved(storage).progression.firstSteps.cards,['GACHA']);
  await app.dispose();
  const again=open(t,storage);await again.app.continueGame();
  assert.equal(again.app.getModeCardsDue('GACHA'),false,'kept across a reload');
  assert.equal(again.app.getModeCardsDue('JOURNEY'),true);

  // A retired chain is an older game: nothing owed, nothing marked.
  assert.equal(again.app.retireFirstSteps(),true);
  assert.deepEqual(MODE_CARD_IDS.filter(id=>again.app.getModeCardsDue(id)),[]);
  assert.equal(again.app.markModeCardsShown('JOURNEY'),false);

  // The guided session shows none: its ranch is not the player's yet.
  const guided=open(t);
  assert.equal(guided.app.getModeCardsDue('JOURNEY'),false,'no game, no cards');
  await guided.app.newGame({trainerName:'Test',eggName:'Egg'});guided.app.offerInteractiveTutorial();await guided.app.chooseInteractiveTutorial(true);
  assert.equal(guided.app.getModeCardsDue('JOURNEY'),false);
  assert.equal(guided.app.markModeCardsShown('JOURNEY'),false);
});

test('the card data: seven sets of three, each a picture of the pack, a short line and frames inside the picture',()=>{
  assert.deepEqual(Object.keys(MODE_CARD_SETS),[...MODE_CARD_IDS]);
  assert.equal(MODE_CARDS_PER_SET,3);
  assert.equal(new Set(ALL_ART).size,21);
  for(const [id,set] of Object.entries(MODE_CARD_SETS)){
    assert.deepEqual([set.id,set.title,set.cards.length],[id,`MODE_CARDS_TITLE_${id}`,3]);
    set.cards.forEach((card,index)=>{
      assert.equal(card.text,`MODE_CARDS_${id}_${index+1}`);
      assert.equal(modeCardArt(card.art),`${MODE_CARD_ART_BASE}${card.art}.webp`);
      assert.deepEqual(card.marks,MODE_CARD_MARKS[card.art],card.art);
      for(const mark of card.marks){
        for(const key of ['x','y','w','h'])assert.ok(Number.isFinite(mark[key])&&mark[key]>=0&&mark[key]<=100,`${card.art} ${key}`);
        assert.ok(mark.x+mark.w<=100.05&&mark.y+mark.h<=100.05,`${card.art}: the frame stays inside its picture`);
        assert.ok(mark.w>=4&&mark.h>=4,`${card.art}: the frame is big enough to see`);
      }
    });
  }
  // Every picture points at something, but the one that only shows the tamer walking.
  assert.deepEqual(ALL_ART.filter(art=>MODE_CARD_MARKS[art].length===0),['world-1']);
  assert.deepEqual(Object.keys(MODE_CARD_MARKS).sort(),[...ALL_ART].sort(),'the frames file and the sets name the same pictures');
  assert.equal(MODE_CARD_ART_BASE,'assets/production/ui/mode-cards-r1/','page-relative, like the other UI packs');
  for(const odd of ['../secret','journey-4','JOURNEY-1','journey-1.webp','',null,undefined])assert.equal(modeCardArt(odd),null,String(odd));
});

test('the lines: at most 12 characters in Chinese, numbers as the game shows them, and said in every language',t=>{
  t.after(()=>setLocale('zh-Hant'));
  const keys=[...Object.values(MODE_CARD_SETS).flatMap(set=>[set.title,...set.cards.map(card=>card.text)]),
    'MODE_CARDS_SKIP','MODE_CARDS_NEXT','MODE_CARDS_START','MODE_CARDS_STEP','MODE_CARDS_HELP_HEADING','MODE_CARDS_REPLAY'];
  assert.equal(keys.length,7+21+6);
  setLocale('zh-Hant');
  const zh=Object.fromEntries(keys.map(key=>[key,uiText(key)]));
  for(const set of Object.values(MODE_CARD_SETS))for(const card of set.cards){
    const line=zh[card.text];
    assert.ok(line.replace(/\s/g,'').length<=12,`「${line}」 is ${line.replace(/\s/g,'').length} characters`);
    assert.doesNotMatch(line,/[。！]$/,'a caption, not a sentence');
  }
  assert.deepEqual(MODE_CARD_IDS.map(id=>zh[`MODE_CARDS_TITLE_${id}`]),['征途','轉蛋','設施配置','故事','頭銜賽','天賦與技能卡','大地圖']);
  assert.deepEqual([zh.MODE_CARDS_SKIP,zh.MODE_CARDS_NEXT,zh.MODE_CARDS_START,zh.MODE_CARDS_HELP_HEADING,zh.MODE_CARDS_REPLAY],['跳過','下一張','開始','玩法圖卡','再看一次']);
  assert.equal(uiText('MODE_CARDS_STEP',{n:2,total:3}),'第 2 張，共 3 張');
  // The rules the lines state, as the game has them.
  assert.match(zh.MODE_CARDS_JOURNEY_2,/90 秒/);assert.match(zh.MODE_CARDS_GACHA_3,/5 個晶片.*1 塊/);
  assert.match(zh.MODE_CARDS_CAGE_LAYOUT_3,/\+10 格/);assert.match(zh.MODE_CARDS_TALENTS_3,/3 點/);assert.match(zh.MODE_CARDS_WORLD_MAP_3,/3 秒/);
  assert.match(text('src/championship/contracts/productCampaign.js'),/90/);
  assert.match(text('src/championship/worldMap/worldExtraction.js'),/\b3\b/);
  for(const key of keys)assert.doesNotMatch(zh[key],/夥伴/,'the game says 拍檔');
  for(const locale of ['en','ja','th','vi']){
    setLocale(locale);
    for(const key of keys){
      const said=uiText(key);
      assert.ok(said&&said!==key&&(said!==zh[key]||['征途','天賦'].includes(said)),`${locale} ${key}: ${said}`);
      assert.doesNotMatch(said,/\{(?!n\}|total\})/,`${locale} ${key} leaves no hole unfilled`);
    }
    assert.match(uiText('MODE_CARDS_STEP',{n:2,total:3}),/2.*3|3.*2/);
    for(const number of ['90','10','5','3'])assert.ok(keys.some(key=>uiText(key).includes(number)),`${locale} keeps the number ${number}`);
  }
  setLocale('vi');
  for(const key of keys)assert.doesNotMatch(uiText(key),/\bBits\b/);
});

/** The WebP's own width and height (VP8, VP8L or VP8X). */
function webpSize(bytes){
  assert.equal(bytes.toString('latin1',0,4)+bytes.toString('latin1',8,12),'RIFFWEBP');
  const kind=bytes.toString('latin1',12,16);
  if(kind==='VP8 ')return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
  if(kind==='VP8L'){const bits=bytes.readUInt32LE(21);return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];}
  if(kind==='VP8X')return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
  throw new Error(`unknown WebP chunk ${kind}`);
}

test('the picture pack: 21 screens of this product, each recorded with its hash, published, and claiming no new rights',()=>{
  const manifest=read('assets/production/ui/mode-cards-r1/manifest.json');
  assert.deepEqual(manifest.files.map(file=>file.key),ALL_ART);
  assert.equal(manifest.id,'art:ui:mode-cards:r1');
  assert.equal(manifest.rightsStatus,'PRODUCT_SCREEN_CAPTURE_NO_NEW_RIGHTS');
  assert.match(manifest.provenance,/scripts\/qa\/capture-mode-cards\.cjs/);
  assert.match(manifest.provenance,/no ROM frame, research-library file or new drawing was an input/);
  assert.match(manifest.provenance,/claims no rights beyond those of the screens it shows/);
  let bytes=0;
  for(const file of manifest.files){
    assert.equal(file.path,`assets/production/ui/mode-cards-r1/${file.key}.webp`);
    assert.equal(sha(file.path),file.sha256,file.path);
    const data=fs.readFileSync(new URL(`../${file.path}`,import.meta.url));
    assert.deepEqual(webpSize(data),[640,480],file.path);assert.deepEqual(file.size,[640,480]);
    assert.ok(data.length<80*1024,`${file.path} is ${data.length} bytes`);
    bytes+=data.length;
  }
  assert.ok(bytes<800*1024,`the whole pack is ${bytes} bytes`);
  assert.deepEqual(fs.readdirSync(new URL('../assets/production/ui/mode-cards-r1/',import.meta.url)).sort(),[...ALL_ART.map(art=>`${art}.webp`),'manifest.json'].sort(),'nothing else is in the folder');
  const index=read('assets/production/ART_PRODUCTION_INDEX.json');
  const entry=index.entries.find(row=>row.assetId==='art:ui:mode-cards:r1');
  assert.deepEqual([entry.count,entry.rightsStatus,entry.runtimeEligible,entry.shippingReady,entry.humanApproved,entry.assistantReviewed],[21,'PRODUCT_SCREEN_CAPTURE_NO_NEW_RIGHTS',true,false,false,true]);
  assert.equal(entry.manifestSha256,sha('assets/production/ui/mode-cards-r1/manifest.json'));
  assert.equal(index.summary.registeredRuntimeBundles,index.entries.length);
  const inputs=read('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json'),allow=read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json');
  for(const file of manifest.files){
    assert.ok(inputs.files.includes(file.path),`${file.path} is a build input`);
    assert.equal(allow.files.find(row=>row.path===file.path)?.sha256,file.sha256,`${file.path} is published with this hash`);
  }
  assert.ok(!allow.files.some(row=>/mode-cards-r1\/manifest\.json/.test(row.path)),'the record is not published');
  for(const module of ['src/championship/app/ui/modeCards.js','src/championship/app/ui/modeCardSets.js','src/championship/app/ui/modeCardMarks.js'])
    assert.ok(inputs.moduleEntries.includes(module)&&allow.files.some(row=>row.path===module),module);
});

// ---- A document small enough to read: elements, listeners, focus -----------------------------------
class Node{
  constructor(tag,doc){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};
    this.style={};this.className='';this.textContent='';this.hidden=false;this.listeners=new Map();this.fx=[];}
  append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}}
  get isConnected(){let node=this;while(node.parentNode)node=node.parentNode;return node===this.ownerDocument.body;}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(type,run){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(run);}
  removeEventListener(type,run){this.listeners.set(type,(this.listeners.get(type)??[]).filter(one=>one!==run));}
  emit(type,event={}){const sent={type,prevented:false,preventDefault(){this.prevented=true;},stopPropagation(){},stopImmediatePropagation(){this.stopped=true;},...event};
    for(const run of [...(this.listeners.get(type)??[])])run(sent);return sent;}
  click(){return this.emit('click');}
  focus(){this.ownerDocument.activeElement=this;}
  contains(node){for(let at=node;at;at=at.parentNode)if(at===this)return true;return false;}
  dispatchEvent(event){this.fx.push(event.detail?.kind);return true;}
  all(){return this.children.flatMap(child=>[child,...child.all()]);}
  one(name){return this.all().find(node=>node.className.split(' ').includes(name))??null;}
  many(name){return this.all().filter(node=>node.className.split(' ').includes(name));}
}
function page(){
  const doc={activeElement:null},frames=[],keys=[];
  doc.createElement=tag=>new Node(tag,doc);
  doc.body=doc.createElement('body');
  doc.defaultView={requestAnimationFrame:run=>{frames.push(run);return frames.length;},
    addEventListener:(type,run,capture)=>{keys.push({type,run,capture});},
    removeEventListener:(type,run,capture)=>{const at=keys.findIndex(one=>one.type===type&&one.run===run&&one.capture===capture);if(at>=0)keys.splice(at,1);}};
  const opener=doc.createElement('button');doc.body.append(opener);opener.focus();
  return {doc,opener,keys,frame(){for(const run of frames.splice(0))run();},
    key(name,target=null){const event={type:'keydown',key:name,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};
      if(target)doc.activeElement=target;for(const one of [...keys])if(one.type==='keydown')one.run(event);return event;}};
}

test('the overlay: one card at a time over the mode, turned by its key, the picture, a swipe and the arrows',()=>{
  const {doc,opener,keys,frame,key}=page();
  const ended=[];
  assert.equal(showModeCards({id:'NOPE',doc}),null,'an unknown mode shows nothing');
  assert.equal(showModeCards({id:'JOURNEY',doc:{}}),null,'no page, no cards');
  const cards=showModeCards({id:'JOURNEY',doc,onDone:how=>ended.push(how)});
  assert.equal(liveModeCards(),cards);
  const layer=cards.element;
  assert.equal(layer.parentNode,doc.body,'over everything, also over a mode that made the page inert');
  assert.deepEqual([layer.className,layer.dataset.mode,layer.dataset.step,layer.attributes.role,layer.attributes['aria-modal'],layer.attributes['aria-label']],
    ['cm-mode-cards','JOURNEY','0','dialog','true','征途']);
  const shots=layer.many('cm-mode-cards__shot'),line=layer.one('cm-mode-cards__text'),next=layer.one('cm-mode-cards__next'),skip=layer.one('cm-mode-cards__skip'),
    stage=layer.one('cm-mode-cards__stage'),dots=layer.one('cm-mode-cards__dots');
  assert.equal(layer.one('cm-mode-cards__title').textContent,'征途');
  assert.deepEqual(shots.map(shot=>shot.hidden),[false,true,true]);
  assert.deepEqual(shots.map(shot=>shot.children[0].src),['journey-1','journey-2','journey-3'].map(art=>`assets/production/ui/mode-cards-r1/${art}.webp`));
  assert.deepEqual(shots.map(shot=>[shot.children[0].alt,shot.children[0].decoding,shot.children[0].draggable]),Array(3).fill(['','sync',false]));
  // The frames are the capture's percent boxes, drawn over the picture.
  const frames=shots[0].many('cm-mode-cards__mark');
  assert.equal(frames.length,MODE_CARD_MARKS['journey-1'].length);
  assert.deepEqual(frames.map(mark=>[mark.style.left,mark.style.top,mark.style.width,mark.style.height]),MODE_CARD_MARKS['journey-1'].map(mark=>[`${mark.x}%`,`${mark.y}%`,`${mark.w}%`,`${mark.h}%`]));
  assert.ok(frames.every(mark=>mark.attributes['aria-hidden']==='true'));
  assert.deepEqual([line.textContent,line.attributes['aria-live'],next.textContent,skip.textContent,dots.attributes['aria-label']],['點關卡，按挑戰','polite','下一張','跳過','第 1 張，共 3 張']);
  assert.deepEqual(dots.children.map(dot=>dot.dataset.on),['true','false','false']);
  assert.ok(next.className.includes('cm-arcade-key')&&skip.className.includes('cm-arcade-key')&&skip.dataset.sfx==='back','the keys make the game\'s own press sounds');
  assert.deepEqual(layer.one('cm-mode-cards__card').fx,['open'],'the cards arrive with a sound');
  // The focus moves to the Next key once the mode under the cards has placed its own.
  assert.equal(doc.activeElement,opener);frame();assert.equal(doc.activeElement,next);

  // The Next key.
  next.click();
  assert.deepEqual([cards.step(),layer.dataset.step,line.textContent,next.textContent],[1,'1','三星：90 秒內無人倒下','下一張']);
  assert.deepEqual(shots.map(shot=>shot.hidden),[true,false,true]);
  assert.deepEqual(dots.children.map(dot=>dot.dataset.on),['false','true','false']);
  // A press on the picture.
  stage.emit('pointerdown',{clientX:100});stage.emit('pointerup',{clientX:104});stage.click();
  assert.deepEqual([cards.step(),next.textContent,line.textContent],[2,'開始','巡航每小時送結晶']);
  // A swipe back, and the click a mouse adds after it changes nothing.
  stage.emit('pointerdown',{clientX:100});stage.emit('pointerup',{clientX:180});stage.click();
  assert.equal(cards.step(),1);
  // A swipe forward; a cancelled touch and a short drag turn nothing by themselves.
  stage.emit('pointerdown',{clientX:200});stage.emit('pointerup',{clientX:120});
  assert.equal(cards.step(),2);
  stage.emit('pointerdown',{clientX:200});stage.emit('pointercancel');stage.emit('pointerup',{clientX:20});
  stage.emit('pointerdown',{clientX:200});stage.emit('pointerup',{clientX:230});
  assert.equal(cards.step(),2);
  // The arrows; back from the first card stays there. Every key stops at the cards.
  assert.deepEqual([key('ArrowLeft').stopped,cards.step()],[true,1]);
  key('ArrowLeft');key('ArrowLeft');assert.equal(cards.step(),0);
  key('ArrowRight');assert.equal(cards.step(),1);
  // Tab stays on the two keys; Enter with the focus lost outside the cards still turns.
  assert.equal(key('Tab',next).prevented,true);assert.equal(doc.activeElement,skip);key('Tab');assert.equal(doc.activeElement,next);
  assert.equal(key('Enter',next).prevented,false,'on a key, Enter is that key\'s own press');assert.equal(cards.step(),1);
  assert.equal(key(' ',opener).prevented,true);assert.equal(cards.step(),2);
  assert.equal(key('w').stopped,true,'the world map under the cards does not walk');
  assert.equal(keys.length,1);assert.equal(keys[0].capture,true);
  // Past the last card: over, the page as it was, the focus back on what opened it.
  next.click();
  assert.deepEqual(ended,['done']);
  assert.equal(layer.parentNode,null);assert.equal(liveModeCards(),null);assert.equal(keys.length,0,'the keys are the page\'s again');
  assert.equal(doc.activeElement,opener);
  cards.turn(1);cards.end('skipped');cards.dispose();
  assert.deepEqual(ended,['done'],'an ended set stays ended');
});

test('the overlay: Skip and Escape end it, a replay ends on 關閉, and a second set replaces the first',()=>{
  const {doc,key}=page();
  const ended=[];
  let cards=showModeCards({id:'GACHA',doc,onDone:how=>ended.push(how)});
  cards.element.one('cm-mode-cards__skip').click();
  assert.deepEqual(ended,['skipped']);assert.equal(cards.element.parentNode,null);

  cards=showModeCards({id:'STORY',doc,onDone:how=>ended.push(how)});
  const escape=key('Escape');
  assert.deepEqual([escape.prevented,escape.stopped,ended.at(-1)],[true,true,'skipped']);

  // Help's replay: the same three cards, and the last key closes.
  cards=showModeCards({id:'WORLD_MAP',replay:true,doc,onDone:how=>ended.push(how)});
  cards.turn(1);cards.turn(1);
  assert.deepEqual([cards.step(),cards.element.one('cm-mode-cards__next').textContent],[2,'關閉']);
  assert.equal(cards.element.many('cm-mode-cards__mark').length,MODE_CARD_MARKS['world-1'].length+MODE_CARD_MARKS['world-2'].length+MODE_CARD_MARKS['world-3'].length);

  // One set at a time: a new one takes the place of the one on screen.
  const first=cards,second=showModeCards({id:'TALENTS',doc,onDone:()=>{throw new Error('a host that throws');}});
  assert.equal(ended.at(-1),'replaced');assert.equal(first.element.parentNode,null);assert.equal(liveModeCards(),second);
  assert.equal(doc.body.many('cm-mode-cards').length,1);
  // A picture that cannot load leaves its line to speak alone; a host that throws does not keep the cards up.
  const shot=second.element.one('cm-mode-cards__shot');
  shot.children[0].emit('error');
  assert.equal(shot.dataset.missing,'true');
  second.end('done');
  assert.equal(liveModeCards(),null);assert.equal(doc.body.many('cm-mode-cards').length,0);
});

test('the game: each mode offers its set where it opens, Help replays them, and the look keeps the UI rules',()=>{
  const main=text('src/championship/app/main.js');
  // Seven modes, eight doors: the talent web opens from the tamer page and from the Journey feed.
  assert.deepEqual([...main.matchAll(/offerModeCards\('([A-Z_]+)'\)/g)].map(match=>match[1]).sort(),[...MODE_CARD_IDS,'TALENTS'].sort());
  assert.match(main,/function offerModeCards\(id\) \{\n  if \(!app\?\.getModeCardsDue\?\.\(id\) \|\| !showModeCards\(\{ id \}\)\) return false;\n  if \(app\.markModeCardsShown\(id\)\) autosave\.request\(\);\n  return true;\n\}/);
  assert.match(main,/onReplayModeCards\(id\) \{ showModeCards\(\{ id, replay: true \}\); \},/,'a replay marks nothing');
  assert.match(main,/onGachaOpen: \(\) => offerModeCards\('GACHA'\)/);
  assert.match(main,/onTalentsOpen: \(\) => offerModeCards\('TALENTS'\),/);
  assert.match(main,/if \(target === CHAMPIONSHIP_SCREENS\.CAGE_EDIT && app\.getScreen\(\) === target\) offerModeCards\('CAGE_LAYOUT'\);/);
  assert.match(main,/if \(opened\) offerModeCards\('STORY'\);/);
  assert.match(main,/cardsDue: \(\) => MODE_CARD_IDS\.filter\(\(id\) => app\.getModeCardsDue\(id\)\) \};/,'the loopback gate can read what is owed');
  assert.match(text('src/championship/app/vs4Screens.js'),/const gachaOpened = Boolean\(gachaActive\) && !gachaShown;/);
  assert.match(text('src/championship/app/journeyScreen.js'),/host\.onTalentsOpen\?\.\(\);/);
  const help=text('src/championship/app/helpScreen.js');
  assert.match(help,/if \(typeof onReplayModeCards === "function"\) \{/,'the block is there only when the host can replay');
  assert.match(help,/modes\.dataset\.authority = "PRODUCT_AUTHORED";/);

  const css=text('src/championship/app/styles.css');
  for(const rule of ['.cm-mode-cards:where(:not([hidden])) {','.cm-mode-cards__card:where(:not([hidden])) {','.cm-mode-cards__stage {','.cm-mode-cards__mark {','.cm-help-mode {',
    ':root[data-motion="reduced"] :is(.cm-mode-cards__card, .cm-mode-cards__shot, .cm-mode-cards__mark) { animation: none; }',
    '@media (prefers-reduced-motion: reduce) { :root:not([data-motion]) :is(.cm-mode-cards__card, .cm-mode-cards__shot, .cm-mode-cards__mark) { animation: none; } }'])
    assert.ok(css.includes(rule),rule);
  const own=css.slice(css.indexOf('/* MODE_CARDS_20261212: a mode\'s first visit'),css.indexOf('.cm-tamer-badge {'));
  assert.ok(own.length>2000&&own.length<8000,'the cards\' own rules');
  assert.match(own,/aspect-ratio: 4 \/ 3;/);
  assert.match(own,/z-index: 96;/,'under the unlock card, over every mode');
  assert.doesNotMatch(own,/100v[wh]\b|blur\(|backdrop-filter|(?<![-\w])ease-in-out/);
  assert.match(own,/calc\(100 \* var\(--cm-vw, 1vw\)\)/);
  const overlay=text('src/championship/app/ui/modeCards.js');
  assert.doesNotMatch(overlay,/Math\.random|https?:|localStorage|setTimeout|setInterval/,'no chance, no network, no storage, no timer of its own');
  const capture=text('scripts/qa/capture-mode-cards.cjs');
  assert.match(capture,/127\.0\.0\.1/);assert.doesNotMatch(capture,/8732/,'the capture never touches a player\'s save');
});
