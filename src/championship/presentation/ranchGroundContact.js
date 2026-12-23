// Ranch partners touch the ground they stand on (batch 2 of the 2026-11-30 grounding plan).
//
// The hunt has had this since 2026-11-25 (vs2/huntThree/groundContact.mjs); ranch partners
// still walked through beach water with dry feet. What the ground is comes from data the
// ranch already has, never from a guess about the picture:
//   water  the beach coast field in the cage's ground-map alpha (A < 0.5 is sea; the
//          ground standard of 2026-11-02, cageGroundMap.js);
//   grass  a green ground-map texel in a cage whose HD-2D theme is foliage;
//   sand   a sandy ground-map texel on a beach;
//   snow   anywhere in the snow-themed cage (冰原);
//   lava   the lava of a volcano, told by its own alpha (ranchCageOutdoor.js).
// What each kind draws:
//   water  the lower body tinted below a waterline with a foam edge (ranchActorLight.js),
//          and two ripple rings spreading round it on that line; lava the same, glowing;
//   grass  a few pixel blades in the cage's own grass colour, in front of the feet;
//   sand / snow  a print every few native px of travel, fading out.
// Presentation only: no partner moves, no frame changes, nothing in the simulation is read
// beyond where the partner stands. A partner off the ground (a hop, a carry) leaves none.
import {ranchNativeToWorld,RANCH_ELEVATION} from './ranchThreeCoordinates.js';

export const RANCH_GROUND_CONTACT=Object.freeze({
  waterDepthPx:7,waterDepthShare:0.28,minWaterPx:3,foamPx:1,waterTint:0x337f9e,
  rippleRadiusPx:9,ripplePeriodMs:1400,rippleOpacity:0.5,
  tuftHeightPx:6,tuftWidthShare:1.3,
  printStepPx:9,printLifeMs:4200,printMax:18,printSizePx:3,
  gridSize:64
});
const PRINT=Object.freeze({sand:Object.freeze({color:0x6b4a2a,opacity:0.32}),snow:Object.freeze({color:0x7d96b8,opacity:0.38})});
const SIN=Math.sin(RANCH_ELEVATION);

/** A coarse copy of a ground map's texels (RGBA, row 0 = the texture's v = 0), read once. */
export function cageGroundGrid(image,bounds,size=RANCH_GROUND_CONTACT.gridSize){
  const canvas=globalThis.document?.createElement?.('canvas');
  if(!canvas||!image||!Array.isArray(bounds))return null;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  try{
    ctx.drawImage(image,0,0,size,size);
    return Object.freeze({bounds:bounds.slice(),size,data:ctx.getImageData(0,0,size,size).data});
  }catch{return null;}
  finally{canvas.width=canvas.height=0;}
}

/** [r, g, b, a] of the grid at model-space (x, z), or null outside it. */
export function sampleCageGround(grid,x,z){
  if(!grid)return null;
  const m=grid.uv,[x0,z0,x1,z1]=grid.bounds??[];
  const u=m?m[0]*x+m[1]*z+m[2]:(x-x0)/(x1-x0),v=m?m[3]*x+m[4]*z+m[5]:(z-z0)/(z1-z0);
  if(!(u>=0&&u<1&&v>=0&&v<1))return null;
  const i=(Math.floor(v*grid.size)*grid.size+Math.floor(u*grid.size))*4,d=grid.data;
  return [d[i],d[i+1],d[i+2],d[i+3]];
}

/** Alpha of ground that keeps no mark: the ice of a frozen lake (ranchCageOutdoor.js). */
export const RANCH_BARE_GROUND=200;
/** Alpha of lava to wade in. */
export const RANCH_LAVA_GROUND=160;
/** The body below the line and the hem on it, and the rings round the feet. */
export const RANCH_WADING=Object.freeze({water:Object.freeze({tint:Object.freeze([.2,.5,.62]),hem:Object.freeze([.92,.97,1]),ring:0xe8f6ff}),lava:Object.freeze({tint:Object.freeze([1,.36,.07]),hem:Object.freeze([1,.86,.42]),ring:0xffd27a})});
/** What a partner stands on: 'water' | 'lava' | 'grass' | 'sand' | 'snow' | null. */
export function ranchGroundKind({themes=[],sample=null,beach=false}){
  if(beach&&sample&&sample[3]<128)return 'water';
  if(sample?.[3]===RANCH_LAVA_GROUND)return 'lava';
  if(beach&&sample?.[3]===RANCH_BARE_GROUND)return null;
  if(themes.includes('snow'))return 'snow';
  if(!sample)return null;
  const [r,g,b]=sample;
  if(themes.includes('foliage')&&g>r*1.08&&g>b*1.08)return 'grass';
  if(beach&&r>=g&&g>=b&&(0.2126*r+0.7152*g+0.0722*b)/255>0.45)return 'sand';
  return null;
}

