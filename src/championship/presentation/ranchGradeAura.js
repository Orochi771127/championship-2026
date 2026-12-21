import * as THREE from '../../../node_modules/three/build/three.module.js';
import {GRADE_FOIL_GLSL,gradeAuraLook} from './gradeAura.js';
import {RANCH_LAYOUT_VIEW} from './ranchThreeCoordinates.js';
import {ranchSelectionRingPlacement,RANCH_SELECTION_RING} from './ranchSelectionRing.js';

// Grade look on the ranch (Owner 2026-12-01, approved "Slotbound" mock): an owned S partner wears a
// gold foil, a UR partner a prism foil, with a sweep band, pixel twinkles, a thin foil outline and a
// light ring on the ground. The foil is an additive quad that SHARES the sprite's geometry (so its
// atlas UVs follow every frame) and sits a hair in front of it; it only adds light, depth-tested so
// scenery in front still covers it.
const FOIL_VERTEX='varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const FOIL_FRAGMENT=`varying vec2 vUv; uniform sampler2D uMap; uniform vec4 uFrame; uniform vec2 uTexel; uniform float uTime; uniform float uKind;
  ${GRADE_FOIL_GLSL}
  void main(){
    vec2 pos=vec2((vUv.x-uFrame.x)/max(uFrame.z,1e-5),1.0-(vUv.y-uFrame.y)/max(uFrame.w,1e-5));
    vec4 add=gradeFoilAdd(uMap,vUv,pos,uTexel,uTime,uKind);
    if(add.r+add.g+add.b<=0.002)discard;
    gl_FragColor=vec4(add.rgb,1.0);
  }`;
const RING_VERTEX='varying vec2 vRingUv; void main(){vRingUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const RING_FRAGMENT=`varying vec2 vRingUv; uniform vec3 uColor; uniform vec3 uMark; uniform float uMarks; uniform float uTurn;
  void main(){
    vec2 p=(vRingUv-0.5)*2.0;float r=length(p);if(r>1.0)discard;
    float e=max(fwidth(r),0.001);
    float line=1.0-smoothstep(0.07-e,0.07+e,abs(r-0.86));
    float soft=(1.0-smoothstep(0.0,0.2,abs(r-0.86)))*0.25;
    float a=max(line*0.85,soft);
    vec3 light=uColor*a;
    // A gatekeeper's ring: the marks ride on an inner line and turn slowly.
    if(uMarks>0.5){
      float inner=(1.0-smoothstep(0.02-e,0.02+e,abs(r-0.66)))*0.5;
      float seg=6.2831853/uMarks,ang=mod(atan(p.y,p.x)-uTurn,seg)-seg*0.5;
      vec2 q=vec2(ang*0.66,r-0.66);float d=abs(q.x)+abs(q.y);
      float m=max(inner,(1.0-smoothstep(0.09-e,0.09+e,d))*0.9);
      light=mix(light,uMark*m,m);a=max(a,m);
    }
    gl_FragColor=vec4(light,a);
  }`;
export const RANCH_GRADE_AURA=Object.freeze({front:.02,ringLift:.012,renderOrder:3});

export function createRanchGradeAuras(scene,{getGrade=()=>null,reducedMotion=()=>false,view=RANCH_LAYOUT_VIEW}={}){
  const ringGeometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const items=new Map();let time=0;
  const normal=new THREE.Vector3();
  function reset(){for(const item of items.values()){item.seen=false;item.foil.visible=false;item.ring.visible=false;}}
  function make(key,spriteMesh){
    const foilMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending,
      side:THREE.DoubleSide,toneMapped:false,uniforms:{uMap:{value:null},uFrame:{value:new THREE.Vector4(0,0,1,1)},uTexel:{value:new THREE.Vector2(1/256,1/256)},
        uTime:{value:0},uKind:{value:1}},vertexShader:FOIL_VERTEX,fragmentShader:FOIL_FRAGMENT});
    const foil=new THREE.Mesh(spriteMesh.geometry,foilMaterial);
    foil.frustumCulled=false;foil.renderOrder=RANCH_GRADE_AURA.renderOrder;foil.name='ranch-grade-foil';
    const ringMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending,
      side:THREE.DoubleSide,toneMapped:false,uniforms:{uColor:{value:new THREE.Color()},uMark:{value:new THREE.Color()},uMarks:{value:0},uTurn:{value:0}},vertexShader:RING_VERTEX,fragmentShader:RING_FRAGMENT});
    const ring=new THREE.Mesh(ringGeometry,ringMaterial);
    ring.frustumCulled=false;ring.renderOrder=2;ring.name='ranch-grade-ring';
    scene.add(foil,ring);
    const item={foil,ring,foilMaterial,ringMaterial,geometry:spriteMesh.geometry};items.set(key,item);return item;
  }
  /** `spriteItem` is the ranch sprite pair for `key` ({mesh}); `entry`, `bounds`, `pixelScale` place the ring like the selection ring. */
  function sync(key,spriteItem,entry,bounds,pixelScale,syncView=view){
    let grade=null;try{grade=getGrade(key);}catch{grade=null;}
    const look=gradeAuraLook(grade,time*1000,{reducedMotion:reducedMotion()});
    const mesh=spriteItem?.mesh,map=mesh?.material?.map;
    if(!look||!mesh?.visible||!map||!entry?.root?.visible)return null;
    let item=items.get(key);
    if(item&&item.geometry!==mesh.geometry){drop(key,item);item=null;}
    if(!item)item=make(key,mesh);
    normal.set(0,0,1).applyQuaternion(mesh.quaternion);
    item.foil.quaternion.copy(mesh.quaternion);item.foil.scale.copy(mesh.scale);
    item.foil.position.copy(mesh.position).addScaledVector(normal,RANCH_GRADE_AURA.front);
    const u=item.foilMaterial.uniforms,uv=mesh.geometry.attributes.uv.array;
    let u0=Infinity,v0=Infinity,u1=-Infinity,v1=-Infinity;
    for(let i=0;i<uv.length;i+=2){u0=Math.min(u0,uv[i]);u1=Math.max(u1,uv[i]);v0=Math.min(v0,uv[i+1]);v1=Math.max(v1,uv[i+1]);}
    u.uMap.value=map;u.uFrame.value.set(u0,v0,u1-u0,v1-v0);
    const img=map.image,w=img?.width||256,h=img?.height||256;
    // One art pixel is several source pixels in the chibi atlas; sample about two for the outline.
    u.uTexel.value.set(2/w,2/h);u.uTime.value=look.time;u.uKind.value=look.kind;
    item.foil.visible=look.kind>0;
    const placement=ranchSelectionRingPlacement(entry,bounds,pixelScale,syncView);
    if(placement){
      const radius=placement.radius*1.05/RANCH_SELECTION_RING.radiusScale;
      item.ring.position.set(placement.center.x,placement.center.y-RANCH_SELECTION_RING.lift+RANCH_GRADE_AURA.ringLift,placement.center.z);
      item.ring.scale.set(radius,1,radius);const r=item.ringMaterial.uniforms;r.uColor.value.setHex(look.ring);
      r.uMarks.value=look.crest?.marks??0;if(look.crest){r.uMark.value.setHex(look.crest.mark);r.uTurn.value=look.crest.turn;}item.ring.visible=true;
    }
    item.seen=true;item.grade=look.grade;item.glow=look.crest?.key??null;
    return look;
  }
  function animate(deltaMS,{still=false}={}){if(!still)time+=Math.min(50,Math.max(0,deltaMS))/1000;}
  function drop(key,item){scene.remove(item.foil,item.ring);item.foilMaterial.dispose();item.ringMaterial.dispose();items.delete(key);}
  function prune(){for(const [key,item] of items)if(!item.seen)drop(key,item);}
  function dispose(){for(const [key,item] of [...items])drop(key,item);ringGeometry.dispose();}
  function diagnostics(){return [...items].filter(([,item])=>item.seen).map(([key,item])=>({key,grade:item.grade,glow:item.glow,foil:item.foil.visible,ring:item.ring.visible}));}
  const count=()=>{let n=0;for(const item of items.values())if(item.seen)n++;return n;};
  return {reset,sync,animate,prune,dispose,diagnostics,count};
}
