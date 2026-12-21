// ECPay 全方位金流 (AIO) for the paid founder box (PAID_FOUNDER_BOX_20261221).
//
// Pure functions only: no network, no database, no secrets. The two Edge Functions
// (ecpay-checkout, ecpay-notify) import this file under Deno; the Node tests import
// the same file, so the CheckMacValue the server sends is the one the tests check
// against ECPay's own worked example (developers.ecpay.com.tw/?p=2902).

/** Where the browser is sent to pay and where a merchant asks about an order. */
export const ECPAY_HOSTS = Object.freeze({
  stage: "https://payment-stage.ecpay.com.tw",
  production: "https://payment.ecpay.com.tw"
});
export const ECPAY_CHECKOUT_PATH = "/Cashier/AioCheckOut/V5";

/**
 * ECPay's public stage test account for AIO (developers.ecpay.com.tw/2856/). It
 * takes no real money; the production values live only in Edge Function secrets.
 */
export const ECPAY_STAGE_MERCHANT = Object.freeze({
  merchantId: "3002607",
  hashKey: "pwFHCqoQZGmho4w6",
  hashIv: "EkRm7iFT261dpevs"
});

/**
 * What can be bought. The server reads the price from here, never from the browser.
 * ItemName and TradeDesc avoid the characters ECPay asks merchants not to send.
 */
export const ECPAY_PRODUCTS = Object.freeze({
  // Owner 2026-12-21: the founder box NT$199, the full-land pack NT$599 (one each per account).
  "founder:paid-v1": Object.freeze({ amount: 199, itemName: "創始馴獸師開拓禮盒 x1", tradeDesc: "網線拍檔創始禮盒" }),
  "land:full-v1": Object.freeze({ amount: 599, itemName: "牧場全開禮包 x1", tradeDesc: "網線拍檔牧場全開禮包" })
});

/**
 * ECPay's URL encoding: urlencode with spaces as "+", then the characters
 * - _ . ! * ( ) written plainly, everything else percent-encoded; the caller
 * lowercases the whole string afterwards.
 */
