// MODE_CARDS_20261212 (plan 「新手引導重整規劃」, batch 3): the seven modes' first-visit cards, pressed with a finger.
// 「7 個玩法第一次進入時，給 3 張可跳過的圖卡，每張配一句不超過 12 字的說明。」
// 「沿用數據競技場簡報的做法：看過一次就記住，不再出現。」
// 「完成標準：每張卡都在兩種尺寸截圖檢查過。」
//
// A new game (tutorial declined, goal chain kept) whose save is then seeded with every goal claimed, the way
// the rules tests seed counts: each mode is open and each first visit still owes its cards. Per mode, in a
// cold page of its own:
//   1. the first visit raises the three cards over the mode; every card is whole on the page, its picture is
//      loaded, its line is the one this file expects (at most 12 characters), its frames sit inside the
//      picture, and it is photographed;
//   2. the cards turn by the Next key, a press on the picture, a swipe or the arrow keys, and end by the last
//      key, Skip or Escape; a press outside the card reaches nothing under it;
//   3. the save then names the mode, and a second cold visit raises nothing.
// Help then replays a set in a game that owes none.
// The modes are reached however is simplest; every press on the cards themselves is a touch on what the
// screen shows (no app API, no element.click()).
//
// The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) on an ephemeral 127.0.0.1:0
// server -- never 8732 or a player's save. Usage: node tests/championship-mode-cards-browser.cjs
// MODE_CARDS_WIDTH / MODE_CARDS_HEIGHT pick the page size (default 375x812; also run 1440x900).
// MODE_CARDS_ONLY=JOURNEY,GACHA limits the modes while working on one.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {login,playOpening}=require('./championship-browser-opening.cjs');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('mode-cards');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
const VIEW={width:Number(process.env.MODE_CARDS_WIDTH)||375,height:Number(process.env.MODE_CARDS_HEIGHT)||812};
const PHONE=VIEW.width<768;
const GOALS=11;
const SETS={
  JOURNEY:{title:'征途',lines:['點關卡，按挑戰','三星：90 秒內無人倒下','巡航每小時送結晶']},
  GACHA:{title:'轉蛋',lines:['點單抽，機器自己轉','抽到的去晶片背包用','5 個晶片熔 1 塊金屬']},
  CAGE_LAYOUT:{title:'設施配置',lines:['點設施，再點空格放','擺在可連通設施旁','擴充土地 +10 格']},
  STORY:{title:'故事',lines:['點星點，選章節','可自動播放或跳過','首通獎勵在轉蛋禮盒']},
  TITLE_MATCH:{title:'頭銜賽',lines:['依行事曆時段開賽','賽程表看每天的場次','贏了拿頭銜與徽章']},
  TALENTS:{title:'天賦與技能卡',lines:['升級得點數，點亮天賦','4 條路線各有專長','同線投 3 點得技能卡']},
  WORLD_MAP:{title:'大地圖',lines:['你走位，拍檔自動打','卡片、閃避靠你按','到撤離點站 3 秒帶走']}
};
const ORDER=Object.keys(SETS);
const ONLY=(process.env.MODE_CARDS_ONLY||'').split(',').map(s=>s.trim()).filter(Boolean);
const MODES=ONLY.length?ORDER.filter(id=>ONLY.includes(id)):ORDER;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const missing=[],consoleErrors=[],pageErrors=[];
const server=http.createServer((req,res)=>{
  const relative=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/championship-2026\//,'/');
  const file=path.resolve(root,'.'+(relative==='/'?'/championship.html':relative));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){missing.push(relative);res.writeHead(404);res.end();return;}
  const size=fs.statSync(file).size,range=/^bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
  const headers={'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
  let start=0,end=size-1;
  if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),size-1):size-1;
    res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});}
  else res.writeHead(200,{...headers,'Content-Length':size});
  fs.createReadStream(file,{start,end}).pipe(res);
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  // ?friends=0: the public game's rules.
  const url=base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html')+'?friends=0';
  const browser=await chromium.launch({headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  let context=null,page=null,cdp=null;
  /** A cold page of its own; `saveText` is the game it finds there. */
  const open=async(saveText=null)=>{
    if(context)await context.close();
    context=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,isMobile:PHONE,hasTouch:true,locale:'zh-TW'});
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await context.addInitScript(({PREFS,KEY,saveText})=>{
      if(!localStorage.getItem(PREFS))localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));
      if(saveText&&!localStorage.getItem(KEY))localStorage.setItem(KEY,saveText);
    },{PREFS,KEY,saveText});
    page=await context.newPage();page.setDefaultTimeout(60000);
    page.on('pageerror',e=>pageErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,300));});
    cdp=await context.newCDPSession(page);
    await page.goto(url,{waitUntil:'networkidle'});
  };
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:1}]});
  const sleep=ms=>page.waitForTimeout(ms);
  const tapAt=async(x,y)=>{await touch('touchStart',x,y);await sleep(50);await touch('touchEnd');};
  const swipe=async(x0,x1,y)=>{await touch('touchStart',x0,y);for(let i=1;i<=6;i++){await touch('touchMove',x0+(x1-x0)*i/6,y);await sleep(16);}await touch('touchEnd');};
  const shot=name=>page.screenshot({path:path.join(output,`${name}-${VIEW.width}.png`)});
  /** Centre of the first on-screen element matching `selector` that a finger would really hit, or null. */
  const find=selector=>page.evaluate(selector=>{
    for(const e of document.querySelectorAll(selector)){
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      if(r.width<=0||r.height<=0||s.visibility==='hidden'||s.pointerEvents==='none'||e.disabled||e.closest('[hidden],[inert]'))continue;
      const x=r.left+r.width/2,y=r.top+r.height/2;
      if(x<0||y<0||x>innerWidth||y>innerHeight)continue;
      const hit=document.elementFromPoint(x,y);
      if(hit&&(hit===e||e.contains(hit)||hit.contains(e)))return {x,y,w:r.width,h:r.height};
    }
    return null;
  },selector);
  const where=()=>page.evaluate(()=>JSON.stringify({screen:document.getElementById('cm-root')?.dataset.activeScreen??null,
    cards:document.querySelector('.cm-mode-cards')?.dataset.mode??null,text:(document.body.innerText||'').replace(/\s+/g,' ').slice(0,160)}));
  const waitTap=async(selector,timeout=30000)=>{
    for(const end=Date.now()+timeout;Date.now()<end;){const at=await find(selector);if(at){await tapAt(at.x,at.y);return at;}await sleep(200);}
    throw new Error(`nothing to press: ${selector} (${await where()})`);
  };
  const save=()=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)||'null'),KEY);
  const waitHome=async()=>{await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'
    &&document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready',null,{timeout:120000});await sleep(600);};
  /** From the title of a cold page to the ranch of the game in its save. */
  const resume=async()=>{await login(page);await page.click('#cm-continue');await waitHome();};
  /** A toolbar entry: on the dock, behind its fold, or in its menu. */
  const entry=async(menu,id)=>{
    const key=`.cm-toolbar [data-entry-id="${id}"]`;
    let at=await find(key);
    if(!at){await waitTap(`.cm-toolbar__cell[data-menu-id="${menu}"]`);await sleep(500);at=await find(key);}
    assert.ok(at,`the ${id} key is on the ranch (${await where()})`);
    await tapAt(at.x,at.y);
  };
  const screenIs=name=>page.waitForFunction(name=>document.getElementById('cm-root')?.dataset.activeScreen===name,name,{timeout:30000});
  const hub=async face=>{
    await entry('SYSTEM','battle');await screenIs('BATTLE_SELECT');await sleep(2200);
    // The cube is turned in 3D; its face is picked the way a key press picks it.
    await page.evaluate(id=>document.querySelector(`.cm-vs5-cube__face[data-face-id="${id}"]`).click(),face);await sleep(1200);
  };
  const ENTER={
    async JOURNEY(){await hub('HUB_JOURNEY');await waitTap('.cm-vs5-hub__option[data-option="JOURNEY"]');},
    async GACHA(){await entry('SYSTEM','shop');await screenIs('SHOP');await waitTap('.cm-vs2-shop__tab[data-category="PLUGINS"]');},
    async CAGE_LAYOUT(){await entry('MANAGEMENT','cageEdit');await screenIs('CAGE_EDIT');},
    async STORY(){await entry('SYSTEM','story');},
    async TITLE_MATCH(){await hub('HUB_TOURNAMENT');await waitTap('.cm-vs5-hub__option[data-option="TITLE_MATCH"]');},
    async TALENTS(){await entry('MANAGEMENT','tamer');await waitTap('[data-online-action="open-talents"]');},
    async WORLD_MAP(){await hub('HUB_WORLD');}
  };
  /** What the cards show now. */
  const cards=()=>page.evaluate(()=>{
    const layer=document.querySelector('.cm-mode-cards');if(!layer)return null;
    const box=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height};};
    const shot=layer.querySelector('.cm-mode-cards__shot:not([hidden])'),image=shot?.querySelector('img');
    return {mode:layer.dataset.mode,step:Number(layer.dataset.step),title:layer.querySelector('.cm-mode-cards__title').textContent,
      line:layer.querySelector('.cm-mode-cards__text').textContent,next:layer.querySelector('.cm-mode-cards__next').textContent,
      dots:[...layer.querySelectorAll('.cm-mode-cards__dots > i')].map(n=>n.dataset.on==='true'),
      shown:layer.querySelectorAll('.cm-mode-cards__shot:not([hidden])').length,
      picture:image?{done:image.complete,width:image.naturalWidth,height:image.naturalHeight,missing:shot.dataset.missing==='true'}:null,
      card:box(layer.querySelector('.cm-mode-cards__card')),stage:box(layer.querySelector('.cm-mode-cards__stage')),
      marks:[...(shot?.querySelectorAll('.cm-mode-cards__mark')??[])].map(n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height};}),
      skip:box(layer.querySelector('.cm-mode-cards__skip')),key:box(layer.querySelector('.cm-mode-cards__next')),
      focus:document.activeElement?.className??null,overflow:document.documentElement.scrollWidth-innerWidth};
  });
  const waitCards=async(test,what)=>{let last=null;
    for(const end=Date.now()+25000;Date.now()<end;){last=await cards();if(last&&test(last))return last;await sleep(120);}
    throw new Error(`the cards never showed ${what}: ${JSON.stringify(last)} (${await where()})`);};
  const waitGone=async()=>{await page.waitForFunction(()=>!document.querySelector('.cm-mode-cards'),null,{timeout:8000});};
  /** One card, judged and photographed. */
  const judge=async(id,k)=>{
    await waitCards(c=>c.mode===id&&c.step===k&&c.picture?.done&&c.picture.width>0,`card ${k+1} of ${id} with its picture`);
    // Judged at rest, once the card has slid in.
    await sleep(360);
    const seen=await cards();
    assert.ok(seen&&seen.mode===id&&seen.step===k,`card ${k+1} of ${id} stays up`);
    const want=SETS[id];
    assert.equal(seen.title,want.title);
    assert.equal(seen.line,want.lines[k]);
    assert.ok(seen.line.replace(/\s/g,'').length<=12,`「${seen.line}」 is at most 12 characters`);
    assert.deepEqual(seen.dots,[0,1,2].map(i=>i===k),'one dot is lit');
    assert.equal(seen.shown,1,'one picture at a time');
    assert.deepEqual([seen.picture.width,seen.picture.height,seen.picture.missing],[640,480,false]);
    assert.equal(seen.next,k<2?'下一張':'開始');
    assert.ok(seen.card.left>=0&&seen.card.top>=0&&seen.card.right<=VIEW.width+0.5&&seen.card.bottom<=VIEW.height+0.5,`card ${k+1} of ${id} is whole on the page: ${JSON.stringify(seen.card)}`);
    assert.ok(Math.abs(seen.stage.w/seen.stage.h-4/3)<0.03,`the picture keeps 4:3 (${seen.stage.w}x${seen.stage.h})`);
    assert.ok(seen.stage.w>=240,`the picture is big enough to read (${seen.stage.w})`);
    assert.ok(seen.skip.h>=44&&seen.key.h>=44,`the keys are finger-sized (${seen.skip.h}, ${seen.key.h})`);
    for(const mark of seen.marks){
      assert.ok(mark.left>=seen.stage.left-1&&mark.top>=seen.stage.top-1&&mark.right<=seen.stage.right+1&&mark.bottom<=seen.stage.bottom+1,`a frame sits inside the picture: ${JSON.stringify(mark)}`);
      assert.ok(mark.w>=16&&mark.h>=16,`a frame is big enough to see: ${JSON.stringify(mark)}`);
    }
    assert.ok(seen.overflow<=0,'the page does not scroll sideways');
    await shot(`${id}-${k+1}`);
    return seen;
  };
  const tapNext=()=>waitTap('.cm-mode-cards__next');
  const tapPicture=async()=>{const c=await cards();await tapAt(c.stage.left+c.stage.w/2,c.stage.top+c.stage.h/2);};
  const swipePicture=async forward=>{const c=await cards(),y=c.stage.top+c.stage.h/2,a=c.stage.left+c.stage.w*0.72,b=c.stage.left+c.stage.w*0.28;await swipe(forward?a:b,forward?b:a,y);};
  /** How each mode's set is turned and ended: between them, every way the cards offer. */
  const WALK={
    async JOURNEY(id){await judge(id,0);await tapNext();await judge(id,1);await tapNext();await judge(id,2);await tapNext();return 'last key';},
    async GACHA(id){await judge(id,0);await tapPicture();await judge(id,1);await tapPicture();await judge(id,2);await tapPicture();return 'picture';},
    async CAGE_LAYOUT(id){await judge(id,0);await swipePicture(true);await judge(id,1);await swipePicture(true);await judge(id,2);
      // A beat between the swipe and the press: a finger takes one too.
      await swipePicture(false);await waitCards(c=>c.step===1,'the card before, after a swipe back');await sleep(600);await tapNext();await waitCards(c=>c.step===2,'the last card again');await tapNext();return 'swipes';},
    async STORY(id){await judge(id,0);await tapNext();await judge(id,1);await tapNext();await judge(id,2);await waitTap('.cm-mode-cards__skip');return 'skip';},
    async TITLE_MATCH(id){await judge(id,0);await tapNext();await judge(id,1);await tapNext();await judge(id,2);await page.keyboard.press('Escape');return 'escape';},
    async TALENTS(id){await judge(id,0);await page.keyboard.press('ArrowRight');await judge(id,1);await page.keyboard.press('ArrowRight');await judge(id,2);
      await page.keyboard.press('ArrowLeft');await waitCards(c=>c.step===1,'the card before, after the left arrow');await page.keyboard.press('ArrowRight');
      await waitCards(c=>c.step===2,'the last card again');await page.keyboard.press('ArrowRight');return 'arrow keys';},
    async WORLD_MAP(id){await judge(id,0);await tapNext();await judge(id,1);await tapNext();await judge(id,2);await tapNext();return 'last key';}
  };

  let failure=null;const facts={view:VIEW,modes:{}};
  try{
    // ---- A new game, the tutorial declined, the goal chain kept; then every goal claimed in the save ----
    await open();
    await login(page);
    await playOpening(page,{goals:'keep'});
    await waitHome();
    const made=await save();
    assert.ok(made?.progression?.firstSteps,'the declined game was saved with its goal chain');
    assert.equal(made.progression.firstSteps.cards,undefined,'a new game has seen no cards');
    made.progression.firstSteps={...made.progression.firstSteps,index:GOALS};
    let game=JSON.stringify(made);

    for(const id of MODES){
      // ---- 1. The first visit ---------------------------------------------------------------------
      await open(game);await resume();
      assert.deepEqual(await page.evaluate(()=>globalThis.__championshipGoalsQa.locks()),[],'every mode is open');
      assert.ok((await page.evaluate(()=>globalThis.__championshipGoalsQa.cardsDue())).includes(id),`${id} still owes its cards`);
      await ENTER[id]();
      const first=await waitCards(c=>c.mode===id,`the ${id} set`);
      assert.equal(first.step,0);
      // The focus waits on the Next key, and a press beside the card reaches nothing.
      await waitCards(c=>String(c.focus).includes('cm-mode-cards__next'),'the focus on its Next key');
      await tapAt(4,4);await sleep(300);
      const still=await cards();
      assert.ok(still&&still.step===0,'a press outside the card changes nothing');
      // ---- 2. Turned and ended ---------------------------------------------------------------------
      const ended=await WALK[id](id);
      await waitGone();
      assert.ok(!(await page.evaluate(()=>globalThis.__championshipGoalsQa.cardsDue())).includes(id),`${id} owes no cards now`);
      // ---- 3. Kept in the save; a second cold visit raises nothing ----------------------------------
      let kept=null;
      for(const end=Date.now()+15000;Date.now()<end;){kept=await save();if(kept?.progression?.firstSteps?.cards?.includes(id))break;await sleep(250);}
      assert.ok(kept?.progression?.firstSteps?.cards?.includes(id),`the save names ${id}: ${JSON.stringify(kept?.progression?.firstSteps)}`);
      await sleep(500);await shot(`${id}-after`);
      game=JSON.stringify(kept);
      await open(game);await resume();
      await ENTER[id]();
      await sleep(3200);
      assert.equal(await cards(),null,`a second visit to ${id} raises no cards`);
      facts.modes[id]={ended,cards:kept.progression.firstSteps.cards};
    }

    // ---- Help replays a set, also in a game that owes none ------------------------------------------
    await open(game);await resume();
    assert.equal(await page.evaluate(()=>globalThis.__championshipGoalsQa.retire()),true);
    assert.deepEqual(await page.evaluate(()=>globalThis.__championshipGoalsQa.cardsDue()),[]);
    await entry('SYSTEM','help');await screenIs('HELP');await sleep(600);
    const keys=await page.evaluate(()=>[...document.querySelectorAll('.cm-help-mode')].map(n=>[n.dataset.modeCards,n.querySelector('b').textContent,n.querySelector('.cm-help-mode__again').textContent]));
    assert.deepEqual(keys,ORDER.map(id=>[id,SETS[id].title,'再看一次']));
    assert.equal(await page.evaluate(()=>document.querySelector('.cm-help-modes__heading').textContent),'玩法圖卡');
    await page.evaluate(()=>document.querySelector('.cm-help-modes').scrollIntoView({block:'start'}));await sleep(300);
    await shot('help');
    const replay=ONLY.length?MODES[0]:'WORLD_MAP';
    const key=await find(`.cm-help-mode[data-mode-cards="${replay}"]`);
    assert.ok(key&&key.h>=44,`the replay key is finger-sized (${key?.h})`);
    await tapAt(key.x,key.y);
    await waitCards(c=>c.mode===replay&&c.step===0,'the replayed set');
    await tapNext();await waitCards(c=>c.step===1,'its second card');await tapNext();
    const last=await waitCards(c=>c.step===2,'its last card');
    assert.equal(last.next,'關閉','a replay ends on 關閉');
    await sleep(300);await shot('help-replay');
    await tapNext();await waitGone();
    assert.equal(await page.evaluate(()=>document.getElementById('cm-root')?.dataset.activeScreen),'HELP','Help is still there');
    assert.deepEqual(await page.evaluate(()=>globalThis.__championshipGoalsQa.cardsDue()),[],'a replay owes and keeps nothing');
    facts.help={keys:keys.length,replayed:replay};
  }catch(error){failure=error;try{await shot('failure');}catch{}}
  finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,`results-${VIEW.width}.json`),JSON.stringify({facts,pageErrors,missing:[...new Set(missing)],consoleErrors},null,1));
  if(pageErrors.length&&!failure)failure=new Error('page errors: '+pageErrors.join(' | '));
  if(failure){console.error('MODE_CARDS_FAIL',JSON.stringify({facts,missing:[...new Set(missing)].slice(0,12),consoleErrors:consoleErrors.slice(0,8),pageErrors}));console.error(failure);process.exit(1);}
  console.log('MODE_CARDS_PASS',JSON.stringify(facts));
})();
