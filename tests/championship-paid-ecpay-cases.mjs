import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ECPAY_PRODUCTS, ECPAY_STAGE_MERCHANT, buildCheckout, checkMacValue, ecpayMerchant, ecpayUrlEncode,
  isMerchantTradeNo, merchantTradeDate, newMerchantTradeNo, readNotification, verifyCheckMacValue
} from "../supabase/functions/_shared/ecpay.mjs";
import { handleCheckout, handleNotify } from "../supabase/functions/_shared/purchaseHandlers.mjs";

// PAID_FOUNDER_BOX_20261221: ECPay AIO for the paid founder box.

test("CheckMacValue equals ECPay's own worked example (developers.ecpay.com.tw/?p=2902)", async () => {
  const params = {
    TradeDesc: "促銷方案", PaymentType: "aio", MerchantTradeDate: "2023/03/12 15:30:23",
    MerchantTradeNo: "ecpay20230312153023", MerchantID: "3002607", ReturnURL: "https://www.ecpay.com.tw/receive.php",
    ItemName: "Apple iphone 15", TotalAmount: "30000", ChoosePayment: "ALL", EncryptType: "1"
  };
  assert.equal(await checkMacValue(params, ECPAY_STAGE_MERCHANT), "6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840");
  // CheckMacValue itself never enters the hash, and a lower-case answer still verifies.
  const signed = { ...params, CheckMacValue: "6c51c9e6888de861fd62fb1dd17029fc742634498fd813dc43d4243b5685b840" };
  assert.equal(await verifyCheckMacValue(signed, ECPAY_STAGE_MERCHANT), true);
  assert.equal(await verifyCheckMacValue({ ...signed, TotalAmount: "1" }, ECPAY_STAGE_MERCHANT), false);
  assert.equal(await verifyCheckMacValue({ ...params }, ECPAY_STAGE_MERCHANT), false);
});

test("ECPay's URL encoding keeps - _ . ! * ( ) plain and writes spaces as +", () => {
  assert.equal(ecpayUrlEncode("a b-_.!*()~'/:"), "a+b-_.!*()%7E%27%2F%3A");
});

test("trade numbers are 20 characters in Taiwan time; dates use ECPay's shape", () => {
  const no = newMerchantTradeNo(new Date("2026-12-21T16:30:05Z"), () => new Uint8Array([0, 1, 2, 35, 36, 71]));
  assert.equal(no, "CP261222003005012Z0Z");
  assert.equal(no.length, 20);
  assert.equal(isMerchantTradeNo(no), true);
  assert.equal(isMerchantTradeNo("CP261222003005012z0z"), false);
  assert.equal(merchantTradeDate(new Date("2026-12-21T16:30:05Z")), "2026/12/22 00:30:05");
});

// ---- the two endpoints against a store in memory -------------------------------------------------

function memoryStore({ users = {} } = {}) {
  const rows = new Map();
  return {
    rows,
    async userFromToken(token) { return users[token] ?? null; },
    async paidOrder(userId, product, environment) {
      return [...rows.values()].find((r) => r.user_id === userId && r.product_key === product && r.environment === environment && r.status === "paid") ?? null;
    },
    async insertOrder(row) { assert.ok(!rows.has(row.trade_no)); rows.set(row.trade_no, { ...row }); return true; },
    async order(tradeNo) { const r = rows.get(tradeNo); return r ? { ...r } : null; },
    async markPaid(tradeNo, fields) {
      const r = rows.get(tradeNo);
      if (!r || !["created", "failed"].includes(r.status)) return "ALREADY";
      const owned = [...rows.values()].some((o) => o !== r && o.user_id === r.user_id && o.product_key === r.product_key && o.environment === r.environment && o.status === "paid");
      Object.assign(r, fields, { status: owned ? "duplicate" : "paid" });
      return owned ? "DUPLICATE" : "PAID";
    },
    async markFailed(tradeNo, fields) { const r = rows.get(tradeNo); if (r?.status === "created") Object.assign(r, fields, { status: "failed" }); return true; }
  };
}

