// Alternate real field screens on the same stage. Browser-only probes wrap the four served
// modules, including the unmodified Git revision for the before run. No production QA globals.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium, webkit} = require('playwright');
const origin = new URL(process.env.CHAMPIONSHIP_QA_ORIGIN || 'http://127.0.0.1:8786').origin;
assert.equal(new URL(origin).hostname, '127.0.0.1');
assert.notEqual(new URL(origin).port, '8732');
const root = path.resolve(__dirname, '..');
const engine = process.env.CHAMPIONSHIP_QA_ENGINE || 'chromium';
const revision = process.env.CHAMPIONSHIP_QA_BASE;
const rounds = Number(process.env.CHAMPIONSHIP_QA_ROUNDS || 100);
const output = path.resolve(process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT || '.tmp/battle-resource',
  (revision ? 'before-' : 'after-') + engine);
const checkpoints = [1,25,50,75,100];
fs.mkdirSync(output, {recursive:true});
function probe() {
  const objects = new WeakMap(), programs = new WeakMap(), records = [];
  let nextProgram=0;
  const q = window.battleLife = {round:0, issues:[], draws:[], scenes:0, records};
  q.watch = (object, type) => {
    if (objects.has(object)) return objects.get(object);
    const row = {id:records.length+1, scene:q.round, type, destroys:0};
    records.push(row); objects.set(object,row);
    const destroy = object.destroy;
    object.destroy = function(...args) {
      if (type === 'texture' && q.lights.some(light=>!light.destroyed && light.texture===object))
        q.issues.push('light still attached at texture release');
      const borrowed = type === 'foil' ? this.texture : null;
      const borrowedSource = borrowed?.source;
      const intactBefore = borrowedSource && !borrowed.destroyed && !borrowedSource.destroyed;
      const program = type === 'filter' ? this.glProgram : null;
      const result = destroy.apply(this,args);
      row.destroys++;
      if (intactBefore && (borrowed.destroyed || borrowedSource.destroyed)) q.issues.push('borrowed frame destroyed by foil');
      if (program && (args[0]===true || !program.vertex)) q.issues.push('shared program destroyed by filter');
      return result;
    };
    return row;
  };
  q.visible = node => {
    if (!node || node.destroyed || node.getGlobalAlpha()<=0) return false;
    for(let ancestor=node;ancestor;ancestor=ancestor.parent)if(!ancestor.visible || !ancestor.renderable)return false;
    return true;
  };
  q.light = light => {
    q.lights.push(light);
    q.watch(light.texture,'texture'); q.watch(light.texture.source,'source');
    return light;
  };
  q.samePose = (body,foil) => body.texture===foil.texture &&
    ['x','y','rotation','alpha'].every(k=>body[k]===foil[k]) &&
    ['scale','anchor'].every(k=>body[k].x===foil[k].x && body[k].y===foil[k].y);
  q.bodies = new WeakMap();
  q.aura = aura => {
    const sync = aura.sync;
    aura.sync = function(look, body, ...args) {
      if(body) q.bodies.set(aura,body);
      return sync.call(this,look,body,...args);
    };
    q.auras.push(aura);
    q.watch(aura.ring,'ring'); q.watch(aura.ring.context,'context');
    if (aura.foil) {
      const foil=aura.foil, filter=foil.filters[0], apply=filter.apply;
      q.watch(foil,'foil'); const row=q.watch(filter,'filter');
      if(!programs.has(filter.glProgram))programs.set(filter.glProgram,++nextProgram);
      row.sharedProgram=programs.get(filter.glProgram);
      filter.apply=function(...args) {
        const result=apply.apply(this,args), kind=this.resources.gradeFoil.uniforms.uGradeKind;
        if (!q.visible(foil) || foil.texture?.source?.width<=1 || foil.texture===q.pixi.Texture.EMPTY)return result;
        const body=q.bodies.get(aura);
        if (body && (!q.samePose(body,foil)) && !q.issues.includes('foil drew a stale pose'))
          q.issues.push('foil drew a stale pose');
        q.attempts.add(kind);
        if(q.draws.some(d=>d.id===row.id && d.kind===kind))return result;
        const gl=q.app.renderer.gl, program=gl.getParameter(gl.CURRENT_PROGRAM);
        const location=program && gl.getUniformLocation(program,'uGradeKind');
        if (!location || gl.getUniform(program,location)!==kind) return result;
        if (q.visible(foil) && foil.texture?.source?.width>1) {
          if (!q.draws.some(d=>d.id===row.id && d.kind===kind))
            q.draws.push({id:row.id,kind,time:this.resources.gradeFoil.uniforms.uGradeTime});
        }
        return result;
      };
    }
    return aura;
  };
  q.begin = n => {q.round=n; q.auras=[]; q.draws=[]; q.attempts=new Set(); q.lights=[]; q.issues=[]; q.scene=null;};
  q.stage = (stage) => {
    if(q.app && q.app!==stage.app) throw Error('shared Application replaced');
    q.app=stage.app; q.pixi=stage.PIXI; q.scenes++;
  };
}
const presentation='src/championship/presentation/';
const files = ['gradeAura.js','starBattleLook.js','dataArena/dataArenaPixiScene.js',
  'vs5/createBattleFieldPixiPresentation.js','championshipPixiStage.js'];
