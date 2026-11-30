import * as THREE from '../../../node_modules/three/build/three.module.js';
import {GRADE_AURA_SHAPE,gradeAuraLook} from './gradeAura.js';

// Grade aura on the ranch (Owner 2026-12-01): a soft glow quad just behind an owned partner's
// sprite -- S a faint gold, UR a faint turning rainbow. It shares the sprite's billboard turn and
// sits a hair behind it, so the body always draws over it; additive, no depth write.
const AURA_VERTEX='varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const AURA_FRAGMENT=`varying vec2 vUv; uniform vec3 uColor; uniform float uAlpha;
  void main(){
    vec2 p=(vUv-0.5)*2.0;float r=length(p);if(r>1.0)discard;
    float a=uAlpha*(1.0-smoothstep(0.0,1.0,r))*(0.6+0.4*(1.0-r));
    gl_FragColor=vec4(uColor*a,a);
    #include <colorspace_fragment>
  }`;
export const RANCH_GRADE_AURA=Object.freeze({behind:.03,renderOrder:3});

export function createRanchGradeAuras(scene,{getGrade=()=>null,reducedMotion=()=>false}={}){
  const geometry=new THREE.PlaneGeometry(1,1),items=new Map();let time=0;
  const normal=new THREE.Vector3();
  function reset(){for(const item of items.values()){item.seen=false;item.mesh.visible=false;}}
  /** `spriteItem` is the ranch sprite pair for `key` ({mesh}); the aura follows its world quad. */
  function sync(key,spriteItem,entry){
    let grade=null;try{grade=getGrade(key);}catch{grade=null;}
    const look=gradeAuraLook(grade,time*1000,{reducedMotion:reducedMotion()});
    const mesh=spriteItem?.mesh;
    if(!look||!mesh?.visible||!entry?.root?.visible)return null;
    let item=items.get(key);
    if(!item){
      const material=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending,
        side:THREE.DoubleSide,toneMapped:false,uniforms:{uColor:{value:new THREE.Color()},uAlpha:{value:0}},
        vertexShader:AURA_VERTEX,fragmentShader:AURA_FRAGMENT});
      const aura=new THREE.Mesh(geometry,material);
      aura.frustumCulled=false;aura.renderOrder=RANCH_GRADE_AURA.renderOrder;aura.name='ranch-grade-aura';
      scene.add(aura);item={mesh:aura,material};items.set(key,item);
    }
    const w=mesh.scale.x,h=mesh.scale.y,bottom=mesh.position.y-h/2;
    normal.set(0,0,1).applyQuaternion(mesh.quaternion);
    item.mesh.quaternion.copy(mesh.quaternion);
    item.mesh.position.copy(mesh.position).addScaledVector(normal,-RANCH_GRADE_AURA.behind);
    item.mesh.position.y=bottom+h*GRADE_AURA_SHAPE.centerUp;
    item.mesh.scale.set(Math.abs(w)*GRADE_AURA_SHAPE.width,h*GRADE_AURA_SHAPE.height,1);
    item.material.uniforms.uColor.value.setHex(look.color);
    item.material.uniforms.uAlpha.value=look.alpha;
    item.mesh.visible=true;item.seen=true;item.grade=look.grade;
    return look;
  }
  function animate(deltaMS,{still=false}={}){if(!still)time+=Math.min(50,Math.max(0,deltaMS))/1000;}
  function prune(){for(const [key,item] of items)if(!item.seen){scene.remove(item.mesh);item.material.dispose();items.delete(key);}}
  function dispose(){for(const item of items.values()){scene.remove(item.mesh);item.material.dispose();}items.clear();geometry.dispose();}
  function diagnostics(){return [...items].filter(([,item])=>item.seen).map(([key,item])=>({key,grade:item.grade,alpha:item.material.uniforms.uAlpha.value}));}
  const count=()=>{let n=0;for(const item of items.values())if(item.seen)n++;return n;};
  return {reset,sync,animate,prune,dispose,diagnostics,count};
}