export function ecpayUrlEncode(text) {
  return encodeURIComponent(String(text))
    .replace(/%20/g, "+")
    .replace(/~/g, "%7E")
    .replace(/'/g, "%27");
}

function sortedPairs(params) {
  return Object.keys(params)
    .filter((key) => key !== "CheckMacValue" && params[key] !== undefined && params[key] !== null)
    .sort((a, b) => {
      const x = a.toLowerCase(), y = b.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    })
    .map((key) => `${key}=${params[key]}`);
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** CheckMacValue with EncryptType 1 (SHA256), upper case, as ECPay computes it. */
export async function checkMacValue(params, { hashKey, hashIv }) {
  if (!hashKey || !hashIv) throw new Error("ECPAY_KEYS_MISSING");
  const raw = `HashKey=${hashKey}&${sortedPairs(params).join("&")}&HashIV=${hashIv}`;
  return (await sha256Hex(ecpayUrlEncode(raw).toLowerCase())).toUpperCase();
}

/** Compares in constant time over the expected length. */
export async function verifyCheckMacValue(params, keys) {
  const given = typeof params?.CheckMacValue === "string" ? params.CheckMacValue.toUpperCase() : "";
  const expected = await checkMacValue(params, keys);
  let diff = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ (given.charCodeAt(i) || 0);
  return diff === 0;
}

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const pad = (n, width = 2) => String(n).padStart(width, "0");

/** yyyy/MM/dd HH:mm:ss in Taiwan time, the only date shape ECPay takes. */
export function merchantTradeDate(now = new Date()) {
  const t = new Date(now.getTime() + TAIPEI_OFFSET_MS);
  return `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`;
}

const TRADE_NO = /^CP[0-9]{12}[0-9A-Z]{6}$/;
/** 20 characters, unique per order: CP + yyMMddHHmmss (Taiwan) + 6 random letters or digits. */
export function newMerchantTradeNo(now = new Date(), randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const t = new Date(now.getTime() + TAIPEI_OFFSET_MS);
  const stamp = `${pad(t.getUTCFullYear() % 100)}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}`;
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const tail = Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
  return `CP${stamp}${tail}`;
}
export function isMerchantTradeNo(value) { return typeof value === "string" && TRADE_NO.test(value); }

/** The environment the deployment runs in: production only when told so. */
export function ecpayMode(value) { return value === "production" ? "production" : "stage"; }

/**
 * The merchant the deployment charges through. Stage always uses ECPay's public test
 * account; production needs all three secrets or refuses to sell.
 */
export function ecpayMerchant(mode, env = {}) {
  if (mode !== "production") return ECPAY_STAGE_MERCHANT;
  const merchantId = String(env.ECPAY_MERCHANT_ID ?? "").trim();
  const hashKey = String(env.ECPAY_HASH_KEY ?? "").trim();
  const hashIv = String(env.ECPAY_HASH_IV ?? "").trim();
  if (!/^[0-9]{1,10}$/.test(merchantId) || !hashKey || !hashIv) return null;
  return Object.freeze({ merchantId, hashKey, hashIv });
}

/**
 * The form the browser posts to ECPay: credit card, one payment, domestic.
 * ReturnURL is the server's notify function; ClientBackURL brings the player back.
 */
export async function buildCheckout({ mode, merchant, tradeNo, product, returnUrl, clientBackUrl, now = new Date() }) {
  if (!merchant) throw new Error("ECPAY_MERCHANT_MISSING");
  if (!isMerchantTradeNo(tradeNo)) throw new Error("ECPAY_TRADE_NO_INVALID");
  const fields = {
    MerchantID: merchant.merchantId,
    MerchantTradeNo: tradeNo,
    MerchantTradeDate: merchantTradeDate(now),
    PaymentType: "aio",
    TotalAmount: String(product.amount),
    TradeDesc: product.tradeDesc,
    ItemName: product.itemName,
    ReturnURL: returnUrl,
    ChoosePayment: "Credit",
    EncryptType: "1",
    ClientBackURL: clientBackUrl,
    NeedExtraPaidInfo: "N"
  };
  fields.CheckMacValue = await checkMacValue(fields, merchant);
  return Object.freeze({ action: `${ECPAY_HOSTS[ecpayMode(mode)]}${ECPAY_CHECKOUT_PATH}`, fields: Object.freeze(fields) });
}

/**
 * Reads ECPay's ReturnURL post against the order the server stored.
 * Paid only with a valid CheckMacValue, our merchant, the stored amount, RtnCode 1
 * and SimulatePaid 0 (a back-office simulation never delivers goods).
 */
export async function readNotification(params, { merchant, order }) {
  if (!merchant) return Object.freeze({ ok: false, reason: "MERCHANT_MISSING" });
  if (!(await verifyCheckMacValue(params, merchant))) return Object.freeze({ ok: false, reason: "CHECK_MAC_INVALID" });
  if (String(params.MerchantID) !== merchant.merchantId) return Object.freeze({ ok: false, reason: "MERCHANT_MISMATCH" });
  if (!order || params.MerchantTradeNo !== order.trade_no) return Object.freeze({ ok: false, reason: "ORDER_UNKNOWN" });
  const amount = Number(params.TradeAmt);
  const rtnCode = Number(params.RtnCode);
  const simulated = String(params.SimulatePaid) === "1";
  const paid = rtnCode === 1 && !simulated && amount === order.amount;
  return Object.freeze({
    ok: true, paid, simulated, rtnCode, amount, amountMatches: amount === order.amount,
    tradeNo: params.MerchantTradeNo, ecpayTradeNo: typeof params.TradeNo === "string" ? params.TradeNo.slice(0, 20) : null,
    paymentDate: typeof params.PaymentDate === "string" ? params.PaymentDate.slice(0, 20) : null
  });
}

/** Turns an application/x-www-form-urlencoded body into a plain object. */
export function formBody(text) {
  const out = {};
  for (const [key, value] of new URLSearchParams(String(text ?? ""))) out[key] = value;
  return out;
}

/** Sites the checkout may send a player back to (no open redirect). */
export function returnOriginAllowed(origin, allowed) {
  if (typeof origin !== "string" || !origin) return false;
  return String(allowed ?? "").split(",").map((v) => v.trim()).filter(Boolean).includes(origin);
}
