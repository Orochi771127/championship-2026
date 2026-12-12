// RANCH_PARTNER_POINTER_20261212 (Owner 2026-12-12 「好」): the edge key that brings a partner back into view,
// seen and pressed with a finger.
//
// A new game (tutorial declined) whose egg the gate hatches by touch, then, on a fresh page:
//   1. with the partner in view there is no key;
//   2. the ranch is swiped until the partner is past the right edge: the key appears on the right edge, whole on
//      the page, finger-sized, clear of the status bar, the goal line, the glance pill, the dock and the Go key;
//   3. a touch on the key eases the camera to the partner: the partner is in view and the key is gone;
//   4. a touch on the partner still opens its card (the key took nothing from the field), and no key shows
//      while the card is open;
//   5. the same past the left edge, and (where the ranch scrolls that way) below the dock.
// Every press this gate judges is a touch on what the screen shows (no app API, no element.click()). The
// partner's place is read through the loopback review seam (?awakeningQa -> actorScreenRect), never set.
//
// The page is the source tree (or CHAMPIONSHIP_QA_ARTIFACT, a built site) on an ephemeral 127.0.0.1:0
// server -- never 8732 or a player's save. Usage: node tests/championship-ranch-partner-pointer-browser.cjs
// RANCH_POINTER_WIDTH / RANCH_POINTER_HEIGHT pick the page size (default 375x812; also run 1440x900).
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {login,playOpening}=require('./championship-browser-opening.cjs');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'.');
const output=require('./browser-qa-output.cjs')('ranch-partner-pointer');fs.mkdirSync(output,{recursive:true});
const KEY='championshipModernSave:v1',PREFS='championshipModernSave:preferences:v1';
const VIEW={width:Number(process.env.RANCH_POINTER_WIDTH)||375,height:Number(process.env.RANCH_POINTER_HEIGHT)||812};
const PHONE=VIEW.width<768;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.glb':'model/gltf-binary','.bin':'application/octet-stream','.mp4':'video/mp4'};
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
  // ?friends=0: the public game's rules. ?awakeningQa: the loopback seam that reads where a partner is drawn.
  const url=base+(process.env.CHAMPIONSHIP_QA_ARTIFACT?'index.html':'championship.html')+'?friends=0&awakeningQa';
  const browser=await chromium.launch({headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])]});
  let failure=null,page=null;const facts={view:VIEW};
  const shot=name=>page.screenshot({path:path.join(output,`${name}-${VIEW.width}.png`)});
  try{
    // Noon on the device, so nobody is asleep and no night line is owed.
    const offset=((12-new Date().getUTCHours()+36)%24)-12;
    const context=await browser.newContext({viewport:VIEW,deviceScaleFactor:1,isMobile:PHONE,hasTouch:true,locale:'zh-TW',timezoneId:offset>=0?`Etc/GMT-${offset}`:`Etc/GMT+${-offset}`});
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await context.addInitScript(({PREFS})=>{
      if(!localStorage.getItem(PREFS))localStorage.setItem(PREFS,JSON.stringify({bgmVolume:0,sfxVolume:0,reducedMotion:'off'}));
    },{PREFS});
    page=await context.newPage();page.setDefaultTimeout(60000);
    page.on('pageerror',e=>pageErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text().slice(0,300));});
    const cdp=await context.newCDPSession(page);
    const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:1}]});
    const sleep=ms=>page.waitForTimeout(ms);
    const tapAt=async(x,y)=>{await touch('touchStart',x,y);await sleep(50);await touch('touchEnd');};
    const save=()=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)||'null'),KEY);
    const commit=async()=>{await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await sleep(300);return save();};
    const waitHome=async()=>{await page.waitForFunction(()=>document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'
      &&document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready',null,{timeout:120000});};
    const screen=()=>page.evaluate(()=>document.getElementById('cm-root')?.dataset.activeScreen??null);

    await page.goto(url,{waitUntil:'networkidle'});
    await login(page);
    await playOpening(page,{goals:'keep'});
    await waitHome();
    const actor=()=>page.evaluate(()=>JSON.parse(document.querySelector('.int-rh2-field-host')?.dataset.residentScreenPositions||'[]')[0]??null);
    let hatched=null,creatureId=null;
    for(const end=Date.now()+60000;Date.now()<end;){
      hatched=await commit();
      if((hatched?.creature?.nativeProfile?.fields?.['000']??0)>=8)break;
      const a=await actor();if(a){creatureId=a.creatureId;await tapAt(a.x,(a.bodyTop+a.footY)/2);}
      await sleep(900);
    }
    assert.ok(hatched?.creature?.nativeProfile?.fields?.['000']>=8,'the egg hatched under the finger');
    assert.ok(creatureId,'the field named the partner');
    // A fresh page: the hatch has finished playing and no partner is selected.
    await page.reload({waitUntil:'networkidle'});
    await page.waitForFunction(()=>{const seen=id=>{const n=document.getElementById(id);return Boolean(n&&!n.disabled&&n.getClientRects().length);};
      return document.getElementById('cm-root')?.dataset.activeScreen==='RAISING_HOME'||seen('cm-continue')||seen('cm-login');},null,{timeout:90000});
    if(await screen()!=='RAISING_HOME'){
      if(!await page.locator('#cm-continue').isVisible())await login(page);
      await page.click('#cm-continue');
    }
    await waitHome();
    await page.waitForFunction(()=>Boolean(globalThis.__championshipAwakeningQa),null,{timeout:30000});

    /** Where the partner's body is on the page, and the field it is drawn in. */
    const body=()=>page.evaluate(id=>{
      const rect=globalThis.__championshipAwakeningQa.rect(id),host=document.querySelector('.int-rh2-field-host').getBoundingClientRect();
      return rect?{cx:host.left+rect.x+rect.width/2,cy:host.top+rect.y+rect.height/2,left:host.left,top:host.top,width:host.width,height:host.height}:null;
    },creatureId);
    /** The key, measured, with everything it must keep off. */
    const key=()=>page.evaluate(()=>{
      const k=document.querySelector('.int-rh2-find');
      if(!k||k.hidden||!k.getClientRects().length)return null;
      const box=n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
      const arrow=k.querySelector('.int-rh2-find__arrow');
      const kept=[...document.querySelectorAll('.cm-status-bar, .cm-toolbar, .cm-toolbar__quick-toggle, .int-rh2-glance, .int-rh2-goal, .cm-first-hint')]
        .filter(n=>!n.hidden&&n.getClientRects().length>0&&!n.closest('[hidden]')).map(n=>({name:String(n.className).split(' ')[0],...box(n)})).filter(b=>b.width>0&&b.height>0);
      const b=box(k),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
      return {side:k.dataset.side,face:k.dataset.face,label:k.getAttribute('aria-label'),box:b,arrow:box(arrow),kept,onTop:Boolean(hit&&(hit===k||k.contains(hit))),
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    // The key's own rule: the body's middle on the page, under neither the status bar nor the dock.
    const inView=b=>b&&b.cx>=b.left&&b.cx<=b.left+b.width&&b.cy>=b.top+60&&b.cy<=b.top+b.height-90;
    const noKey=async(ms,why)=>{for(const end=Date.now()+ms;Date.now()<end;){assert.equal(await key(),null,why);await sleep(200);}};
    /** Swipe the ranch (open ground, away from the partner and the keys) until the partner is `past` an edge. */
    const push=async(past)=>{
      let swipes=0;
      for(;swipes<8;swipes++){
        const b=await body();assert.ok(b,'the partner is drawn');
        if(past(b))break;
        const dx=past.dx,dy=past.dy;
        // A lane of open ground: beside the partner for an up/down swipe, under or over it for a sideways one.
        const x0=dx?(dx>0?b.left+b.width*0.25:b.left+b.width*0.75):(b.cx>b.left+b.width/2?b.left+b.width*0.25:b.left+b.width*0.75);
        const y0=dy?(dy>0?b.top+b.height*0.32:b.top+b.height*0.6):Math.min(b.top+b.height*0.62,Math.max(b.top+b.height*0.3,b.cy+(b.cy>b.top+b.height*0.45?-130:130)));
        const reach=dx?b.width*0.45:b.height*0.26;
        await touch('touchStart',x0,y0);
        for(let i=1;i<=12;i++){await touch('touchMove',x0+dx*reach*i/12,y0+dy*reach*i/12);await sleep(20);}
        await touch('touchEnd');await sleep(450);
      }
      return {swipes,body:await body()};
    };
    const pastRight=Object.assign(b=>b.cx>b.left+b.width+40,{dx:1,dy:0});
    const pastLeft=Object.assign(b=>b.cx<b.left-40,{dx:-1,dy:0});
    const pastDock=Object.assign(b=>b.cy>b.top+b.height+10,{dx:0,dy:1});
    const waitKey=async(side,ms=8000)=>{let last=null;
      for(const end=Date.now()+ms;Date.now()<end;){last=await key();if(last&&last.side===side)return last;await sleep(150);}
      throw new Error(`no ${side} key: ${JSON.stringify({key:last,body:await body()})}`);};
    const judge=(seen,side)=>{
      const b=seen.box;
      assert.equal(seen.side,side);
      assert.equal(seen.label,'找拍檔');
      assert.ok(b.width>=44&&b.height>=44,`${side}: finger-sized ${JSON.stringify(b)}`);
      for(const part of [b,seen.arrow])assert.ok(part.left>=0&&part.right<=VIEW.width&&part.top>=0&&part.bottom<=VIEW.height,`${side}: whole on the page ${JSON.stringify(part)}`);
      assert.ok(seen.onTop,`${side}: nothing lies over the key`);
      assert.ok(seen.overflow<=0,`${side}: the page does not scroll sideways`);
      for(const other of seen.kept)assert.ok(b.right<=other.left||b.left>=other.right||b.bottom<=other.top||b.top>=other.bottom,
        `${side}: the key keeps off ${other.name} ${JSON.stringify({key:b,other})}`);
    };
    /** Touch the key; the camera brings the partner into view and the key leaves. */
    const follow=async(seen,side)=>{
      // A finger goes to where the key is now.
      const now=await key()??seen;
      await tapAt(now.box.left+now.box.width/2,now.box.top+now.box.height/2);
      let b=null;
      for(const end=Date.now()+5000;Date.now()<end;){b=await body();if(inView(b)&&!await key())break;await sleep(120);}
      assert.ok(inView(b),`${side}: the partner is in view after the key ${JSON.stringify(b)}`);
      assert.equal(await key(),null,`${side}: the key leaves once the partner is seen`);
      return b;
    };
    /** Push the partner past an edge and wait for that edge's key. A partner that wandered past another edge on the
     *  way gets the key of that edge instead: fetch it with that key and push again. */
    const offer=async(past,side)=>{
      for(let attempt=0;;attempt++){
        const pushed=await push(past);
        if(!past(pushed.body))return {pushed,seen:null};
        try{return {pushed,seen:await waitKey(side,4000)};}
        catch(error){const other=await key();if(!other||attempt>=2)throw error;await follow(other,other.side);}
      }
    };
    /** The player's own swipe brings the partner back: the key must not outstay it (the ranch draws no frame for a swipe). */
    const swipeBack=async(side)=>{
      const dx=side==='right'?-1:1;
      let b=await body(),gone=null;
      for(let i=0;i<8&&!inView(b);i++){
        const y0=Math.min(b.top+b.height*0.62,Math.max(b.top+b.height*0.3,b.cy+(b.cy>b.top+b.height*0.45?-130:130)));
        const x0=dx<0?b.left+b.width*0.75:b.left+b.width*0.25,reach=b.width*0.45;
        await touch('touchStart',x0,y0);
        for(let k=1;k<=12;k++){await touch('touchMove',x0+dx*reach*k/12,y0);await sleep(20);}
        await touch('touchEnd');
        const landed=Date.now();
        for(const end=landed+2500;Date.now()<end;){b=await body();if(inView(b)&&!await key()){gone=Date.now()-landed;break;}if(!inView(b)&&Date.now()-landed>500)break;await sleep(40);}
      }
      assert.ok(inView(b),`${side}: a swipe brings the partner back ${JSON.stringify(b)}`);
      assert.ok(gone!==null&&gone<=900,`${side}: the key leaves within 0.9 s of the partner coming back (${gone} ms)`);
      return gone;
    };

    // ---- 1. In view: no key ---------------------------------------------------------------------
    const first=await body();
    assert.ok(inView(first),`the ranch opens on the partner ${JSON.stringify(first)}`);
    await noKey(2500,'a partner in view needs no key');
    facts.opened={cx:Math.round(first.cx),cy:Math.round(first.cy)};

    // ---- 2-3. Past the right edge ---------------------------------------------------------------
    for(const [name,past,side] of [['right',pastRight,'right'],['left',pastLeft,'left'],['down',pastDock,'down']]){
      const offered=await offer(past,side),pushed=offered.pushed;
      if(!offered.seen){
        // A ranch that does not travel that far on this screen keeps its partner in view: nothing to point at.
        facts[name]={reachable:false,swipes:pushed.swipes};
        assert.ok(name!=='right'||!PHONE,`a phone's ranch reaches past the right edge ${JSON.stringify(pushed)}`);
        continue;
      }
      let seen=offered.seen;
      judge(seen,side);
      if(!facts.chapter){
        // A chapter playing on the ranch owns it: the key is gone at once (the style alone), stays gone, and returns after.
        const atOnce=await page.evaluate(()=>{document.body.dataset.storyStage='playing';return getComputedStyle(document.querySelector('.int-rh2-find')).display;});
        assert.equal(atOnce,'none','a chapter on the ranch clears the key before another frame is drawn');
        const began=Date.now();let rested=false;
        for(const end=began+900;Date.now()<end&&!rested;){rested=await page.evaluate(()=>document.querySelector('.int-rh2-find').hidden);if(!rested)await sleep(50);}
        facts.chapterRestMs=Date.now()-began;
        assert.ok(rested,'the ranch stops offering the key during a chapter');
        await noKey(1200,'no key during a chapter');
        await page.evaluate(()=>{delete document.body.dataset.storyStage;});
        seen=await waitKey(side);
        judge(seen,side);
        facts.chapter=true;
      }
      await shot(`0${['right','left','down'].indexOf(name)+1}-${name}-key`);
      const back=await follow(seen,side);
      if(name==='right'){
        // Once more past the edge, and this time the player swipes the partner back instead of using the key.
        const again=await offer(past,side);
        assert.ok(again.seen||!PHONE,`a phone's ranch reaches past the right edge twice ${JSON.stringify(again.pushed)}`);
        if(again.seen)facts.swipeBackMs=await swipeBack(side);
      }
      facts[name]={reachable:true,swipes:pushed.swipes,face:seen.face,key:{x:Math.round(seen.box.left+seen.box.width/2),y:Math.round(seen.box.top+seen.box.height/2)},
        back:{cx:Math.round(back.cx),cy:Math.round(back.cy)}};
    }
    assert.ok(facts.right.reachable||!PHONE);

    // ---- 4. The field still takes the finger: the partner's card opens, and no key over it -----------
    let opened=false;
    for(const end=Date.now()+15000;Date.now()<end&&!opened;){
      const b=await body();
      if(inView(b))await tapAt(b.cx,b.cy);
      await sleep(300);
      opened=await page.evaluate(()=>document.querySelector('.int-rh2-companion')?.dataset.open==='true');
    }
    assert.ok(opened,'a touch on the partner opens its card');
    await noKey(1500,'no key while a card is open');
    await shot('04-card');
    facts.card=true;
  }catch(error){failure=error;try{await shot('failure');}catch{}}
  finally{await browser.close();server.close();}
  fs.writeFileSync(path.join(output,`results-${VIEW.width}.json`),JSON.stringify({facts,pageErrors,missing:[...new Set(missing)],consoleErrors},null,1));
  if(pageErrors.length&&!failure)failure=new Error('page errors: '+pageErrors.join(' | '));
  if(failure){console.error('RANCH_POINTER_FAIL',JSON.stringify({facts,missing:[...new Set(missing)].slice(0,12),consoleErrors:consoleErrors.slice(0,8),pageErrors}));console.error(failure);process.exit(1);}
  console.log('RANCH_POINTER_PASS',JSON.stringify(facts));
})();