function instrument(file, body) {
  // Force an exception *inside* the actual mount, after the effect owners exist
  // and before a view or presentation is handed to the caller.
  const fail = "if (battleLife.inject) throw Error('LIFECYCLE_INJECTED');";
  if(file.startsWith('vs5')) body=body.replace('    ownsInputs=true;',fail+'\n    ownsInputs=true;');
  if(file.startsWith('dataArena/')) body=body.replace('    const ringGfx =',fail+'\n    const ringGfx =');
  const wrap=(name,addition) => {
    const marker='function '+name+'(';
    assert.ok(body.includes(marker),name);
    return body.replace(marker,'function original_'+name+'(')+ '\n'+addition;
  };
  if(file==='championshipPixiStage.js') return body.replace('const app = new PIXI.Application();',
    'const app = new PIXI.Application(); window.battleLife.initialApp = app;');
  if(file==='gradeAura.js') return wrap('createPixiGradeAura',
    'export function createPixiGradeAura(...args){return battleLife.aura(original_createPixiGradeAura(...args));}');
  if(file==='starBattleLook.js') {
    if(body.includes('function starBacklight(')) return wrap('starBacklight',
      'export function starBacklight(...args){return battleLife.light(original_starBacklight(...args));}');
    return wrap('createStarBacklights',`export function createStarBacklights(...args){
      const owner=original_createStarBacklights(...args);
      return {...owner,add(...addArgs){return battleLife.light(owner.add(...addArgs));}};
    }`);
  }
  // Cosmetics are controlled at the read-only presentation boundary. Match logic and normal
  // loading/ownership stay live. Both combatants are visible in the two-five-star VS5 case.
  if(file.startsWith('vs5')) return wrap('mountBattleFieldPixiPresentation',`
    export async function mountBattleFieldPixiPresentation(opts){
      const q=battleLife; q.stage(opts.stage);
      const source={...opts.source,getView(){
        const view=opts.source.getView();
        return {...view,combatants:view.combatants.map(c=>({...c,down:q.down || c.down,star:q.low?4:5,grade:c.team?'UR':'S'}))};
      }};
      const mount=()=>original_mountBattleFieldPixiPresentation({...opts,source});
      if(q.round===1) {
        q.inject=true; q.round='VS5-failed-mount';
        const ticker=opts.stage.app.ticker.count;
        try { await mount(); } catch(e){if(e.message!=='LIFECYCLE_INJECTED')throw e;q.vsFault=true;}
        finally {q.inject=false;q.begin(1);}
        q.vsFault=q.vsFault && ticker===opts.stage.app.ticker.count;
      }
      const scene=await mount();
      q.scene=scene; return scene;
    }`);
  return wrap('mountDataArenaScene',`export function mountDataArenaScene(opts){
    const q=battleLife; q.stage(opts.stage);
    const mount=(environment=opts.environment)=>original_mountDataArenaScene({...opts,environment,gradeOf:()=>q.grade,starOf:()=>q.low?4:5});
    if(q.round===2){
      q.inject=true; q.round='RELAY-failed-mount';
      const ticker=opts.stage.app.ticker.count;
      try {mount(null);} catch(e){if(e.message!=='LIFECYCLE_INJECTED')throw e;q.relayFault=true;}
      finally {q.inject=false;q.begin(2);}
      q.relayFault=q.relayFault && ticker===opts.stage.app.ticker.count;
    }
    const scene=mount();
    q.scene=scene; return scene;
  }`);
}

