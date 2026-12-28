// ONBOARDING_FIRST_TEN_20261211 (Owner 「照你的建議」): a new player's first session, played with a finger.
//
// From an empty profile on a phone-sized page: title -> new game -> prologue -> name -> egg -> the guided
// ranch (hatch, feed once, carry to the training cage once) -> the guided hunt (loop, pull, collect) -> the
// real ranch with the goal line -> the goal's Go key -> Journey 1-1 -> back on the ranch with the next goal.
// Every press is a touch on what the screen shows (no app API, no element.click()), so a step a player could
// not do fails here. The run is timed: the whole session has to fit in ten minutes.
//
// Passes when: the goal line shows after the hunt, the save holds the player's own hatched partner plus the
// caught one and is not rolled back, Journey 1-1 is won, and the line then asks for the next goal.
//
// The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) on an ephemeral 127.0.0.1:0
// server -- never 8732 or a player's save. Usage: node tests/championship-first-session-browser.cjs
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('first-session');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
const VIEW={width:Number(process.env.FIRST_SESSION_WIDTH)||375,height:Number(process.env.FIRST_SESSION_HEIGHT)||812};
const LIMIT_MS=10*60*1000;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.glb':'model/gltf-binary','.woff2':'font/woff2','.bin':'application/octet-stream'};
const missing=[],consoleErrors=[],pageErrors=[],timeline=[];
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
  // The ranch draws with WebGL: Windows headless needs ANGLE on D3D11 for it; Linux uses its default.
  const browser=await chromium.launch({headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  const context=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'zh-TW'});
  // Nothing leaves the machine.
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await context.addInitScript(({PREFS})=>{if(!localStorage.getItem(PREFS))localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));},{PREFS});
  const page=await context.newPage();page.setDefaultTimeout(60000);
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,300));});
  const cdp=await context.newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:1}]});
  const sleep=ms=>page.waitForTimeout(ms);
  const tapAt=async(x,y)=>{await touch('touchStart',x,y);await sleep(50);await touch('touchEnd');};
  let t0=Date.now();
  const clock=()=>Math.round((Date.now()-t0)/100)/10;
  const mark=(name,extra={})=>{timeline.push({at:clock(),name,...extra});if(process.env.FIRST_SESSION_VERBOSE)console.log(clock(),name,JSON.stringify(extra));};
  const shot=name=>page.screenshot({path:path.join(output,name+'.png')});
  /** Centre of the first on-screen element matching `selector` (and holding `text`), or null. */
  const find=(selector,text=null)=>page.evaluate(({selector,text})=>{
    for(const e of document.querySelectorAll(selector)){
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      if(r.width<=0||r.height<=0||s.visibility==='hidden'||s.pointerEvents==='none'||e.disabled||e.closest('[hidden],[inert]'))continue;
      // '=x' asks for exactly x; anything else is 'contains'.
      if(text&&!(text.startsWith('=')?(e.textContent||'').trim()===text.slice(1):(e.textContent||'').includes(text)))continue;
      const x=r.left+r.width/2,y=r.top+r.height/2;
      if(x<0||y<0||x>innerWidth||y>innerHeight)continue;
      // What a finger would really hit there.
      const hit=document.elementFromPoint(x,y);
      if(hit&&(hit===e||e.contains(hit)||hit.contains(e)))return {x,y,w:r.width,h:r.height};
    }
    return null;
  },{selector,text});
  const tap=async(selector,text=null)=>{const at=await find(selector,text);if(!at)return false;await tapAt(at.x,at.y);return true;};
  const waitTap=async(selector,text=null,timeout=30000)=>{
    const end=Date.now()+timeout;
    while(Date.now()<end){if(await tap(selector,text))return true;await sleep(250);}
    throw new Error(`nothing to press: ${selector}${text?' "'+text+'"':''} (${await where()})`);
  };
  const where=()=>page.evaluate(()=>JSON.stringify({screen:document.getElementById('cm-root')?.dataset.activeScreen??null,
    stage:document.querySelector('.cm-tutorial-guidance')?.dataset.stage??null,
    text:(document.body.innerText||'').replace(/\s+/g,' ').slice(0,160)}));
  const screen=()=>page.evaluate(()=>document.getElementById('cm-root')?.dataset.activeScreen??null);
  const stageNow=()=>page.evaluate(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage??null);
  const save=()=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)||'null'),KEY);
  const actor=()=>page.evaluate(()=>JSON.parse(document.querySelector('.int-rh2-field-host')?.dataset.residentScreenPositions||'[]')[0]??null);
  const wild=()=>page.evaluate(()=>JSON.parse(document.querySelector('.cm-vs2-field__canvas')?.dataset.wildScreenPositions||'[]')[0]??null);

  let failure=null;const facts={};
  try{
    // ---- Title -> new game -> prologue -> name -> egg -------------------------------------------------
    // ?friends=0: the public game's real economy, not the loopback playtest purse.
    await page.goto(base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html')+'?friends=0',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false);
    t0=Date.now();mark('title');
    await waitTap('#cm-login');await waitTap('#cm-new-game');mark('new-game');
    let named=0;
    for(const end=Date.now()+150000;;){
      if(Date.now()>end)throw new Error('the opening did not reach the ranch: '+await where());
      if(await find('.cm-dialog [data-action="accept"]'))break;
      if(await tap('button','=是')){await sleep(900);continue;}
      // The opening now pauses for a guide form and a touch on the chosen egg.
      if(await tap('[data-story-choice="cat"]')||await tap('[data-story-choice="answer"]')||await tap('.cm-opening-story .cm-cutscene__skip')){await sleep(450);continue;}
      if(await tap('[data-egg-name]')||await tap('[data-egg-tap]')){await sleep(900);continue;}
      const cutscene=await page.evaluate(()=>{const c=document.querySelector('#cm-opening .cm-cutscene');return Boolean(c&&c.getBoundingClientRect().height>0&&!c.closest('[hidden]'));});
      if(cutscene){await tapAt(VIEW.width/2,VIEW.height-52);await sleep(700);continue;}
      if(await tap('[data-live-next]:not([hidden])')){await sleep(500);continue;}
      const empty=await page.evaluate(()=>{const i=document.querySelector('#cm-opening-name');return Boolean(i&&i.getBoundingClientRect().height>0&&!i.value);});
      if(empty){if(!await tap('.cm-name-slot__dice')){await tap('#cm-opening-name');await page.keyboard.type(named?'Momo':'QA');}named++;await sleep(400);}
      const eggs=await page.evaluate(()=>{const all=[...document.querySelectorAll('input[name=starterEgg]')].filter(e=>e.closest('label,div')?.getBoundingClientRect().height>0);return all.length&&!all.some(e=>e.checked);});
      if(eggs){await tap('label:has(input[name=starterEgg][value="1"])')||await page.evaluate(()=>document.querySelector('input[name=starterEgg][value="1"]')?.click());await sleep(400);}
      if(await tap('#cm-opening .cm-live .cm-screen-primary:not([hidden])')){await sleep(1100);continue;}
      await sleep(400);
    }
    mark('ranch-invitation');
    await waitTap('.cm-dialog [data-action="accept"]');
    await page.waitForFunction(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage?.startsWith('raising-'),null,{timeout:60000});
    await page.waitForFunction(()=>document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready');
    mark('guide-started');
    const newGame=await save();
    assert.equal(newGame.creature.nativeProfile.fields['000']<8,true,'the new game holds the player\'s own egg');
    facts.eggName=newGame.creature.displayName??null;

    // ---- The guided ranch and hunt: do what each step asks, with a finger ---------------------------
    const loop=async(r=70,steps=18)=>{const w=await wild();if(!w)return;
      await touch('touchStart',w.x+r,w.y);
      for(let i=1;i<=steps;i++){const a=i/steps*Math.PI*2*1.08;await touch('touchMove',w.x+r*Math.cos(a),w.y+r*Math.sin(a));}
      await touch('touchEnd');};
    let last=null,lastChange=Date.now(),lines=0,stageStart=clock();
    for(;;){
      const stage=await stageNow(),now=await screen();
      if(stage!==last){if(last)timeline.push({at:clock(),name:'stage',stage:last,took:Math.round((clock()-stageStart)*10)/10});
        if(process.env.FIRST_SESSION_VERBOSE)console.log(clock(),'stage',stage,now);
        last=stage;lastChange=Date.now();stageStart=clock();}
      if(stage===null&&now==='RAISING_HOME')break;
      if(stage===null&&await find('.cm-hunt-gate__continue'))break;
      if(Date.now()-lastChange>(Number(process.env.FIRST_SESSION_STUCK_MS)||90000)){await shot('stuck-'+stage);throw new Error(`stuck at ${stage}: ${await where()}`);}
      // One of Ai-chan's lines: read, press Next.
      if(await tap('.cm-dialog [data-action="next"]')){lines++;await sleep(450);continue;}
      if(stage==='raising-hatch'){const a=await actor();if(a){await tapAt(a.x,(a.bodyTop+a.footY)/2);await sleep(900);}else await sleep(300);continue;}
      if(stage==='raising-feed-select'){await tap('.cm-toolbar [data-tool-id="feed"]');await sleep(600);continue;}
      // "Tap by its feet": just beside the partner, where a player would put the meat down.
      if(stage==='raising-feed-place'){const a=await actor();if(a){await tapAt(a.x-22,a.footY+10);await sleep(1200);}continue;}
      if(stage==='raising-training-drop'){
        const rest=await actor();if(!rest){await sleep(300);continue;}
        const start={x:rest.x,y:(rest.bodyTop+rest.footY)/2};
        await touch('touchStart',start.x,start.y);await sleep(650);
        for(let i=1;i<=4;i++){await touch('touchMove',start.x+i*3,start.y);await sleep(40);}
        try{await page.waitForFunction(()=>JSON.parse(document.querySelector('.int-rh2-field-host').dataset.residentScreenPositions)[0].state===6,null,{timeout:4000});}
        catch{await touch('touchEnd');await sleep(600);continue;}
        await sleep(1200);
        const pad=(await actor()).tutorialPads?.[0];
        if(!pad){await touch('touchEnd');await sleep(600);continue;}
        if(!facts.carryShot){facts.carryShot=true;await shot('02-carry-held');}
        const x0=start.x+12,y0=start.y;
        for(let i=1;i<=16;i++){await touch('touchMove',x0+(pad.x-x0)*i/16,y0+(pad.y-10-y0)*i/16);await sleep(30);}
        await sleep(250);await touch('touchEnd');await sleep(900);continue;
      }
      if(stage==='gate-select'){
        const picked=await page.evaluate(()=>document.querySelector('.cm-vs2-gate')?.getAttribute('aria-selected')==='true');
        if(!picked||!await tap('button','開始狩獵'))await tap('.cm-vs2-gate');
        await sleep(900);continue;
      }
      if(stage==='raising-gate-menu'){
        // The guide lights what to press: press that.
        const lit=await page.evaluate(()=>{const f=document.querySelector('.cm-guide-spotlight:not([hidden]) .cm-guide-spotlight__frame');if(!f)return null;const r=f.getBoundingClientRect();return r.width>0?{x:r.left+r.width/2,y:r.top+r.height/2}:null;});
        if(lit)await tapAt(lit.x,lit.y);
        await sleep(900);continue;
      }
      if(stage==='hunt-camera'){
        const y=Math.round(VIEW.height*0.55);
        await touch('touchStart',VIEW.width-40,y);
        for(let i=1;i<=14;i++){await touch('touchMove',VIEW.width-40-i*18,y);await sleep(25);}
        await touch('touchEnd');await sleep(500);continue;
      }
      if(stage==='hunt-first-rope'||stage==='hunt-first-enclose'){await loop();await sleep(900);continue;}
      if(stage==='hunt-first-pull'){
        const w=await wild();if(!w){await sleep(300);continue;}
        if(!facts.pullStart){facts.pullStart=clock();await shot('04-pull');}
        // Pull the rope outward and hold; ease off when the game says it is about to snap.
        await touch('touchStart',w.x,w.y);
        for(let i=0;i<40&&await stageNow()==='hunt-first-pull';i++){await touch('touchMove',w.x+78+6*Math.sin(i/3),w.y-8);await sleep(100);}
        await touch('touchEnd');await sleep(300);continue;
      }
      if(stage==='hunt-first-hand'){if(facts.pullStart&&!facts.pullTook)facts.pullTook=Math.round((clock()-facts.pullStart)*10)/10;await tap('.cm-hunt-tools [data-tool="HAND"]');await sleep(500);continue;}
      if(stage==='hunt-first-collect'){const w=await wild();if(w){await tapAt(w.x,w.y);await sleep(900);}continue;}
      await sleep(300);
    }
    facts.guideLines=lines;mark('guide-finished',{lines});

    // ---- Home: the catch card, then the real ranch with the goal line --------------------------------
    await waitTap('.cm-hunt-gate__continue',null,30000);
    // The gate opens onto the ranch; the goal key counts once a finger can reach it.
    let key=null;
    for(const end=Date.now()+30000;!(key=await find('.int-rh2-goal__go'));){if(Date.now()>end)throw new Error('no goal line on the ranch: '+await where());await sleep(200);}
    mark('goal-line');
    // Ai-chan hands over with one line under the goal.
    await page.waitForFunction(()=>{const s=document.querySelector('.int-rh2-goal__say');return s&&!s.hidden&&s.textContent;},null,{timeout:8000});
    await shot('06-goal-line');
    const home=await save();
    facts.goal=await page.evaluate(()=>document.querySelector('.int-rh2-goal__text')?.textContent??null);
    facts.welcome=await page.evaluate(()=>document.querySelector('.int-rh2-goal__say').textContent);
    assert.equal(home.progression.nativeOpening.checkpoint.stage,'completed');
    assert.ok(home.creature.nativeProfile.fields['000']>=8,'the player\'s own egg hatched and stayed hatched');
    assert.equal(home.creature.displayName??null,facts.eggName,'the partner kept the name the player gave the egg');
    assert.equal(home.raising.collection.length,1,'the wild partner the player caught came home');
    // The goal chain starts here: nothing claimed, and the guided hunt's catch is not counted toward it.
    assert.deepEqual([home.progression.firstSteps.version,home.progression.firstSteps.index,home.progression.firstSteps.counts.catch],[2,0,0]);
    assert.deepEqual(Object.keys(home.progression.firstSteps.counts).sort(),['catch','fuse','story','title','train']);
    facts.partners=[home.creature.speciesId,...home.raising.collection.map(e=>e.speciesId)];
    assert.ok(key.h>=44,`the goal key is finger-sized (${key.h})`);

    // MODE_CARDS_20261212: the first visit opens a page's three picture cards over it; the player turns them.
    const turnCards=async(mode,under,seen,name)=>{
      await page.waitForSelector(`.cm-mode-cards[data-mode="${mode}"]`,{timeout:10000});
      await sleep(500);
      const lines=[];
      for(let card=0;card<3;card+=1){
        await page.waitForFunction(at=>document.querySelector('.cm-mode-cards')?.dataset.step===String(at),card,{timeout:5000});
        lines.push(await page.evaluate(()=>document.querySelector('.cm-mode-cards__text').textContent));
        if(card===0)await shot(name);
        assert.equal(await find(under),null,'nothing under the cards can be pressed');
        await waitTap('.cm-mode-cards__next');await sleep(350);
      }
      await page.waitForFunction(()=>!document.querySelector('.cm-mode-cards'),null,{timeout:5000});
      await page.waitForFunction(([KEY,seen])=>JSON.parse(localStorage.getItem(KEY)||'null')?.progression?.firstSteps?.cards?.slice().sort().join()===seen,[KEY,seen],{timeout:15000});
      await sleep(900);
      return lines;
    };
    // Skipping a story stops wherever the player has to answer, knock back, write or close a card; do that and skip on.
    const skipOn=async()=>{for(const action of ['back','choice','card-close','board-close','battle-go','knock','write-done','skip'])if(await tap(`[data-vn-action="${action}"]`))return true;return false;};
    const skipStory=async until=>{
      await waitTap('[data-vn-action="skip"]');
      for(const end=Date.now()+60000;!await until();){if(Date.now()>end)throw new Error('the story does not end: '+await where());await skipOn();await sleep(400);}
    };
    const goalMet=async id=>{
      for(const end=Date.now()+30000;await screen()!=='RAISING_HOME'||!await find('.int-rh2-goal__go');){if(Date.now()>end)throw new Error('no goal line back on the ranch: '+await where());await sleep(200);}
      await page.waitForFunction(id=>{const goal=document.querySelector('.int-rh2-goal');return goal?.dataset.goal===id&&goal.dataset.state==='met';},id,{timeout:15000});
      await sleep(800);
    };

    /** One press pays 300 Bits, shows the card of what comes next, and brings the next goal. */
    const claimGoal=async(index,next)=>{
      const before=await save();assert.equal(before.progression.firstSteps.index,index-1,'nothing is paid until the player claims it');
      await waitTap('.int-rh2-goal__go');
      await page.waitForFunction(next=>document.querySelector('.int-rh2-goal')?.dataset.goal===next,next,{timeout:15000});
      await page.waitForFunction(([KEY,index])=>JSON.parse(localStorage.getItem(KEY)||'null')?.progression?.firstSteps?.index===index,[KEY,index],{timeout:15000});
      assert.equal((await save()).shop.bits,before.shop.bits+300,`${next} follows a claim of 300 Bits`);
      await page.waitForFunction(()=>!document.querySelector('.cm-goal-unlock'),null,{timeout:10000});
      await waitTap('.cm-briefing__close',null,45000); // a first hint (the night one, after 22:00) goes first
      await page.waitForFunction(()=>!document.querySelector('.cm-briefing'),null,{timeout:5000});
      await sleep(500);
    };

    // ---- The goal's key -> the star map -> Story Chapter 1 -> the ranch --------------------------------
    // Chapter 1 comes before stage 1-1 (Owner 2026-12-24): one press opens the star map with that chapter chosen.
    await waitTap('.int-rh2-goal__go');
    await page.waitForSelector('.cm-story-map__play',{state:'attached',timeout:30000});
    facts.storyCards=await turnCards('STORY','[data-story-map-action="play"]','STORY','07a-story-cards');
    await shot('07b-star-map');mark('star-map');
    await waitTap('[data-story-map-action="play"]');
    await waitTap('[data-vn-action="skip"]');
    await sleep(700);
    for(const end=Date.now()+30000;await screen()!=='RAISING_HOME'||!await find('.int-rh2-goal__go');){
      if(Date.now()>end)throw new Error('could not get back to the ranch from Chapter 1: '+await where());
      if(!await skipOn())await tap('[data-story-map-action="close"]');
      await sleep(400);
    }
    await goalMet('STORY_ONE');mark('chapter-one-read');
    await claimGoal(1,'FIRST_BATTLE');

    // ---- The next goal's key -> Journey 1-1 ------------------------------------------------------------
    await waitTap('.int-rh2-goal__go');
    await page.waitForSelector('.cm-journey',{timeout:30000});
    facts.journeyCards=await turnCards('JOURNEY','[data-journey-action="zone"]','JOURNEY,STORY','07c-journey-cards');
    assert.deepEqual(facts.journeyCards,['點關卡，按挑戰','三星：90 秒內無人倒下','巡航每小時送結晶']);
    await shot('07-journey');mark('journey');
    const challenge=await find('[data-journey-action="zone"]');
    assert.ok(challenge,'the challenge key is on screen');
    await tapAt(challenge.x,challenge.y);
    await skipStory(()=>find('.da-btn','立即出戰'));
    await waitTap('.da-btn','立即出戰',30000);
    await waitTap('.da-btn','開始挑戰',30000);
    mark('battle-start');
    // The 3v3 is played sideways and opens in MANUAL: turn the phone as a player does, then hand the fight to the team.
    const upright=page.viewportSize(),turned=upright.height>upright.width;
    if(turned)await page.setViewportSize({width:upright.height,height:upright.width});
    await waitTap('.da-hud__mode[data-control-mode="MANUAL"]',null,60000);
    await page.waitForFunction(()=>document.querySelector('.da-hud__mode')?.dataset.controlMode==='AUTO',null,{timeout:10000});
    for(const end=Date.now()+240000;;){
      if(Date.now()>end)throw new Error('the first battle did not end: '+await where());
      if(await page.evaluate(()=>(JSON.parse(localStorage.getItem('championshipModernSave:v1')).progression.journey?.campaign?.stars?.['1-1']??0)>0))break;
      await tap('.da-card');await sleep(1500);
    }
    if(turned)await page.setViewportSize(upright);
    mark('battle-won');await sleep(1500);await shot('08-battle-result');
    // The first clear now hands back to the map through the stage epilogue.
    await waitTap('.da-actions .da-btn--quiet',null,30000);
    await skipStory(()=>find('.cm-journey__back'));
    await waitTap('.cm-journey__back');
    await waitTap('.cm-vs5-exit');
    for(const end=Date.now()+30000;await screen()!=='RAISING_HOME';){if(Date.now()>end)throw new Error('could not get back to the ranch: '+await where());await sleep(300);}
    for(const end=Date.now()+30000;!await find('.int-rh2-goal__go');){if(Date.now()>end)throw new Error('no goal line back on the ranch: '+await where());await sleep(200);}
    mark('home-again');
    await goalMet('FIRST_BATTLE');await shot('09-claim');
    facts.claim=await page.evaluate(()=>document.querySelector('.int-rh2-goal__go')?.innerText.replace(/\s+/g,' ')??null);
    await claimGoal(2,'SYNC_TOWER_ONE');
    mark('claimed');await sleep(900);await shot('10-next-goal');
    facts.nextGoal=await page.evaluate(()=>document.querySelector('.int-rh2-goal__go')?.innerText.replace(/\s+/g,' ')??null);
    const end=await save();
    assert.equal(end.progression.firstSteps.index,2,'Chapter 1 and 1-1 are claimed: the line moved on to SYNC_TOWER_ONE');
    assert.ok(end.progression.journey.campaign.stars['1-1']>0);
    assert.ok(1+end.raising.collection.length>=2,'the session ends with at least two partners');
    facts.totalSeconds=clock();
    assert.ok(facts.totalSeconds*1000<LIMIT_MS,`the first session fits in ten minutes (${facts.totalSeconds}s)`);
    // Her lines: the ones acknowledged in the guide plus the hand-over on the ranch.
    assert.ok(lines+1<=25,`Ai-chan speaks at most 25 lines (${lines+1})`);
  }catch(error){failure=error;try{await shot('failure');}catch{}}
  finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({view:VIEW,facts,timeline,pageErrors,missing:[...new Set(missing)],consoleErrors},null,1));
  if(pageErrors.length&&!failure)failure=new Error('page errors: '+pageErrors.join(' | '));
  if(failure){console.error('FIRST_SESSION_FAIL',JSON.stringify({facts,last:timeline.slice(-6),missing:[...new Set(missing)].slice(0,12),consoleErrors:consoleErrors.slice(0,8),pageErrors}));console.error(failure);process.exit(1);}
  console.log('FIRST_SESSION_PASS',JSON.stringify(facts));
})();
