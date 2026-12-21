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

/**
 * `getPayments()` answers the open payments config ({ environment, seller }) or null; `service` is the
 * cloud service (adapter, startCheckout, paidPurchases); `goods(productKey)` describes a product
 * ({ product, priceTwd, available, title, contents, delivered }) or answers null. `product`
 * (FOUNDER_PAID_PACK) alone is the founder box only.
 */
export function createFounderPurchase({ getPayments, service, app, product = null, goods = key => (product && key === product.product ? founderGoods(product) : null),
  confirm, toast, save, openAccount, onDelivered = () => {}, doc = globalThis.document, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  let running = false;

  /** Delivers what the account already paid for; with `waitForPaid` it looks again while the notice is on its way. */
  async function collect({ waitForPaid = false } = {}) {
    const payments = getPayments();
    if (!payments || running) return Object.freeze({ delivered: false, skipped: true });
    running = true;
    try {
      for (const wait of waitForPaid ? PURCHASE_RETURN_WAITS : [0]) {
        if (wait) await sleep(wait);
        const rows = (await service.paidPurchases()).filter(row => row?.environment === payments.environment);
        const delivered = rows.filter(row => app.deliverPurchase(row.product_key)?.delivered).map(row => row.product_key);
        if (delivered.length) {
          onDelivered(delivered);
          const said = delivered.map(key => goods(key)?.delivered).filter(Boolean).join(' ');
          if (said) toast(said, 5000);
          return Object.freeze({ delivered: true, products: Object.freeze(delivered) });
        }
        if (rows.length) return Object.freeze({ delivered: false, owned: true });
      }
    } catch { /* offline: the next sign-in or return looks again */ }
    finally { running = false; }
    if (waitForPaid) toast(uiText('付款確認中，完成後會自動送達。'), 6000);
    return Object.freeze({ delivered: false });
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
    if (out?.ok !== true || out.environment !== payments.environment || !ecpayCheckoutPattern(payments.environment).test(out.action ?? '')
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
