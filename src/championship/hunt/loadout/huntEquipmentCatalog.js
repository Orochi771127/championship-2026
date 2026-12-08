import { AWAKENED_RADAR_NAMES } from "../../text/growthStageTerms.js";
// All 79 native Shop identities share the Shop's prices, unlocks and ownership.
// Functional rules come from ROM readers; display labels are localized prose.
import shop from "../../../data/championship/catalogs/shop.r1.json" with { type: "json" };
import native from "../../../data/championship/catalogs/hunt-tools.r1.json" with { type: "json" };
import { deepFreeze } from "../../contracts/championshipContracts.js";
import { HUNT_ANALYZER_FIELD_ORDER, HUNT_CHECKER_TARGETS } from "./huntLoadoutContract.js";
import { huntToolMaxOwned } from "../../shop/huntToolTiers.js";

const CLASSES = { ROPE:"ROPE", SHOT:"SHOT", WIRE:"WIRE", MEAT:"ENTRAP", DECOY:"ENTRAP",
  LIGHT:"ENTRAP", CAPTURE_TRAP:"DAMAGE_TRAP", BOMB:"DAMAGE_TRAP", MINE:"DAMAGE_TRAP" };
const LABELS = {
  // Written out (PL-015): the locale tables are keyed by these exact names.
  ROPE:["基礎捕捉繩 α", "基礎捕捉繩 β", "基礎捕捉繩 γ", "強化捕捉繩 α", "強化捕捉繩 β", "強化捕捉繩 γ",
    "高階捕捉繩 α", "高階捕捉繩 β", "高階捕捉繩 γ", "頂級捕捉繩 α", "頂級捕捉繩 β", "頂級捕捉繩 γ"],
  SHOT:["普通射擊 α", "普通射擊 β", "連發射擊 α", "連發射擊 β", "睡眠射擊 α", "睡眠射擊 β", "麻痺射擊 α", "麻痺射擊 β", "散彈 α", "散彈 β", "麻痺散彈 α", "麻痺散彈 β"],
  WIRE:["阻擋鋼索 α", "阻擋鋼索 β", "磁力鋼索 α", "磁力鋼索 β", "電擊鋼索 α", "電擊鋼索 β"],
  MEAT:["肉餌", "大型肉餌", "毒肉餌", "麻痺肉餌"], DECOY:["誘導玩具", "強化誘導玩具"],
  LIGHT:["黃色誘引燈", "藍色誘引燈"], BOMB:["爆破彈", "睡眠彈", "麻痺彈", "閃光彈"],
  MINE:["地雷", "大型地雷"], CAPTURE_TRAP:["捕捉陷阱", "強化捕捉陷阱"],
  ANALYZER:["世代分析", "種族分析", "陣營分析", "HP 分析", "性格分析", "容量分析", "世代／種族分析", "世代／種族／陣營分析", "完整分析"],
  CHECKER:["射擊數量", "鋼索數量", "誘引道具數量", "傷害陷阱數量", "全部道具數量"],
  RADAR_SEARCH:["幼年期雷達", "成長期雷達", "成熟期雷達", AWAKENED_RADAR_NAMES['zh-Hant'], "黑鐵陣營雷達", "心輝陣營雷達", "裂隙陣營雷達", "龍族雷達", "獸族雷達", "羽翼族雷達", "海淵族雷達", "星靈族雷達", "幽冥族雷達", "森羅族雷達", "機巧族雷達"],
  MEMORY_CHECKER:["記憶卡容量顯示"], MEMORY_CARD:["記憶卡 32G", "記憶卡 64G", "記憶卡 96G"]
};

