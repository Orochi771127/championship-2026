// TUTORIAL_TOUCH_20261211 (Owner 「修 1–3 項並補觸控測試」): the tutorial's touch lessons played with a real
// finger. Every gesture here is a CDP touch event on a phone-sized page -- no app API shortcuts -- so a
// lesson that only passes through the API (the gap the 12-11 new-player audit found) fails here.
//
//   hunt-first-rope       pressing the field picks the lit rope at once (no second tap); a slow loop is
//                         refused with the "too slow" notice; a quick loop ties the wild up
//   raising-camera        a drag pans the ranch at once (the lit hand needs no tap)
//   raising-training-drop picking the partner up brings the drop pad on screen; dropping on it passes
//
// Each lesson starts from a seeded checkpoint through the normal title -> Continue path in a fresh
// profile. The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) served by an
// ephemeral server on 127.0.0.1:0 -- never 8732 or a player's save; the ranch art only loads on loopback.
// Usage: node tests/championship-tutorial-touch-browser.cjs
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('tutorial-touch');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
let base=null;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.wav':'audio/wav','.glb':'model/gltf-binary','.ktx2':'image/ktx2','.woff2':'font/woff2','.wasm':'application/wasm','.bin':'application/octet-stream'};
const missing=[],consoleErrors=[];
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

async function seedAt(stage){
  const {createChampionshipStandaloneApp}=await import('../src/championship/app/championshipStandaloneApp.js');
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const app=createChampionshipStandaloneApp({storage,locks:null,
    catalog:JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json')),
    cages:JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json')).cages,
    rngClock:()=>({hour:1,minute:2,second:3})});
  await app.newGame({trainerName:'QA',eggName:'Egg'});app.save();
  const save=JSON.parse(storage.getItem(KEY));await app.dispose();
  save.progression.nativeOpening={version:2,trainerName:'QA',tutorialStep:null,checkpoint:{version:1,stage,message:0}};
  return save;
}

async function openAt(browser,stage,errors){
  const save=await seedAt(stage);
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'zh-TW'});
  // Nothing leaves the machine.
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await context.addInitScript(({save,KEY,PREFS})=>{
    if(!localStorage.getItem(KEY))localStorage.setItem(KEY,JSON.stringify(save));
    localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));
  },{save,KEY,PREFS});
  const page=await context.newPage();page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(`${stage}: ${e.message}`));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(`${stage}: ${m.text().slice(0,300)}`);});
  await page.goto(base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html'),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false);
  await page.locator('#cm-login').evaluate(b=>b.click());
  await page.waitForFunction(()=>document.querySelector('#cm-continue')?.disabled===false);
  await page.locator('#cm-continue').evaluate(b=>b.click());
  const cdp=await context.newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:1}]});
  const stageNow=()=>page.evaluate(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage??null);
  return {context,page,touch,stageNow};
}

