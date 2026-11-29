// Is a partner standing in the shade of a tree, a roof or a cliff? (batch 3 of the 2026-11-30
// grounding plan, for the 3D ranch and the 3D hunt.)
//
// Partners are unlit cards, so the props' shadows fell on the ground round them but never on
// them: a partner under a tree stayed in full sun. Once per scene the scenery (never the
// partners) is drawn from the sun into a small depth image and read back to memory once. Each
// frame a partner looks up its feet in it: when something lies between its feet and the sun,
// it is in shade, and its drawing darkens by up to `darken`, eased in and out.
//
// The depth image uses MeshDepthMaterial's basic packing (three r185 depth.glsl.js: red =
// 1 - fragment depth) from an orthographic camera, so depth is linear along the sun ray.
// Scenery opts in through `layer`; partners and their ground marks stay on layer 0 only.

export const SUN_SHADE=Object.freeze({size:512,darken:0.25,easeMs:150,biasUnits:0.6,layer:7});

/** Shade fraction 0..1 at sun-image texel (tx, ty) for a point at depth `depth` (0 = sun side). */
export function sunShadeAt(grid,size,tx,ty,depth,bias){
  let shaded=0,seen=0;
  for(let dy=-1;dy<=1;dy+=1)for(let dx=-1;dx<=1;dx+=1){
    const x=Math.round(tx)+dx,y=Math.round(ty)+dy;
    if(x<0||y<0||x>=size||y>=size)continue;
    seen+=1;
    // red = 255 x (1 - depth); 0 where nothing was drawn (cleared to black = farthest).
    const stored=1-grid[y*size+x]/255;
    if(stored<depth-bias)shaded+=1;
  }
  return seen?shaded/seen:0;
}

/** Ease `current` toward `target` over SUN_SHADE.easeMs. */
export function easeShade(current,target,dtMs){
  const k=Math.min(1,Math.max(0,dtMs)/SUN_SHADE.easeMs);
  return current+(target-current)*k;
}

/**
 * `objects`: the scenery roots (every mesh under them joins `layer`). `toSun`: a vector
 * pointing at the sun. Call `build()` once the scenery is in the scene and the renderer is
 * ready; `shadeAt(point)` is 0 before that and outside the image.
 */
export function createSunShade({THREE,renderer,scene,objects,toSun,size=SUN_SHADE.size,layer=SUN_SHADE.layer}){
  let camera=null,grid=null,bias=0,built=false,disposed=false,buildMs=0;
  const point=new THREE.Vector3();
  function build(){
    if(built||disposed||!renderer||!objects?.length)return false;
    const box=new THREE.Box3();
    for(const root of objects){root.updateMatrixWorld(true);box.expandByObject(root);root.traverse(o=>{if(o.isMesh)o.layers.enable(layer);});}
    if(box.isEmpty())return false;
    const start=globalThis.performance?.now?.()??0;
    const centre=box.getCenter(new THREE.Vector3()),radius=box.getSize(new THREE.Vector3()).length()/2+1;
    const dir=new THREE.Vector3(toSun.x,toSun.y,toSun.z).normalize();
    camera=new THREE.OrthographicCamera(-radius,radius,radius,-radius,0.1,radius*4);
    camera.position.copy(centre).addScaledVector(dir,radius*2);camera.lookAt(centre);
    // Tighten the frustum to the scenery's corners as seen from the sun: more depth precision.
    camera.updateMatrixWorld(true);
    const view=camera.matrixWorldInverse,c=new THREE.Vector3();let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,n=Infinity,f=-Infinity;
    for(let i=0;i<8;i+=1){
      c.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).applyMatrix4(view);
      l=Math.min(l,c.x);r=Math.max(r,c.x);b=Math.min(b,c.y);t=Math.max(t,c.y);n=Math.min(n,-c.z);f=Math.max(f,-c.z);
    }
    Object.assign(camera,{left:l-1,right:r+1,bottom:b-1,top:t+1,near:Math.max(0.01,n-1),far:f+1});
    camera.updateProjectionMatrix();camera.layers.set(layer);
    bias=SUN_SHADE.biasUnits/(camera.far-camera.near)+1/255;
    const target=new THREE.WebGLRenderTarget(size,size,{depthBuffer:true});
    const material=new THREE.MeshDepthMaterial({depthPacking:THREE.BasicDepthPacking});
    const before={target:renderer.getRenderTarget(),override:scene.overrideMaterial,background:scene.background,
      clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),autoShadow:renderer.shadowMap?.autoUpdate,
      scissor:renderer.getScissorTest?.()??false};
    try{
      scene.overrideMaterial=material;scene.background=null;
      if(renderer.shadowMap)renderer.shadowMap.autoUpdate=false;
      // A shared canvas may leave the scissor on (the hunt clips its map); the image needs all of it.
      renderer.setScissorTest?.(false);
      renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear(true,true,true);
      renderer.render(scene,camera);
      const pixels=new Uint8Array(size*size*4);
      renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
      grid=new Uint8Array(size*size);
      for(let i=0;i<grid.length;i+=1)grid[i]=pixels[i*4];
    }finally{
      renderer.setRenderTarget(before.target);renderer.setClearColor(before.clear,before.alpha);
      scene.overrideMaterial=before.override;scene.background=before.background;
      if(renderer.shadowMap)renderer.shadowMap.autoUpdate=before.autoShadow;
      renderer.setScissorTest?.(before.scissor);
      target.dispose();material.dispose();
    }
    built=true;buildMs=(globalThis.performance?.now?.()??0)-start;
    return true;
  }
  return Object.freeze({
    build,
    get ready(){return built&&!disposed;},
    /** 0 (sunlit) .. 1 (fully shaded) at a world point. */
    shadeAt(world){
      if(!built||disposed||!grid)return 0;
      point.set(world.x,world.y,world.z).project(camera);
      if(Math.abs(point.x)>1||Math.abs(point.y)>1)return 0;
      return sunShadeAt(grid,size,(point.x*.5+.5)*size-.5,(point.y*.5+.5)*size-.5,point.z*.5+.5,bias);
    },
    diagnostics:()=>Object.freeze({ready:built&&!disposed,size,buildMs:Math.round(buildMs),bias}),
    dispose(){disposed=true;grid=null;camera=null;}
  });
}
