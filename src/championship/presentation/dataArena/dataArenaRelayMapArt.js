import { BOSS_FIELDS } from '../../modes/dataArena/dataArenaBossData.js';
import {createPixiAssetScope} from '../pixiCharacterRuntimeBundle.js';
import {loadPublicMetadata} from '../publicMetadata.js';
import {loadRuntimeMapArtField} from '../runtimeMapArtBundle.js';
import {BATTLE_FIELD_CANVASES,BATTLE_FIELD_ROOT,withBattleFieldAmbient} from '../battleFieldAmbient.js';
import {createDataArenaGroundMarks} from './dataArenaGroundMarks.js';
import {dataArenaMoveElement} from './dataArenaElementFx.js';

/** Chips of the field's own ground, [light, middle, dark] per piece. A field that stands in water splashes and has no holes. */
const GROUND_CHIPS=Object.freeze({
  bm01:[['#f0cf95','#c99a5c','#7d5430'],['#d9b077','#a97640','#5f3d20']],
  bm02:[['#b9e06a','#6fae3f','#3d6b26'],['#c99a5f','#8a5c34','#4e311a']],
  bm03:[['#a3938b','#6a5a5b','#33272b'],['#ffcf6a','#f0641c','#7a2410']],
  bm04:[['#ffffff','#a6ecf0','#3fa9cf'],['#eafffb','#7fdce4','#2b86b8']],
  bm05:[['#ffffff','#b8e4f7','#5fa8d6'],['#e6f8ff','#8fcdee','#3f86bd']],
  bm06:[['#ffe9b4','#e6b96c','#a8692f'],['#f3d08a','#c9924c','#83521f']],
  bm07:[['#d5dcff','#8089b8','#3a4274'],['#c8fbff','#5bd3ef','#256a9c']],
  bm08:[['#b9caea','#6f86b0','#33415f'],['#8fd0bc','#4f9a86','#27505a']],
  bm09:[['#f6e2b4','#cba974','#7d6240'],['#e4cb9b','#b3925f','#6b5030']],
  bm10:[['#ffc48c','#e28646','#8a3f1e'],['#f4b27a','#c8622c','#6d2f14']],
  bm11:[['#a5e07a','#57b849','#2c6b2a'],['#b98a58','#7a5530','#432c16']]
});
/** How dark the cracks of each broken ground are (from, to): they run on past the broken middle. The lagoon has none. */
const GROUND_CRACKS=Object.freeze({bm01:[.31,.40],bm02:[.31,.40],bm03:[.54,.44],bm04:[0,.001],bm05:[.27,.50],bm06:[.36,.44],bm07:[.62,.54],bm08:[.11,.235],bm09:[.33,.49],bm10:[.26,.34],bm11:[.26,.34]});
const groundRecord=fieldId=>{const id=/^field_(bm\d\d)_01$/.exec(fieldId??'')?.[1];return id&&GROUND_CHIPS[id]?{id,root:`${BATTLE_FIELD_ROOT}/${id}`,chips:GROUND_CHIPS[id],holes:id!=='bm04'}:null;};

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
  // Natural ice never opens and lava never cools in a 3v3 match (only the automatic battle has those rules): their four pictures stay on the shelf.
  try { if(renderer?.type===PIXI.RendererType?.WEBGL&&art.field.ambient) {
    const {waterMask,caustics,iceStates,lavaStates,...ambient}=art.field.ambient;
    if(quality!=='low'||map.bossCourt) art=await withBattleFieldAmbient({PIXI:scope,art:{...art,field:{...art.field,ambient}},quality,renderer});
  } }
  catch(error) { await art.dispose();throw error; }
  if (map.bossCourt) {
    // Register the projected lip, not the centre of the camera sensor.
    for (const layer of [art.displayObject,art.foregroundObject]) if(layer) {
      layer.scale.set(1.25);
      layer.position.set(map.cols*map.cell/2-1728*1.25,map.rows*map.cell/2-1205*1.25);
    }
  }
  // Extra pictures of this field. None of them may stop a match: what fails to load is simply not shown.
  const extra={},held=[],record=map.bossCourt?null:groundRecord(map.battleFieldId);
  if(record){
    const load=async(key,file)=>{const src=`${record.root}/${file}`;try{extra[key]=await scope.Assets.load(src);held.push(src);if(extra[key]?.source)extra[key].source.scaleMode='linear';}catch{extra[key]=null;}};
    const low=quality==='low';
    await Promise.all([load('sheet',low?'ground-low.webp':'ground.webp'),record.holes&&load('holes','holes.webp'),low&&load('canvas','canvas-low.webp')]);
  }
  let disposed=false;
  return {manifest:{kind:'RELAY_BATTLE',id:map.battleFieldId,portrait:map.portrait,artPad:map.artPad??0,bleed:pictureBleed(map)},art,fieldTexture,propArt:new Map(),PIXI,renderer,record,extra,
    detach(){art.displayObject.parent?.removeChild(art.displayObject);art.foregroundObject?.parent?.removeChild(art.foregroundObject);},
    async dispose(){if(disposed)return;disposed=true;art.displayObject.parent?.removeChild(art.displayObject);art.foregroundObject?.parent?.removeChild(art.foregroundObject);await art.dispose();await Promise.allSettled(held.map(src=>scope.Assets.unload(src)));}};
}