async function waitRanch(page){
  try{await page.waitForFunction(()=>document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready'&&document.querySelector('.int-rh2-field-host')?.dataset.residentScreenPositions);}
  catch(error){const state=await page.evaluate(()=>({screen:document.getElementById('cm-root')?.dataset.activeScreen,load:document.querySelector('.int-rh2-field-host')?.dataset.loadState,text:document.querySelector('.int-rh2-field-host')?.textContent?.replace(/\s+/g,' ').slice(0,200),status:document.querySelector('[data-phase="error"]')?.outerHTML?.slice(0,500)}));
    throw new Error('ranch not ready: '+JSON.stringify(state));}
}
const shot=(page,name)=>page.screenshot({path:path.join(output,name+'.png')});
const results=[];

async function huntRope(browser,errors){
  const {context,page,touch,stageNow}=await openAt(browser,'hunt-first-rope',errors);
  try{
    await page.waitForFunction(()=>JSON.parse(document.querySelector('.cm-vs2-field__canvas')?.dataset.wildScreenPositions||'[]').length===1);
    await page.waitForTimeout(800);
    const field=()=>page.evaluate(()=>{const hint=document.querySelector('.cm-vs2-field__hint');
      return {wild:JSON.parse(document.querySelector('.cm-vs2-field__canvas').dataset.wildScreenPositions)[0],
        notice:hint?.dataset.notice??null,rope:document.querySelector('.cm-hunt-tools [data-tool="ROPE"]')?.getAttribute('aria-pressed')};});
    assert.equal(await stageNow(),'hunt-first-rope');
    assert.notEqual((await field()).rope,'true','the rope starts unpicked');
    const loop=async(steps,gap)=>{
      const {wild}=await field(),r=70;
      await touch('touchStart',wild.x+r,wild.y);
      for(let i=1;i<=steps;i++){const a=i/steps*Math.PI*2*1.08;await touch('touchMove',wild.x+r*Math.cos(a),wild.y+r*Math.sin(a));if(gap)await page.waitForTimeout(gap);}
      await touch('touchEnd');
    };
    // A slow loop: the press alone picked the rope; the loop is refused and says why.
    await loop(36,28);
    await page.waitForTimeout(150);
    const slow=await field();
    assert.equal(slow.rope,'true','pressing the field picked the lit rope');
    assert.equal(await stageNow(),'hunt-first-enclose','the select step moved on without a tool tap');
    assert.equal(slow.notice,'ROPE_STROKE_SLOW','a slow loop says it was too slow');
    await shot(page,'hunt-slow-loop');
    // A quick loop ties the wild up and the lesson moves on.
    await loop(18,0);
    await page.waitForFunction(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage==='hunt-first-pull-intro',null,{timeout:10000});
    assert.equal((await field()).wild.state,'TETHERED');
    await shot(page,'hunt-quick-loop');
    results.push({lesson:'hunt-first-rope',slowNotice:slow.notice,passed:true});
  }finally{await context.close();}
}

async function ranchCamera(browser,errors){
  const {context,page,touch,stageNow}=await openAt(browser,'raising-camera',errors);
  try{
    await waitRanch(page);
    await page.waitForTimeout(1500);
    assert.equal(await stageNow(),'raising-camera');
    const handPressed=await page.evaluate(()=>document.querySelector('.cm-toolbar [data-tool-id="hand"]')?.getAttribute('aria-pressed'));
    // An empty stretch of ground, away from the partner.
    const from=await page.evaluate(()=>{const a=JSON.parse(document.querySelector('.int-rh2-field-host').dataset.residentScreenPositions)[0];
      return {y:Math.min(700,a.y+140)};});
    // The lesson asks for 100 native pixels of travel (the original's rule): a few finger-wide swipes.
    let swipes=0;
    for(;swipes<4&&await stageNow()==='raising-camera';swipes++){
      await touch('touchStart',360,from.y);
      for(let i=1;i<=16;i++){await touch('touchMove',360-i*20,from.y);await page.waitForTimeout(25);}
      await touch('touchEnd');await page.waitForTimeout(500);
    }
    await page.waitForFunction(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage!=='raising-camera',null,{timeout:10000});
    const next=await stageNow();
    await shot(page,'ranch-camera-pan');
    results.push({lesson:'raising-camera',handPressedBefore:handPressed,swipes,next,passed:true});
  }finally{await context.close();}
}

async function ranchCarry(browser,errors){
  const {context,page,touch,stageNow}=await openAt(browser,'raising-training-drop',errors);
  try{
    await waitRanch(page);
    await page.waitForTimeout(2000);
    assert.equal(await stageNow(),'raising-training-drop');
    const actor=()=>page.evaluate(()=>JSON.parse(document.querySelector('.int-rh2-field-host').dataset.residentScreenPositions)[0]);
    const rest=await actor();
    const pad0=rest.tutorialPads?.[0];
    assert.ok(pad0,'the drop pad position is published');
    const start={x:rest.x,y:(rest.bodyTop+rest.footY)/2};
    // Long press picks the partner up.
    await touch('touchStart',start.x,start.y);await page.waitForTimeout(650);
    for(let i=1;i<=4;i++){await touch('touchMove',start.x+i*3,start.y);await page.waitForTimeout(40);}
    await page.waitForFunction(()=>JSON.parse(document.querySelector('.int-rh2-field-host').dataset.residentScreenPositions)[0].state===6,null,{timeout:5000});
    await page.waitForTimeout(1200);
    const held=await actor(),pad=held.tutorialPads[0];
    const spot=await page.evaluate(()=>document.querySelector('.cm-guide-spotlight')?.hidden);
    assert.equal(spot,true,'the dimmed spotlight steps aside while the partner is in hand');
    assert.ok(pad.x>=0&&pad.x<=390&&pad.y>=0&&pad.y<=844,`the pad came on screen: ${JSON.stringify(pad)}`);
    assert.ok(Math.abs(held.x-(start.x+12))<40,'the partner stayed under the finger while the camera moved');
    const vitals=await page.evaluate(()=>{const r=document.querySelector('.int-rh2-companion')?.getBoundingClientRect();return r&&r.height>0?r.bottom:0;});
    assert.ok(pad.y>vitals,`the pad is clear of the vitals card (${pad.y} > ${vitals})`);
    await shot(page,'ranch-carry-held');
    // Drag onto the pad and let go.
    const steps=16,x0=start.x+12,y0=start.y;
    for(let i=1;i<=steps;i++){await touch('touchMove',x0+(pad.x-x0)*i/steps,y0+(pad.y-10-y0)*i/steps);await page.waitForTimeout(30);}
    await page.waitForTimeout(250);
    await touch('touchEnd');
    await page.waitForFunction(()=>document.querySelector('.cm-tutorial-guidance')?.dataset.stage==='raising-training-wait',null,{timeout:10000});
    await shot(page,'ranch-carry-dropped');
    results.push({lesson:'raising-training-drop',padAtRest:pad0,padHeld:pad,passed:true});
  }finally{await context.close();}
}

(async()=>{
  const errors=[];
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base=`http://127.0.0.1:${server.address().port}/`;
  // The ranch draws with WebGL: Windows headless needs ANGLE on D3D11 for it; Linux uses its default.
  const gpu=['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])];
  const browser=await chromium.launch({headless:true,args:gpu});
  let failure=null;
  try{
    for(const lesson of [huntRope,ranchCamera,ranchCarry]){
      try{await lesson(browser,errors);}catch(error){failure??=error;results.push({lesson:lesson.name,passed:false,error:String(error?.message??error).slice(0,400)});}
    }
  }finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({results,errors,missing,consoleErrors},null,1));
  if(errors.length&&!failure)failure=new Error('page errors: '+errors.join(' | '));
  if(failure){console.error('TUTORIAL_TOUCH_FAIL',JSON.stringify({results,missing:[...new Set(missing)].slice(0,20),consoleErrors:consoleErrors.slice(0,10)}));console.error(failure);process.exit(1);}
  console.log('TUTORIAL_TOUCH_PASS',JSON.stringify(results));
})();
