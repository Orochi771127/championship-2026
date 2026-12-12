// FIRST_HINTS_20261212 (plan 「新手引導重整規劃」, batch 4): the first-time hints, seen and pressed with a finger.
// 「完成標準：…手機實測至少跑過便便、生病、夜間三種。」
//
// A new game (tutorial declined, the goal chain kept) whose egg the gate hatches by touch, then:
//   1. nothing is said on a clean ranch with a well partner;
//   2. droppings (laid in the save, the way the rules tests do): 清潔 wears the yellow frame, one line points at
//      it, and pressing 清潔 picks the tool and ends the hint;
//   3. an illness: 藥品 is lit; pressing the bubble puts the hint away and picks nothing;
//   4. a talent point with talents open: 管理 is lit, then 馴獸師 inside its menu, and pressing that opens it;
//   5. a bait carried into a real hunt: the lure key on the hunt dock is lit, and pressing it picks the bait;
//   6. nothing is said twice: a reload with all of it still true shows no hint;
//   7. the night: the same save opened where the device clock reads 23:xx says the night line, with no key lit.
// Every hint must sit whole inside the page, its frame on the key it names, and the save must record it.
// Every press this gate judges is a touch on what the screen shows (no app API, no element.click()).
//
// The clock is the device's (REALTIME_V1): the two pages differ only in their time zone, chosen so the local
// hour is 12 and then 23 right now. Nothing fakes the game's clock.
//
// The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) on an ephemeral 127.0.0.1:0
// server -- never 8732 or a player's save. Usage: node tests/championship-first-hints-browser.cjs
// FIRST_HINTS_WIDTH / FIRST_HINTS_HEIGHT pick the page size (default 375x812; also run 1440x900).
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {login,playOpening,openHunt,selectEnterableGate,leaveHuntField,GATE_CONFIRM}=require('./championship-browser-opening.cjs');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('first-hints');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
const VIEW={width:Number(process.env.FIRST_HINTS_WIDTH)||375,height:Number(process.env.FIRST_HINTS_HEIGHT)||812};
const PHONE=VIEW.width<768;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.glb':'model/gltf-binary','.bin':'application/octet-stream','.wasm':'application/wasm','.ktx2':'image/ktx2'};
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
/** The Etc zone whose local hour is `hour` right now (Etc signs are inverted: Etc/GMT-9 is UTC+9). */
function zoneAt(hour){
  const offset=((hour-new Date().getUTCHours()+36)%24)-12;
  return offset>=0?`Etc/GMT-${offset}`:`Etc/GMT+${-offset}`;
}
const LINES={WASTE:'有便便！選清潔，點它掃掉',ILLNESS:'生病了！選藥品，點牠治療',TALENT_POINT:'有天賦點！到馴獸師點亮天賦',HUNT_BAIT:'選肉餌，點地面放下引牠來',
  NIGHT:'22:00–7:00 睡覺，吵醒親密 -5'};

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  // ?friends=0: the public game's rules. The loopback playtest holds nothing shut.
  const url=base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html')+'?friends=0';
  const browser=await chromium.launch({headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  let failure=null;const facts={view:VIEW};
  /** A page whose device clock reads `hour`:xx, holding `storage` (every localStorage entry of an earlier page). */
  async function device(hour,storage=null){
    const context=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,isMobile:PHONE,hasTouch:true,locale:'zh-TW',timezoneId:zoneAt(hour)});
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await context.addInitScript(({KEY,PREFS,storage})=>{
      if(storage&&!localStorage.getItem('__firstHintsSeeded')){for(const [key,value] of Object.entries(storage))localStorage.setItem(key,value);localStorage.setItem('__firstHintsSeeded','1');}
      if(!localStorage.getItem(PREFS))localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));
      // A save the gate edited (reloadWith): put in place as the page starts, after the page it replaces wrote its own.
      const edited=sessionStorage.getItem('__firstHintsSave');
      if(edited){localStorage.setItem(KEY,edited);sessionStorage.removeItem('__firstHintsSave');}
    },{KEY,PREFS,storage});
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
      hint:document.querySelector('.cm-first-hint')?.dataset.hint??null,due:globalThis.__championshipGoalsQa?.hintDue?.()??null,
      text:(document.body.innerText||'').replace(/\s+/g,' ').slice(0,160)}));
    const waitTap=async(selector,timeout=30000)=>{
      for(const end=Date.now()+timeout;Date.now()<end;){const at=await find(selector);if(at){await tapAt(at.x,at.y);return at;}await sleep(200);}
      throw new Error(`nothing to press: ${selector} (${await where()})`);
    };
    const screen=()=>page.evaluate(()=>document.getElementById('cm-root')?.dataset.activeScreen??null);
    const save=()=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)||'null'),KEY);
    const waitSave=async(test,what)=>{let last=null;
      for(const end=Date.now()+30000;Date.now()<end;){last=await save();if(last&&test(last))return last;await sleep(250);}
      throw new Error(`the save never held ${what}: ${JSON.stringify({steps:last?.progression?.firstSteps,species:last?.creature?.nativeProfile?.fields?.['000'],at:last?.updatedAt})} (${await where()})`);};
    const waitHome=async()=>{await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'
      &&document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready',null,{timeout:120000});};
    /** Leaving the page is what writes the game (there is no save key on the ranch): the same event, without leaving. */
    const commit=async()=>{await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await sleep(300);return save();};
    /** Write the game as it stands, put `edit`'s changes in that save, and come back to the ranch on a fresh page. */
    const reloadWith=async edit=>{
      const text=await commit();edit?.(text);
      await page.evaluate(text=>sessionStorage.setItem('__firstHintsSave',text),JSON.stringify(text));
      await page.reload({waitUntil:'networkidle'});
      await resume();
    };
    // A reload in the same tab resumes the game where it was; a cold page stops at the title first.
    const resume=async()=>{
      await page.waitForFunction(()=>{const seen=id=>{const n=document.getElementById(id);return Boolean(n&&!n.disabled&&n.getClientRects().length);};
        return document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'||seen('cm-continue')||seen('cm-login');},null,{timeout:90000});
      if(await screen()!=='RAISING_HOME'){
        if(!await page.locator('#cm-continue').isVisible())await login(page);
        await page.click('#cm-continue');
      }
      await waitHome();
    };
    /** The hint on the page, measured: its line, where the bubble and the frame are, and the key that is lit. */
    const hint=()=>page.evaluate(()=>{
      const bubble=document.querySelector('.cm-first-hint'),ring=document.querySelector('.cm-first-hint__ring');
      if(!bubble)return null;
      const box=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
      const lit=document.querySelector('[data-first-hint="true"]');
      // What the bubble must keep off: the ranch's Go key (and its open fan) and the growth row, when they are on the page.
      const kept=[...document.querySelectorAll('.cm-toolbar__quick-toggle, .cm-toolbar__quick, .int-rh2-glance')].filter(n=>n!==lit&&!n.hidden&&n.getClientRects().length>0)
        .map(n=>({name:n.className,...box(n)})).filter(b=>b.width>0&&b.height>0);
      return {kept,title:bubble.title,id:bubble.dataset.hint,text:bubble.querySelector('.cm-first-hint__text')?.textContent??null,hidden:bubble.hidden,side:bubble.dataset.side??null,
        bubble:box(bubble),ring:ring&&!ring.hidden?box(ring):null,
        lit:lit?{tool:lit.dataset.toolId??null,menu:lit.dataset.menuId??null,entry:lit.dataset.entryId??null,huntTool:lit.dataset.tool??null,box:box(lit)}:null,
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    const waitHint=async(id,timeout=20000)=>{let last=null;
      for(const end=Date.now()+timeout;Date.now()<end;){last=await hint();if(last&&last.id===id&&!last.hidden)return last;await sleep(200);}
      throw new Error(`the ${id} hint never showed: ${JSON.stringify(last)} (${await where()})`);};
    /** Stays quiet: no hint appears for `ms` (the poll is one second). */
    const quiet=async(ms,why)=>{for(const end=Date.now()+ms;Date.now()<end;){assert.equal(await hint(),null,why);await sleep(250);}};
    /** What every hint must be: its own line, whole on the page, a full touch target, and (with a key) framed on it. */
    const judge=(seen,id,lit)=>{
      assert.equal(seen.text,LINES[id]);
      const {bubble,ring}=seen;
      assert.ok(bubble.left>=0&&bubble.right<=VIEW.width&&bubble.top>=0&&bubble.bottom<=VIEW.height,`${id}: the bubble is whole on the page ${JSON.stringify(bubble)}`);
      assert.ok(bubble.height>=44,`${id}: the bubble is finger-sized (${bubble.height})`);
      assert.ok(seen.overflow<=0,`${id}: the page does not scroll sideways (${seen.overflow})`);
      assert.equal(seen.title,'點一下關閉提示',`${id}: the bubble says a press closes it`);
      for(const other of seen.kept)assert.ok(bubble.right<=other.left||bubble.left>=other.right||bubble.bottom<=other.top||bubble.top>=other.bottom,
        `${id}: the bubble keeps off ${other.name} ${JSON.stringify({bubble,other})}`);
      if(!lit){assert.equal(ring,null,`${id} lights nothing`);assert.equal(seen.lit,null);return;}
      assert.ok(seen.lit,`${id}: a key is lit`);
      for(const [name,value] of Object.entries(lit))assert.equal(seen.lit[name],value,`${id}: the lit key's ${name}`);
      const key=seen.lit.box;
      assert.ok(ring,`${id}: the frame is drawn`);
      assert.ok(Math.abs(ring.left-(key.left-4))<=1&&Math.abs(ring.top-(key.top-4))<=1&&Math.abs(ring.width-(key.width+8))<=1&&Math.abs(ring.height-(key.height+8))<=1,
        `${id}: the frame sits on its key ${JSON.stringify({ring,key})}`);
      // The bubble points at the key from above or below without lying on it.
      assert.ok(seen.side==='below'?bubble.top>=key.bottom:bubble.bottom<=key.top,`${id}: the bubble is beside its key, not over it`);
    };
    return {context,page,sleep,tapAt,shot,find,where,waitTap,screen,save,commit,waitSave,waitHome,reloadWith,resume,hint,waitHint,quiet,judge};
  }

  let day=null,night=null;
  try{
    // ---- A new game by day, the tutorial declined, the egg hatched by touch -----------------------
    day=await device(12);
    const {page,sleep,tapAt,shot,screen,save,commit,waitSave,waitHome,reloadWith,waitHint,quiet,judge}=day;
    await page.goto(url,{waitUntil:'networkidle'});
    await login(page);
    await playOpening(page,{goals:'keep'});
    await waitHome();
    // (A run that crosses the top of the hour reads one o'clock: still day.)
    assert.ok([12,13].includes(await page.evaluate(()=>new Date().getHours())),'the day page reads noon');
    const actor=()=>page.evaluate(()=>JSON.parse(document.querySelector('.int-rh2-field-host')?.dataset.residentScreenPositions||'[]')[0]??null);
    let hatched=null;
    for(const end=Date.now()+60000;Date.now()<end;){
      hatched=await commit();
      if((hatched?.creature?.nativeProfile?.fields?.['000']??0)>=8)break;
      const a=await actor();if(a)await tapAt(a.x,(a.bodyTop+a.footY)/2);
      await sleep(900);
    }
    assert.ok(hatched?.creature?.nativeProfile?.fields?.['000']>=8,'the egg hatched under the finger');
    assert.ok(hatched.progression.firstSteps,'the declined game keeps its goal chain');
    // A fresh page: the hatch has finished playing and no partner is selected.
    await reloadWith(null);

    // ---- 1. Nothing to say yet -------------------------------------------------------------------
    await quiet(3500,'a clean ranch with a well partner is told nothing');
    assert.equal(await page.evaluate(()=>globalThis.__championshipGoalsQa.hintDue()),null);
    const cage=await page.evaluate(()=>globalThis.__championshipGoalsQa.homeCage());
    assert.ok(Number.isInteger(cage),'the partner lives in a cage');

    // ---- 2. Droppings: 清潔 is lit; pressing it picks the tool and ends the hint -------------------
    await reloadWith(s=>{s.raising.nativeHome.waste=[{slot:0,speciesIndex:17,cageDefinitionIndex:cage,localPositionQ12:[60*4096,90*4096,0]}];});
    let seen=await waitHint('WASTE');
    await sleep(400);seen=await waitHint('WASTE');
    judge(seen,'WASTE',{tool:'clean'});
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.cm-toolbar__tool-hint')).visibility),'hidden','the tool caption steps aside for the hint');
    await shot('01-droppings');
    facts.waste={bubble:seen.bubble,side:seen.side};
    await waitSave(s=>s.progression.firstSteps.hints?.includes('WASTE'),'the droppings hint');
    await tapAt(seen.lit.box.left+seen.lit.box.width/2,seen.lit.box.top+seen.lit.box.height/2);
    await page.waitForFunction(()=>!document.querySelector('.cm-first-hint'),null,{timeout:5000});
    assert.equal(await page.evaluate(()=>document.querySelector('.cm-toolbar__cell[data-tool-id="clean"]').getAttribute('aria-pressed')),'true','the press reached 清潔');
    assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-first-hint],.cm-first-hint__ring').length),0,'nothing of the hint is left');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.cm-toolbar__tool-hint')).visibility),'visible','the tool caption is back');

    // ---- 3. Illness: 藥品 is lit; the bubble's own press puts it away -----------------------------
    await reloadWith(s=>{s.creature.nativeProfile.fields['138']=1;});
    seen=await waitHint('ILLNESS');
    await sleep(400);seen=await waitHint('ILLNESS');
    judge(seen,'ILLNESS',{tool:'medicine'});
    await shot('02-illness');
    facts.illness={bubble:seen.bubble,side:seen.side};
    await waitSave(s=>s.progression.firstSteps.hints?.includes('ILLNESS'),'the illness hint');
    await tapAt(seen.bubble.left+seen.bubble.width/2,seen.bubble.top+seen.bubble.height/2);
    await page.waitForFunction(()=>!document.querySelector('.cm-first-hint'),null,{timeout:5000});
    assert.equal(await page.evaluate(()=>document.querySelector('.cm-toolbar__cell[data-tool-id="medicine"]').getAttribute('aria-pressed')),'false','putting the hint away picks nothing');
    assert.equal(await screen(),'RAISING_HOME');

    // ---- 4. A talent point with talents open: 管理, then 馴獸師 in its menu ------------------------
    await reloadWith(s=>{s.progression.firstSteps.index=Math.max(s.progression.firstSteps.index,7);
      s.progression.tamerTalents={version:1,level:5,exp:0,nodes:{},keystones:{},respecs:0};});
    assert.ok(!(await page.evaluate(()=>globalThis.__championshipGoalsQa.locks())).includes('TALENTS'),'talents are open');
    seen=await waitHint('TALENT_POINT');
    await sleep(400);seen=await waitHint('TALENT_POINT');
    judge(seen,'TALENT_POINT',{menu:'MANAGEMENT'});
    await shot('03-talent-menu-key');
    await tapAt(seen.lit.box.left+seen.lit.box.width/2,seen.lit.box.top+seen.lit.box.height/2);
    let inMenu=null;
    for(const end=Date.now()+5000;Date.now()<end;){inMenu=await day.hint();if(inMenu?.lit?.entry==='tamer')break;await sleep(150);}
    assert.equal(inMenu?.lit?.entry,'tamer','with the menu open the frame moves to 馴獸師');
    await sleep(400);inMenu=await day.hint();
    judge(inMenu,'TALENT_POINT',{entry:'tamer'});
    await shot('04-talent-entry');
    await tapAt(inMenu.lit.box.left+inMenu.lit.box.width/2,inMenu.lit.box.top+inMenu.lit.box.height/2);
    await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='TAMER_INFO',null,{timeout:15000});
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.cm-first-hint,.cm-first-hint__ring,[data-first-hint]').length),0,'the hint ended on that press');
    await waitSave(s=>s.progression.firstSteps.hints?.includes('TALENT_POINT'),'the talent hint');

    await day.waitTap('.cm-tamer-back');
    await waitHome();

    // ---- 5. A bait carried into a hunt: the lure key on the hunt dock ------------------------------
    await openHunt(page);
    // The first hunting ground (the one the guided session uses); any ground this player can enter otherwise.
    await page.locator('.cm-vs2-gate3d__toggle').click();
    const grass=page.locator('.cm-vs2-gate[data-gate-id="championship:2026:gate:grass"]');
    if(await grass.count())await grass.click();
    if(!await grass.count()||await page.locator(GATE_CONFIRM).isDisabled())await selectEnterableGate(page);
    await page.locator(GATE_CONFIRM).click();
    await page.waitForSelector('[data-screen="HUNT_LOADOUT"]');
    await day.waitTap('[data-equipment-class="ENTRAP"] [data-item-id="championship:2026:hunt-item:meat-00"]');
    await sleep(300);
    assert.equal(await day.hint(),null,'nothing is said on the loadout screen');
    await page.locator(GATE_CONFIRM).click();
    await page.waitForSelector('[data-screen="HUNT_FIELD"]',{timeout:60000});
    // The hint waits for the hunt to open: while the ground loads its keys cannot be pressed, and nothing is lit.
    assert.equal((await day.hint())?.id??null,null,'no hint over a hunt that is still opening');
    seen=await waitHint('HUNT_BAIT',120000);
    await sleep(400);seen=await waitHint('HUNT_BAIT');
    judge(seen,'HUNT_BAIT',{huntTool:'ENTRAP'});
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.cm-vs2-field__hint')).visibility),'hidden','the field\'s own line steps aside for the hint');
    await shot('05-hunt-bait');
    facts.huntBait={bubble:seen.bubble,side:seen.side};
    await tapAt(seen.lit.box.left+seen.lit.box.width/2,seen.lit.box.top+seen.lit.box.height/2);
    await page.waitForFunction(()=>!document.querySelector('.cm-first-hint'),null,{timeout:5000});
    assert.equal(await page.evaluate(()=>document.querySelector('.cm-hunt-tools button[data-tool="ENTRAP"]').getAttribute('aria-pressed')),'true','the press reached the lure key');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.cm-vs2-field__hint')).visibility),'visible','and the field\'s line takes over');
    await leaveHuntField(page);
    await waitHome();

    // ---- 6. Nothing is said twice ----------------------------------------------------------------
    await reloadWith(null);
    const kept=await save();
    assert.deepEqual(kept.progression.firstSteps.hints,['ILLNESS','WASTE','TALENT_POINT','HUNT_BAIT']);
    assert.equal(kept.creature.nativeProfile.fields['138'],1,'the partner is still sick');
    await quiet(3500,'what was said once is not said again');
    facts.hintsByDay=kept.progression.firstSteps.hints;
    const storage=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
    await day.context.close();day=null;

    // ---- 7. The same save where the clock reads 23:xx: the night line, no key lit ------------------
    night=await device(23,storage);
    await night.page.goto(url,{waitUntil:'networkidle'});
    assert.ok([23,0].includes(await night.page.evaluate(()=>new Date().getHours())),'the night page reads eleven at night');
    await night.resume();
    seen=await night.waitHint('NIGHT');
    await night.sleep(400);seen=await night.waitHint('NIGHT');
    night.judge(seen,'NIGHT',null);
    const bar=await night.page.evaluate(()=>{const r=document.querySelector('.cm-toolbar').getBoundingClientRect();return {top:r.top,bottom:r.bottom};});
    assert.ok(seen.bubble.bottom<=bar.top+1,`the night line sits over the toolbar, not on it ${JSON.stringify({bubble:seen.bubble,bar})}`);
    assert.equal(await night.page.evaluate(()=>getComputedStyle(document.querySelector('.int-rh2-hint')).visibility),'hidden','the passing ranch line steps aside for it');
    await night.shot('06-night');
    facts.night={bubble:seen.bubble};
    await night.waitSave(s=>s.progression.firstSteps.hints?.includes('NIGHT'),'the night hint');
    await night.tapAt(seen.bubble.left+seen.bubble.width/2,seen.bubble.top+seen.bubble.height/2);
    await night.page.waitForFunction(()=>!document.querySelector('.cm-first-hint'),null,{timeout:5000});
    await night.quiet(2500,'and the night is said once');
    facts.hints=(await night.save()).progression.firstSteps.hints;
    assert.deepEqual(facts.hints,['ILLNESS','WASTE','NIGHT','TALENT_POINT','HUNT_BAIT']);
  }catch(error){failure=error;try{await (night??day)?.shot('failure');}catch{}}
  finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,`results-${VIEW.width}.json`),JSON.stringify({facts,pageErrors,missing:[...new Set(missing)],consoleErrors},null,1));
  if(pageErrors.length&&!failure)failure=new Error('page errors: '+pageErrors.join(' | '));
  if(failure){console.error('FIRST_HINTS_FAIL',JSON.stringify({facts,missing:[...new Set(missing)].slice(0,12),consoleErrors:consoleErrors.slice(0,8),pageErrors}));console.error(failure);process.exit(1);}
  console.log('FIRST_HINTS_PASS',JSON.stringify(facts));
})();
