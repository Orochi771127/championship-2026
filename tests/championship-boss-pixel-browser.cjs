// Playwright page.evaluate probe. Run on a frozen Journey match using the
// QA harness's stage accessor. Reuses the game's Pixi 8 renderer.
module.exports=async function checkBossPixels(zone) {
  const {PIXI,app}=window.__dataArenaQA.qaStage();
  const {campaignMechanic}=await import('/src/championship/contracts/productCampaign.js');
  const {court,createBossFight}=await import('/src/championship/modes/dataArena/dataArenaBossFight.js');
  const {bossArtSources,createBossArt}=await import('/src/championship/presentation/dataArena/dataArenaBossArt.js');
  const {missingPbMoveParts}=await import('/src/championship/presentation/dataArena/dataArenaPbPartLibrary.js');
  const check=(ok,message)=>{ if(!ok) throw Error(message); };
  const field=campaignMechanic(zone,6).field;
  check(missingPbMoveParts(bossArtSources(field)).length===0,'late sheets for '+field);
  const root=new PIXI.Container();
  const ground=root.addChild(new PIXI.Container());
  const objects=root.addChild(new PIXI.Container({sortableChildren:true}));
  const front=root.addChild(new PIXI.Container());
  const nodes=()=>root.children.flatMap(layer=>layer.children);
  const art=createBossArt({PIXI,field,ground,objects,front,rich:false,reducedMotion:false});
  const frames=[],batches=[],coverage={};
  let transforms=0;
  function probe(label) {
    const frame=new PIXI.Rectangle(0,0,2370,1536);
    const {pixels,width,height}=app.renderer.extract.pixels({target:root,frame,resolution:1,antialias:false,clearColor:[0,0,0,0]});
    check(width===2370 && height===1536,'1x extraction');
    const words=new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.byteLength/4);
    let ink=0,mixed=0;
    for(let y=0;y<height;y+=3) for(let x=0;x<width;x+=3) {
      const i=y*width+x,first=words[i];
      let match=true;
      for(let j=0;j<3;j++) {
        const a=i+j*width;
        if(words[a]!==first || words[a+1]!==first || words[a+2]!==first) match=false;
      }
      if(first || !match) ink++;
      if(!match) mixed++;
    }
    // Transparent cells never inflate the denominator.
    const uniform=1-mixed/ink;
    check(ink>100 && uniform>=.98,label+' '+JSON.stringify({ink,mixed,uniform}));
    frames.push({label,ink,mixed,uniform});
  }
  function render(s,body,partner,time,label) {
    art.draw(s,body,partner,time);
    const d=art.diagnostics();
    check(!d.misses.length && d.live<=32,JSON.stringify(d));
    for(const n of nodes()) if(n.visible && n instanceof PIXI.Sprite) {
      transforms++;
      check(Math.abs(n.scale.x)===3 && Math.abs(n.scale.y)===3,'scale '+n.label);
      check(Number.isInteger(n.rotation/(Math.PI/2)),'rotation '+n.label);
      check(!(n.x%3 || n.y%3),'off-grid origin '+n.label);
      check([.25,.5,1].includes(n.alpha),'opacity '+n.label);
    }
    if(label) probe(label);
  }
  try {
    art.warmPages();
    const spec=campaignMechanic(zone,6);
    const body={x:court.x,y:court.y,hp:spec.hp,maxHp:spec.hp};
    const partner={x:body.x+198,y:body.y+173,hp:180,maxHp:180};
    const reset=()=>{
      art.draw({action:'DOWN',age:2,phase:3},body,partner,100);
      check(art.diagnostics().live===0,'live after cleanup');
    };
    for(const name of Object.keys(spec.moves)) {
      const fight=createBossFight({...spec,phases:[{strings:[[name]]}]},body,partner,
        {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
      let tell=false,hit=false;
      for(let i=0;i<430;i++) {
        fight.step(1/60);
        const b=fight.state;
        if(b.action==='REST') break;
        const warn=b.warning && !tell && b.left<=.37;
        const land=b.impact?.age===0;
        if(!warn && !land && i%8) continue;
        render(b,body,partner,i/60,warn?name+' tell':land && (!hit || b.impact.shape==='CRACK')?name+' impact'+(b.impact.shape==='CRACK'?b.impact.part:''):null);
        if(warn) tell=true;
        if(land) hit=true;
      }
      check(tell && hit,'missing beat '+name);
    }
    const sweep=Object.keys(spec.moves).find(id=>spec.moves[id].shape==='ALL');
    // Replay only the actual upright atlas blits through the live floor
    // clip and guard cut. Exclude the undercoat, bed, rim, lightning,
    // actor, shield, gaps and overlapping ink from the coverage count.
    const {bossContains,bossWarning}=await import('/src/championship/modes/dataArena/dataArenaBossFight.js');
    const pack=art.diagnostics().packs[0];
    const sheet=await (await fetch('/assets/production/data-arena/pb-pixel-parts/'+pack+'.json')).json();
    const walls=new Set(Object.entries(sheet.clips).filter(([k])=>k.startsWith('wall'))
      .flatMap(([,ids])=>ids.map(id=>sheet.frames[id].slice(0,2).join(','))));
    const bolts=new Set((sheet.clips.thunder??[]).map(id=>sheet.frames[id].slice(0,2).join(',')));
    const mat=ground.children.find(n=>n.label==='boss floor');
    const canvas=mat.texture.source.resource,ctx=canvas.getContext('2d');
    const move=spec.moves[sweep];
    const hero={...partner,x:court.x,y:court.y+court.entry};
    const impact={...bossWarning(move,body,hero),age:.25,windup:move.windup,serial:919};
    const state={action:'LAND',phase:3,impact};
    art.observe({type:'GUARD_BLOCK',side:'player',...hero},0,{impact:{...impact,age:0}});
    const inside=new Uint8Array(canvas.width*canvas.height);
    let danger=0;
    for(let i=0;i<inside.length;i++) {
      if(bossContains(impact,{x:3*(i%canvas.width)+1.5,y:3*Math.floor(i/canvas.width)+1.5})) {
        inside[i]=1;
        danger++;
      }
    }
    const draw=ctx.drawImage,fill=ctx.fillRect;
    let placements=0,lightning=0;
    try {
      ctx.drawImage=function(img,x,y,...rest) {
        if(bolts.has(x+','+y)) lightning++;
        if(!walls.has(x+','+y)) return;
        placements++;
        draw.call(this,img,x,y,...rest);
      };
      ctx.fillRect=function(...args) {
        if(this.globalCompositeOperation==='destination-out') fill.apply(this,args);
      };
      render(state,body,hero,.25);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let covered=0,outside=0;
      for(let i=0;i<inside.length;i++) {
        if(data[i*4+3]===255 && inside[i]) covered++;
        else if(data[i*4+3] && !inside[i]) outside++;
      }
      Object.assign(coverage,{age:impact.age,placements,lightning,covered,danger,outside,fraction:covered/danger,live:art.diagnostics().live});
      check(placements+lightning===art.diagnostics().stands && lightning===(zone===2?2:0) && outside===0 && covered>=.5*danger,JSON.stringify(coverage));
    } finally {
      delete ctx.drawImage;
      delete ctx.fillRect;
    }
    render(state,body,hero,.25,'guarded peak');
    reset();
    for(let pass=0;pass<11;pass++) {
      const fight=createBossFight({...spec,phases:[{strings:[[sweep]]}]},body,partner,
        {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
      for(let i=0;i<430;i++) {
        fight.step(1/60);
        const b=fight.state;
        if(b.action==='REST') break;
        if(b.impact?.age===0) art.observe({type:'GUARD_BLOCK',side:'player',...partner},i/60,b);
        if(i%12===0 || b.impact?.age===0) render(b,body,partner,i/60);
      }
      reset();
      batches.push({nodes:nodes().length,live:art.diagnostics().live,heap:performance.memory?.usedJSHeapSize});
    }
    check(batches.every(r=>r.nodes===batches[0].nodes),'pool growth');
    check(transforms>100,'missing part nodes');
  } finally {
    art.dispose();
    check(nodes().length===0,'scene retained parts');
    root.destroy({children:true});
  }
  return {field,frames,batches,transforms,coverage,disposed:true};
};
