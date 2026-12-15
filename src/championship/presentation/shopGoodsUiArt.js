// SHOP_REVERSE_SPEC_v1.md:139-144; SHOP_REVERSE_CATALOG_118.csv:1-12.
// Display binding only. Record order 0,1,2,3 maps to item indices 0,1,3,2.
//
// The original public selection supplies every non-cage shop record. The four
// care goods also retain their exact public toolbar fallback outside that route.
import {publicRuntimeAsset} from './publicRuntimeAssets.js';
import {getShopRecord} from '../shop/shopCatalog.js';
import {originalShopItemArt, originalCareItemArt, originalToolbarArt} from './completedOriginalUi20261007.js';
import {getHuntCatalogItem} from '../hunt/loadout/huntEquipmentCatalog.js';

const goods = Object.freeze([
  {itemIndex:0, name:'飼料', icon:'feed'},
  {itemIndex:1, name:'蛋白質', icon:'protein'},
  {itemIndex:3, name:'傷藥', icon:'woundMedicine'},
  {itemIndex:2, name:'藥品', icon:'medicine'}
].map(Object.freeze));

export function shopGoodsPresentation(shopRecordIndex, baseUrl) {
  if (!Number.isSafeInteger(shopRecordIndex)) return null;
  const original = originalShopItemArt(shopRecordIndex,baseUrl);
  if(original){
    const record=getShopRecord(shopRecordIndex);
    if(record.itemIndex!==original.itemIndex || record.category!==original.category || (original.productItemId && record.productItemId!==original.productItemId))throw new Error("ORIGINAL_ITEM_BINDING_MISMATCH");
    // Feed is a product, not the toolbar's unselected tool. Use the exact
    // full-quantity meat cell drawn by the raising field, with its own size.
    // Keep the shop record identity and every other item's selected artwork.
    const care = shopRecordIndex===0 ? originalCareItemArt('meat',0,baseUrl) : null;
    const art = care ? {...original, ...Object.fromEntries(
      ['src','sha256','bytes','rasterSize','nativeSize','origin','density','assetId','frame'].map(key=>[key,care[key]]))} : original;
    return Object.freeze({...art,width:art.nativeSize[0],height:art.nativeSize[1],name:goods[shopRecordIndex]?.name??null,icon:goods[shopRecordIndex]?.icon??original.subcategory.toLowerCase(),backgroundPosition:"center",identityEvidence:"VERIFIED_BINARY",imageEvidence:"OWNER_SUPPLIED_ORIGINAL_LOCAL_REVIEW"});
  }
  const binding = goods[shopRecordIndex];
  if (!binding) return null;
  const record = getShopRecord(shopRecordIndex);
  if (record.category !== 'TRAINING_GOODS' || record.itemIndex !== binding.itemIndex) return null;
  // A shop row shows an item at rest, so it takes the rest pose, not the lit
  // one the rail uses for the tool currently in hand.
  const role = `${binding.icon}-rest`;
  const cell = publicRuntimeAsset(`art:toolbar:licensed:${role}`);
  const expectedSrc = `assets/production/toolbar/licensed-runtime-v1/${role}.png`;
  if(cell && cell.src !== expectedSrc) throw new Error('SHOP_TOOLBAR_PUBLIC_SELECTION_MISMATCH');
  return Object.freeze({name:binding.name, icon:binding.icon, itemIndex:binding.itemIndex,
    src:cell?.src ?? null,
    backgroundPosition:'center',
    identityEvidence:'VERIFIED_BINARY', imageEvidence:'OWNER_APPROVED_LICENSED_PIXEL_RUNTIME'});
}

// ITEM_ICON_STYLE_20261214: one icon style for every item. Where a screen shows an item as an icon (shop card,
// backpack, loadout, hunt dock, reward), the daily goods, the hunt tools and the plug-ins wear the redrawn icons,
// on every origin.
// shopGoodsPresentation keeps answering with the delivered 2026-10-07 art, which the ranch toolbar and the
// field still use.
const DAILY_GOODS_ICON = Object.freeze(['training_meat', 'protein_booster', 'wound_medicine', 'medicine_capsule']
  .map(name => `assets/production/items/digital-metals-r1/${name}_160.webp`));
function redrawnItemIcon(shopRecordIndex) {
  if (shopRecordIndex >= 0 && shopRecordIndex <= 3) return DAILY_GOODS_ICON[shopRecordIndex];
  if (shopRecordIndex >= 4 && shopRecordIndex <= 52) return `assets/production/items/hunt-tools-r1/tool-${String(shopRecordIndex).padStart(2, '0')}_160.webp`;
  if (shopRecordIndex >= 53 && shopRecordIndex <= 82) return `assets/production/items/hunt-cartridges-r1/cartridge-${shopRecordIndex}.png`;
  return null;
}
export function shopItemIcon(shopRecordIndex, baseUrl) {
  const art = shopGoodsPresentation(shopRecordIndex, baseUrl);
  const src = Number.isSafeInteger(shopRecordIndex) ? redrawnItemIcon(shopRecordIndex) : null;
  if (!src) return art;
  return Object.freeze({ icon: 'plug', ...(art ?? {}), src, width: 40, height: 40, backgroundPosition: 'center' });
}

// Hunt, loadout and Shop share an equipped item's canonical identity. A class
// such as ENTRAP is not an icon identity: it may hold meat, a toy or a light.
export function huntToolIconPresentation(tool, baseUrl) {
  if (tool?.id === 'HAND') return originalToolbarArt('hand', baseUrl);
  const item = getHuntCatalogItem(tool?.itemId);
  if (!item || item.kind !== 'EQUIPMENT' || item.equipmentClass !== tool.id
    || (Number.isSafeInteger(tool.shopRecordIndex) && tool.shopRecordIndex !== item.shopRecordIndex)) return null;
  return shopGoodsPresentation(item.shopRecordIndex, baseUrl);
}

// The icon a hunt slot shows: the hand keeps its toolbar key, every tool wears its redrawn icon.
export function huntToolIcon(tool, baseUrl) {
  const art = huntToolIconPresentation(tool, baseUrl);
  if (tool?.id === 'HAND') return art;
  const item = getHuntCatalogItem(tool?.itemId);
  if (!item || item.kind !== 'EQUIPMENT' || item.equipmentClass !== tool.id
    || (Number.isSafeInteger(tool.shopRecordIndex) && tool.shopRecordIndex !== item.shopRecordIndex)) return null;
  return shopItemIcon(item.shopRecordIndex, baseUrl);
}

export function supplementArt(id) {
  const name = id.slice('supply:'.length);
  // 高資質誘餌 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208) has its own icon since ITEM_ICON_STYLE_20261214.
  return 'assets/production/partner-supplements-r1/' + name + '.png';
}
