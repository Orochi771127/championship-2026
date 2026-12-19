import { BOSS_FIELDS } from '../../modes/dataArena/dataArenaBossData.js';
import {createPixiAssetScope} from '../pixiCharacterRuntimeBundle.js';
import {loadPublicMetadata} from '../publicMetadata.js';
import {loadRuntimeMapArtField} from '../runtimeMapArtBundle.js';
import {withBattleFieldAmbient} from '../battleFieldAmbient.js';

export async function loadRelayMapArt({PIXI,map,quality,href,signal,fetchImpl,renderer}) {
  const scope=createPixiAssetScope(PIXI,href,{signal});
  let manifest=await loadPublicMetadata('battle-original',{baseHref:href,signal,fetchImpl});
  if (map.bossCourt) {
    // The full MAP_ART_RENDER_V1 texture includes both the court and the
    // wings, even on low quality. Never add this field to the versus pool.
    const fieldId = map.battleFieldId;
    const {src,sha256,particles,lamps} = BOSS_FIELDS[fieldId];
    const cloudTile = manifest.fields.find(f=>f.ambient?.cloudTile)?.ambient.cloudTile;
    manifest = {...manifest, fields:[{
      fieldId, worldWidthPx:3456, worldHeightPx:2240, nativeWidthPx:864, nativeHeightPx:560,
      visualRole:'BATTLE_ARENA', gameplayBinding:'EXTERNAL_EXISTING_RUNTIME',
      gateMapping:'UNBOUND_EXPLICIT_FIELD_ID_REQUIRED', collisionBinding:'EXTERNAL_NOT_IN_ART_BUNDLE',
      frames:[{src,sha256,durationMs:null}],
      ambient:{kind:'R1_POLISH_R2',clouds:.09,cloudTile,particles,emitters:{lamps:lamps.map(([x,y])=>[x+896,y+576])}}
    }]};
  }
  let art=await loadRuntimeMapArtField({PIXI:scope,manifest,fieldId:map.battleFieldId});
  const fieldTexture = art.displayObject.texture;
  // The hill has only the cloud tile and petals on low. Other low-tier fields use the composite. The shared renderer's pooled
  // alpha-mask filter can retain a disposed BindGroup across screen leases.
  // High tier uses the existing single-pass mesh path; omit the lagoon's
  // sprite-mask caustics, retaining its approved water, foam and palm art.
  try { if((quality!=='low'||map.bossCourt)&&renderer?.type===PIXI.RendererType?.WEBGL&&art.field.ambient) {
    const {waterMask,caustics,...ambient}=art.field.ambient;
    art=await withBattleFieldAmbient({PIXI:scope,art:{...art,field:{...art.field,ambient}},quality,renderer});
  } }
  catch(error) { await art.dispose();throw error; }
  if (map.bossCourt) {
    // Register the projected lip, not the centre of the camera sensor.
    for (const layer of [art.displayObject,art.foregroundObject]) if(layer) {
      layer.scale.set(1.25);
      layer.position.set(map.cols*map.cell/2-1728*1.25,map.rows*map.cell/2-1205*1.25);
    }
  }
  let disposed=false;
  return {manifest:{kind:'RELAY_BATTLE',id:map.battleFieldId,portrait:map.portrait},art,fieldTexture,propArt:new Map(),
    detach(){art.displayObject.parent?.removeChild(art.displayObject);art.foregroundObject?.parent?.removeChild(art.foregroundObject);},
    async dispose(){if(disposed)return;disposed=true;art.displayObject.parent?.removeChild(art.displayObject);art.foregroundObject?.parent?.removeChild(art.foregroundObject);await art.dispose();}};
}

export function mountRelayMapArt({environment,ground,objects,water}) {
  for(const child of water.removeChildren())child.destroy();
  const {art,manifest}=environment;
  const place=object=>{if(manifest.portrait){object.rotation=Math.PI/2;object.position.set(1088,0);}return object;};
  ground.addChild(place(art.displayObject));
  if(art.foregroundObject){objects.addChild(place(art.foregroundObject));art.foregroundObject.zIndex=Infinity;}
  let elapsed=0;
  return {update(view){const dt=Math.max(0,view.elapsed-elapsed)*1000;elapsed=view.elapsed;if(!view.reducedMotion)art.update(dt);},
    diagnostics(){return {id:manifest.id,portrait:manifest.portrait,...art.getDiagnostics()};}};
}