const SITE = "https://cyberpartnergame.com";
const ENV = { SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co" };
const USERS = { good: { id: "u1", isAnonymous: false }, guest: { id: "u2", isAnonymous: true } };
const checkout = (store, over = {}, env = ENV) => handleCheckout({ method: "POST", origin: SITE, authorization: "Bearer good",
  bodyText: JSON.stringify({ product: "founder:paid-v1" }), ...over }, { env, store, now: new Date("2026-12-21T12:00:00Z") });

test("checkout refuses strangers, guests and unknown goods, and prices from the server", async () => {
  const store = memoryStore({ users: USERS });
  assert.equal((await checkout(store, { method: "OPTIONS" })).status, 204);
  assert.equal((await checkout(store, { origin: "https://evil.example" })).status, 403);
  assert.equal((await checkout(store, { authorization: "" })).status, 401);
  assert.equal(JSON.parse((await checkout(store, { authorization: "Bearer guest" })).body).reason, "ACCOUNT_REQUIRED");
  assert.equal(JSON.parse((await checkout(store, { bodyText: JSON.stringify({ product: "founder:paid-v1", amount: 1 }) })).body).ok, true, "a price from the browser is ignored");
  assert.equal(JSON.parse((await checkout(store, { bodyText: JSON.stringify({ product: "diamonds:9999" }) })).body).reason, "PRODUCT_UNKNOWN");
  assert.equal(JSON.parse((await checkout(store, { bodyText: "{oops" })).body).reason, "PRODUCT_UNKNOWN");
  assert.equal(store.rows.size, 1, "only the good request stored an order");
  const [order] = store.rows.values();
  assert.deepEqual({ ...order, trade_no: "-" }, { trade_no: "-", user_id: "u1", product_key: "founder:paid-v1", amount: 199, environment: "stage", status: "created" });
});

test("checkout answers a signed stage form that sends the player back to the same site", async () => {
  const store = memoryStore({ users: USERS });
  const out = await checkout(store);
  assert.equal(out.status, 200);
  assert.equal(out.headers["access-control-allow-origin"], SITE);
  const body = JSON.parse(out.body);
  assert.equal(body.environment, "stage");
  assert.equal(body.action, "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5");
  assert.equal(body.fields.MerchantID, "3002607");
  assert.equal(body.fields.TotalAmount, "199");
  assert.equal(body.fields.ChoosePayment, "Credit");
  assert.equal(body.fields.ReturnURL, "https://abcdefghijklmnopqrst.supabase.co/functions/v1/ecpay-notify");
  assert.equal(body.fields.ClientBackURL, `${SITE}/championship.html?purchase=${body.tradeNo}`);
  assert.equal(await verifyCheckMacValue(body.fields, ECPAY_STAGE_MERCHANT), true);
  // The test site and a QA origin listed by the deployment are also allowed.
  assert.equal((await checkout(store, { origin: "https://test.cyberpartnergame.com" })).status, 200);
  assert.equal((await checkout(store, { origin: "http://127.0.0.1:8968" })).status, 403);
  assert.equal((await checkout(store, { origin: "http://127.0.0.1:8968" }, { ...ENV, ALLOWED_ORIGINS: "http://127.0.0.1:8968" })).status, 200);
});

test("production refuses to sell without all three merchant secrets", async () => {
  const store = memoryStore({ users: USERS });
  const prod = { ...ENV, ECPAY_MODE: "production" };
  assert.equal(JSON.parse((await checkout(store, {}, prod)).body).reason, "PAYMENT_NOT_READY");
  assert.equal(ecpayMerchant("production", { ECPAY_MERCHANT_ID: "1234567", ECPAY_HASH_KEY: "k" }), null);
  const out = JSON.parse((await checkout(store, {}, { ...prod, ECPAY_MERCHANT_ID: "1234567", ECPAY_HASH_KEY: "key", ECPAY_HASH_IV: "iv" })).body);
  assert.equal(out.action, "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5");
  assert.equal(out.environment, "production");
  assert.equal(await verifyCheckMacValue(out.fields, { hashKey: "key", hashIv: "iv" }), true);
});

async function notice(order, over = {}, keys = ECPAY_STAGE_MERCHANT) {
  const params = { MerchantID: "3002607", MerchantTradeNo: order.trade_no, RtnCode: "1", RtnMsg: "交易成功", TradeNo: "2612211200001234",
    TradeAmt: String(order.amount), PaymentDate: "2026/12/21 20:01:02", PaymentType: "Credit_CreditCard", SimulatePaid: "0", ...over };
  params.CheckMacValue = await checkMacValue(params, keys);
  return new URLSearchParams(params).toString();
}

test("a notice with a valid CheckMacValue marks the order paid once; replays change nothing", async () => {
  const store = memoryStore({ users: USERS });
  const { tradeNo } = JSON.parse((await checkout(store)).body);
  const order = store.rows.get(tradeNo);
  const body = await notice(order);
  const first = await handleNotify({ method: "POST", bodyText: body }, { env: ENV, store });
  assert.deepEqual([first.status, first.body], [200, "1|OK"]);
  assert.equal(store.rows.get(tradeNo).status, "paid");
  assert.equal(store.rows.get(tradeNo).ecpay_trade_no, "2612211200001234");
  assert.deepEqual([(await handleNotify({ method: "POST", bodyText: body }, { env: ENV, store })).body], ["1|OK"]);
  // Owning it now, the same account cannot open a second order.
  assert.equal(JSON.parse((await checkout(store)).body).reason, "ALREADY_OWNED");
});

test("forged, simulated, failed, short-paid and foreign notices never mark an order paid", async () => {
  const store = memoryStore({ users: USERS });
  const open = async () => store.rows.get(JSON.parse((await checkout(store)).body).tradeNo);
  const send = async (bodyText) => handleNotify({ method: "POST", bodyText }, { env: ENV, store });

  const a = await open();
  const forged = (await notice(a)).replace(/CheckMacValue=[0-9A-F]+/, "CheckMacValue=" + "0".repeat(64));
  assert.equal((await send(forged)).status, 400);
  assert.equal((await send(await notice(a, {}, { hashKey: "wrong", hashIv: "wrong" }))).body, "0|CHECK_MAC_INVALID");
  assert.equal((await send(await notice(a, { MerchantID: "9999999" }))).body, "0|MERCHANT_MISMATCH");
  assert.equal((await send(await notice(a, { SimulatePaid: "1" }))).body, "1|OK");
  assert.equal(a.status, "created", "a back-office simulation is acknowledged but never pays");

  const b = await open();
  assert.equal((await send(await notice(b, { RtnCode: "10100248", RtnMsg: "拒絕交易" }))).body, "1|OK");
  assert.equal(b.status, "failed");
  const c = await open();
  assert.equal((await send(await notice(c, { TradeAmt: "1" }))).body, "1|OK");
  assert.equal(c.status, "failed", "a smaller amount than the order is not a payment");

  const foreign = { ...(await open()) };
  store.rows.get(foreign.trade_no).environment = "production";
  assert.equal((await send(await notice(foreign))).status, 404, "a stage deployment never settles a production order");
  assert.equal((await send(await notice({ trade_no: "CP261221200000ZZZZZZ", amount: 199 }))).status, 404);
  assert.equal((await send("MerchantTradeNo=bad")).body, "0|TRADE_NO");
  assert.equal((await handleNotify({ method: "GET", bodyText: "" }, { env: ENV, store })).status, 405);
  assert.equal([...store.rows.values()].filter((r) => r.status === "paid").length, 0);
});

test("a second paid order for an owned product is kept as duplicate for a refund", async () => {
  const store = memoryStore({ users: USERS });
  const first = store.rows.get(JSON.parse((await checkout(store)).body).tradeNo);
  const second = store.rows.get(JSON.parse((await checkout(store)).body).tradeNo);
  await handleNotify({ method: "POST", bodyText: await notice(first) }, { env: ENV, store });
  await handleNotify({ method: "POST", bodyText: await notice(second) }, { env: ENV, store });
  assert.deepEqual([first.status, second.status], ["paid", "duplicate"]);
});

test("the order table: row security on, players read only their own rows and never write", () => {
  const sql = readFileSync(new URL("../supabase/migrations/008_paid_founder_box.sql", import.meta.url), "utf8");
  assert.match(sql, /alter table public\.purchase_orders enable row level security;/);
  assert.match(sql, /for select to authenticated using \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(sql, /revoke all on public\.purchase_orders from public, anon, authenticated;/);
  assert.doesNotMatch(sql, /grant (insert|update|delete|all)[^;]*to authenticated/i);
  assert.match(sql, /where status = 'paid'/, "one paid copy per account and environment");
  assert.match(sql, /on delete set null/, "deleting an account keeps the payment record");
  const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
  assert.match(config, /\[functions\.ecpay-notify\]\s*\nverify_jwt = false/);
  assert.deepEqual(Object.fromEntries(Object.entries(ECPAY_PRODUCTS).map(([k, v]) => [k, v.amount])), { "founder:paid-v1": 199, "land:full-v1": 599 });
});

test('client: the shipped config keeps payments closed; they open only with accounts and a named seller (消保法 §18)', async () => {
  const { paymentsOf, resolveOnlineServiceConfig } = await import('../src/championship/online/onlineServiceConfig.js');
  const shipped = resolveOnlineServiceConfig({ runtime: null });
  assert.equal(shipped.payments.open, false, 'no ECPay account yet');
  assert.equal(shipped.payments.environment, 'production');
  const seller = { name: '網線拍檔工作室', address: '臺北市某區某路 1 號', email: 'shop@example.com' };
  assert.equal(paymentsOf({ enabled: true, seller }, true).open, true);
  assert.equal(paymentsOf({ enabled: true, seller }, false).open, false, 'accounts off');
  assert.equal(paymentsOf({ enabled: false, seller }, true).open, false);
  for (const gap of ['name', 'address', 'email']) assert.equal(paymentsOf({ enabled: true, seller: { ...seller, [gap]: ' ' } }, true).open, false, `no ${gap}`);
  assert.equal(paymentsOf({ enabled: true, seller: { ...seller, email: 'not-mail' } }, true).open, false);
  assert.equal(paymentsOf({ enabled: true, environment: 'stage', seller }, true).environment, 'stage');
  assert.equal(paymentsOf({ enabled: true, environment: 'anything', seller }, true).environment, 'production');
});

test('client and server agree on the paid box: same product key, the server charges the client price', async () => {
  const { FOUNDER_PAID_PACK } = await import('../src/championship/gacha/diamondRewards.js');
  assert.equal(ECPAY_PRODUCTS[FOUNDER_PAID_PACK.product].amount, FOUNDER_PAID_PACK.priceTwd);
  const main = readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(payments\.environment === 'production'\) return PAYMENT_HOSTS\.has\(location\.hostname\) \? payments : null;\n  return isOriginalLoopbackLocation\(\) \? payments : null;/, 'production on the two sites, stage on this computer only');
  assert.match(main, /save: saveBeforeReload/, 'the save is written before the page leaves for ECPay');
});

async function purchaseRig({ identity = { isAnonymous: false, simulated: false }, choice = 'buy', saved = true, checkout = null, rows = [], goods = undefined, deliver = null, orders = {}, local = webStore(), session = webStore(), clock = () => 1e12 } = {}) {
  const { createChampionshipPurchaseNotesPort } = await import('../src/championship/app/ChampionshipPersistentSavePort.js');
  const { createFounderPurchase } = await import('../src/championship/app/founderPurchase.js');
  const { FOUNDER_PAID_PACK } = await import('../src/championship/gacha/diamondRewards.js');
  const log = { toasts: [], forms: [], checkouts: 0, account: 0, delivered: [], asked: null, slept: [], products: [], arrived: [] };
  const payments = { environment: 'stage', seller: { name: '賣家名', address: '某地址', email: 'shop@example.com' } };
  const owned = new Set();
  const element = tag => ({ tag, children: [], append(...c) { this.children.push(...c); }, submit() { log.forms.push(this); } });
  const purchase = createFounderPurchase({
    getPayments: () => payments, product: FOUNDER_PAID_PACK, ...(goods ? { goods } : {}),
    service: {
      adapter: async () => ({ currentIdentity: async () => identity }),
      startCheckout: async product => { log.checkouts += 1; log.products.push(product); return checkout; },
      paidPurchases: async () => typeof rows === 'function' ? rows() : rows,
      purchaseOrder: async trade => (orders[trade] ? { trade_no: trade, status: orders[trade] } : null)
    },
    app: { deliverPurchase: product => { const forced = deliver?.(product); if (forced) return forced; if (owned.has(product)) return { ok: true, delivered: false }; owned.add(product); log.delivered.push(product); return { ok: true, delivered: true }; } },
    confirm: async dialog => { log.asked = dialog; return choice; },
    toast: text => log.toasts.push(text), save: () => saved, openAccount: () => { log.account += 1; }, onDelivered: list => log.arrived.push(list),
    doc: { createElement: element, body: { append() {} } }, sleep: async ms => { log.slept.push(ms); },
    notes: createChampionshipPurchaseNotesPort({ storage: local, sessionStorage: session }), now: clock
  });
  return { purchase, log, local, session };
}
function webStore() {
  const map = new Map();
  return { getItem: key => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key) };
}
const STAGE_FORM = { ok: true, environment: 'stage', tradeNo: 'CP261221120000ABC123', amount: 199, action: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5', fields: { MerchantID: '3002607', CheckMacValue: 'X' } };

test('client: a guest or a signed-out page is sent to bind an account and never reaches the checkout', async () => {
  for (const identity of [null, { isAnonymous: true }, { isAnonymous: false, simulated: true }]) {
    const { purchase, log } = await purchaseRig({ identity });
    assert.equal(await purchase.buy(), 'ACCOUNT_REQUIRED');
    assert.equal(log.account, 1); assert.equal(log.checkouts, 0); assert.equal(log.forms.length, 0);
  }
});

test('client: the purchase sheet names price, contents, the 7-day exception, minors and the seller; no yes, no save, no form', async () => {
  const asked = await purchaseRig({ choice: 'cancel', checkout: STAGE_FORM });
  assert.equal(await asked.purchase.buy(), 'CANCELLED');
  assert.equal(asked.log.checkouts, 0);
  for (const words of ['NT$199', '名片框', '七日', '18', '賣家名', '某地址', 'shop@example.com']) assert.ok(asked.log.asked.message.includes(words), words);
  const unsaved = await purchaseRig({ saved: false, checkout: STAGE_FORM });
  assert.equal(await unsaved.purchase.buy(), 'NOT_SAVED');
  assert.equal(unsaved.log.checkouts, 0, 'nothing leaves the page before the save is written');
});

test('client: only a signed form for this environment on ECPay\'s own address is posted', async () => {
  const ok = await purchaseRig({ checkout: STAGE_FORM });
  assert.equal(await ok.purchase.buy(), 'LEFT_FOR_ECPAY');
  assert.equal(ok.log.forms.length, 1);
  const form = ok.log.forms[0];
  assert.equal(form.method, 'POST'); assert.equal(form.action, STAGE_FORM.action);
  assert.deepEqual(form.children.map(c => [c.name, c.value]), [['MerchantID', '3002607'], ['CheckMacValue', 'X']]);
  for (const bad of [{ ...STAGE_FORM, environment: 'production' }, { ...STAGE_FORM, action: 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5' },
    { ...STAGE_FORM, action: 'https://evil.example/Cashier/AioCheckOut/V5' }, { ...STAGE_FORM, action: 'https://payment-stage.ecpay.com.tw.evil.example/Cashier/AioCheckOut/V5' },
    { ...STAGE_FORM, action: STAGE_FORM.action + '/../../evil' }, { ...STAGE_FORM, fields: null }, { ...STAGE_FORM, tradeNo: 'x' }, { ok: false, reason: 'PAYMENT_NOT_READY' }, null]) {
    const rig = await purchaseRig({ checkout: bad });
    assert.equal(await rig.purchase.buy(), 'CHECKOUT_FAILED', JSON.stringify(bad));
    assert.equal(rig.log.forms.length, 0);
  }
});

test('client: goods come once, only from paid rows of this environment; a return waits for the notice', async () => {
  const already = await purchaseRig({ checkout: { ok: false, reason: 'ALREADY_OWNED' }, rows: [{ product_key: 'founder:paid-v1', environment: 'stage' }] });
  assert.equal(await already.purchase.buy(), 'ALREADY_OWNED');
  assert.deepEqual(already.log.delivered, ['founder:paid-v1'], 'an owner on a new device gets the box');
  const foreign = await purchaseRig({ rows: [{ product_key: 'founder:paid-v1', environment: 'production' }] });
  assert.equal((await foreign.purchase.collect()).delivered, false);
  assert.deepEqual(foreign.log.delivered, [], 'a production row means nothing to a stage page');
  let looks = 0;
  const late = await purchaseRig({ rows: () => (++looks >= 3 ? [{ product_key: 'founder:paid-v1', environment: 'stage' }] : []) });
  assert.equal((await late.purchase.collect({ waitForPaid: true })).delivered, true);
  assert.deepEqual(late.log.slept, [3000, 8000], 'looked again while the notice was on its way');
  assert.equal((await late.purchase.collect()).owned, true, 'a second look adds nothing');
  assert.deepEqual(late.log.delivered, ['founder:paid-v1']);
  const never = await purchaseRig({ rows: [] });
  assert.equal((await never.purchase.collect({ waitForPaid: true })).delivered, false);
  assert.equal(never.log.toasts.length, 1, 'the player is told it is still being confirmed');
  const offline = await purchaseRig({ rows: () => { throw new Error('offline'); } });
  assert.equal((await offline.purchase.collect()).delivered, false);
});

test('client: the full-land pack (Owner 2026-12-21, NT$599) has its own sheet, refuses a full ranch, and arrives with the founder box', async () => {
  const { founderGoods, landGoods } = await import('../src/championship/app/founderPurchase.js');
  const { FOUNDER_PAID_PACK, LAND_FULL_PACK } = await import('../src/championship/gacha/diamondRewards.js');
  assert.equal(LAND_FULL_PACK.priceTwd, 599);
  assert.equal(ECPAY_PRODUCTS[LAND_FULL_PACK.product].amount, LAND_FULL_PACK.priceTwd, 'the client and the server name one price');
  let pack = { before: 40, after: 100, ranchG: 48, available: true };
  const goods = key => (key === FOUNDER_PAID_PACK.product ? founderGoods(FOUNDER_PAID_PACK) : key === LAND_FULL_PACK.product ? landGoods(LAND_FULL_PACK, pack) : null);
  const asked = await purchaseRig({ choice: 'cancel', goods });
  assert.equal(await asked.purchase.buy(LAND_FULL_PACK.product), 'CANCELLED');
  assert.equal(asked.log.asked.title, '牧場全開禮包');
  for (const words of ['NT$599', '40 → 100', '牧場容量 +48G', '七日', '18', '賣家名']) assert.ok(asked.log.asked.message.includes(words), words);
  const bought = await purchaseRig({ goods, checkout: { ...STAGE_FORM, amount: 599 } });
  assert.equal(await bought.purchase.buy(LAND_FULL_PACK.product), 'LEFT_FOR_ECPAY');
  assert.deepEqual(bought.log.products, ['land:full-v1'], 'the checkout is asked for the land pack');
  assert.equal(await bought.purchase.buy('land:other'), 'UNKNOWN_PRODUCT');
  pack = { before: 100, after: 100, ranchG: 0, available: false };
  const full = await purchaseRig({ goods, checkout: STAGE_FORM });
  assert.equal(await full.purchase.buy(LAND_FULL_PACK.product), 'NOT_AVAILABLE');
  assert.equal(full.log.asked, null, 'no sheet for land already open');
  assert.equal(full.log.checkouts, 0);
  const both = await purchaseRig({ goods, rows: [{ product_key: 'founder:paid-v1', environment: 'stage' }, { product_key: 'land:full-v1', environment: 'stage' }] });
  assert.equal((await both.purchase.collect()).delivered, true);
  assert.deepEqual(both.log.delivered, ['founder:paid-v1', 'land:full-v1']);
  assert.deepEqual(both.log.arrived, [['founder:paid-v1', 'land:full-v1']], 'the page learns which goods arrived (for their card\'s effect)');
  assert.ok(both.log.toasts[0].includes('創始禮盒已送達') && both.log.toasts[0].includes('牧場全開'), both.log.toasts[0]);
});

test('client: the shop card and the land board carry the land pack (card, buy key, the wave on the first open after it)', () => {
  const view = readFileSync(new URL('../src/championship/app/cyberGachaView.js', import.meta.url), 'utf8');
  assert.match(view, /function paintLandPack\(pack\)/);
  assert.match(view, /uiText\("NT\$\{n\} 購買", \{ n: pack\.priceTwd \}\)/, 'the land card names its own price');
  assert.match(view, /intents\.buyLandPack\?\.\(\)/, 'buying leaves for the card page, never a gacha action');
  const board = readFileSync(new URL('../src/championship/app/hexWorldEditor.js', import.meta.url), 'utf8');
  assert.match(board, /expansion\?\.paid && expansion\.serial > shownLandExpansion/);
  const main = readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8');
  assert.match(main, /buyLandPack: \(\) => buyLandPack\(\)/);
  assert.match(main, /requestArcadeFx\([^\n]*'levelup'\)/, 'the goods arrive with a burst and a sound');
});

test('client: back from ECPay it waits for the order just paid, past an old paid row, a failed look and the quick looks (review of PR 584)', async () => {
  const { PURCHASE_LATE_WAITS } = await import('../src/championship/app/founderPurchase.js');
  let looks = 0;
  const old = { trade_no: 'CP261221100000OLD001', product_key: 'founder:paid-v1', environment: 'stage' };
  const fresh = { trade_no: 'CP261221200000NEW001', product_key: 'land:full-v1', environment: 'stage' };
  const rig = await purchaseRig({ rows: () => { looks += 1; if (looks === 2) throw new Error('offline'); return looks >= 6 ? [old, fresh] : [old]; } });
  rig.purchase.collect().catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 0));
  looks = 0; rig.log.delivered.length = 0; rig.log.toasts.length = 0; rig.log.slept.length = 0;
  const out = await rig.purchase.collect({ waitForPaid: true, tradeNo: fresh.trade_no });
  assert.equal(looks, 6, 'an old paid row does not end the looking, nor does one failed look');
  assert.deepEqual(rig.log.delivered, ['land:full-v1']);
  assert.equal(out.delivered, true);
  assert.deepEqual(rig.log.slept, [3000, 8000, 20000, 60000, 60000]);
  assert.equal(rig.log.toasts.filter(text => text.includes('付款確認中')).length, 1, 'told once, after the quick looks');
  assert.equal(PURCHASE_LATE_WAITS.length * PURCHASE_LATE_WAITS[0], 20 * 60000, 'one look a minute for twenty minutes');
});