/** How far (world px) the field's wide picture reaches past the grid on each side; the camera may look that far. */
function pictureBleed(map) {
  const c=map.bossCourt?null:BATTLE_FIELD_CANVASES[map.battleFieldId], pad=map.artPad??0;
  return c?{x:c.offsetX-pad,y:c.offsetY-pad}:null;
}

export function mountRelayMapArt({environment,ground,objects,water,reducedMotion=false,waterAt=null}) {
  for(const child of water.removeChildren())child.destroy();
  const {art,manifest,PIXI,extra={},record}=environment;
  // The picture's own play area starts `artPad` px inside the grid (the 3v3 range reaches past it on every side).
  const pad=manifest.artPad??0;
  const place=object=>{if(manifest.portrait){object.rotation=Math.PI/2;object.position.set(1088+pad,pad);}else if(pad)object.position.set(pad,pad);return object;};
  // The saver tier has no wide canvas; the 3v3 range reaches past the small picture, so a half-size one lies under it.
  let wide=null;
  if(extra.canvas){const c=BATTLE_FIELD_CANVASES[manifest.id];wide=new PIXI.Container({label:'battle arena canvas (saver)'});const s=new PIXI.Sprite(extra.canvas);s.position.set(-c.offsetX,-c.offsetY);s.width=c.widthPx;s.height=c.heightPx;wide.addChild(s);ground.addChild(place(wide));}
  ground.addChild(place(art.displayObject));
  const floor=record&&extra.sheet?new PIXI.Container({label:'battle ground marks'}):null;
  if(floor)ground.addChild(place(floor));
  const marks=floor?createDataArenaGroundMarks({PIXI,renderer:environment.renderer,layer:floor,front:objects,sheet:extra.sheet,holes:extra.holes?{texture:extra.holes}:null,chips:record.chips,crack:GROUND_CRACKS[record.id],soot:!['bm04','bm05'].includes(record.id),
    elementOf:id=>dataArenaMoveElement(id),reducedMotion,waterAt,toPicture:manifest.portrait?(x,y)=>[y-pad,1088+pad-x]:(x,y)=>[x-pad,y-pad]}):null;
  if(art.foregroundObject){objects.addChild(place(art.foregroundObject));art.foregroundObject.zIndex=Infinity;}
  let elapsed=0;
  return {paintsIce:record?.id==='bm05',update(view){const dt=Math.max(0,view.elapsed-elapsed)*1000;elapsed=view.elapsed;if(!view.reducedMotion)art.update(dt);marks?.update(view.elapsed,view.arena,view.rise);},
    observe(event){marks?.observe(event);if(event.type==='ULT_CAST')art.react?.(1);else if(event.type==='SHOCKWAVE_START'||event.type==='LEAP_SLAM_HIT'||event.type==='BURROW_ERUPT')art.react?.(.55);},
    dispose(){marks?.dispose();},
    diagnostics(){return {id:manifest.id,portrait:manifest.portrait,ground:marks?.diagnostics()??null,...art.getDiagnostics()};}};
}
