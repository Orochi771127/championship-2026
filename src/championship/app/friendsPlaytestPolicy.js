// TEMPORARY public friends-playtest policy, not production economic/progression rules.
// Explicitly disabled only by a future owner-approved operational release. No clock,
// expiry, release counter, network-account entitlement, real currency or rank writes.
export const FRIENDS_PLAYTEST_POLICY = Object.freeze({
  enabled: true, version: 1, grantId: 'friends-playtest:coins:v1', grantCoins: 8000000,
  initialTestDiamonds: 20000, shopOpen: true, huntOpen: true, fullDexView: true, lateMedalPreview: true
});
/**
 * Owner 2026-12-19: the friends mode opens only on this computer (loopback hosts: local play and every browser gate),
 * where it is on unless `?friends=0` was chosen; the choice is remembered through the save port's friends switch.
 * At any public address -- the official site, the test site, the old github.io one -- the URL and a remembered choice
 * count for nothing and every new game starts from the real economy. They share one account service, so a door at one
 * of them was a door to all. A save that already holds the grant is left as it is.
 */
export const FRIENDS_PLAYTEST_OFF_POLICY = Object.freeze({ ...FRIENDS_PLAYTEST_POLICY, enabled: false,
  shopOpen: false, huntOpen: false, fullDexView: false, lateMedalPreview: false });
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
export function resolveFriendsPlaytestPolicy({ hostname = '', search = '', remembered = null, forced = null } = {}) {
  // Browser gates that serve the build under the public origin say so before the page runs (an init script).
  if (forced === true) return FRIENDS_PLAYTEST_POLICY;
  if (!LOOPBACK_HOSTS.has(String(hostname).toLowerCase())) return FRIENDS_PLAYTEST_OFF_POLICY;
  let choice = null;
  try { choice = new URLSearchParams(search).get('friends'); } catch { choice = null; }
  if (choice === '1' || choice === '0') remembered?.write?.(choice);
  else choice = remembered?.read?.() ?? null;
  return choice === '0' ? FRIENDS_PLAYTEST_OFF_POLICY : FRIENDS_PLAYTEST_POLICY;
}
// DIAMOND_ECONOMY_20261102: this wallet is the public build's diamond balance. Story,
// rank and encyclopedia rewards add to it, so it may grow past the starting grant.
export const DIAMOND_WALLET_CAP = 9999999;
export function normalizeFriendsPlaytestState(value) {
  if (value == null) return null;
  if (![1,2].includes(value.version) || !Array.isArray(value.grants) || value.grants.some(id => id !== FRIENDS_PLAYTEST_POLICY.grantId)) {
    throw new TypeError('INVALID_FRIENDS_PLAYTEST_STATE');
  }
  const diamonds = value.diamonds ?? 0, purchases = value.purchases ?? [];
  if (!Number.isSafeInteger(diamonds) || diamonds < 0 || diamonds > DIAMOND_WALLET_CAP || !Array.isArray(purchases) || purchases.some(row => (!Number.isInteger(row)||row<2||row>=10)) || new Set(purchases).size !== purchases.length) throw new TypeError('INVALID_TEST_DIAMOND_WALLET');
  return Object.freeze({version: value.version, grants: Object.freeze([...new Set(value.grants)]), diamonds, purchases:Object.freeze([...purchases])});
}
/**
 * Owner 2026-11-04: the diamond wallet and the land it buys are the product's, not the
 * playtest's. Every save carries one -- empty unless the playtest grant filled it -- so
 * turning the playtest off keeps diamonds, rewards and land expansion working.
 */