test('client: a delivery refused for now is looked at again; land already full uses nothing up and asks for a refund once', async () => {
  let tries = 0;
  const busy = await purchaseRig({ rows: [{ trade_no: 'CP261221200000BUSY01', product_key: 'founder:paid-v1', environment: 'stage' }],
    deliver: () => (++tries < 3 ? { ok: false, reason: 'BUSY' } : null) });
  const out = await busy.purchase.collect();
  assert.equal(out.delivered, true, 'mid-battle on sign-in: delivered a minute later');
  assert.deepEqual(busy.log.slept, [60000, 60000]);
  const full = await purchaseRig({ rows: [{ trade_no: 'CP261221200000FULL01', product_key: 'land:full-v1', environment: 'stage' }],
    deliver: () => ({ ok: false, reason: 'LAND_ALREADY_FULL' }) });
  await full.purchase.collect(); await full.purchase.collect();
  assert.equal(full.log.toasts.filter(text => text.includes('退款')).length, 1);
  assert.deepEqual(full.log.slept, [], 'not retried: nothing will change it');
});

test('client: a checkout whose amount is not the sheet\'s price never reaches ECPay (review of PR 584)', async () => {
  const rig = await purchaseRig({ checkout: { ...STAGE_FORM, amount: 100 } });
  assert.equal(await rig.purchase.buy(), 'CHECKOUT_FAILED');
  assert.equal(rig.log.forms.length, 0);
});