/** Waterline height in native px above the feet for a body `height` native px tall. */
export function ranchWaterlinePx(height){
  const h=Number.isFinite(height)&&height>0?height:24;
  return Math.max(RANCH_GROUND_CONTACT.minWaterPx,Math.min(RANCH_GROUND_CONTACT.waterDepthPx,h*RANCH_GROUND_CONTACT.waterDepthShare));
}

function canvasTexture(THREE,width,height,draw){
  const canvas=globalThis.document?.createElement?.('canvas');
  if(!canvas)return null;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  draw(ctx);
  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.NearestFilter;t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;
  return t;
}

/**
 * One per ranch scene. `right` is the world vector for screen right, `facing` the partners'
 * upright orientation, `view` the ranch view (its `cos` stretches upright heights).
 */
export function createRanchGroundContact({THREE,scene,right,facing,view}){
  const layers=new Map(),owned=new Set();
  const ringTexture=canvasTexture(THREE,32,32,ctx=>{ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(16,16,13,0,Math.PI*2);ctx.stroke();});
  // Blades in two shades of white: the material colour is the cage's own grass texel.
  const tuftTexture=canvasTexture(THREE,24,8,ctx=>{
    const blades=[[1,5,0],[3,7,1],[5,4,0],[8,6,1],[10,3,0],[13,7,0],[15,5,1],[18,6,0],[20,4,1],[22,6,0]];
    for(const [x,h,shade] of blades){
      ctx.fillStyle=shade?'#b8b8b8':'#ffffff';
      ctx.fillRect(x,8-h,1,h);ctx.fillRect(x+(shade?-1:1),8-Math.ceil(h/2),1,Math.ceil(h/2));
    }
  });
  const printTexture=canvasTexture(THREE,8,8,ctx=>{ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(4,4,3.5,2.5,0,0,Math.PI*2);ctx.fill();});
  for(const t of [ringTexture,tuftTexture,printTexture])if(t)owned.add(t);
  const quad=()=>{
    const g=new THREE.BufferGeometry();
    g.setIndex([0,1,2,0,2,3]);
    g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,1,0,1,1],2));
    return g;
  };
  const setQuad=(mesh,corners)=>{
    const p=mesh.geometry.attributes.position;
    corners.forEach((v,i)=>p.setXYZ(i,v.x,v.y,v.z));p.needsUpdate=true;mesh.geometry.computeBoundingSphere();
  };
  // A ground circle of radius r native px round native (x, y): its depth is r on the ground.
  const flat=(x,y,rx,ry,h)=>[ranchNativeToWorld(x-rx,y-ry*SIN,h),ranchNativeToWorld(x-rx,y+ry*SIN,h),
    ranchNativeToWorld(x+rx,y+ry*SIN,h),ranchNativeToWorld(x+rx,y-ry*SIN,h)];
  const add=(mesh,order)=>{mesh.renderOrder=order;mesh.frustumCulled=false;scene.add(mesh);owned.add(mesh.geometry);owned.add(mesh.material);return mesh;};
  const free=mesh=>{scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();owned.delete(mesh.geometry);owned.delete(mesh.material);};
  const decal=(map,color,opacity)=>new THREE.MeshBasicMaterial({map,color,transparent:true,opacity,depthWrite:false,depthTest:true,
    side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const layer=id=>{let e=layers.get(id);if(!e){e={ripples:[],prints:[],nextSide:-1,tuft:null,last:null,seen:false,phase:(hashId(id)%1000)/1000};layers.set(id,e);}return e;};
  const ripples=e=>{
    if(!e.ripples.length&&ringTexture)for(let i=0;i<2;i++)e.ripples.push(add(new THREE.Mesh(quad(),decal(ringTexture,0xe8f6ff,0)),2));
    return e.ripples;
  };
  const tuft=e=>{
    if(!e.tuft&&tuftTexture)e.tuft=add(new THREE.Mesh(quad(),new THREE.MeshBasicMaterial({map:tuftTexture,transparent:false,alphaTest:0.5,
      depthWrite:true,depthTest:true,side:THREE.DoubleSide,toneMapped:false})),3);
    return e.tuft;
  };
  let kinds={water:0,lava:0,grass:0,sand:0,snow:0};

  return Object.freeze({
    begin(){for(const e of layers.values())e.seen=false;kinds={water:0,lava:0,grass:0,sand:0,snow:0};},
    /**
     * `kind` from ranchGroundKind; `foot` native {x, y} and `height` (world) of the ground under
     * the feet; `bodyWidth`/`bodyHeight` of the drawn body and `lowerX`/`lowerRadius` of its footprint,
     * native px; `airborne` when off the ground; `grass` the cage's grass colour; `now` in ms.
     */
    update(id,{kind,foot,groundHeight,bodyWidth,bodyHeight,lowerX=0,lowerRadius=null,airborne=false,grass=null,now=0,still=false}){
      const e=layer(id);e.seen=true;
      const on=Boolean(kind)&&!airborne;
      if(on)kinds[kind]+=1;
      const wades=RANCH_WADING[kind]??null,rs=wades?ripples(e):e.ripples;
      rs.forEach((ring,i)=>{
        ring.visible=on&&Boolean(wades);
        if(!ring.visible)return;
        ring.material.color.setHex(wades.ring);
        const t=still?(i/rs.length):((now/RANCH_GROUND_CONTACT.ripplePeriodMs)+e.phase+i/rs.length)%1;
        const r=RANCH_GROUND_CONTACT.rippleRadiusPx*(0.55+1.1*t)*Math.max(0.8,bodyWidth/24);
        // Round the body where it leaves the water, at the height of the water: round the feet they show under the
        // partner, and further back on the ground the body would hide their near half.
        setQuad(ring,flat(foot.x+lowerX,foot.y,r,r,groundHeight+0.008+ranchWaterlinePx(bodyHeight)/16/view.cos));
        ring.material.opacity=RANCH_GROUND_CONTACT.rippleOpacity*(1-t);
      });
      if(kind==='grass'||e.tuft){
        const m=tuft(e);
        if(m){
          m.visible=on&&kind==='grass';
          if(m.visible){
            const half=(Number.isFinite(lowerRadius)?lowerRadius:bodyWidth/2)*RANCH_GROUND_CONTACT.tuftWidthShare;
            const h=RANCH_GROUND_CONTACT.tuftHeightPx/16/view.cos,sway=still?0:Math.sin(now/700+e.phase*6.28)*0.6/16;
            // A hair nearer the camera than the feet, so the blades stand in front of them.
            const base=ranchNativeToWorld(foot.x+lowerX,foot.y+1.5,groundHeight+0.01);
            const at=(dx,dy)=>({x:base.x+right.x*dx,y:base.y+dy,z:base.z+right.z*dx});
            setQuad(m,[at(-half/16+sway,h),at(-half/16,0),at(half/16,0),at(half/16+sway,h)]);
            if(grass)m.material.color.setRGB(grass[0]/255,grass[1]/255,grass[2]/255,THREE.SRGBColorSpace);
          }
        }
      }
      if((kind==='sand'||kind==='snow')&&on){
        const last=e.last;
        if(!last||Math.hypot(foot.x-last.x,(foot.y-last.y)/SIN)>=RANCH_GROUND_CONTACT.printStepPx){
          if(last&&printTexture){
            // A fading or evicted print must not change this partner's next step.
            const style=PRINT[kind],side=e.nextSide;
            const ang=Math.atan2((foot.y-last.y)/SIN,foot.x-last.x),ox=-Math.sin(ang)*2*side,oy=Math.cos(ang)*2*side;
            const m=add(new THREE.Mesh(quad(),decal(printTexture,style.color,style.opacity)),1),size=RANCH_GROUND_CONTACT.printSizePx;
            setQuad(m,flat(foot.x+ox,foot.y+oy*SIN,size,size*.7,groundHeight+0.007));
            m.userData.born=now;m.userData.opacity=style.opacity;
            e.prints.push(m);
            e.nextSide=-side;
            while(e.prints.length>RANCH_GROUND_CONTACT.printMax)free(e.prints.shift());
          }
          e.last={x:foot.x,y:foot.y};
        }
      }else if(kind!=='sand'&&kind!=='snow')e.last=null;
      for(const m of [...e.prints]){
        const age=now-(m.userData.born??now),life=RANCH_GROUND_CONTACT.printLifeMs;
        if(age>=life){free(m);e.prints.splice(e.prints.indexOf(m),1);continue;}
        m.material.opacity=m.userData.opacity*(1-age/life);
      }
      return on&&wades?wades:null;
    },
    /** Hide what was not updated this frame; drop the layers of partners that are gone. */
    end(alive=null){
      for(const [id,e] of layers){
        if(e.seen)continue;
        for(const m of [...e.ripples,e.tuft].filter(Boolean))m.visible=false;
        if(alive&&!alive.has(id)){for(const m of [...e.ripples,e.tuft,...e.prints].filter(Boolean))free(m);layers.delete(id);}
      }
    },
    dispose(){
      for(const e of layers.values())for(const m of [...e.ripples,e.tuft,...e.prints].filter(Boolean))free(m);
      layers.clear();
      for(const o of owned){const canvas=o.isTexture?o.image:null;o.dispose?.();if(canvas&&typeof canvas.getContext==='function'){canvas.width=0;canvas.height=0;}}
      owned.clear();
    },
    diagnostics(){
      let prints=0,tufts=0,rings=0;
      for(const e of layers.values()){prints+=e.prints.length;tufts+=e.tuft?.visible?1:0;rings+=e.ripples.filter(r=>r.visible).length;}
      return {partners:layers.size,kinds:{...kinds},ripples:rings,tufts,prints};
    }
  });
}

function hashId(id){
  let h=2166136261;
  for(const ch of String(id)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}
  return h>>>0;
}

export function stepSceneryReveal(item,deltaMS){
  // A passing partner still goes behind leaves and rocks. Open a sightline
  // only after the feet settle. The anchor is in native space, not camera space.
  const foot=item.foot.native;
  const s=item.sceneryReveal??={x:foot.x,y:foot.y,still:0,amount:0};
  const ms=Math.max(0,Math.min(80,deltaMS));
  if(Math.hypot(foot.x-s.x,foot.y-s.y)>2){
    s.x=foot.x;s.y=foot.y;s.still=0;
  }else s.still=Math.min(180,s.still+ms);
  s.amount=Math.max(0,Math.min(1,s.amount+(s.still>=180?ms/130:-ms/95)));
  return s.amount;
}

// Tall equipment and scenery can span walkable ground.
// Cut away only raised foreground fragments across the projected body.
// The same material and uniform storage serve all placements and wraps.
export function createRanchEquipmentCutaway(THREE,view){
  const limit=16,centres=[],radii=[],count={value:0},point=new THREE.Vector3();
  const hooked=new WeakSet();
  function install(object){
    object.traverse(node=>{
      if(!node.isMesh)return;
      for(const material of [].concat(node.material??[])){
        if(hooked.has(material))continue;
        hooked.add(material);
        if(!centres.length)for(let i=0;i<limit;i++){
          centres.push(new THREE.Vector4());radii.push(new THREE.Vector2());
        }
        const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
        material.onBeforeCompile=function(shader,renderer){
          compile.call(this,shader,renderer);
          Object.assign(shader.uniforms,{uEquipmentCount:count,uEquipmentCentre:{value:centres},
            uEquipmentRadius:{value:radii},uEquipmentSlope:{value:view.sin/view.cos}});
          shader.vertexShader='varying vec4 vEquipmentPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\n vEquipmentPoint = vec4(mvPosition.xyz, (modelMatrix * vec4(transformed, 1.0)).y);');
          shader.fragmentShader=`varying vec4 vEquipmentPoint;
uniform int uEquipmentCount;
uniform vec4 uEquipmentCentre[${limit}];
uniform vec2 uEquipmentRadius[${limit}];
uniform float uEquipmentSlope;
`+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  for (int i = 0; i < ${limit}; ++i) {
    if (i >= uEquipmentCount) break;
    vec3 delta = vEquipmentPoint.xyz - uEquipmentCentre[i].xyz;
    if (vEquipmentPoint.w <= uEquipmentCentre[i].w + 0.08 || delta.z <= delta.y * uEquipmentSlope) continue;
    vec2 p = delta.xy * uEquipmentRadius[i];
    float d = dot(p,p);
    if (d >= 1.0) continue;
    vec2 cell = mod(floor(gl_FragCoord.xy), 2.0);
    float threshold = (2.0 * abs(cell.x-cell.y) + cell.y + 0.5) * 0.25;
    if (d < 0.64 + 0.36 * threshold) discard;
  }`);
        };
        material.customProgramCacheKey=()=>key+'|equipment-foreground-v1';
        material.needsUpdate=true;
      }
    });
  }
  return {
    install,
    begin(){count.value=0;},
    include(item,camera,width,height,reveal=1){
      if(!item?.seen||!item.foot||reveal<=0||count.value>=centres.length)return;
      const b=item.screenQuad;
      if(!b||b.x>=width||b.y>=height||b.x+b.width<=0||b.y+b.height<=0)return;
      const i=count.value++,mesh=item.mesh;
      point.copy(mesh.position).applyMatrix4(camera.matrixWorldInverse);
      centres[i].set(point.x,point.y,point.z,item.foot.groundHeight);
      // Upright billboards are foreshortened by the locked orthographic view.
      radii[i].set(1/Math.max(.1,mesh.scale.x*.63*reveal),1/Math.max(.1,mesh.scale.y*view.cos*.63*reveal));
    }
  };
}