async function rotateViewport(page) {
  const before = page.viewportSize();
  const after = {width: before.height, height: before.width};
  await page.setViewportSize(after);
  await page.waitForFunction(({width, height}) => innerWidth === width && innerHeight === height, after);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return {before, after};
}

async function prismSample(page, prism) {
  const geometry = await prism.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const shell = canvas.closest('.cm-vs5-shell');
    const relay = shell.querySelector('#cm-data-arena').getBoundingClientRect();
    return {x:rect.x, y:rect.y, width:rect.width, height:rect.height,
      centerOffset:rect.x+rect.width/2-innerWidth/2,
      relay:{width:relay.width,height:relay.height},
      relayEntries:shell.querySelectorAll('[data-pillar="arena"], .cm-vs5-data-arena').length,
      buffer:[canvas.width,canvas.height], hostWidth:canvas.closest('.cm-vs5-cube').clientWidth};
  });
  // Sample the middle of the actual screen composite, away from the turn
  // buttons, caption and pedestal. An empty WebGL layer still has a DOM box.
  const {x,y,width,height} = geometry;
  const clip = {x:Math.round(x+width*0.35),y:Math.round(y+height*0.28),
    width:Math.round(width*0.30),height:Math.round(height*0.46)};
  const viewport = page.viewportSize();
  let brightPixels = 0;
  if(clip.x >= 0 && clip.y >= 0 && clip.x+clip.width <= viewport.width &&
      clip.y+clip.height <= viewport.height && clip.width > 0 && clip.height > 0) {
    const crop = await page.screenshot({clip});
    brightPixels = await page.evaluate(async data => {
      const image = new Image();
      image.src = 'data:image/png;base64,'+data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let bright = 0;
      for(let i=0;i<pixels.length;i+=4)
        if(pixels[i]>170 && pixels[i+1]>185 && pixels[i+2]>190) bright++;
      return bright;
    },crop.toString('base64'));
  }
  return {...geometry,clip,brightPixels};
}

async function rotatePrism(page, round) {
  const prism = page.locator('.cm-vs5-cube[data-cube-textures] canvas.cm-vs5-cube__canvas');
  await prism.waitFor({state:'visible'});
  const capture = checkpoints.includes(round);
  // A mounted menu can still be fading in after a scene exit. Start the
  // rotation only after the compositor has shown the face at least once.
  let start = await prismSample(page,prism);
  const deadline = Date.now()+2000;
  let initialSamples = 1;
  while(start.brightPixels < 8 && Date.now()<deadline) {
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    start = await prismSample(page,prism);
    initialSamples++;
  }
  if(capture) await page.screenshot({path:path.join(output,'menu-'+round+'-before.png')});
  const viewport = await rotateViewport(page);
  const end = await prismSample(page,prism);
  if(capture) await page.screenshot({path:path.join(output,'menu-'+round+'-after.png')});
  const valid = [start,end].every(g => g.brightPixels >= 8 && g.width > 0 &&
    Math.abs(g.height - g.width*0.82) <= 1 && Math.abs(g.centerOffset) <= 1 &&
    g.relayEntries === 1 && g.relay.height >= 44 && g.relay.width >= 44 &&
    g.relay.height < g.height && g.relay.width < g.width);
  return {viewport,start,end,initialSamples,pass:valid && start.width !== end.width &&
    start.buffer.every((size,i)=>size===end.buffer[i])};
}