test('client: production payments open only on the two sites the checkout accepts', () => {
  const main = readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8');
  assert.match(main, /PAYMENT_HOSTS = new Set\(\['cyberpartnergame\.com', 'test\.cyberpartnergame\.com'\]\)/);
  assert.match(main, /collect\(\{ waitForPaid: true, tradeNo: PURCHASE_RETURN \}\)/);
  assert.match(readFileSync(new URL('../supabase/functions/_shared/purchaseHandlers.mjs', import.meta.url), 'utf8'),
    /DEFAULT_ALLOWED_ORIGINS = "https:\/\/cyberpartnergame\.com,https:\/\/test\.cyberpartnergame\.com"/);
});

test('client: a refund notice shows once per order on this device, across page loads (second review of PR 584)', async () => {
  const local = webStore();
  const row = { trade_no: 'CP261221200000FULL02', product_key: 'land:full-v1', environment: 'stage' };
  for (let load = 0; load < 3; load += 1) {
    const rig = await purchaseRig({ rows: [row], local, deliver: () => ({ ok: false, reason: 'LAND_ALREADY_FULL' }) });
    await rig.purchase.collect();
    assert.equal(rig.log.toasts.filter(text => text.includes('退款')).length, load === 0 ? 1 : 0, `page load ${load + 1}`);
  }
});