// Reveal semantics are corroborated by the original item help. Radar filters
// retain native identities; presentation must not guess species ordinals.
function capability(row) {
  const i = row.itemIndex;
  if (row.subcategory === "ANALYZER") return { speciesIdentity:true, analyzerFields:
    i < 6 ? [HUNT_ANALYZER_FIELD_ORDER[i]] : i === 6 ? ["GENERATION", "FAMILY"]
      : i === 7 ? ["GENERATION", "FAMILY", "ALIGNMENT"] : [...HUNT_ANALYZER_FIELD_ORDER] };
  if (row.subcategory === "CHECKER") return { checkerTargets: i === 4
    ? HUNT_CHECKER_TARGETS.filter(v => v !== "ALL") : [HUNT_CHECKER_TARGETS[i]] };
  if (row.subcategory === "MEMORY_CHECKER") return { memoryReadout:true };
  if (row.subcategory === "RADAR_SEARCH") return { radar:true, nativeRadarIndex:i,
    filterDimension:i < 4 ? "GENERATION" : i < 7 ? "ALIGNMENT" : "FAMILY" };
  throw Error("NATIVE_HUNT_PLUGIN_KIND_INVALID");
}

const rows = shop.records.filter(row => ["HUNT_ITEMS", "PLUGINS"].includes(row.category));
if (rows.length !== 79 || rows.some(row => !row.productItemId)) throw Error("HUNT_SHOP_CATALOG_MAPPING_REQUIRED");
const items = rows.map(row => {
  const common = { itemId:row.productItemId, shopRecordIndex:row.shopRecordIndex,
    nativeSubcategory:row.subcategory, nativeItemIndex:row.itemIndex,
    displayName:LABELS[row.subcategory]?.[row.itemIndex], displayNameAuthority:"CHAMPIONSHIP_2026_LOCALIZATION",
    identityEvidence:"ROM_VERIFIED", maxOwned:huntToolMaxOwned(row), initialOwned:row.initialOwned,
    unlock:{ kind:row.unlockKind, parameter:row.unlockParameter }, unlockEvidence:row.unlockEvidence };
  if (!common.displayName) throw Error("HUNT_ITEM_LABEL_REQUIRED");
  if (row.category === "PLUGINS") return { ...common, kind:"PLUGIN", pluginKind:row.subcategory,
    countable:false, capability:capability(row), capabilityEvidence:"ROM_VERIFIED" };
  if (row.subcategory === "MEMORY_CARD") return { ...common, kind:"MEMORY_CARD", capacityG:[32, 64, 96][row.itemIndex] };
  const equipmentClass = CLASSES[row.subcategory];
  const statValue = equipmentClass === "ROPE" ? native.ropes[row.itemIndex].durabilityByte
    : equipmentClass === "WIRE" ? native.wires[row.itemIndex].maxLength : null;
  return { ...common, kind:"EQUIPMENT", equipmentClass, tier:row.itemIndex + 1,
    // Ropes are counted since HUNT_TOOL_TIERS_20261103: a snapped rope costs one.
    countable:true, statValue, statLabel:equipmentClass === "ROPE" ? "durability" : equipmentClass === "WIRE" ? "length" : null,
    statEffect:"ROM_VERIFIED_FUNCTIONAL_COLUMN", durability:equipmentClass === "ROPE" ? statValue : null };
});

export const HUNT_EQUIPMENT_ITEMS = deepFreeze(items.filter(row => row.kind === "EQUIPMENT"));
export const HUNT_PLUGIN_ITEMS = deepFreeze(items.filter(row => row.kind === "PLUGIN"));
export const HUNT_MEMORY_CARDS = deepFreeze(items.filter(row => row.kind === "MEMORY_CARD"));
export const HUNT_CATALOG_ITEMS = deepFreeze([...HUNT_EQUIPMENT_ITEMS, ...HUNT_PLUGIN_ITEMS]);
const BY_ID = new Map(items.map(item => [item.itemId, item]));
export const getHuntCatalogItem = itemId => BY_ID.get(itemId) ?? null;
export const listHuntEquipmentByClass = equipmentClass => HUNT_EQUIPMENT_ITEMS.filter(item => item.equipmentClass === equipmentClass);
export const listHuntPluginsByKind = pluginKind => HUNT_PLUGIN_ITEMS.filter(item => item.pluginKind === pluginKind);
export const HUNT_STARTING_INVENTORY_EVIDENCE = "ROM_VERIFIED";
export const HUNT_STARTING_INVENTORY = deepFreeze(items.filter(item => item.initialOwned > 0)
  .map(item => ({ itemId:item.itemId, quantity:item.initialOwned })));
