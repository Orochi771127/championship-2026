// GOAL_CHAIN_20261211 (plan 「新手引導重整規劃」, batch 2): the goal chain, pressed with a finger.
// 「觸控測試能領一次獎勵，並看到解鎖演出。」
//
// A new game (tutorial declined) on a phone-sized or desktop-sized page:
//   1. the Shop key wears a padlock; a press says which goal opens it and the ranch stays;
//   2. with the first two goals met (seeded in the save, the way the rules tests do), 領取 pays the first
//      goal's Bits, and the second claim plays the unlock card: the Shop's icon flies to its key;
//   3. the Shop then opens, and its gachapon tab is the next thing under a padlock.
// The game is started through the shared opening helper; every press this gate judges is a touch on what
// the screen shows (no app API, no element.click()).
//
// The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) on an ephemeral 127.0.0.1:0
// server -- never 8732 or a player's save. Usage: node tests/championship-goal-chain-browser.cjs
// GOAL_CHAIN_WIDTH / GOAL_CHAIN_HEIGHT pick the page size (default 375x812; also run 1440x900).
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {login,playOpening}=require('./championship-browser-opening.cjs');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('goal-chain');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
const VIEW={width:Number(process.env.GOAL_CHAIN_WIDTH)||375,height:Number(process.env.GOAL_CHAIN_HEIGHT)||812};
const PHONE=VIEW.width<768;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.woff2':'font/woff2','.wasm':'application/wasm'};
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
  // ?friends=0: the public game's rules. The loopback playtest holds nothing shut.
  const url=base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html')+'?friends=0';
  const browser=await chromium.launch({headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  const context=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,isMobile:PHONE,hasTouch:true,locale:'zh-TW'});
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await context.addInitScript(({PREFS})=>{if(!localStorage.getItem(PREFS))localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));},{PREFS});
  const page=await context.newPage();page.setDefaultTimeout(60000);
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,300));});
  const cdp=await context.newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:1}]});
  const sleep=ms=>page.waitForTimeout(ms);
  const tapAt=async(x,y)=>{await touch('touchStart',x,y);await sleep(50);await touch('touchEnd');};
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
    goal:document.querySelector('.int-rh2-goal__go')?.innerText.replace(/\s+/g,' ')??null,text:(document.body.innerText||'').replace(/\s+/g,' ').slice(0,160)}));
  const waitTap=async(selector,timeout=30000)=>{
    for(const end=Date.now()+timeout;Date.now()<end;){const at=await find(selector);if(at){await tapAt(at.x,at.y);return at;}await sleep(200);}
    throw new Error(`nothing to press: ${selector} (${await where()})`);
  };
  const screen=()=>page.evaluate(()=>document.getElementById('cm-root')?.dataset.activeScreen??null);
  const save=()=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)||'null'),KEY);
  const line=()=>page.evaluate(()=>{const r=document.querySelector('.int-rh2-goal');if(!r||r.hidden)return null;const q=s=>{const n=r.querySelector(s);return n&&!n.hidden?n.textContent:null;};
    return {goal:r.dataset.goal,state:r.dataset.state,text:q('.int-rh2-goal__text'),count:q('.int-rh2-goal__count'),reward:q('.int-rh2-goal__reward'),key:q('.int-rh2-goal__cta')};});
  const waitLine=async(test,what)=>{let last=null;
    for(const end=Date.now()+30000;Date.now()<end;){last=await line();if(last&&test(last))return last;await sleep(200);}
    throw new Error(`the goal line never showed ${what}: ${JSON.stringify(last)} (${await where()})`);};
  const toasts=()=>page.evaluate(()=>[...document.querySelectorAll('.cm-arcade-toast')].map(n=>n.textContent));
  const waitToast=async part=>{for(const end=Date.now()+5000;Date.now()<end;){const seen=await toasts();if(seen.some(text=>text.includes(part)))return seen;await sleep(100);}
    throw new Error(`no toast naming "${part}": ${JSON.stringify(await toasts())}`);};
  /** The Shop's key as the ranch shows it now: on the dock, or in the System menu once that is open. */
  const shopKey=async()=>{
    let at=await find('.cm-toolbar [data-entry-id="shop"]');
    if(!at){const fold=await find('.cm-toolbar__quick-toggle[aria-expanded="false"]');if(fold){await tapAt(fold.x,fold.y);await sleep(400);at=await find('.cm-toolbar [data-entry-id="shop"]');}}
    if(!at){await waitTap('.cm-toolbar__cell[data-menu-id="SYSTEM"]');await sleep(400);at=await find('.cm-toolbar [data-entry-id="shop"]');}
    assert.ok(at,'the Shop key is on the ranch');
    return at;
  };
  const shopLock=()=>page.evaluate(()=>[...document.querySelectorAll('.cm-toolbar [data-entry-id="shop"],.cm-toolbar [data-quick-id="shop"]')].map(n=>n.dataset.firstStepLock??null));
  const waitHome=async()=>{await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'
    &&document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready',null,{timeout:120000});};

  let failure=null;const facts={view:VIEW};
  try{
    // ---- A new game, the tutorial declined, the goal chain kept ----------------------------------
    await page.goto(url,{waitUntil:'networkidle'});
    await login(page);
    await playOpening(page,{goals:'keep'});
    await waitHome();
    // FIRST_EGG_20261222: the tutorial was declined, so the partner is still an egg. The line sends the player to it,
    // three taps with an empty hand hatch it, and only then does the first battle become the goal.
    const egg=await waitLine(l=>l.goal==='HATCH_EGG','the egg');
    assert.deepEqual([egg.text,egg.count,egg.key],['點蛋孵化','0/3','前往']);
    // With only an egg nobody can take the stage: the Journey refuses 1-1 and every open chapter with one line, stays
    // open, and writes nothing.
    const written=async()=>{const p=(await save()).progression;return JSON.stringify([p.journey??null,p.story??null,p.firstSteps]);};
    const press=async(selector,text)=>{const at=page.locator(selector+':visible',text?{hasText:text}:{}).first();await at.waitFor({timeout:30000});await at.click();};
    await press('button','出發');await sleep(900);await press('button','對戰');await press('.cm-vs5-prism__hint');await press('.cm-vs5-hub__option','征途');
    await page.waitForSelector('.cm-journey',{timeout:30000});
    await page.waitForSelector('.cm-mode-cards__next',{timeout:10000});
    for(const end=Date.now()+15000;await page.locator('.cm-mode-cards__next').count();){if(Date.now()>end)throw new Error('the cards did not close');await page.locator('.cm-mode-cards__next').first().click({timeout:3000}).catch(()=>{});await sleep(400);}
    await sleep(700);
    const before=await written(),refusals=[];
    const keys=await page.evaluate(()=>[...document.querySelectorAll('.cm-journey [data-journey-action="read-next"],.cm-journey [data-journey-action="chapter"]:not([data-state="locked"]),.cm-journey [data-journey-action="zone"]')].filter(n=>n.offsetParent&&!n.disabled).length);
    assert.ok(keys>=2,`1-1 and a chapter can be pressed (${keys})`);
    for(let at=0;at<keys;at+=1){
      await page.evaluate(at=>{const list=[...document.querySelectorAll('.cm-journey [data-journey-action="read-next"],.cm-journey [data-journey-action="chapter"]:not([data-state="locked"]),.cm-journey [data-journey-action="zone"]')].filter(n=>n.offsetParent&&!n.disabled);const told=document.querySelector('.cm-journey__notice');told.textContent='';told.dataset.shown='false';list[at].scrollIntoView({block:'center'});list[at].click();},at);
      await sleep(900);
      refusals.push(await page.evaluate(()=>({journey:(document.querySelector('.cm-journey')?.getClientRects().length??0)>0,told:document.querySelector('.cm-journey__notice[data-shown="true"]')?.textContent??null,story:document.querySelectorAll('.cm-vn').length,arena:document.querySelectorAll('.da-root').length})));
    }
    await shot('00-refused');
    assert.deepEqual(refusals,Array(keys).fill({journey:true,told:'蛋快孵了，先回牧場',story:0,arena:0}));
    assert.equal(await written(),before,'nothing is begun, spent or marked');
    facts.refused=keys;
    await waitTap('.cm-journey__back');await waitTap('.cm-vs5-exit');await waitHome();
    await waitLine(l=>l.goal==='HATCH_EGG','the egg again');await sleep(800);
    for(let tap=1;tap<=3;tap+=1){
      const ring=await page.evaluate(()=>{const n=document.querySelector('.int-rh2-egg-cue');if(!n||n.hidden)return null;const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
      assert.ok(ring,`the ring stays on the egg before tap ${tap}`);
      await tapAt(ring.x,ring.y);
      if(tap===1){await waitLine(l=>l.count==='1/3','the first tap');await shot('00-egg');}
      await sleep(700);
    }
    const first=await waitLine(l=>l.goal==='STORY_ONE','the first goal');
    assert.deepEqual([first.state,first.text,first.key],['open','讀完故事第 1 章','前往']);
    assert.deepEqual(await page.evaluate(()=>globalThis.__championshipGoalsQa.locks()),
      ['SHOP','GACHA','LAND','CAGE_LAYOUT','ARENA','TALENTS','SKILL_CARDS','HUNT_MAP_2','WORLD_MAP','CHAMPIONSHIP','SCHEDULE']);

    // ---- 1. A held key: padlock, the goal in a toast, and the ranch stays -------------------------
    let key=await shopKey();
    assert.ok((await shopLock()).includes('STORY_ONE'),'the Shop key wears the padlock of its goal');
    assert.ok(await page.evaluate(()=>Boolean(document.querySelector('.cm-toolbar [data-first-step-lock] > .cm-goal-lock'))),'the padlock is drawn');
    await shot('01-locked');
    await tapAt(key.x,key.y);
    facts.lockedToast=(await waitToast('讀完故事第 1 章')).at(-1);
    await sleep(600);
    assert.equal(await screen(),'RAISING_HOME','a held key opens nothing');

    // ---- Seed: story chapter 1 read and the first battle won --------------------------------------
    const seeded=await save();
    assert.ok(seeded?.progression?.firstSteps,'the declined game was saved with its goal chain');
    const gacha=seeded.progression.cyberGacha??{version:1,claimed:[]};
    seeded.progression.cyberGacha={...gacha,claimed:[...(gacha.claimed??[]),'story:chapter1-first-rift']};
    const journey=seeded.progression.journey??{version:1};
    seeded.progression.journey={...journey,version:1,campaign:{...(journey.campaign??{}),stars:{...(journey.campaign?.stars??{}),'1-1':3}}};
    await page.evaluate(({KEY,text})=>localStorage.setItem(KEY,text),{KEY,text:JSON.stringify(seeded)});
    await page.reload({waitUntil:'networkidle'});
    // A reload in the same tab resumes the game where it was; a cold one stops at the title first.
    await page.waitForFunction(()=>{const seen=id=>{const n=document.getElementById(id);return Boolean(n&&!n.disabled&&n.getClientRects().length);};
      return document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'||seen('cm-continue')||seen('cm-login');},null,{timeout:90000});
    if(await screen()!=='RAISING_HOME'){
      if(!await page.locator('#cm-continue').isVisible())await login(page);
      await page.click('#cm-continue');
    }
    await waitHome();

    // ---- 2. 領取: the first goal (STORY_ONE) pays Bits, plays the unlock card, and opens Shop ----
    const met=await waitLine(l=>l.goal==='STORY_ONE'&&l.state==='met','the first goal met');
    assert.deepEqual([met.key,met.reward,met.count],['領取','Bits +300',null]);
    const claimKey=await find('.int-rh2-goal__go');
    assert.ok(claimKey&&claimKey.h>=44,`the claim key is finger-sized (${claimKey?.h})`);
    assert.ok(claimKey.x+claimKey.w/2<=VIEW.width&&claimKey.x-claimKey.w/2>=0,'the goal line fits the page');
    await shot('02-claim-ready');
    const bitsBefore=(await save()).shop.bits;
    await tapAt(claimKey.x,claimKey.y);
    await page.waitForSelector('.cm-goal-unlock__card',{timeout:5000});
    facts.unlockCard=await page.evaluate(()=>document.querySelector('.cm-goal-unlock__card').innerText.replace(/\s+/g,' '));
    assert.ok(facts.unlockCard.includes('新玩法開放')&&facts.unlockCard.includes('商店'),facts.unlockCard);
    const card=await page.evaluate(()=>{const r=document.querySelector('.cm-goal-unlock__card').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});
    assert.ok(card.left>=0&&card.right<=VIEW.width&&card.top>=0&&card.bottom<=VIEW.height,'the card is whole on the page: '+JSON.stringify(card));
    await sleep(350);await shot('03-unlock-card');
    // The icon leaves the card for the key.
    let flew=false;
    for(const end=Date.now()+4000;Date.now()<end&&!flew;){flew=await page.evaluate(()=>Boolean(document.querySelector('.cm-goal-unlock__token')));if(!flew)await sleep(40);}
    assert.ok(flew,'an icon flew from the card');
    await shot('04-icon-flying');
    await page.waitForFunction(()=>!document.querySelector('.cm-goal-unlock'),null,{timeout:6000});
    assert.ok((await shopLock()).every(lock=>lock===null),'the padlock came off the Shop key');
    // The Shop's card opens right after the icon lands; dismiss it cleanly.
    await waitTap('.cm-briefing__close',8000);
    await page.waitForFunction(()=>!document.querySelector('.cm-briefing'),null,{timeout:5000});
    const second=await waitLine(l=>l.goal==='FIRST_BATTLE','the second goal');
    assert.deepEqual([second.state,second.key,second.reward],['met','領取','Bits +300']);
    let now=await save();
    assert.equal(now.progression.firstSteps.index,1);
    assert.equal(now.shop.bits,bitsBefore+300,'300 Bits, already in the save');
    await sleep(800);

    // ---- 3. The second claim (FIRST_BATTLE) pays Bits, shows Sync Tower briefing, and moves to SYNC_TOWER_ONE ----
    await waitTap('.int-rh2-goal__go');
    await waitTap('.cm-briefing__close',8000);
    await page.waitForFunction(()=>!document.querySelector('.cm-briefing'),null,{timeout:5000});
    const third=await waitLine(l=>l.goal==='SYNC_TOWER_ONE','the third goal');
    assert.deepEqual([third.state,third.key],['open','前往']);
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.cm-goal-unlock').length),0,'the second goal opens nothing');
    now=await save();
    assert.equal(now.progression.firstSteps.index,2);
    assert.equal(now.shop.bits,bitsBefore+600,'300 + 300 Bits');
    await shot('05-next-goal');

    // ---- The Shop opens; its gachapon tab is the next thing held ---------------------------------
    key=await shopKey();
    await tapAt(key.x,key.y);
    await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='SHOP',null,{timeout:30000});
    const tab=await (async()=>{for(const end=Date.now()+15000;Date.now()<end;){const at=await find('.cm-vs2-shop__tab[data-category="PLUGINS"]');if(at)return at;await sleep(200);}return null;})();
    assert.ok(tab,'the gachapon tab is in the Shop');
    assert.equal(await page.evaluate(()=>document.querySelector('.cm-vs2-shop__tab[data-category="PLUGINS"]').dataset.firstStepLock??null),'CATCH_TWO');
    await shot('06-shop');
    await tapAt(tab.x,tab.y);
    facts.gachaToast=(await waitToast('抓到 2 隻拍檔')).at(-1);
    assert.equal(await page.evaluate(()=>document.querySelector('[data-gacha="open"]')),null,'the gachapon stays shut');

    // ---- 4. A game saved in the old goal order; the playbook's keys; a card never follows the player ----
    // Ten of the old eleven goals were claimed: only the title match is left, and only what it opens is held.
    const reopen=async change=>{
      // Leaving the page saves the game, so the old slice is written from the title screen and read by the second load.
      const title=()=>page.waitForFunction(()=>{const seen=id=>{const n=document.getElementById(id);return Boolean(n&&!n.disabled&&n.getClientRects().length);};
        return document.getElementById('cm-root')?.dataset.activeScreen||seen('cm-continue')||seen('cm-login');},null,{timeout:90000});
      await page.reload({waitUntil:'networkidle'});await title();
      const next=await save();change(next.progression.firstSteps);
      await page.evaluate(({KEY,text})=>{localStorage.setItem(KEY,text);sessionStorage.clear();for(const k of Object.keys(localStorage))if(/checkpoint/i.test(k))localStorage.removeItem(k);},{KEY,text:JSON.stringify(next)});
      await page.reload({waitUntil:'networkidle'});
      await title();
      if(!await screen()){if(!await page.locator('#cm-continue').isVisible())await login(page);await page.click('#cm-continue');}
      await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen,null,{timeout:90000});
      if(await screen()!=='RAISING_HOME'){await waitTap('.cm-vs5-exit');}
      await waitHome();await waitLine(l=>l.goal,'a goal after the reload');await sleep(900);
    };
    const oldPlace=steps=>{steps.version=1;steps.index=10;delete steps.early;steps.cards=['GACHA','WORLD_MAP','TITLE_MATCH'];};
    const goFromPlaybook=async id=>{
      await waitTap('.int-rh2-goal__guide');await page.waitForSelector('.cm-playbook',{timeout:5000});await sleep(300);
      await page.locator(`.cm-playbook__card[data-brief-id="${id}"]`).scrollIntoViewIfNeeded();
      await waitTap(`.cm-playbook__card[data-brief-id="${id}"]`);await page.waitForSelector(`.cm-briefing[data-briefing="${id}"]`,{timeout:5000});
      if(id==='GACHA')await shot('07-card');
      await sleep(300);await waitTap('.cm-briefing__go');
    };
    await reopen(oldPlace);
    assert.equal((await line()).goal,'TITLE_ENTRY');
    assert.deepEqual(await page.evaluate(()=>globalThis.__championshipGoalsQa.locks()),['CHAMPIONSHIP','SCHEDULE'],'what was open stays open');
    await goFromPlaybook('GACHA');
    await page.waitForSelector('[data-gacha="open"]',{timeout:30000});
    assert.equal(await screen(),'SHOP');await shot('08-gacha');
    await reopen(oldPlace);await goFromPlaybook('ARENA');
    await page.waitForSelector('.da-root',{timeout:60000});await sleep(1500);await shot('09-arena');
    await reopen(oldPlace);await goFromPlaybook('WORLD_MAP');
    await page.waitForFunction(()=>document.getElementById('cm-root').hidden===true||document.querySelector('.wm-root,.cm-world-map,[data-world-map]'),null,{timeout:60000});await sleep(1500);await shot('10-world-map');
    // The last claim opens the title matches; the player walks off to the Shop at once and is left alone there.
    await reopen(steps=>{oldPlace(steps);steps.counts.title=1;});
    await waitLine(l=>l.goal==='TITLE_ENTRY'&&l.state==='met','the last goal met');
    await waitTap('.int-rh2-goal__go');const shop=await shopKey();await tapAt(shop.x,shop.y);
    await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='SHOP',null,{timeout:30000});
    await sleep(4000);
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.cm-briefing,.cm-goal-unlock,.cm-playbook').length),0,'nothing opens over the next screen');
    assert.deepEqual([(await save()).progression.firstSteps.version,(await save()).progression.firstSteps.index],[2,12]);
    // The last goal opened the schedule: its card goes there.
    await reopen(steps=>{steps.index=12;});await goFromPlaybook('CHAMPIONSHIP');
    await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='SCHEDULE',null,{timeout:30000});await sleep(900);await shot('11-schedule');
  }catch(error){failure=error;try{await shot('failure');}catch{}}
  finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,`results-${VIEW.width}.json`),JSON.stringify({facts,pageErrors,missing:[...new Set(missing)],consoleErrors},null,1));
  if(pageErrors.length&&!failure)failure=new Error('page errors: '+pageErrors.join(' | '));
  if(failure){console.error('GOAL_CHAIN_FAIL',JSON.stringify({facts,missing:[...new Set(missing)].slice(0,12),consoleErrors:consoleErrors.slice(0,8),pageErrors}));console.error(failure);process.exit(1);}
  console.log('GOAL_CHAIN_PASS',JSON.stringify(facts));
})();
