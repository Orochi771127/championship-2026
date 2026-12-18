// Controlled component geometry plus a separate normal-onboarding flow.
// The fixture does NOT prove save/gameplay state. The normal flow never injects state.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {playStory}=require('./championship-browser-opening.cjs'); // the one shared New Game story driver
const {resolveAsset,serveBuild}=require('./alternate-form-browser-support.cjs');
const { PUBLIC_PLAYTEST_BASE } = require('./lib/publicPlaytestUrl.cjs');
const repo=path.resolve(process.env.HUD_SOURCE_ROOT||process.cwd()),out=path.resolve(process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT||'.tmp/browser-qa','currency-layout');
fs.mkdirSync(out,{recursive:true});
const diagnostic=process.env.HUD_DIAGNOSTIC_ONLY==='1',engine=process.env.HUD_BROWSER||'chromium';
const evidence={status:'RUNNING',engine,diagnostic,scope:'Component fixture is geometry only; normal onboarding is separately recorded.',cases:[],normal:[],normalLandscape:[],mountedProjection:[],console:[],errors:[],violations:[]};
const write=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(evidence,null,2)+'\n');
const styles=[...fs.readFileSync(path.join(repo,'championship.html'),'utf8').matchAll(/<link rel="stylesheet" href="([^\"]+)"/g)].map(m=>`<link rel="stylesheet" href="${m[1]}">`).join('');
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${styles}<body><main id="cm-root" data-active-screen="RAISING_HOME"></main><script type="module">
import {createChampionshipStatusBar} from './src/championship/app/championshipStatusBar.js';
import {mountInteractiveTutorialPreview} from './src/championship/app/interactiveTutorialPreview.js';
import {mountPortraitFrame} from './src/championship/app/portraitFrame.js';
import {setLocale,formatNumber} from './src/championship/text/locale.js';
import {uiText} from './src/championship/text/uiText.js';
// The shipped default theme (arcade since 2026-10-26); the retired arena theme pinned a fixed-width wallet.
document.documentElement.dataset.theme='arcade';
let tutorial={finished:true,checkpoint:{stage:'raising',message:0}},listeners=[];
const fixtureApp={getSession:()=>({}),getInteractiveTutorial:()=>tutorial,subscribeRaising:f=>{listeners.push(f);return()=>{}},exitInteractiveTutorial:async()=>{tutorial={...tutorial,finished:true};listeners.forEach(f=>f())}};
window.saveOpens=0;window.matchOpens=0;
const bar=createChampionshipStatusBar({root:document.body,onOpenSave:()=>window.saveOpens++,onOpenMatches:()=>window.matchOpens++});
mountPortraitFrame({responsiveRaising:true});
mountInteractiveTutorialPreview({app:fixtureApp,preview:false});
window.fixtureRender=({locale='zh-Hant',bits=100000,diamonds=10000,phase='RESTORED',tutorialOn=false,matches=0})=>{
 setLocale(locale);document.documentElement.lang=locale;
 tutorial={...tutorial,finished:!tutorialOn};listeners.forEach(f=>f());
 bar.render({screen:'RAISING_HOME',seasonName:'Spring',dayNumber:28,time:'23:59',bits,testDiamonds:diamonds,todayMatches:matches,save:{phase}});bar.relabel();
 return {bitsLabel:uiText('持有 {bits} 位元幣',{bits}),diamondLabel:uiText('CAGE_TEST_DIAMOND_BALANCE',{amount:formatNumber(diamonds)})};
};
window.fixtureRender({});window.fixtureReady=true;
</script>`;
// Parse the embedded module too: checking this .cjs alone treats it as inert text.
const fixtureSyntax=require('node:child_process').spawnSync(process.execPath,['--input-type=module','--check'],{input:fixture.match(/<script type="module">([\s\S]*?)<\/script>/)[1],encoding:'utf8'});
assert.equal(fixtureSyntax.status,0,fixtureSyntax.stderr);
const geometry=()=>{
 const names=['season','day','time','currencies','bits','diamond','matches','save'];
 const rect=e=>{if(!e||e.hidden||getComputedStyle(e).display==='none')return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,scroll:e.scrollWidth,client:e.clientWidth,text:e.innerText,label:e.getAttribute('aria-label')}};
 const parts=Object.fromEntries(names.map(n=>[n,rect(document.querySelector('.cm-status-bar__'+n))]));
 const bar=rect(document.querySelector('.cm-status-bar')),guide=rect(document.querySelector('.cm-tutorial-guidance')),companion=rect(document.querySelector('.int-rh2-companion[data-open="true"]')),hint=rect(document.querySelector('.int-rh2-hint')),field=rect(document.querySelector('.int-rh2-field-host'));
 return {width:innerWidth,height:innerHeight,layout:{bodyAttributes:Object.fromEntries([...document.body.attributes].map(a=>[a.name,a.value])),bodyTransform:getComputedStyle(document.body).transform,rootScreen:document.querySelector('#cm-root')?.dataset.activeScreen},bar,guide,companion,hint,field,parts,overflow:document.documentElement.scrollWidth>innerWidth,font:parseFloat(getComputedStyle(document.querySelector('.cm-status-bar__compact-value')||document.querySelector('.cm-status-bar__bits-value')).fontSize)};
};
const intersects=(a,b)=>a&&b&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1;
(async()=>{
 let browser,server,publicServer,context,normalPage;
 try{
  server=http.createServer((req,res)=>{
   const url=new URL(req.url,'http://local');if(url.pathname==='/hud-fixture.html'){res.setHeader('Content-Type','text/html');return res.end(fixture);}
   const file=path.resolve(repo,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(repo+path.sep)){res.statusCode=403;return res.end();}
   try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const launch=engine==='webkit'?{headless:true}:{channel:'chromium',headless:true,chromiumSandbox:true};
  browser=await (engine==='webkit'?webkit:chromium).launch(launch);evidence.version=browser.version();evidence.launch={...launch,customArgs:[]};
  for(const [width,height] of [[320,740],[390,844],[430,932],[568,320],[844,390],[1280,900]]){
   context=await browser.newContext({viewport:{width,height},hasTouch:width<1000,locale:'zh-TW'});const page=await context.newPage();
   page.on('pageerror',e=>evidence.errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/hud-fixture.html`);await page.waitForFunction(()=>window.fixtureReady);
   const matchAnchors=new Map();
   for(const locale of ['zh-Hant','en','ja','th','vi'])for(const matches of [0,1]){
    let baseline=null;
    for(const [bits,diamonds] of [[0,0],[15900,7000],[100000,10000],[999999,999999],[1000001,1000001],[9999999,9999999],[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]])for(const tutorialOn of [true,false])for(const phase of ['RESTORED','SAVED','DIRTY','SAVING','SAVE_FAILED']){
     const params={locale,bits,diamonds,tutorialOn,phase,matches};const labels=await page.evaluate(p=>window.fixtureRender(p),params);
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const g=await page.evaluate(geometry);evidence.cases.push({params,...g});
     if(!diagnostic){try{
      assert.equal(g.overflow,false,JSON.stringify(params));
      for(const n of ['season','day','time','currencies','bits','diamond','matches','save']){const q=g.parts[n];if(q)assert.ok(q.x>=-1&&q.right<=width+1,`${n} outside viewport ${JSON.stringify(params)}`);}
      for(const [a,b] of [['currencies','time'],['currencies','day'],['currencies','season'],['currencies','save'],['currencies','matches'],['save','matches']])assert.ok(!intersects(g.parts[a],g.parts[b]),`${a}/${b} overlap`);
      if(g.guide){assert.ok(g.guide.y>=g.bar.bottom-1,'Tutorial must clear measured HUD');assert.ok(!intersects(g.guide,g.parts.matches),'Tutorial must clear floating match notice');}
      if(width===430&&locale==='zh-Hant'&&!matches)assert.ok(Math.abs((g.parts.currencies.y+g.parts.currencies.h/2)-(g.parts.season.y+g.parts.season.h/2))<2,'Working 430px normal one-row HUD must stay one row');
      assert.equal(g.parts.bits.label,labels.bitsLabel);assert.equal(g.parts.diamond.label,labels.diamondLabel);
      if(width<=600){assert.ok(g.font>=14);assert.ok(g.parts.diamond.h>=44);if(g.parts.save)assert.ok(g.parts.save.w>=44&&g.parts.save.h>=44);if(phase==='SAVE_FAILED'){assert.ok(g.parts.save?.label,'Save failure remains visible with an accessible explanation');assert.equal(await page.locator('.cm-status-bar__save').getAttribute('data-state'),'SAVE_FAILED');}assert.ok(g.parts.bits.scroll<=g.parts.bits.client+1);assert.ok(g.parts.diamond.scroll<=g.parts.diamond.client+1);
       const matchKey=JSON.stringify({locale,bits,diamonds,tutorialOn,phase}),wallet=[g.bar.h,g.parts.currencies.y,Math.round(g.parts.currencies.right)];if(matches)assert.deepEqual(wallet,matchAnchors.get(matchKey),'Match badge must never move the wallet');else matchAnchors.set(matchKey,wallet);
       if(g.parts.matches){assert.ok(g.parts.matches.h>=44&&g.parts.matches.w>=44);assert.equal(await page.locator('.cm-status-bar__matches-word').evaluate(e=>getComputedStyle(e).clipPath),'none','Match title stays visibly named on small phones');}
       // Arcade wallet: its width follows the figure (9.9M+), but the row never grows or drops and the wallet keeps its
       // right edge whatever the balance, save state or tutorial.
       const key=[g.bar.h,g.parts.currencies.y,Math.round(g.parts.currencies.right)];if(baseline)assert.deepEqual(key,baseline,'Wallet/save/tutorial must not change mobile row geometry');else baseline=key;
      }
     }catch(error){evidence.violations.push({width,height,params,message:error.message});}}
     if(locale==='zh-Hant'&&bits===15900&&!tutorialOn&&phase==='DIRTY')await page.screenshot({path:path.join(out,`${width}-owner-balance-matches-${matches}.png`)});
     if(locale==='zh-Hant'&&!matches&&bits===100000&&(phase==='RESTORED'||phase==='DIRTY'))await page.screenshot({path:path.join(out,`${width}-${tutorialOn?'tutorial':'normal'}-${phase}.png`)});
    }
   }
   // Real component click/keyboard/focus behavior with exact readouts.
   if(!diagnostic){const labels=await page.evaluate(()=>window.fixtureRender({bits:Number.MAX_SAFE_INTEGER,diamonds:Number.MAX_SAFE_INTEGER,phase:'SAVE_FAILED',matches:1}));
    for(const [selector,label] of [['.cm-status-bar__bits',labels.bitsLabel],['.cm-status-bar__diamond',labels.diamondLabel]]){await page.locator(selector).click();await page.locator('dialog[open]').waitFor();assert.equal(await page.locator('#cm-dialog-title').innerText(),label);await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'detached'});}
    await page.locator('.cm-status-bar__save').click();assert.equal(await page.evaluate(()=>window.saveOpens),1);await page.locator('.cm-status-bar__save').focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.saveOpens),2);
    await page.locator('.cm-status-bar__matches').click();assert.equal(await page.evaluate(()=>window.matchOpens),1);
   }
   await context.close();context=null;write();
  }
  // Normal app onboarding, actual tutorial enter/exit and unchanged real save.
  // Existing friends-playtest harness is deliberately untouched (PR34 ownership).
  if(process.env.CHAMPIONSHIP_QA_ARTIFACT){
   const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT),publicBase=PUBLIC_PLAYTEST_BASE;
   evidence.commit=process.env.GITHUB_SHA||null;evidence.build=JSON.parse(fs.readFileSync(path.join(root,'pages-build.json'),'utf8'));
   publicServer=await serveBuild(root);context=await browser.newContext({viewport:{width:430,height:932},hasTouch:true,locale:'zh-TW',serviceWorkers:'block'});
   await context.route('**/*',async route=>{const u=route.request().url();if(u.startsWith('blob:'+new URL(publicBase).origin+'/'))return route.continue();if(u.startsWith(publicServer.origin+'/'))return route.continue();if(u.startsWith(publicBase)){const relative=new URL(u).pathname.slice(new URL(publicBase).pathname.length);if(resolveAsset(root,'/'+relative)){const response=await route.fetch({url:publicServer.origin+'/'+relative,maxRedirects:0});return route.fulfill({response});}
    // TEST ONLY: the controlled HUD projection below imports the status bar module by its source path. The public build ships
    // bundled chunks instead, so a source module the artifact no longer carries comes from this candidate's own src/.
    const source=path.join(repo,relative);if(/^src\/[\w/.-]+\.(js|json)$/.test(relative)&&fs.existsSync(source))return route.fulfill({status:200,contentType:relative.endsWith('.json')?'application/json':'text/javascript',body:fs.readFileSync(source)});}return route.abort();});
   const page=normalPage=await context.newPage();page.setDefaultTimeout(90000);page.on('console',m=>evidence.console.push({type:m.type(),text:m.text()}));page.on('pageerror',e=>evidence.errors.push('normal: '+e.message));
   await page.goto(publicBase+'championship.html',{waitUntil:'domcontentloaded'});
   await page.locator('#cm-login').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false);
   if(await page.locator('#cm-film-skip').isVisible()){await page.locator('#cm-film-skip').click();await page.locator('#cm-opening-film').waitFor({state:'hidden'});await page.waitForTimeout(400);}
   await page.locator('#cm-login').click();await page.locator('#cm-new-game').click();
   const story=page.locator('.cm-opening-story'),deadline=Date.now()+120000;
   await playStory(page);
   await page.locator('.cm-opening__envelope').click();await page.locator('.cm-opening__letter button').click();await page.locator('#cm-opening-name').fill('介面測試');await page.locator('.cm-opening__name button[type="submit"]').click();await page.locator('.cm-opening__choices button').first().click();
   await page.locator('.cm-opening__envelope').click();await page.locator('.cm-opening__letter button').click();await page.locator('.cm-opening__letter button').click();if(await page.locator('[data-egg-confirm]').isVisible())await page.locator('[data-egg-confirm]').click();await page.locator('#cm-opening-name').fill('小夥伴');await page.locator('.cm-opening__name button[type="submit"]').click();
   await page.locator('#cm-root[data-active-screen="RAISING_HOME"]').waitFor();
   await page.locator('#cm-root[data-active-screen="RAISING_HOME"] canvas').first().waitFor({state:'visible',timeout:180000});
   await page.waitForFunction(()=>{const h=document.querySelector('.int-rh2-field-host');const a=JSON.parse(h?.dataset.residentAssets||'[]');return h?.dataset.loadState==='ready'&&a.length>0&&a.every(x=>x.state==='ready');},{},{timeout:180000});
   await page.screenshot({path:path.join(out,'normal-flow-before-tutorial.png'),fullPage:true});
   await page.locator('dialog[open] [data-action="accept"]').click();
   for(let step=0;step<20&&!(await page.locator('.cm-tutorial-guidance').isVisible()&&await page.locator('dialog[open]').count()===0);step++){const next=page.locator('dialog[open] [data-action="next"]');if(await next.isVisible())await next.click();else await page.waitForTimeout(100);}
   await page.locator('.cm-tutorial-guidance').waitFor({state:'visible'});await page.locator('dialog[open]').waitFor({state:'detached'});
   await page.locator('[data-active-screen="RAISING_HOME"]').waitFor();await page.locator('[data-menu-id="MANAGEMENT"]').waitFor();await page.waitForTimeout(1000);
   const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('championshipModernSave:v1')));
   const captureNormal=async stage=>{
    evidence.normal.push({stage,geometry:await page.evaluate(geometry)});await page.screenshot({path:path.join(out,`normal-flow-${stage}.png`),fullPage:true});
    for(const [width,height] of [[568,320],[844,390]]){
     await page.setViewportSize({width,height});await page.waitForTimeout(1000);
     const g=await page.evaluate(geometry);evidence.normalLandscape.push({stage,...g});
     await page.screenshot({path:path.join(out,`normal-flow-${stage}-${width}.png`),fullPage:false});
     for(const name of ['bits','diamond','save']){const q=g.parts[name];if(q&&(q.w<44||q.h<44))evidence.violations.push({scope:'actual-normal-landscape',stage,width,height,control:name,bounds:q,message:'Actual control must retain a 44px touch target'});}
     if(g.overflow)evidence.violations.push({scope:'actual-normal-landscape',stage,width,height,message:'Actual document overflow'});
    }
    await page.setViewportSize({width:430,height:932});await page.waitForTimeout(500);
   };
   // The new game's wallet is whatever the friends playtest grants today (policy file), not a pinned figure:
   // the grant moved from 100,000 / 10,000 to 8,000,000 / 20,000 and this gate stayed red. What it checks is that
   // a new game holds that grant and that entering and leaving the tutorial leaves the wallet untouched.
   // Owner 2026-11-10: the friends mode is off on the public host by default; this page runs there, so the game's own
   // resolver says which policy it plays under (a grant only when the friends mode is on).
   const {resolveFriendsPlaytestPolicy}=await import(require('node:url').pathToFileURL(path.join(repo,'src/championship/app/friendsPlaytestPolicy.js')).href);
   const friends=resolveFriendsPlaytestPolicy({hostname:new URL(publicBase).hostname,search:''});
   const {BITS_WALLET_CAP}=await import(require('node:url').pathToFileURL(path.join(repo,'src/championship/shop/shopCatalog.js')).href);
   const wallet=s=>({bits:s.shop.bits,diamonds:s.flags?.friendsPlaytest?.diamonds??null});
   const before=await save();
   if(friends.enabled)assert.deepEqual(wallet(before),{bits:Math.min(BITS_WALLET_CAP,friends.grantCoins),diamonds:friends.initialTestDiamonds},'A new game holds the friends playtest grant');
   await captureNormal('tutorial-on');
   const exitDeadline=Date.now()+90000;
   while(await page.locator('.cm-tutorial-guidance').isVisible()){
    if(Date.now()>exitDeadline)throw Error('Normal tutorial exit did not finish');
    const dialogExit=page.locator('dialog[open] [data-action="exit"]'),bannerExit=page.locator('.cm-tutorial-guidance [data-tutorial-action="exit"]');
    const target=await dialogExit.isVisible()?dialogExit:bannerExit;
    // A modal dialog's button gets a direct click event: on CI's software GL the dialog never reads as "stable"
    // to Playwright, so pointer clicks timed out until the 90 s deadline (seen at 430x932, chromium).
    if(await target.isVisible()&&await target.isEnabled()){try{if(target===dialogExit)await target.dispatchEvent('click',{},{timeout:1500});else await target.click({timeout:1500});}catch(error){if(!/Timeout|detached/.test(error.message))throw error;}}
    await page.waitForTimeout(100);
   }await page.locator('.cm-tutorial-guidance').waitFor({state:'hidden'});
   const after=await save();assert.deepEqual(wallet(after),wallet(before),'The tutorial leaves the wallet untouched');await captureNormal('tutorial-off');
   if(!diagnostic){assert.equal(evidence.normal[0].geometry.bar.h,evidence.normal[1].geometry.bar.h);assert.equal(evidence.normal[0].geometry.parts.currencies.y,evidence.normal[1].geometry.parts.currencies.y);}
   // Explicit controlled HUD projection over the fully loaded real scene.
   // This is not a real save or match schedule; the actual wallet is never edited.
   const realWallet=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('championshipModernSave:v1'));return {bits:s.shop.bits,diamonds:s.flags?.friendsPlaytest?.diamonds??null};});
   await page.evaluate(async()=>{const {createChampionshipStatusBar}=await import('./src/championship/app/championshipStatusBar.js');document.querySelector('.cm-status-bar').remove();window.mountedMatchesOpened=0;window.mountedHudProjection=createChampionshipStatusBar({root:document.body,onOpenMatches:()=>window.mountedMatchesOpened++});});
   let hintAnchor;
   for(const matches of [0,1,0]){
    await page.evaluate(matches=>window.mountedHudProjection.render({screen:'RAISING_HOME',seasonName:'Spring',dayNumber:3,time:'20:14',bits:15900,testDiamonds:7000,todayMatches:matches,save:{phase:'DIRTY'}}),matches);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const g=await page.evaluate(geometry);
    evidence.mountedProjection.push({scope:'controlled HUD over actual settled scene, unselected hint',matches,...g});
    const key=[g.bar.h,g.parts.currencies.y,g.field?.h];if(hintAnchor)assert.deepEqual(key,hintAnchor);else hintAnchor=key;
    if(g.hint)assert.ok(!intersects(g.hint,g.parts.matches),'Hint clears floating title notice');
    await page.screenshot({path:path.join(out,`mounted-hint-430-matches-${matches}.png`)});
   }
   // A scheduled title-match letter blocks the field until the player acknowledges it.
   // Read the moving resident's current position again after dismissing any letter.
   // The partner hatched in the tutorial walks its whole ranch, and at 430 wide most of that ranch lies past the
   // right edge (CI 2026-12-11: it stayed out there for the whole wait, on main too). Found off the screen, the
   // ranch is swiped to it as a player would (「左右滑動查看牧場」) and then it is tapped: the tap itself stays real.
   const card=page.locator('.int-rh2-companion[data-open="true"]');
   const mailAck=page.locator('.int-rh2-letter__ack:visible');
   const host=page.locator('.int-rh2-field-host');
   const selectDeadline=Date.now()+30000;evidence.residentSwipes=0;
   while(!await card.isVisible()&&Date.now()<selectDeadline){
    if(await mailAck.isVisible()){await mailAck.click();continue;}
    const seen=await host.evaluate(h=>{
     const all=JSON.parse(h.dataset.residentScreenPositions||'[]'),box=h.getBoundingClientRect();
     const p=all.find(p=>p.x>0&&p.x<h.clientWidth&&p.bodyTop>60&&p.footY<h.clientHeight-90);
     if(p)return {tap:{x:box.left+p.x,y:box.top+(p.bodyTop+p.footY)/2}};
     const far=all[0];
     return far?{far:{x:far.x,y:(far.bodyTop+far.footY)/2},left:box.left,top:box.top,width:h.clientWidth,height:h.clientHeight}:null;
    });
    if(seen?.tap)await page.mouse.click(seen.tap.x,seen.tap.y);
    else if(seen?.far){
     // One finger-wide drag over open ground brings the partner toward the middle of the screen.
     const reach=(want,span)=>Math.max(-span*0.55,Math.min(span*0.55,want));
     const dx=reach(seen.width/2-seen.far.x,seen.width),dy=reach(seen.height/2-seen.far.y,seen.height);
     const from={x:seen.left+seen.width/2-dx/2,y:seen.top+seen.height/2-dy/2};
     await page.mouse.move(from.x,from.y);await page.mouse.down();
     for(let step=1;step<=12;step++){await page.mouse.move(from.x+dx*step/12,from.y+dy*step/12);await page.waitForTimeout(20);}
     await page.mouse.up();evidence.residentSwipes++;await page.waitForTimeout(350);
    }
    await page.waitForTimeout(150);
   }
   assert.ok(await card.isVisible(),'A visible resident must open its partner card after pending letters are acknowledged');
   for(const width of [320,390,430,568,844]){
    await page.setViewportSize({width,height:width>=568?320:932});await page.waitForTimeout(500);let walletAnchor;
    for(const matches of [0,1,0]){
     await page.evaluate(matches=>window.mountedHudProjection.render({screen:'RAISING_HOME',seasonName:'Spring',dayNumber:3,time:'20:14',bits:15900,testDiamonds:7000,todayMatches:matches,save:{phase:'DIRTY'}}),matches);
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const g=await page.evaluate(geometry);
     evidence.mountedProjection.push({scope:'controlled HUD over actual settled scene, not save injection',matches,...g});
     const wallet=[g.bar.h,g.parts.currencies.y,g.parts.currencies.w,g.field?.x,g.field?.y,g.field?.w,g.field?.h];if(walletAnchor)assert.deepEqual(wallet,walletAnchor,'Mounted match notice must not move the currency group');else walletAnchor=wallet;
     assert.equal(g.overflow,false);for(const other of [g.parts.currencies,g.guide,g.companion,g.hint])assert.ok(!intersects(other,g.parts.matches),'Floating match notice must clear wallet and overlays');
     await page.screenshot({path:path.join(out,`mounted-owner-balance-${width}-matches-${matches}.png`)});
     if(matches){await page.locator('.cm-status-bar__matches').click();}
    }
   }
   assert.equal(await page.evaluate(()=>window.mountedMatchesOpened),5);
   assert.deepEqual(await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('championshipModernSave:v1'));return {bits:s.shop.bits,diamonds:s.flags?.friendsPlaytest?.diamonds??null};}),realWallet);

  }
  assert.deepEqual(evidence.errors,[]);assert.equal(evidence.violations.length,0,JSON.stringify(evidence.violations.slice(0,3)));evidence.status='PASS';write();
 }catch(error){evidence.status='FAIL';evidence.failure=error.stack;if(normalPage){try{evidence.normalFailure=await normalPage.evaluate(()=>({url:location.href,bodyText:document.body.innerText,layout:Object.fromEntries([...document.body.attributes].map(a=>[a.name,a.value])),screen:document.querySelector('#cm-root')?.dataset.activeScreen,field:document.querySelector('.int-rh2-field-host')?.dataset.loadState,save:JSON.parse(localStorage.getItem('championshipModernSave:v1'))}));await normalPage.screenshot({path:path.join(out,'normal-flow-failure.png'),fullPage:true});}catch(captureError){evidence.captureError=captureError.message;}}write();throw error;}
 finally{await context?.close();await browser?.close();await publicServer?.close();if(server)await new Promise(r=>server.close(r));}
})();