test('client: a failed or duplicate order ends the waiting with its own notice, never the "on its way" line', async () => {
  for (const [status, words] of [['failed', '沒有成功'], ['duplicate', '重複付款']]) {
    const trade = 'CP261221200000DEAD01';
    const rig = await purchaseRig({ rows: [], orders: { [trade]: status } });
    const out = await rig.purchase.collect({ waitForPaid: true, tradeNo: trade });
    assert.equal(out.status, status);
    assert.deepEqual(rig.log.slept, [], 'stops on the first look');
    assert.equal(rig.log.toasts.filter(text => text.includes(words)).length, 1);
    assert.equal(rig.log.toasts.some(text => text.includes('付款確認中')), false);
  }
});

test('client: the order arrived but delivery waits out a battle: no "on its way" line, delivered later', async () => {
  const trade = 'CP261221200000BUSY02';
  let tries = 0;
  const rig = await purchaseRig({ rows: [{ trade_no: trade, product_key: 'founder:paid-v1', environment: 'stage' }],
    deliver: () => (++tries < 7 ? { ok: false, reason: 'BUSY' } : null) });
  const out = await rig.purchase.collect({ waitForPaid: true, tradeNo: trade });
  assert.equal(out.delivered, true);
  assert.equal(rig.log.toasts.some(text => text.includes('付款確認中')), false);
});

