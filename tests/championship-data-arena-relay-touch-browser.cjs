// Real multi-touch controls and viewport geometry, through the normal menu.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin=process.env.CHAMPIONSHIP_QA_ORIGIN||'http://127.0.0.1:8786';
const output=path.resolve(process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT||'.tmp/relay-touch-browser');
fs.mkdirSync(output,{recursive:true});
const report={origin,checks:[],errors:[],layouts:[],physicalDeviceAccepted:false};
const check=(name,value)=>{report.checks.push({name,pass:!!value});assert.ok(value,name);};
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:process.env.CHAMPIONSHIP_QA_SOFTWARE_GL==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.stack));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 const save=fs.readFileSync(path.join(__dirname,'../qa/championship-full-qa-save.json'),'utf8');
 await context.addInitScript(({origin,save})=>{if(location.origin===origin&&!localStorage.getItem('relayQaSeeded')){localStorage.setItem('championshipModernSave:v1',save);localStorage.setItem('relayQaSeeded','1');}},{origin,save});
 try {
  await page.goto(origin+'/championship.html?arenaQa=1&arenaSeed=19');
  await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false,null,{timeout:60000});
  await page.locator('#cm-opening-film video').evaluateAll(vs=>vs.forEach(v=>v.playbackRate=8));
  await page.click('#cm-login');await page.click('#cm-continue');
  await page.waitForSelector('#cm-root[data-active-screen="RAISING_HOME"]');
  await page.click('button[data-menu-id="SYSTEM"]');await page.click('[data-entry-id="battle"]');
  const before=await page.evaluate(()=>localStorage.getItem('championshipModernSave:v1'));
  await page.click('#cm-data-arena');
  // The mode picker is hidden when 3v3 is the only mode on offer; the brief shows only on a first visit.
  await page.waitForSelector('.da-panel--select');
  if(await page.locator('.da-mode[data-mode="RELAY"]').isVisible())await page.click('.da-mode[data-mode="RELAY"]');
  await page.click('.da-panel--select .da-btn--primary');
  await page.waitForFunction(()=>document.querySelector('.da-panel--brief')||window.__dataArenaQA?.state()==='ROTATE');
  if(await page.locator('.da-panel--brief .da-btn--primary').isVisible())await page.click('.da-panel--brief .da-btn--primary');
  await page.waitForFunction(()=>window.__dataArenaQA?.state()==='ROTATE');
  check('portrait waits for rotation before creating the match',await page.evaluate(()=>__dataArenaQA.snapshot()===null));
  await page.setViewportSize({width:812,height:375});
  await page.waitForFunction(()=>window.__dataArenaQA?.snapshot()?.tournament?.status==='FIGHT',null,{timeout:60000});
  await page.evaluate(()=>{__dataArenaQA.setControlMode('MANUAL');__dataArenaQA.review.puppet(true);});
  for(const viewport of [{width:812,height:375},{width:844,height:390}]){
   await page.setViewportSize(viewport);
   await page.waitForFunction(({width,height})=>{
    const rect=document.querySelector('.cm-data-arena-canvas').getBoundingClientRect();
    return rect.width===width&&rect.height===height;
   },viewport,{timeout:5000});
   const layout=await page.evaluate(()=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
    return {width:innerWidth,height:innerHeight,canvas:rect(document.querySelector('.cm-data-arena-canvas')),
      controls:[...document.querySelectorAll('.da-tbtn,.da-hud__pause')].filter(n=>n.getBoundingClientRect().width>0).map(n=>({id:n.className,...rect(n)})),
      buttons:[...document.querySelectorAll('.da-hud button,.da-touch button')].filter(n=>n.getBoundingClientRect().width>0)
        .map(n=>({face:n.innerText.trim(),label:n.getAttribute('aria-label')||n.title})),
      vitals:__dataArenaQA.diagnostics().scene.overheadVitals,
      duplicate:[...document.querySelectorAll('.da-bar--energy,.da-bar--hp,.da-bar--boss,.da-mini__hp,.da-boss__pip-hp,.da-tbtn__reserve')].some(n=>n.getBoundingClientRect().width>0)};
   });
   const label=`${viewport.width}x${viewport.height}`;report.layouts.push(layout);
   check(label+' canvas fills the viewport',layout.canvas.w===viewport.width&&layout.canvas.h===viewport.height);
   check(label+' touch targets visible and inside viewport',layout.controls.length>=9&&layout.controls.every(c=>c.w>=44&&c.h>=44&&c.x>=0&&c.y>=0&&c.right<=layout.width&&c.bottom<=layout.height));
   check(label+' controls show symbols with accessible labels',layout.buttons.every(b=>b.label&&!/\p{L}/u.test(b.face)));
   check(label+' fixed-size overhead vitals for both bodies only',!layout.duplicate&&layout.vitals.length===2&&layout.vitals.every(r=>r.width===42&&r.height===9&&r.hp>0&&r.tp>=0));
   await page.screenshot({path:path.join(output,label+'.png')});
  }
  const clock=await page.evaluate(()=>__dataArenaQA.snapshot().time);
  await page.setViewportSize({width:375,height:812});
  await page.waitForFunction(t=>__dataArenaQA.snapshot().time>t+.25,clock);
  await page.setViewportSize({width:812,height:375});
  await page.waitForFunction(()=>document.querySelector('.da-root').clientWidth===812);
  const cdp=await context.newCDPSession(page);
  const basic=await page.locator('.da-tbtn--basic').boundingBox();
  const attack={x:basic.x+basic.width/2,y:basic.y+basic.height/2,id:2};
  const playerBefore=await page.evaluate(()=>__dataArenaQA.snapshot().player);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:70,y:293,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:100,y:263,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:100,y:263,id:1},attack]});
  await page.waitForTimeout(1400);
  const during=await page.evaluate(()=>({player:__dataArenaQA.snapshot().player,events:__dataArenaQA.events()}));
  check('left move and right held attack operate together',Math.hypot(during.player.x-playerBefore.x,during.player.y-playerBefore.y)>15&&during.events.some(e=>e.type==='CAST_RELEASE'&&e.team==='player'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(800);
  const settled=await page.evaluate(()=>__dataArenaQA.events().filter(e=>e.type==='CAST_RELEASE'&&e.team==='player').length);
  await page.waitForTimeout(900);
  check('release stops repeat attack',settled===await page.evaluate(()=>__dataArenaQA.events().filter(e=>e.type==='CAST_RELEASE'&&e.team==='player').length));
  await page.locator('.da-tbtn--s1').tap();await page.waitForTimeout(400);
  check('skill tap shows numeric cooldown',/^\d+$/.test(await page.locator('.da-tbtn--s1 .da-tbtn__meta').textContent()));
  await page.waitForTimeout(900);
  await page.locator('.da-tbtn--switch').tap();await page.waitForTimeout(350);
  check('separate switch button changes member',await page.evaluate(()=>__dataArenaQA.snapshot().relay.active===1));
  // The swap film stops the match clock and a dash tapped during it is not an input: wait for the clock to run again.
  const swapClock=await page.evaluate(()=>__dataArenaQA.snapshot().time);
  await page.waitForFunction(t=>__dataArenaQA.snapshot().time>t+.1,swapClock,{timeout:8000});
  await page.locator('.da-tbtn--dash').tap();
  check('dash button consumes a charge',await page.waitForFunction(()=>{const p=__dataArenaQA.snapshot().player;return p.dashCharges<p.dashMax;},null,{timeout:2000}).then(()=>true,()=>false));
  // A cancelled held contact must not stick. Pause also clears every input.
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[attack]});
  await page.waitForTimeout(100);await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  check('cancel releases button feedback',!await page.locator('.da-tbtn--basic').evaluate(n=>n.classList.contains('is-pressed')));
  await page.locator('.da-hud__pause').tap();await page.locator('.da-panel--pause .da-btn--quiet').tap();
  await page.waitForSelector('#cm-root[data-active-screen="BATTLE_SELECT"]');
  check('exit disposes and preserves raising save',await page.evaluate(before=>!window.__dataArenaQA&&!document.querySelector('.da-root')&&localStorage.getItem('championshipModernSave:v1')===before,before));
  check('no runtime errors',report.errors.length===0);report.completed=true;
 } catch(error){report.failure=error.stack;report.diagnostics=await page.evaluate(()=>window.__dataArenaQA?.diagnostics());await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});process.exitCode=1;}
 finally {fs.writeFileSync(path.join(output,'validation.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report));}
})();
