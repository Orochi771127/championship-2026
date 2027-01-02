import {isKnownSpeciesIndex,productEvolutionOptions} from '../contracts/productSpeciesData.js';
// Read-only join of ordered candidates and the existing five-slot history.
// No resolver, eligibility, RNG, writer or save normalization runs here.
// The ranch's growth tables (OWNER_APPROVED_ADAPTATION 2026-11-02: natural growth ends at 成熟期, appended branches).
import {PRODUCT_GROWTH_RULES as lifecycle,growthBranchHistoryIndex} from '../contracts/productGrowthRules.js';
import {deepFreeze} from '../contracts/championshipContracts.js';

function validOffset(value) {
  if (!Number.isInteger(value) || value < 0) return false;
  return Boolean(lifecycle.rules[Math.floor(value / 5)]?.[value % 5]);
}
export function projectDatabaseEvolutionRoutes(sourceSpeciesIndex, {
  fullView = false, sourceRegistered = false, registeredSpecies = [], evolutionBranches = [], productEvolutionBranches = [], discoveredEvolutionRoutes = []
} = {}) {
  if ((!fullView && !sourceRegistered) || !Number.isInteger(sourceSpeciesIndex) || sourceSpeciesIndex < 8) return deepFreeze([]);
  const candidates = lifecycle.rules[sourceSpeciesIndex - 8] ?? [];
  const valid = Array.isArray(evolutionBranches) ? evolutionBranches.filter(validOffset) : [];
  const uncertain = !Array.isArray(evolutionBranches) || valid.length !== evolutionBranches.length;
  const nativeRoutes=candidates.map((rule, branchIndex) => {
    const legacyBranchOffset = (sourceSpeciesIndex - 8) * 5 + growthBranchHistoryIndex(sourceSpeciesIndex, branchIndex);
    const historyState = valid.includes(legacyBranchOffset) ? 'RECORDED' : uncertain ? 'UNKNOWN' : 'NOT_RECORDED';
    const targetRegistered = registeredSpecies.includes(rule.target);
    return {
      sourceSpeciesIndex, branchIndex, targetSpeciesIndex:rule.target,
      targetSpeciesId:`species-${String(rule.target).padStart(3,'0')}`,
      legacyBranchOffset, historyState, targetRegistered,
      // A contradictory old/invalid registration snapshot stays masked. The
      // completion flag remains its own fact and never registers the target.
      displayPreview:fullView, revealed:fullView || (historyState === 'RECORDED' && targetRegistered)
    };
  });
  const extras=nativeRoutes.flatMap(route=>productEvolutionOptions(route.targetSpeciesIndex).slice(1).map(target=>{
    const productRouteId=`${sourceSpeciesIndex}:${route.targetSpeciesIndex}:${target}`,recorded=productEvolutionBranches.includes(productRouteId),targetRegistered=registeredSpecies.includes(target);
    return {...route,targetSpeciesIndex:target,targetSpeciesId:`species-${target}`,legacyBranchOffset:null,productRouteId,historyState:recorded?'RECORDED':'NOT_RECORDED',targetRegistered,displayPreview:fullView,revealed:fullView||(recorded&&targetRegistered)};
  }));
  const coveredTargets = new Set([...nativeRoutes, ...extras].map((route) => route.targetSpeciesIndex));
  const prefix = `${sourceSpeciesIndex}:`;
  const openDiscovered = [];
  if (Array.isArray(discoveredEvolutionRoutes)) {
    for (const key of discoveredEvolutionRoutes) {
      if (typeof key !== 'string' || !key.startsWith(prefix)) continue;
      const target = Number(key.slice(prefix.length));
      if (!Number.isInteger(target) || target < 8 || target === sourceSpeciesIndex || !isKnownSpeciesIndex(target) || coveredTargets.has(target)) continue;
      const targetRegistered = registeredSpecies.includes(target);
      if (!fullView && !targetRegistered) continue;
      coveredTargets.add(target);
      openDiscovered.push({
        sourceSpeciesIndex,
        branchIndex: null,
        targetSpeciesIndex: target,
        targetSpeciesId: `species-${String(target).padStart(3, '0')}`,
        legacyBranchOffset: null,
        openRouteId: key,
        isOpenRoute: true,
        historyState: 'RECORDED',
        targetRegistered,
        displayPreview: fullView,
        revealed: true
      });
    }
  }
  return deepFreeze([...nativeRoutes,...extras,...openDiscovered]);
}