async function run(){
  const report={origin,engine,revision:revision||'working tree',rounds:[],errors:[],checkpoints,physicalIPhone:false};
  const write=()=>fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2));
  const browser=engine==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  const phone=engine==='webkit';
  const rotatePhone=phone && process.env.CHAMPIONSHIP_QA_ROTATE_PHONE==='1';
  const viewport=phone?(rotatePhone?{width:375,height:812}:{width:812,height:375}):{width:1152,height:720};
  report.viewport=viewport;
  const page=await browser.newPage({viewport});
  page.setDefaultTimeout(30000);
  const save=fs.readFileSync(path.join(root,'qa/championship-full-qa-save.json'),'utf8');
  await page.addInitScript(probe);
  await page.addInitScript(({origin,save})=>{if(location.origin===origin)localStorage.setItem('championshipModernSave:v1',save);},{origin,save});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error' || m.text().includes('gl.getProgramInfoLog'))report.errors.push(m.text()+' '+m.location().url);});
  for(const file of files){
    const rel=presentation+file;
    const raw=revision?execFileSync('git',['show',revision+':'+rel],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,rel),'utf8');
    const body=instrument(file,raw);
    await page.route('**/'+rel+'*',route=>route.fulfill({contentType:'application/javascript',body}));
  }
  const click=selector=>page.locator(selector).first().evaluate(el=>el.click());
  const inMenu=async()=>{
    if(await page.locator('#cm-root[data-active-screen="BATTLE_SELECT"] #cm-data-arena').count())return;
    await page.locator('#cm-root[data-active-screen="RAISING_HOME"]').waitFor();
    await click('button[data-menu-id="SYSTEM"]'); await click('[data-entry-id="battle"]');
    await page.locator('#cm-data-arena').waitFor({state:'attached'});
  };
  try{
    await page.goto(origin+'/championship.html?arenaQa=1&arenaSeed=19&mode=RELAY');
    await page.click('#cm-login');await page.click('#cm-continue');await inMenu();
    const baseline=await page.evaluate(()=>battleLife.initialApp.ticker.count);
    report.outsideTicker=baseline;
    for(let n=1;n<=rounds;n++){
      const vs=n%2===1, low=n%10===3 || n%10===6, grade=n%4===0?'UR':'S';
      const row={scene:n,mode:vs?'VS5':'RELAY',low,grade,issues:[]};
      await page.evaluate(({n,low,grade})=>{battleLife.begin(n);Object.assign(battleLife,{low,grade});},{n,low,grade});
      await page.emulateMedia({reducedMotion:n%4===0?'reduce':'no-preference'});
      await page.waitForFunction(reduced=>document.documentElement.dataset.motion===(reduced?'reduced':'full'),n%4===0);
      if(rotatePhone) {
        if(page.viewportSize().width > page.viewportSize().height) {
          row.portraitRotation = await rotatePrism(page,'portrait-'+n);
          if(!row.portraitRotation.pass) row.issues.push('prism portrait rotation geometry');
        }
        row.menuRotation = await rotatePrism(page,n);
        if(!row.menuRotation.pass) row.issues.push('prism rotation geometry');
      }
      if(vs){
        await page.locator('button.cm-vs5-cube__face').first().waitFor({state:'attached'});
        await page.locator('button.cm-vs5-cube__face').filter({hasText:'自由對戰'}).first().evaluate(el=>el.click());
        await click('.cm-vs5-match button:not(:disabled)');
        await click('.cm-vs5-party button[data-instance-id]:not(:disabled)');
        await click('.cm-vs5-arena-chip:not([data-arena="RANDOM"])');
        await page.locator('.cm-vs5-footer').getByRole('button',{name:'決定',exact:true}).evaluate(el=>el.click());
        await page.locator('.cm-vs5-field[aria-busy="false"] canvas.cm-field-canvas').waitFor({timeout:90000});
      }else{
        await click('#cm-data-arena');
        await click('.da-panel--select .da-btn--primary');
        if(await page.locator('.da-panel--brief').count())await click('.da-panel--brief .da-btn--primary');
        await page.waitForFunction(()=>window.__dataArenaQA?.state()==='PLAY');
      }
      await page.waitForFunction(({vs,grade})=> (vs?[1,2]:[grade==='S'?1:2]).every(k=>battleLife.attempts.has(k)),
        {vs,grade},{timeout:6000}).catch(()=>row.issues.push('foil draw not attempted'));
      if(rotatePhone && vs) {
        row.fieldRotation = await rotateViewport(page);
        // Require a fresh linked S/UR filter draw after the field has resized.
        await page.evaluate(()=>{battleLife.draws=[];});
      }
      if(n===1 && await page.evaluate(()=>!!battleLife.scene)){
        const wave=await page.evaluate(()=>{
          const q=battleLife, before=q.lights.find(l=>!l.destroyed)?.texture;
          q.down=true;q.scene.redraw();
          const hidden=q.lights.every(l=>l.destroyed || !l.visible) && q.auras.every(a=>a.ring.destroyed || !a.ring.visible);
          q.down=false;q.scene.redraw();
          const restored=q.lights.some(l=>!l.destroyed && l.visible && l.texture===before);
          q.scene.resetWaveState();q.scene.redraw();return hidden && restored && !!before && !before.destroyed && q.lights.some(l=>!l.destroyed&&l.texture===before);
        });
        if(!wave)row.issues.push('wave lost backlight');
      }
      if(n===2){
        const active=await page.evaluate(()=>__dataArenaQA.snapshot().relay.active);
        await page.waitForFunction(()=>__dataArenaQA.snapshot().tournament.status==='FIGHT');
        for(let attempt=0;attempt<12 && await page.evaluate(()=>__dataArenaQA.snapshot().relay.active)===active;attempt++){
          await page.keyboard.press('x');
          await page.waitForFunction(a=>__dataArenaQA.snapshot().relay.active!==a,active,{timeout:350}).catch(()=>{});
        }
        if(await page.evaluate(()=>__dataArenaQA.snapshot().relay.active)===active)row.issues.push('switch not observed');
      }
      const ready=({vs,grade,baseline})=>{
        const q=battleLife, kinds=vs?[1,2]:[grade==='S'?1:2];
        return kinds.every(kind=>q.auras.some(a=>{
          const foil=a.foil;
          if(!q.visible(foil) || foil.texture===q.pixi.Texture.EMPTY || foil.texture.source.width<=1)return false;
          const filter=foil.filters[0], id=q.watch(filter,'filter').id;
          return filter.resources.gradeFoil.uniforms.uGradeKind===kind && (baseline || q.draws.some(d=>d.id===id && d.kind===kind));
        }));
      };
      await page.waitForFunction(ready,{vs,grade,baseline:!!revision},{timeout:8000}).catch(()=>row.issues.push('current visible foil frame missing'));
      if (!await page.evaluate(({vs,grade})=>(vs?[1,2]:[grade==='S'?1:2]).every(k=>battleLife.draws.some(d=>d.kind===k)),{vs,grade}))
        row.issues.push('visible linked WebGL foil missing');
      const live=await page.evaluate(()=>{
        const q=battleLife, lights=q.lights.filter(l=>q.visible(l));
        const frames=q.auras.filter(a=>q.visible(a.foil)).map(a=>{
          const texture=a.foil.texture, {pixels}=q.app.renderer.extract.pixels(texture);
          let colored=0;
          for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>32 && Math.max(pixels[i],pixels[i+1],pixels[i+2])>20)colored++;
          return {frame:texture.uid,source:texture.source.uid,colored};
        });
        return {frames,draws:q.draws,lights:lights.map(l=>({id:q.watch(l.texture,'texture').id,alpha:l.alpha})),ticker:q.app.ticker.count,sameApp:q.app===q.initialApp};
      });
      Object.assign(row,live);
      if(!live.frames.length || live.frames.some(f=>!f.colored))row.issues.push('empty or black character frame');
      if(n%4===0 && live.draws.some(d=>d.time!==0))row.issues.push('reduced motion foil advanced');
      if(n===1 || n===2){
        const fault=await page.evaluate(n=>{
          const q=battleLife, id=(n===1?'VS5':'RELAY')+'-failed-mount';
          return {caught:n===1?q.vsFault:q.relayFault,resources:q.records.filter(r=>r.scene===id)};
        },n);
        row.failedMount=fault;
        if(!fault.caught || !fault.resources.some(r=>r.type==='filter') || fault.resources.some(r=>r.destroys!==1))
          row.issues.push('mount rollback');
      }
      if(!live.sameApp || (low ? live.lights.length!==0 : live.lights.length<(vs?2:1)) ||
        new Set(live.lights.map(l=>l.id)).size>1)row.issues.push('visible backlight count, identity or stage');
      if(n===1 || n===2 || n===4){
        const crops=await page.evaluate(async ()=>{
          const q=battleLife, app=q.app, results=[];
          // Sample an opaque combat frame after RELAY's tag-in fade. The foil
          // and body also have their transforms checked on every filter draw.
          const deadline=performance.now()+3000;
          while(!q.auras.some(a=>q.visible(a.foil) && a.foil.getGlobalAlpha()>=0.99) && performance.now()<deadline)
            await new Promise(resolve=>requestAnimationFrame(resolve));
          for(const aura of q.auras){
            const foil=aura.foil;
            if(!q.visible(foil))continue;
            const bounds=foil.getBounds(), scale=app.canvas.width/app.screen.width;
            const left=Math.max(0,Math.floor(bounds.x*scale)-4), top=Math.max(0,Math.floor(bounds.y*scale)-4);
            const w=Math.min(app.canvas.width-left,Math.ceil(bounds.width*scale)+8);
            const h=Math.min(app.canvas.height-top,Math.ceil(bounds.height*scale)+8);
            if(w<=0 || h<=0)continue;
            const strip=document.createElement('canvas');strip.width=w*2;strip.height=h;
            const ctx=strip.getContext('2d');
            try{
              foil.visible=false;app.render();
              ctx.drawImage(app.canvas,left,top,w,h,0,0,w,h);
              foil.visible=true;app.render();
              ctx.drawImage(app.canvas,left,top,w,h,w,0,w,h);
            }finally{foil.visible=true;}
            const off=ctx.getImageData(0,0,w,h).data,on=ctx.getImageData(w,0,w,h).data;
            // Draw the *body* alone through its real scene transform. The
            // additive foil has zero output alpha, so its own alpha is no mask.
            const body=q.bodies.get(aura), hidden=[], masks=new Set();
            for(let node=body;node;node=node.parent) if(node.mask) masks.add(node.mask);
            const matte=document.createElement('canvas');
            matte.width=w; matte.height=h;
            const maskCtx=matte.getContext('2d');
            try {
              for(let node=body;node.parent;node=node.parent){
                for(const sibling of node.parent.children){
                  if(sibling!==node && !masks.has(sibling) && sibling.visible){hidden.push(sibling);sibling.visible=false;}
                }
              }
              app.render();
              maskCtx.drawImage(app.canvas,left,top,w,h,0,0,w,h);
            } finally {
              for(const node of hidden) node.visible=true;
              app.render();
            }
            const mask=maskCtx.getImageData(0,0,w,h).data;
            let brighter=0, outside=0, opaque=0, clear=0;
            for(let i=0;i<off.length;i+=4){
              if(mask[i+3]===0) clear++;
              if(mask[i+3]>127) opaque++;
              if(on[i]+on[i+1]+on[i+2]<=off[i]+off[i+1]+off[i+2]+8) continue;
              brighter++;
              if(mask[i+3]===0) outside++;
            }
            const poseAligned=q.samePose(body,foil);
            results.push({kind:foil.filters[0].resources.gradeFoil.uniforms.uGradeKind,brighter,outside,
              opaque,clear,poseAligned,w,h,png:strip.toDataURL()});
          }
          return results;
        });
        row.foilComparisons=crops.map(({png,...stats},i)=>{
          const file='round-'+n+'-foil-'+i+'.png';
          fs.writeFileSync(path.join(output,file),Buffer.from(png.split(',')[1],'base64'));
          return {...stats,file};
        });
        if(crops.some(c=>!c.poseAligned || !c.opaque || !c.clear || (c.kind===1 && c.outside)))
          row.issues.push('foil outside current body mask or pose');
        if(!crops.length || crops.some(c=>!c.brighter))row.issues.push('no visible foil contribution');
      }
      if(checkpoints.includes(n) || n===2 || n===4)await page.screenshot({path:path.join(output,'round-'+n+'.png')});
      if(vs){
        await click('.cm-vs5-exit');
        if(await page.locator('dialog [data-action="leave"]').count())await click('dialog [data-action="leave"]');
      }else{
        await page.keyboard.press('p');await click('.da-panel--pause .da-btn--quiet');
      }
      await inMenu();
      await page.waitForFunction(b=>battleLife.initialApp.ticker.count===b,baseline,{timeout:2500}).catch(()=>row.issues.push('ticker baseline'));
      const retired=await page.evaluate(async n=>{
        const q=battleLife;
        const beforeRepeat=q.records.map(r=>r.destroys);
        await q.scene?.dispose(); // The screen has already torn down the scene.
        if(q.records.some((r,i)=>r.destroys!==beforeRepeat[i]))q.issues.push('repeat dispose changed resource counts');
        const resources=q.records.filter(r=>r.scene===n);
        return {resources,alive:q.records.filter(r=>r.destroys===0).map(r=>r.id),outsideTicker:q.app.ticker.count,issues:q.issues};
      },n);
      row.issues.push(...retired.issues);
      const textures=retired.resources.filter(r=>r.type==='texture');
      if(textures.length!==(low?0:1))row.issues.push('per-scene texture allocation count');
      if(retired.alive.length || retired.resources.some(r=>r.destroys!==1))row.issues.push('outstanding or duplicate destruction');
      Object.assign(row,{resources:retired.resources,alive:retired.alive,outsideTicker:retired.outsideTicker,pass:!row.issues.length});
      report.rounds.push(row);write();
      if(checkpoints.includes(n))console.log(engine,n,row.issues);
    }
    report.fallback=await page.evaluate(async()=>{
      const q=battleLife, P=q.pixi;
      q.begin('ring-fallback');
      const {createPixiGradeAura,gradeAuraLook}=await import('/src/championship/presentation/gradeAura.js');
      const {paintStarHealth}=await import('/src/championship/presentation/starBattleLook.js');
      const layer=new P.Container(), body=new P.Sprite(P.Texture.WHITE);
      const aura=createPixiGradeAura(P,layer,{renderer:{type:P.RendererType.CANVAS}});
      const colors=[];
      for(const grade of ['S','UR']){
        aura.sync(gradeAuraLook(grade,0),body,{x:0,y:0,width:40});
        const {pixels}=q.app.renderer.extract.pixels(layer);
        colors.push(Array.from(pixels).some((v,i)=>i%4===3 && v>100));
      }
      const hp=new P.Graphics().rect(0,0,40,4).fill(0xff884d);
      paintStarHealth(hp,0,0,40,8,4,0,true,true);
      const {pixels,width,height}=q.app.renderer.extract.pixels(hp);
      const offset=4*(Math.floor(height/2)*width+Math.floor(width/80));
      const warning=Array.from(pixels.slice(offset,offset+3));
      const ringOnly=aura.foil===null;
      aura.destroy();aura.destroy();layer.destroy();body.destroy();hp.destroy();
      return {ringOnly,colors,warning,resources:q.records.filter(r=>r.scene==='ring-fallback')};
    });
    report.fallback.pass=report.fallback.ringOnly && report.fallback.colors.every(Boolean) &&
      report.fallback.warning.join(',')==='255,136,77' && report.fallback.resources.every(r=>r.destroys===1);
    // Local review probes an optional, unpackaged stage shadow atlas. Preserve its
    // HTTP failures separately from field rendering and lifecycle failures.
    report.optionalShadow404=report.errors.filter(e=>e.includes('404') && e.endsWith('/shadows.json'));
    report.pass=report.fallback.pass && report.rounds.every(r=>r.pass)&&report.errors.every(e=>report.optionalShadow404.includes(e));
  }catch(error){
    report.failure=String(error.stack);report.screen=await page.locator('body').innerText().catch(()=>null);
    await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});
  }finally{write();await browser.close();}
  console.log(output,report.rounds.length,report.failure||report.pass);
  if(!report.pass)process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1;});
