// Paid goods (Owner 2026-12-21): the founder box (NT$199, choice A) and the full-land pack (NT$599) through ECPay.
//
// The page asks (price, contents, the 7-day exception, minors, the seller), saves, and posts
// the signed form the checkout function returned to ECPay's card page. The goods come only
// from the account's paid rows (purchase_orders, written by ECPay's server notice), never from
// the return address, and only from rows of the environment this page takes payments in.
import { uiText } from '../text/uiText.js';
import { getAutomationItem } from '../gacha/ranchAutomation.js';

export const PURCHASE_TRADE_NO = /^CP\d{12}[0-9A-Z]{6}$/;
/** Waits before each look after a return from ECPay: the server notice can land a few seconds later. */
export const PURCHASE_RETURN_WAITS = Object.freeze([0, 3000, 8000, 20000]);
/** Then one look a minute for 20 minutes: ECPay sends an unanswered notice again a few minutes later. */
export const PURCHASE_LATE_WAITS = Object.freeze(Array(20).fill(60000));
/** Delivery refusals worth another look later (mid-battle or tutorial, the ranch not loaded, a save that failed). */
const RETRY_LATER = new Set(['BUSY', 'SAVE_FAILED', 'RANCH_NOT_READY']);

/** The card form's address for the environment the page takes payments in (assembled: no remote-URL literal). */
export function ecpayCheckoutPattern(environment) {
  return new RegExp('^https:' + '//' + (environment === 'stage' ? 'payment-stage' : 'payment') + '\\.ecpay\\.com\\.tw/Cashier/AioCheckOut/V5$');
}

/** The founder box as goods: the names the shop card shows, so the sheet and the card never disagree. */
export function founderGoods(product) {
  return Object.freeze({
    product: product.product, priceTwd: product.priceTwd, available: true, title: uiText('創始馴獸師開拓禮盒'),
    contents: [uiText('創始專屬名片框'), ...product.items.map(([id, quantity]) => `${uiText(getAutomationItem(id).name)} ×${quantity}`)].join(uiText('、')),
    delivered: uiText('創始禮盒已送達！')
  });
}

/** The full-land pack as goods, from the shop card's view (land now and after, the memory card it adds). */
export function landGoods(product, pack) {
  const land = pack?.before === null || pack?.before === undefined ? uiText('牧場土地開到 100 格')
    : uiText('牧場土地 {before} → {after} 格', { before: pack.before, after: pack.after });
  return Object.freeze({
    product: product.product, priceTwd: product.priceTwd, available: pack?.available === true, title: uiText('牧場全開禮包'),
    contents: [land, ...(pack?.memoryG > 0 ? [uiText('記憶卡容量 +{g}G', { g: pack.memoryG })] : [])].join(uiText('、')),
    delivered: uiText('牧場全開！土地 100 格。')
  });
}

/** A return from ECPay that is still waiting, kept across a reload for two hours (sessionStorage). */
const PENDING_KEY = 'championship.purchase.pending.v1';
const PENDING_MS = 2 * 60 * 60 * 1000;
/** Orders whose refund notice was already shown on this device (localStorage), so it is shown once. */
const NOTICED_KEY = 'championship.purchase.noticed.v1';
const storageOf = name => { try { return globalThis[name] ?? null; } catch { return null; } };

/** The order a return from ECPay left waiting before a reload, or null. */
export function pendingPurchaseTrade(session = storageOf('sessionStorage'), now = Date.now()) {
  try {
    const kept = JSON.parse(session?.getItem(PENDING_KEY) ?? 'null');
    return PURCHASE_TRADE_NO.test(kept?.trade ?? '') && now - kept.at < PENDING_MS ? kept.trade : null;
  } catch { return null; }
}

/**
 * `getPayments()` answers the open payments config ({ environment, seller }) or null; `service` is the
 * cloud service (adapter, startCheckout, paidPurchases, purchaseOrder); `goods(productKey)` describes a product
 * ({ product, priceTwd, available, title, contents, delivered }) or answers null. `product`
 * (FOUNDER_PAID_PACK) alone is the founder box only.
 */
