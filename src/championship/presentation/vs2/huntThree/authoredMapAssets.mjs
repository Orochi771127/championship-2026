import {verifiedExternalBytes,validateIdentity} from './externalMapAssets.mjs';
import {ownDracoLifecycle} from './dracoLifecycle.mjs';
import {abortable} from './lifecycle.mjs';
import {actorWorldBounds} from './actorBounds.mjs';
import {projectionForManifest} from './projection.mjs';
import {loadSceneKit} from './sceneKit.mjs';
import {huntSunFrom} from './hd2dLook.mjs';
import {addRootedWindWeights,createHuntWind} from './wind.mjs';

export function configureAuthoredLighting({manifest,scene,ambient,sun,night=false}){
  const from=huntSunFrom(manifest.map,night?'_02':'_01');
  ambient.color.set(0xdce9ff);ambient.groundColor.set(0x574f3e);ambient.intensity=night?.45:.8;
  sun.color.set(night?0x9eb8ff:0xfff1db);sun.intensity=night?.65:1.7;
  const center=projectionForManifest(manifest).ground(1440,1440);
  sun.position.set(center[0]+from[0],from[1],center[2]+from[2]);sun.target.position.set(...center);scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-80;sun.shadow.camera.right=80;sun.shadow.camera.top=80;sun.shadow.camera.bottom=-80;
  sun.shadow.camera.near=.1;sun.shadow.camera.far=250;sun.shadow.bias=-.001;sun.shadow.normalBias=.05;
}

