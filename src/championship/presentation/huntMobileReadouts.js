import {isOriginalRuntimeLocation} from './originalRuntimeLocation.js';
import acceptedManifest from '../../../assets/production/public-runtime/hunt-accepted.map.v1.json' with {type:'json'};
import threeFallbackManifest from '../../../assets/production/public-runtime/hunt-three-fallback.map.v1.json' with {type:'json'};
// Read-only projections for the continuous mobile Hunt screen.
// Daytime field thumbnails are previews, never the original field_image_icon.
import { validateRuntimeMapArtBundle } from './runtimeMapArtBundle.js';
import {nativeHuntAnalyzedFields,nativeHuntRadarMask,productHuntRadarMatches} from '../hunt/loadout/nativeHuntPluginRules.js';
import {uiText} from '../text/uiText.js';
import {speciesName} from '../text/zhHant.js';

const threeFallbackArt = validateRuntimeMapArtBundle(threeFallbackManifest);
const acceptedArt = validateRuntimeMapArtBundle(acceptedManifest);

// GATE_THUMBS_20261227: a card shows the map 104 px wide. The map itself is 2880 x 2880, about 32 MB once decoded: a phone
// that scrolled through all sixteen cards held 500 MB and iOS ended the page. These copies are 480 px, 0.9 MB each.
const FULL_MAPS = 'assets/production/hunt/three-fallback-20261023/', GATE_THUMBS = 'assets/production/hunt/gate-thumbs-20261227/';

export function huntGateThumbnail(gate,location=globalThis.location) {
  if(!isOriginalRuntimeLocation(location))return null;
  const dayFieldId = gate?.originalFields?.dayFieldId;
  const field = [threeFallbackArt, acceptedArt].map((art) => art.fields.find((entry) => entry.fieldId === dayFieldId)).find(Boolean);
  return field ? { src: (field.thumbnail ?? field.frames[0]).src.replace(FULL_MAPS, GATE_THUMBS), fieldId: field.fieldId,
    evidence: 'PRODUCTION_DAY_FIELD_PREVIEW' } : null;
}

export function huntTargetReadout(runtime, capabilities) {
  const target = runtime.getWildCreatures().find((wild) => wild.wildId === runtime.getSelectedWildId());
  if (!target) return null;
  const hpAllowed = capabilities?.analyzerFields?.includes('HP');
  return {
    selected: true,
    // No species identity or hidden stat leaks through the display seam.
    hp: hpAllowed && Number.isFinite(target.maxHp) ? String(target.maxHp) : '???',
    hpEvidence: hpAllowed ? target.hpEvidence : 'PLUGIN_GATED',
    generation: '???', family: '???', alignment: '???', personality: '???', capacity: '???',
    ...nativeHuntAnalyzedFields(target,capabilities?.analyzerFields),
    name:capabilities?.analyzerFields?.length?speciesName(target.speciesIndex,uiText('野生夥伴')):'???'
  };
}

export function huntPluginReadout(runtime,capabilities={}){
  const state=runtime.getToolState?.(),mask=nativeHuntRadarMask(capabilities.nativeRadarIndices);
  return {
    counters:(state?.tools??[]).filter(t=>capabilities.itemCounters?.includes(t.id)).map(t=>({id:t.id,quantity:t.quantity})),
    memory:capabilities.memoryReadout&&state?{usedG:state.usedG,maxG:state.maxG}:null,
    radar:capabilities.radar?runtime.getWildCreatures().filter(a=>Number.isInteger(a.speciesIndex)&&productHuntRadarMatches(a.speciesIndex,mask))
      .slice(0,24).map(a=>({wildId:a.wildId,x:a.worldX/runtime.world.worldWidthPx,y:a.worldY/runtime.world.worldHeightPx})):null
  };
}