export function productDiamondWallet(state) {
  return normalizeFriendsPlaytestState(state) ?? normalizeFriendsPlaytestState({ version: 2, grants: [], diamonds: 0, purchases: [] });
}
/** Earned diamonds into the wallet (capped). No wallet, no credit. */
export function creditTestDiamonds(state, amount) {
  const current = normalizeFriendsPlaytestState(state);
  if (!current || !Number.isSafeInteger(amount) || amount <= 0) return {state:current, granted:0};
  const diamonds = Math.min(DIAMOND_WALLET_CAP, current.diamonds + amount);
  return {state:normalizeFriendsPlaytestState({...current, diamonds}), granted:diamonds-current.diamonds};
}
export function grantFriendsPlaytestCoins(bits, state, cap, policy = FRIENDS_PLAYTEST_POLICY) {
  const current = normalizeFriendsPlaytestState(state);
  if (!policy?.enabled || current?.grants.includes(policy.grantId)) return {bits, state:current, granted:0};
  if (!Number.isSafeInteger(bits) || bits < 0 || bits > cap) throw new TypeError('INVALID_PLAYTEST_WALLET');
  // Called only for a newly created local save. Existing saves never enter here.
  const next = Math.min(cap, policy.grantCoins);
  return {bits:next, granted:next-bits, state:normalizeFriendsPlaytestState({version:2,grants:[...(current?.grants??[]),policy.grantId], diamonds:policy.initialTestDiamonds, purchases:[]})};
}
// Actual tournament requirements, never an arbitrary half of ID order. Advanced
// rank (6/8), plus rank-4 three-creature specialized teams/arena conditions.
// This yields 31 of the original 61. Rank-0/2 medals always remain naturally earned.
export function isLateMedalPreview(event, condition) {
  if (!event?.scannedByGame) return false;
  if (event.unlockThreshold >= 3) return true;
  return event.unlockThreshold === 2 && condition.slots === 3 &&
    (condition.family !== 0 || condition.generation !== 7 || condition.attribute !== 0 ||
      condition.minimum03c > 0 || condition.minimum010 > 0 || condition.individual018 !== -1 ||
      condition.species014 !== 0 || condition.field14 !== 0 || condition.field10 !== -1);
}

// Separate simulated currency. Never calls Wallet, payment APIs or real entitlements.
// price: the land step's diamonds (Owner 2026-11-03: 200 → 2,200 by step; 1,000 before).
export function purchaseTestRanchRow(wallet, row, price = 1000) {
  const state = normalizeFriendsPlaytestState(wallet);
  if ((!Number.isInteger(row)||row<2||row>=10)) return {ok:false,reason:'INVALID_TEST_ROW',state};
  if (state?.purchases.includes(row)) return {ok:false,reason:'ALREADY_OPEN',state};
  if (!Number.isSafeInteger(price) || price <= 0) return {ok:false,reason:'INVALID_TEST_ROW_PRICE',state};
  if (!state || state.diamonds < price) return {ok:false,reason:'INSUFFICIENT_TEST_DIAMONDS',state};
  return {ok:true,state:normalizeFriendsPlaytestState({...state,diamonds:state.diamonds-price,purchases:[...state.purchases,row]}),receipt:Object.freeze({row,amount:price,currency:'TEST_DIAMONDS',idempotencyKey:`friends-playtest:ranch-row:${row}`,testOnly:true})};
}

// The full-land pack (paid outside the game): every row given is opened at no diamond cost.
export function grantTestRanchRows(wallet, rows) {
  const state = normalizeFriendsPlaytestState(wallet);
  if (!state) return {ok:false,reason:'NO_DIAMOND_WALLET',state};
  if (!Array.isArray(rows) || rows.some(row => !Number.isInteger(row) || row < 2 || row >= 10)) return {ok:false,reason:'INVALID_TEST_ROW',state};
  const added = rows.filter((row, i) => !state.purchases.includes(row) && rows.indexOf(row) === i);
  return {ok:true,added,state:normalizeFriendsPlaytestState({...state,purchases:[...state.purchases,...added]})};
}

// Existing saves retain their wallet. Version2 records normalization only;
// the larger 2026-10-19 grant is exclusively applied by the new-save path.
export function migrateFriendsPlaytestDiamonds(value, policy = FRIENDS_PLAYTEST_POLICY) {
  const state = normalizeFriendsPlaytestState(value);
  if (!policy?.enabled || state?.version === 2) return {state,changed:false,granted:0};
  // 2026-10-19: higher balances are NEW SAVE ONLY; existing saves receive no top-up.
  const granted = 0;
  return {state:normalizeFriendsPlaytestState({version:2,grants:state?.grants??[],diamonds:state?.diamonds??0,purchases:state?.purchases??[]}),changed:true,granted};
}
