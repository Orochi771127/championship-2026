// Build-time transport only. Source/dev imports have no external delivery;
// the explicit external-character build injects its verified immutable release.
// Character IDs, logical paths, manifests and animation bytes stay unchanged.
import publicPlaytest from '../../src/data/championship/public-playtest-runtime.v1.json' with { type: 'json' };
const compiledDelivery = typeof __CM_CHARACTER_DELIVERY__ === 'undefined' ? null : __CM_CHARACTER_DELIVERY__;
export const CHARACTER_ASSET_PREFIX = 'assets/production/characters/';
const ASSET_ORIGIN = publicPlaytest.assetOrigin ?? publicPlaytest.origin;
const GAME_LOCATIONS = Object.freeze([
  Object.freeze({ origin: publicPlaytest.origin, basePath: publicPlaytest.basePath }),
  ...(Array.isArray(publicPlaytest.legacyOrigins)
    ? publicPlaytest.legacyOrigins.filter(row => row?.origin && typeof row.basePath === 'string').map(row => Object.freeze({ origin: row.origin, basePath: row.basePath }))
    : [])
]);
const safePath = value => typeof value === 'string' && /^[A-Za-z0-9_.\/-]+$/.test(value)
  && value.split('/').every(part => part && part !== '.' && part !== '..');

export function validateCharacterAssetDelivery(value) {
  if (value === null) return null;
  if (!value || value.schemaVersion !== 1 || value.assetPrefix !== CHARACTER_ASSET_PREFIX
    || Object.keys(value).some(key => !['schemaVersion', 'assetPrefix', 'assetBaseUrl', 'localPaths', 'overlayAssetBaseUrl', 'overlayPaths'].includes(key)))
    throw Error('CHARACTER_ASSET_DELIVERY_SCHEMA');
  let base;
  try { base = new URL(value.assetBaseUrl); } catch { throw Error('CHARACTER_ASSET_DELIVERY_URL'); }
  if (base.origin !== ASSET_ORIGIN || base.username || base.password || base.search || base.hash
    || !/^\/cyber-partner-runtime-assets\/v\/[a-f0-9]{40}\/$/.test(base.pathname)
    || base.href !== value.assetBaseUrl) throw Error('CHARACTER_ASSET_DELIVERY_URL');
  if (value.localPaths !== undefined && (!Array.isArray(value.localPaths)
    || new Set(value.localPaths).size !== value.localPaths.length
    || value.localPaths.some(file => !safePath(file) || !file.startsWith(CHARACTER_ASSET_PREFIX)
      || !/\.(?:json|png|webp|jpe?g|gif|svg)$/.test(file)))) throw Error('CHARACTER_ASSET_LOCAL_PATHS');
  const overlayEnabled=value.overlayAssetBaseUrl!==undefined||value.overlayPaths!==undefined;
  if(overlayEnabled){
    let overlay;
    try { overlay=new URL(value.overlayAssetBaseUrl); } catch { throw Error('CHARACTER_ASSET_OVERLAY_URL'); }
    if(overlay.origin!==ASSET_ORIGIN||overlay.username||overlay.password||overlay.search||overlay.hash
      ||!/^\/cyber-partner-runtime-assets\/neutral\/[a-f0-9]{40}\/$/.test(overlay.pathname)
      ||overlay.href!==value.overlayAssetBaseUrl)throw Error('CHARACTER_ASSET_OVERLAY_URL');
    if(!Array.isArray(value.overlayPaths)||!value.overlayPaths.length
      ||new Set(value.overlayPaths).size!==value.overlayPaths.length
      ||value.overlayPaths.some(file=>!safePath(file)||!file.startsWith(CHARACTER_ASSET_PREFIX)
        ||!/\.(?:json|png|webp|jpe?g|gif|svg)$/.test(file)||(value.localPaths??[]).includes(file)))
      throw Error('CHARACTER_ASSET_OVERLAY_PATHS');
  }
  return Object.freeze({...value,...(overlayEnabled?{overlayPaths:Object.freeze([...value.overlayPaths])}:{}),...(value.localPaths ? {localPaths:Object.freeze([...value.localPaths])} : {})});
}

/** Maps only character paths on the approved game page; local/QA paths stay local. */
export function createCharacterAssetResolver(value) {
  const delivery = validateCharacterAssetDelivery(value);
  const local = new Set(delivery?.localPaths ?? []);
  const overlay = new Set(delivery?.overlayPaths ?? []);
  return function resolveCharacterAssetSrc(src, pageUrl = globalThis.location?.href) {
    if (!delivery || !pageUrl) return src;
    let page;
    try { page = new URL(pageUrl?.href ?? pageUrl); } catch { return src; }
    const matched = GAME_LOCATIONS.find(loc => page.origin === loc.origin && page.pathname.startsWith(loc.basePath));
    if (!matched || page.username || page.password) return src;
    const raw = src instanceof URL ? src.href : src;
    if (typeof raw !== 'string') throw Error('CHARACTER_ASSET_SOURCE_URL');
    // Reject normalization tricks before URL parsing hides dot segments.
    if (raw.includes(CHARACTER_ASSET_PREFIX)
      && (/[\\\0]/.test(raw) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(raw) || /%/i.test(raw)))
      throw Error('CHARACTER_ASSET_SOURCE_PATH');
    const url = new URL(raw, page);
    const logicalPrefix = matched.basePath + CHARACTER_ASSET_PREFIX;
    if (url.origin !== matched.origin || !url.pathname.startsWith(logicalPrefix)) return src;
    const relative = url.pathname.slice(matched.basePath.length);
    if (!safePath(relative) || url.search || url.hash || url.username || url.password)
      throw Error('CHARACTER_ASSET_SOURCE_PATH');
    // A release may add exact hash-selected files on the game site while keeping
    // the already published immutable library intact. No wildcard fallback.
    return local.has(relative) ? src : new URL(relative, overlay.has(relative)?delivery.overlayAssetBaseUrl:delivery.assetBaseUrl).href;
  };
}

export const characterAssetSrc = createCharacterAssetResolver(compiledDelivery);
export const characterAssetUrl = (src, pageUrl = globalThis.location?.href) =>
  new URL(characterAssetSrc(src, pageUrl), pageUrl).href;
/** Resolve a relative asset referenced by a character manifest against its logical path so local/external splits resolve independently. */
export const characterRelativeAssetUrl = (relativePath, logicalDocumentPath, pageUrl = globalThis.location?.href) =>
  characterAssetUrl(new URL(relativePath, new URL(logicalDocumentPath, pageUrl)).href, pageUrl);
