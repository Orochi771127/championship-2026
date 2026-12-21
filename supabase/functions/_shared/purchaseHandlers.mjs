// The two payment endpoints as plain functions (PAID_FOUNDER_BOX_20261221).
//
// Deno's index.ts files give them a real store (supabase-js with the secret key)
// and the request; the Node tests give them a store in memory. Nothing here reads
// Deno.env or the network directly.
//
// store: {
//   userFromToken(token)                -> { id, isAnonymous } | null
//   paidOrder(userId, product, env)     -> row | null
//   insertOrder(row)                    -> true | throws
//   order(tradeNo)                      -> row | null
//   markPaid(tradeNo, fields)           -> "PAID" | "DUPLICATE" | "ALREADY"   (only from status created/failed)
//   markFailed(tradeNo, fields)         -> true
// }

import {
  ECPAY_PRODUCTS, buildCheckout, ecpayMerchant, ecpayMode, formBody, isMerchantTradeNo,
  newMerchantTradeNo, readNotification, returnOriginAllowed
} from "./ecpay.mjs";

const json = (status, body, headers = {}) => ({ status, headers: { "content-type": "application/json; charset=utf-8", ...headers }, body: JSON.stringify(body) });
const text = (status, body) => ({ status, headers: { "content-type": "text/plain; charset=utf-8" }, body });

/** The official site and the test site; a deployment may add more (QA on loopback) in ALLOWED_ORIGINS. */
export const DEFAULT_ALLOWED_ORIGINS = "https://cyberpartnergame.com,https://test.cyberpartnergame.com";
const allowedOrigins = (env) => `${DEFAULT_ALLOWED_ORIGINS},${env.ALLOWED_ORIGINS ?? ""}`;

export function corsHeaders(origin, env) {
  if (!returnOriginAllowed(origin, allowedOrigins(env))) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
    "access-control-max-age": "600",
    vary: "origin"
  };
}

/**
 * POST { product } with the player's access token. Answers the form to post to ECPay.
 * Refuses guests (a purchase must survive a lost phone), unknown products, a product
 * the account already owns, and a production deployment without merchant secrets.
 */
export async function handleCheckout({ method, origin, authorization, bodyText }, { env, store, now = new Date(), random }) {
  const cors = corsHeaders(origin, env);
  if (method === "OPTIONS") return { status: 204, headers: cors, body: "" };
  if (method !== "POST") return json(405, { ok: false, reason: "METHOD" }, cors);
  if (!returnOriginAllowed(origin, allowedOrigins(env))) return json(403, { ok: false, reason: "ORIGIN" }, cors);
  const token = /^Bearer\s+(.+)$/i.exec(authorization ?? "")?.[1]?.trim();
  const user = token ? await store.userFromToken(token) : null;
  if (!user?.id) return json(401, { ok: false, reason: "SIGNED_OUT" }, cors);
  if (user.isAnonymous) return json(403, { ok: false, reason: "ACCOUNT_REQUIRED" }, cors);
  let body = null;
  try { body = JSON.parse(bodyText || "{}"); } catch { body = null; }
  const productKey = typeof body?.product === "string" ? body.product : "";
  const product = Object.hasOwn(ECPAY_PRODUCTS, productKey) ? ECPAY_PRODUCTS[productKey] : null;
  if (!product) return json(400, { ok: false, reason: "PRODUCT_UNKNOWN" }, cors);
  const mode = ecpayMode(env.ECPAY_MODE);
  const merchant = ecpayMerchant(mode, env);
  if (!merchant) return json(503, { ok: false, reason: "PAYMENT_NOT_READY" }, cors);
  if (await store.paidOrder(user.id, productKey, mode)) return json(409, { ok: false, reason: "ALREADY_OWNED", environment: mode }, cors);
  const tradeNo = newMerchantTradeNo(now, random);
  await store.insertOrder({ trade_no: tradeNo, user_id: user.id, product_key: productKey, amount: product.amount, environment: mode, status: "created" });
  const checkout = await buildCheckout({
    mode, merchant, tradeNo, product, now,
    returnUrl: `${String(env.SUPABASE_URL).replace(/\/+$/, "")}/functions/v1/ecpay-notify`,
    clientBackUrl: `${origin}/championship.html?purchase=${tradeNo}`
  });
  return json(200, { ok: true, environment: mode, tradeNo, amount: product.amount, action: checkout.action, fields: checkout.fields }, cors);
}

/**
 * ECPay's server-to-server ReturnURL post. Answers "1|OK" once the order is settled
 * (paid, failed or already handled); anything else makes ECPay try again later.
 */
export async function handleNotify({ method, bodyText }, { env, store }) {
  if (method !== "POST") return text(405, "0|METHOD");
  const params = formBody(bodyText);
  if (!isMerchantTradeNo(params.MerchantTradeNo)) return text(400, "0|TRADE_NO");
  const mode = ecpayMode(env.ECPAY_MODE);
  const merchant = ecpayMerchant(mode, env);
  const order = await store.order(params.MerchantTradeNo);
  // Another deployment's order (stage vs production) or one we never made: refuse, never mark.
  if (!order || order.environment !== mode) return text(404, "0|ORDER");
  const result = await readNotification(params, { merchant, order });
  if (!result.ok) return text(400, `0|${result.reason}`);
  if (order.status === "paid" || order.status === "duplicate") return text(200, "1|OK");
  const fields = { ecpay_trade_no: result.ecpayTradeNo, rtn_code: result.rtnCode, payment_date: result.paymentDate };
  if (result.paid) {
    await store.markPaid(order.trade_no, fields);
    return text(200, "1|OK");
  }
  // A simulated payment from ECPay's back office changes nothing and is only acknowledged.
  if (result.simulated) return text(200, "1|OK");
  await store.markFailed(order.trade_no, fields);
  return text(200, "1|OK");
}
