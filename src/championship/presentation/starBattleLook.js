const BAND = [0xdba3b1, 0xdac093, 0xb9ce98, 0x92c9bb, 0x98b4d1, 0xb4a4ce];
// Leave the edge of the original team / warning colour exposed. Only paint live HP.
export function paintStarHealth(g,x,y,fullWidth,hpWidth,height,seconds,still,low) {
  if (!(hpWidth > 0)) return;
  const phase=still ? 0 : Math.floor(seconds*6)/6/2.4;
  const shift=Math.floor(phase), blend=phase-shift;
  const step=Math.min(fullWidth,hpWidth)/BAND.length;
  for(let i=0;i<BAND.length;i++){
    const left=Math.round(i*step),right=Math.min(hpWidth,Math.round((i+1)*step));
    const from=BAND[(i+shift)%BAND.length],to=BAND[(i+shift+1)%BAND.length];
    const channel=bits=>Math.round(((from>>bits)&255)*(1-blend)+((to>>bits)&255)*blend);
    const tint=(channel(16)<<16)|(channel(8)<<8)|channel(0);
    if(right>left) g.rect(x+left,y,right-left,low?1:Math.max(1,height-1))
      .fill({color:tint,alpha:low ? .55 : .74});
  }
}

export function starLightCanvas() {
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
    const ctx=canvas.getContext('2d');
    for(const [x,y,color] of [[32,36,'255,120,200'],[62,42,'90,240,200'],[44,59,'130,150,255']]){
      const grad=ctx.createRadialGradient(x,y,0,x,y,34);
      grad.addColorStop(0,'rgba('+color+',.85)');grad.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
    }
  return canvas;
}
// Each mounted scene owns its generated texture. Replacing actors within the
// scene only destroys sprites; final teardown releases the canvas source too.
export function createStarBacklights(PIXI) {
  let texture = null;
  let disposed = false;
  return {
    add(parent, index) {
      if (disposed) throw new Error("Battle backlights already disposed");
      texture ??= PIXI.Texture.from(starLightCanvas(), true);
      const light = new PIXI.Sprite(texture);
      light.anchor.set(.5);
      try { parent.addChildAt(light, index); }
      catch (error) { light.destroy(); throw error; }
      return light;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      texture?.destroy(true);
      texture = null;
    }
  };
}
export function positionStarLight(light,x,y,width,height,ur,age,still) {
  light.position.set(x,y); light.width=width*1.48; light.height=height*1.22;
  const envelope=still||ur||age>=1?0:Math.sin(Math.PI*Math.max(0,age));
  light.alpha=(ur ? .2 : .42)*(1+.32*envelope);
}
// STAR_SPARKS_20261224 (Owner: 「五星的話，角色周遭有一個彩虹亮片」): the light alone was lost on grass and sand, so rainbow
// pixel glints come and go around the body. Where and when is worked out from the clock alone, so nothing is kept
// between frames. A UR partner's film lies ON the body and turns with it; these stay AROUND it.
export const STAR_SPARK=Object.freeze({count:8,few:5,seconds:1.7,cell:11,colors:Object.freeze([0xff5fb8,0xffc93a,0x4fe08a,0x3fd8ff,0x9a7bff,0xff8a4a])});
const GLINT=['.....o.....','.....o.....','.....w.....','....owo....','...owwwo...','oowwwwwwwoo','...owwwo...','....owo....','.....w.....','.....o.....','.....o.....'];
/** One strip, a coloured four-point glint with a white heart per cell. */
export function starSparkCanvas(){
  const cell=STAR_SPARK.cell,canvas=document.createElement('canvas');canvas.width=cell*STAR_SPARK.colors.length;canvas.height=cell;
  const ctx=canvas.getContext('2d');
  STAR_SPARK.colors.forEach((color,at)=>GLINT.forEach((row,y)=>[...row].forEach((dot,x)=>{
    if(dot==='.')return;ctx.fillStyle=dot==='w'?'#ffffff':`#${color.toString(16).padStart(6,'0')}`;ctx.fillRect(at*cell+x,y,1,1);})));
  return canvas;
}
const chance=(n)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
/** Glint `index` at `seconds`: its place in body units (0,0 = the middle, +-1 = just outside the body), its size 0-1 and its colour. */
export function starSparkAt(index,seconds,still=false){
  const count=STAR_SPARK.count,time=still?.42:Math.max(0,seconds)/STAR_SPARK.seconds+index/count,turn=Math.floor(time),age=time-turn;
  // Neighbours in time are far apart in place: a step of three round the body, then a little chance.
  const angle=((index*3%count)/count+(chance(index*7+turn*13)-.5)/count)*Math.PI*2,reach=.86+.28*chance(index*5+turn*3+1);
  const size=still?.7:Math.sin(Math.PI*age)**.7;
  return {x:Math.cos(angle)*reach,y:Math.sin(angle)*reach-(still?0:age*.16),size,turn:still?0:(age-.5)*.7,color:(index+turn)%STAR_SPARK.colors.length};
}
/** The glints of one body in a Pixi scene. `box`: the body's foot point and size in the layer's units, or null when it is not on show. */
export function createStarSparks(PIXI,layer){
  let set=null;
  function build(){
    const cell=STAR_SPARK.cell,source=PIXI.Texture.from(starSparkCanvas(),true);
    if(source.source)source.source.scaleMode='nearest';
    const frames=STAR_SPARK.colors.map((_,at)=>new PIXI.Texture({source:source.source,frame:new PIXI.Rectangle(at*cell,0,cell,cell)}));
    const root=new PIXI.Container();root.eventMode='none';root.label='star glints';
    const glints=Array.from({length:STAR_SPARK.count},()=>{const glint=new PIXI.Sprite(frames[0]);glint.anchor.set(.5);root.addChild(glint);return glint;});
    layer.addChild(root);set={root,glints,frames,source};
  }
  return {
    sync(box,seconds,{still=false,few=false,zIndex=0}={}){
      if(!box){if(set)set.root.visible=false;return;}
      if(!set)build();
      const {root,glints,frames}=set,shown=few?STAR_SPARK.few:STAR_SPARK.count,unit=Math.max(1,box.height*.2)/STAR_SPARK.cell;
      root.visible=true;root.zIndex=zIndex;root.position.set(box.x,box.y-box.height*.5);
      glints.forEach((glint,index)=>{
        const at=index<shown?starSparkAt(index,seconds,still):null;glint.visible=Boolean(at)&&at.size>.04;
        if(!glint.visible)return;
        glint.texture=frames[at.color];glint.position.set(at.x*box.width*.6,at.y*box.height*.54);
        glint.scale.set(unit*at.size);glint.rotation=at.turn;
      });
    },
    destroy(){if(!set)return;set.root.destroy({children:true});for(const frame of set.frames)frame.destroy(false);set.source.destroy(true);set=null;}
  };
}
/** The same glints on the ranch: sprites that face the camera with the partner. */
export function createRanchStarSparks(THREE,scene){
  const items=new Map(),side=new THREE.Vector3(),up=new THREE.Vector3(),front=new THREE.Vector3();
  let textures=null,time=0;
  function material(color){
    if(!textures){
      const canvas=starSparkCanvas();
      textures=STAR_SPARK.colors.map((_,at)=>{const map=new THREE.CanvasTexture(canvas);map.magFilter=map.minFilter=THREE.NearestFilter;map.generateMipmaps=false;
        map.colorSpace=THREE.SRGBColorSpace;map.repeat.set(1/STAR_SPARK.colors.length,1);map.offset.set(at/STAR_SPARK.colors.length,0);
        return new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false});});
    }
    return textures[color];
  }
  function drop(id){const glints=items.get(id);if(!glints)return;for(const glint of glints)scene.remove(glint);items.delete(id);}
  return {
    /** `mesh` is the partner's own sprite plane: a unit square scaled to the body. */
    sync(id,mesh,{still=false}={}){
      if(!mesh){drop(id);return;}
      let glints=items.get(id);
      if(!glints){glints=Array.from({length:STAR_SPARK.few+1},()=>{const glint=new THREE.Sprite(material(0));glint.name='ranch-star-glint';scene.add(glint);return glint;});items.set(id,glints);}
      side.set(1,0,0).applyQuaternion(mesh.quaternion);up.set(0,1,0).applyQuaternion(mesh.quaternion);front.set(0,0,1).applyQuaternion(mesh.quaternion);
      const width=Math.abs(mesh.scale.x),height=Math.abs(mesh.scale.y);
      glints.forEach((glint,index)=>{
        const at=starSparkAt(index,time,still);glint.visible=at.size>.04;if(!glint.visible)return;
        glint.material=material(at.color);glint.renderOrder=mesh.renderOrder+4;
        glint.position.copy(mesh.position).addScaledVector(side,at.x*width*.46).addScaledVector(up,-at.y*height*.44).addScaledVector(front,.03);
        glint.scale.setScalar(Math.max(.001,height*.17*at.size));
      });
    },
    animate(deltaMS,{still=false}={}){if(!still)time+=Math.min(50,Math.max(0,deltaMS))/1000;},
    count:()=>items.size,
    dispose(){for(const id of [...items.keys()])drop(id);for(const one of textures??[]){one.map.dispose();one.dispose();}textures=null;}
  };
}