test('client: a wait survives a reload for two hours, ends when the order arrives, and runs once at a time', async () => {
  const { pendingPurchaseTrade } = await import('../src/championship/app/founderPurchase.js');
  const session = webStore(), trade = 'CP261221200000WAIT01';
  let paid = false, looks = 0;
  const rig = await purchaseRig({ session, rows: () => { looks += 1; return paid ? [{ trade_no: trade, product_key: 'founder:paid-v1', environment: 'stage' }] : []; } });
  const { createChampionshipPurchaseNotesPort } = await import('../src/championship/app/ChampionshipPersistentSavePort.js');
  const notes = createChampionshipPurchaseNotesPort({ sessionStorage: session });
  const first = rig.purchase.collect({ waitForPaid: true, tradeNo: trade });
  assert.equal(pendingPurchaseTrade(notes, 1e12), trade, 'kept while waiting (read back by the next page through the port)');
  assert.match(session.getItem('championshipModernSave:purchasePending:v1'), /CP261221200000WAIT01/, 'in the product namespace');
  assert.equal(pendingPurchaseTrade(notes, 1e12 + 2 * 60 * 60 * 1000 + 1), null, 'forgotten after two hours');
  assert.equal((await rig.purchase.collect({ waitForPaid: true, tradeNo: trade, quiet: true })).skipped, true, 'a second wait does not start');
  await first;
  assert.equal(looks, 24, 'unpaid: four quick looks and twenty a minute apart');
  assert.equal(pendingPurchaseTrade(notes, 1e12), trade, 'still unpaid: a reload picks the wait up again');
  paid = true;
  const quiet = await rig.purchase.collect({ waitForPaid: true, tradeNo: trade, quiet: true });
  assert.equal(quiet.delivered, true);
  assert.equal(pendingPurchaseTrade(notes, 1e12), null, 'arrived: nothing left to wait for');
  assert.equal(rig.log.toasts.filter(text => text.includes('付款確認中')).length, 1, 'the quiet resume does not repeat the line');
});