// Adapter for the self-contained material GLBs in the reviewed authoring batch.
// Rendering and actor ownership remain in the existing shared Three/Pixi pass.
export async function loadAuthoredMapAssets({THREE,GLTFLoader,DRACOLoader,dracoDecoderPath,manifest,fieldId,baseUrl,signal,disposer}){
  if(manifest.schema!=='HUNT_AUTHORED_MAP.v1'||!manifest.fields.includes(fieldId)
    ||!['hm01','hm02','hm03','hm04','hm05','hm06','hm08','hm09','hm10','hm11','hm13','hm14','hm15','hm16','hm17','hm18'].includes(manifest.map))throw Error('HUNT_AUTHORED_FIELD_MISMATCH');
  validateIdentity(manifest.glb);
  const manager=new THREE.LoadingManager();
  manager.setURLModifier(url=>{if(url.startsWith('blob:')||url.startsWith('data:'))return url;throw Error('HUNT_AUTHORED_EXTERNAL_RESOURCE');});
  const decoder=ownDracoLifecycle(new DRACOLoader().setDecoderPath(dracoDecoderPath).setWorkerLimit(1),THREE.REVISION).loader;
  const loader=new GLTFLoader(manager).setDRACOLoader(decoder);
  const abortDecoder=()=>decoder.dispose();signal?.addEventListener('abort',abortDecoder,{once:true});
  let gltf=null,prototypes=null,kit=null,treeWind=null;const textures=[];
  try{
    const parse=async asset=>abortable(loader.parseAsync(await verifiedExternalBytes(asset,baseUrl,signal),''),signal,disposer.gltf);
    gltf=await parse(manifest.glb);
    if(manifest.map==='hm13'){
      const frost=frostIceEdges(THREE,gltf.scene,manifest.projection);
      if(frost)textures.push(frost);
    }
    if(manifest.treePrototypes){
      prototypes=await parse(manifest.treePrototypes);
      const placements=JSON.parse(new TextDecoder().decode(await verifiedExternalBytes(manifest.treeInstances,baseUrl,signal)));
      // The crowns sway a little, rooted at the trunk; their shade stays as it was drawn (wind.mjs).
      treeWind=createHuntWind({THREE,fieldId});const swaying=new Set();
      if(placements.coordinateSpace!=='glTF_Y_UP'||placements.instances.length!==manifest.instanceCount)throw Error('HUNT_AUTHORED_INSTANCE_CONTRACT');
      for(const prototype of placements.prototypes){
        const root=prototypes.scene.getObjectByName(prototype.nodeName);
        if(!root)throw Error('HUNT_AUTHORED_PROTOTYPE_MISSING');
        root.updateWorldMatrix(true,true);
        const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
        const records=placements.instances.filter(row=>row.prototype===prototype.id);
        root.traverse(mesh=>{
          if(!mesh.isMesh||!records.length)return;
          // Clone ownership so unloading prototypes cannot dispose live batches.
          const geometry=mesh.geometry.clone();addRootedWindWeights(THREE,geometry);if(!swaying.has(mesh.material)){swaying.add(mesh.material);treeWind.attach(mesh.material);}
          const batch=new THREE.InstancedMesh(geometry,mesh.material,records.length);
          const relative=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
          records.forEach((row,index)=>{
            if(row.position?.length!==3||row.scale?.length!==3||!row.position.every(Number.isFinite)||!row.scale.every(n=>Number.isFinite(n)&&n>0))throw Error('HUNT_AUTHORED_INSTANCE_TRANSFORM');
            const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...row.position),new THREE.Quaternion(),new THREE.Vector3(...row.scale));
            batch.setMatrixAt(index,matrix.multiply(relative));
          });
          batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();gltf.scene.add(batch);
        });
      }
      // Retain the prototype scene as an invisible owned child for one disposer.
      prototypes.scene.visible=false;gltf.scene.add(prototypes.scene);prototypes=null;
    }
    let heights=null;
    if(manifest.groundHeights){
      const grid=JSON.parse(new TextDecoder().decode(await verifiedExternalBytes(manifest.groundHeights,baseUrl,signal)));
      if(grid.width!==180||grid.height!==180||grid.tileSize!==16)throw Error('HUNT_AUTHORED_HEIGHT_GRID');
      heights=new Map(grid.heights.map(([x,y,h])=>{if(![x,y,h].every(Number.isFinite))throw Error('HUNT_AUTHORED_HEIGHT_VALUE');return [y*180+x,h];}));
    }else if(!Number.isFinite(manifest.flatSupport?.height)||!Array.isArray(manifest.flatSupport.exclusions))throw Error('HUNT_AUTHORED_SUPPORT_CONTRACT');
    const verifiedSourceId=`terrain-props.glb SHA256 ${manifest.glb.sha256}`;
    const resolveSupport=({wild,node,view})=>{
      const box=actorWorldBounds(wild,node,32),visible=view.visibleMapRect??view.viewRect;
      if(visible&&(box.right<visible.left||box.left>visible.right||box.bottom<visible.top||box.top>visible.bottom))return {verifiedSourceId,groundHeight:0,offscreen:true};
      // Owner 2026-10-27: one creature on an unmeasured cell (cliff, lava edge,
      // an exclusion, just off the grid) used to send the whole map back to 2D.
      // It now stands at the nearest measured height within 4 tiles, else the flat plane.
      if(!heights)return {verifiedSourceId:manifest.flatSupport?.exclusions.some(r=>box.left<=r.right&&box.right>=r.left&&box.top<=r.bottom&&box.bottom>=r.top)
        ?`FLAT_EXCLUSION_FALLBACK ${manifest.glb.sha256}`:verifiedSourceId,groundHeight:manifest.flatSupport.height};
      const tx=Math.min(179,Math.max(0,Math.floor(wild.worldX/16))),ty=Math.min(179,Math.max(0,Math.floor(wild.worldY/16)));
      const exact=heights.get(ty*180+tx);
      if(Number.isFinite(exact))return {verifiedSourceId,groundHeight:exact};
      for(let r=1;r<=4;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
        const near=heights.get(Math.min(179,Math.max(0,ty+dy))*180+Math.min(179,Math.max(0,tx+dx)));
        if(Number.isFinite(near))return {verifiedSourceId:`NEAREST_HEIGHT_FALLBACK ${manifest.groundHeights.sha256}`,groundHeight:near};
      }
      return {verifiedSourceId:`GROUND_PLANE_FALLBACK ${manifest.groundHeights.sha256}`,groundHeight:0};
    };
    // The lava is drawn by liquidFlow.mjs since 2026-12-23: its two stills are not uploaded any more.
    if(manifest.lavaPhase){
      const materials=new Set();gltf.scene.traverse(mesh=>{for(const m of [].concat(mesh.material??[]))if(m.name===manifest.lavaPhase.material)materials.add(m);});
      if(!materials.size)throw Error('HUNT_LAVA_MATERIAL_MISSING');
      for(const m of materials){for(const t of new Set([m.map,m.emissiveMap]))if(t)disposer.texture(t);m.map=m.emissiveMap=null;}
    }
    gltf.scene.traverse(mesh=>{if(mesh.isMesh){mesh.castShadow=true;mesh.receiveShadow=true;}});
    // A remade map (2026-12-23): its parts, their places and the painted ground come as a kit; the GLB is only the land.
    if(manifest.kit)kit=await loadSceneKit({THREE,manifest,map:projectionForManifest(manifest),fieldId,root:gltf.scene,parse,bytes:asset=>verifiedExternalBytes(asset,baseUrl,signal),signal,disposer,textures,toSun:huntSunFrom(manifest.map,fieldId)});
    signal?.throwIfAborted();
    return {gltf,resolveSupport,field:{clearColor:manifest.clearColor},textures,materialOwners:[],selectPhase:()=>{},treeWind,kit,releaseDecodedFrames:kit?.releaseDecodedFrames,stats:{assetVersion:manifest.assetVersion}};
  }catch(error){kit?.dispose();treeWind?.dispose();disposer.gltf(gltf);disposer.gltf(prototypes);textures.forEach(disposer.texture);throw error;}
  finally{signal?.removeEventListener('abort',abortDecoder);decoder.dispose();}
}

