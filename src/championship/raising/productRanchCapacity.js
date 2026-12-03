// Product ranch only: four residents fitting the old 88 G can keep two
// early-game fusion catches (up to 24 G each) without first buying land.
// Keep higher-rank budgets and all individual species weights unchanged.
const EARLY_RANK_G = Object.freeze([136, 144, 152, 160]);
export function productRanchRankG(rank, rankCapacity) {
  return Math.max(rankCapacity, EARLY_RANK_G[rank] ?? 0);
}