test('app: delivery checks the save first, then the guards every save path uses; main.js resumes a cut-short wait', () => {
  const app = readFileSync(new URL('../src/championship/app/championshipStandaloneApp.js', import.meta.url), 'utf8');
  const body = app.slice(app.indexOf('    deliverPurchase(product){'), app.indexOf('    /** Automation items into the bag'));
  const ledger = body.indexOf('gachaState().claimed?.includes(key)'), busy = body.indexOf("gachaRefusal('BUSY')");
  assert.ok(ledger > 0 && busy > ledger, 'an order already delivered never answers BUSY');
  assert.match(body, /tutorialBaseline\|\|battleTransactionActive\|\|huntCommitActive\|\|battleEconomy\.active\|\|huntRuntime\|\|this\.hasRaisingPresentation\(\)/);
  const main = readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8');
  assert.match(main, /else resumePurchaseWait\(\);/);
  assert.match(main, /visibilitychange', \(\) => \{ if \(!document\.hidden\) resumePurchaseWait\(\); \}/);
  assert.match(main, /collect\(\{ waitForPaid: true, tradeNo: trade, quiet: true \}\)/);
  const supabase = readFileSync(new URL('../src/championship/online/supabaseMode.js', import.meta.url), 'utf8');
  assert.match(supabase, /select\("trade_no,product_key,environment,status"\)\.eq\("trade_no", tradeNo\)\.maybeSingle\(\)/, 'only columns the migration grants');
});