// HM13's flat ice tiles share vertices with neither the snow nor adjacent chunks.
// Build one bilinear coverage map from their top faces. Internal chunk seams disappear,
// while a soft snowy lip stays inside the existing ice footprint. No new surface or hit area.
export function frostIceEdges(THREE, root, projection) {
  const size = projection.worldWidthPx / 16;
  if (size !== 180 || projection.worldHeightPx !== 2880 || projection.elevationDegrees !== 55) return null;
  const map = projectionForManifest({schema: 'HUNT_AUTHORED_MAP.v1', projection});
  const k = map.k / 16, kz = k * map.s, half = size / 2;
  const cells = new Uint8Array(size * size);
  const materials = new Set();
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.material?.name !== 'HM13 frozen dry ice') return;
    const {index, attributes: {position}} = mesh.geometry;
    if (!index || !position) return;
    // Authored ground is in map coordinates. Skip raised crack detail and vertical faces.
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
      if (Math.max(Math.abs(position.getY(a)), Math.abs(position.getY(b)), Math.abs(position.getY(c))) > 0.001) continue;
      const x = Math.floor(half + k * (position.getX(a) + position.getX(b) + position.getX(c)) / 3);
      const y = Math.floor(half + kz * (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3);
      if (x >= 0 && x < size && y >= 0 && y < size) cells[y * size + x] = 255;
    }
    materials.add(mesh.material);
  });
  if (!cells.includes(255)) return null;
  const mask = new THREE.DataTexture(cells, size, size, THREE.RedFormat);
  mask.minFilter = mask.magFilter = THREE.LinearFilter;
  mask.needsUpdate = true;
  for (const material of materials) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey;
    material.customProgramCacheKey = function () { return key.call(this) + '|hm13-ice-rim-v1'; };
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.iceCoverage = {value: mask};
      shader.uniforms.iceScale = {value: new THREE.Vector2(k / size, kz / size)};
      shader.vertexShader = 'varying vec2 vIceUv;\nuniform vec2 iceScale;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvIceUv = position.xz * iceScale + 0.5;');
      shader.fragmentShader = 'varying vec2 vIceUv;\nuniform sampler2D iceCoverage;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
          float cover = texture2D(iceCoverage, vIceUv).r;
          float edge = 1.0 - smoothstep(0.48, 0.96, cover);
          float rim = 1.0 - smoothstep(0.48, 0.68, cover);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.65, 0.90), edge * 0.66);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.91, 1.0), rim * 0.78);`);
    };
  }
  return mask;
}
