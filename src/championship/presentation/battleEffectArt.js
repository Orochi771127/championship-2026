import {loadPublicRenderDescriptor,validatePublicRenderDescriptor} from './publicRenderDescriptors.js';
// The native effect pool's cell geometry. Numeric animation/collision remain in the existing pool.
import publicPlaytest from '../../data/championship/public-playtest-runtime.v1.json' with {type:'json'};
export const BATTLE_EFFECT_ART_MANIFEST = 'assets/production/internal-faithful-baseline/battle-effects-v1/manifest.json';
export const BATTLE_EFFECT_ART_ID = 'art:vfx:battle-effects:local-reference:v1';

export function isLocalBattleEffectPreview(baseUrl) {
  try {
    const url = new URL(baseUrl);
    const local = ['http:', 'https:'].includes(url.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    // The Owner's publication instruction approves the primary playtest URL plus
    // any transition legacyOrigins. It does not relabel source assets as rights-verified.
    const locations = [
      { origin: publicPlaytest.origin, basePath: publicPlaytest.basePath },
      ...(Array.isArray(publicPlaytest.legacyOrigins) ? publicPlaytest.legacyOrigins : [])
    ];
    const approvedPlaytest = publicPlaytest.status === 'OWNER_AUTHORIZED_PUBLIC_PLAYTEST'
      && !url.username && !url.password
      && locations.some(loc => url.origin === loc.origin && url.pathname.startsWith(loc.basePath));
    return local || approvedPlaytest;
  } catch { return false; }
}

export function validateBattleEffectArt(manifest){return structuredClone(validatePublicRenderDescriptor(manifest,'battle-effects'));}

// REFERENCE_ATLAS_UNPUBLISHED_20261217: the registered entry is geometry, not a picture. Each cell says
// how large it is and where its origin lies; the pixels come from the Owner's shared atlas or from
// createRemadeEffectArt, which every battle wraps around this. A cell shown without them is empty.
export async function loadBattleEffectArt({PIXI, manifest, baseUrl = globalThis.location?.href}) {
  if (!isLocalBattleEffectPreview(baseUrl)) throw new Error('BATTLE_EFFECT_ART_LOCAL_PREVIEW_ONLY');
  const checked = validateBattleEffectArt(manifest);
  const cells = new Map(checked.cells.map(cell => [`${cell.bankId}:${cell.cell}`, {...cell, texture:PIXI.Texture.EMPTY}]));
  let disposal;
  return {
    assetId:checked.assetId,
    getCell:(bankId, cell) => cells.get(`${bankId}:${cell}`) ?? null,
    dispose() { cells.clear(); return disposal ??= Promise.resolve(); }
  };
}

export async function loadRegisteredBattleEffectArt({PIXI, baseUrl, fetchImpl = globalThis.fetch}) {
  if (!isLocalBattleEffectPreview(baseUrl)) return null;
  const manifest=await loadPublicRenderDescriptor('battle-effects',{baseUrl,fetchImpl});
  return loadBattleEffectArt({PIXI,manifest,baseUrl});
}