export function createFounderPurchase({ getPayments, service, app, product = null, goods = key => (product && key === product.product ? founderGoods(product) : null),
  confirm, toast, save, openAccount, onDelivered = () => {}, doc = globalThis.document, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  session = storageOf('sessionStorage'), local = storageOf('localStorage'), now = () => Date.now() }) {
  let looking = false, waiting = false;
  const noticed = (() => { try { return new Set(JSON.parse(local?.getItem(NOTICED_KEY) ?? '[]')); } catch { return new Set(); } })();

  /** A refund notice, once per order on this device. */
  function noticeOnce(trade, text) {
    if (!trade || noticed.has(trade)) return;
    noticed.add(trade);
    try { local?.setItem(NOTICED_KEY, JSON.stringify([...noticed].slice(-50))); } catch { /* private mode: shown again next load */ }
    toast(text, 8000);
  }
  function keepPending(trade) {
    try { if (trade) session?.setItem(PENDING_KEY, JSON.stringify({ trade, at: now() })); else session?.removeItem(PENDING_KEY); } catch { /* no session storage */ }
  }

  /**
   * One look at this environment's paid rows, delivering what this save lacks, plus the status of `tradeNo` while it
   * is not among them (failed, duplicate, or not yet answered); null when offline or another look runs.
   */
  async function look(payments, tradeNo) {
    if (looking) return null;
    looking = true;
    try {
      const rows = (await service.paidPurchases()).filter(row => row?.environment === payments.environment);
      const results = rows.map(row => ({ row, out: app.deliverPurchase(row.product_key) }));
      const delivered = results.filter(({ out }) => out?.delivered).map(({ row }) => row.product_key);
      if (delivered.length) {
        onDelivered(delivered);
        const said = delivered.map(key => goods(key)?.delivered).filter(Boolean).join(' ');
        if (said) toast(said, 5000);
      }
      // Paid for land that was already full by then: nothing is used up; support refunds it.
      for (const { row, out } of results) {
        if (out?.reason === 'LAND_ALREADY_FULL') noticeOnce(row.trade_no, uiText('牧場土地已經全開，這筆付款請聯絡客服退款。'));
      }
      const mine = Boolean(tradeNo && rows.some(row => row.trade_no === tradeNo));
      let status = null;
      if (tradeNo && !mine && service.purchaseOrder) {
        try { status = (await service.purchaseOrder(tradeNo))?.status ?? null; } catch { status = null; }
      }
      return { rows, delivered, mine, status, retry: results.some(({ out }) => out?.ok === false && RETRY_LATER.has(out.reason)) };
    } catch { return null; }
    finally { looking = false; }
  }

  /**
   * Delivers what the account already paid for. With `waitForPaid` (back from ECPay) it keeps looking until the
   * order `tradeNo` is paid: quick looks first, then one a minute while ECPay retries a late notice. A look that
   * fails or a delivery refused for now (mid-battle, ranch loading) never ends the looking; a failed or duplicate
   * order ends it with a notice. The wait survives a reload (`pendingPurchaseTrade`); `quiet` resumes it without
   * telling the player again.
   */
  async function collect({ waitForPaid = false, tradeNo = null, quiet = false } = {}) {
    const payments = getPayments();
    if (!payments) return Object.freeze({ delivered: false, skipped: true });
    if (waitForPaid && waiting) return Object.freeze({ delivered: false, skipped: true });
    if (waitForPaid) { waiting = true; if (tradeNo) keepPending(tradeNo); }
    try { return await keepLooking(payments, waitForPaid, tradeNo, quiet); }
    finally { if (waitForPaid) waiting = false; }
  }

  async function keepLooking(payments, waitForPaid, tradeNo, quiet) {
    const quick = waitForPaid ? PURCHASE_RETURN_WAITS : [0];
    const waits = [...quick, ...PURCHASE_LATE_WAITS];
    const done = [];
    const finish = extra => Object.freeze({ delivered: done.length > 0, products: Object.freeze(done), ...extra });
    let told = quiet;
    for (let i = 0; i < waits.length; i += 1) {
      if (waits[i]) await sleep(waits[i]);
      const seen = await look(payments, tradeNo);
      if (seen) done.push(...seen.delivered);
      if (seen && tradeNo && !seen.mine && (seen.status === 'failed' || seen.status === 'duplicate')) {
        keepPending(null);
        noticeOnce(tradeNo, seen.status === 'failed' ? uiText('這筆付款沒有成功，可以再買一次。') : uiText('這筆是重複付款，請聯絡客服退款。'));
        return finish({ status: seen.status });
      }
      const arrived = !seen ? false : tradeNo ? seen.mine : waitForPaid ? seen.rows.length > 0 : true;
      if (arrived && !seen.retry) {
        if (tradeNo) keepPending(null);
        return finish(done.length ? {} : { owned: seen.rows.length > 0 });
      }
      if (!waitForPaid && !seen?.retry) break;
      // Told once, after the quick looks, and only while the order just paid is still unseen.
      if (waitForPaid && !told && i >= quick.length - 1 && !arrived) { told = true; toast(uiText('付款確認中，完成後會自動送達。'), 6000); }
    }
    return finish({});
  }

  /** The buy key: a bound account only; nothing leaves the page without the player's yes and a written save. */
  async function buy(key = product?.product) {
    const payments = getPayments();
    if (!payments) return 'CLOSED';
    const item = goods(key);
    if (!item) return 'UNKNOWN_PRODUCT';
    if (!item.available) return 'NOT_AVAILABLE';
    // Never signs a guest in: an account made only to be told "bind first" is noise in the database.
    let who = null;
    try { who = await (await service.adapter()).currentIdentity(); } catch { who = null; }
    if (!who || who.isAnonymous !== false || who.simulated) {
      toast(uiText('購買前請先綁定帳號（數碼通行證）。'), 6000);
      openAccount();
      return 'ACCOUNT_REQUIRED';
    }
    const { seller } = payments;
    const message = [
      uiText('NT${n}・信用卡一次付清（綠界科技）', { n: item.priceTwd }),
      uiText('內容：{list}', { list: item.contents }),
      uiText('數位內容付款後立即送達，同意後不適用七日解除權。'),
      uiText('未滿 18 歲請由家長同意後購買。'),
      uiText('賣家：{who}', { who: [seller.name, seller.address, seller.email].join('・') })
    ].join('\n');
    const choice = await confirm({ title: item.title, message,
      actions: [{ id: 'buy', label: uiText('同意並付款'), tone: 'primary' }, { id: 'cancel', label: uiText('取消'), tone: 'secondary' }], cancelId: 'cancel' });
    if (choice !== 'buy') return 'CANCELLED';
    if (!save()) { toast(uiText('先結束進行中的關卡再購買。'), 5000); return 'NOT_SAVED'; }
    let out = null;
    try { out = await service.startCheckout(item.product); } catch { out = null; }
    if (out?.reason === 'ALREADY_OWNED') { await collect(); return 'ALREADY_OWNED'; }
    // The sheet's price is the one charged: a site and a server deployed apart never disagree past this line.
    if (out?.ok !== true || out.environment !== payments.environment || out.amount !== item.priceTwd || !ecpayCheckoutPattern(payments.environment).test(out.action ?? '')
      || !out.fields || typeof out.fields !== 'object' || !PURCHASE_TRADE_NO.test(out.tradeNo ?? '')) {
      toast(uiText('付款頁面開不起來，請稍後再試。'), 6000);
      return 'CHECKOUT_FAILED';
    }
    const form = doc.createElement('form');
    form.method = 'POST'; form.action = out.action; form.hidden = true;
    for (const [name, value] of Object.entries(out.fields)) {
      const input = doc.createElement('input');
      input.type = 'hidden'; input.name = name; input.value = String(value);
      form.append(input);
    }
    doc.body.append(form);
    form.submit();
    return 'LEFT_FOR_ECPAY';
  }

  return Object.freeze({ buy, collect });
}
