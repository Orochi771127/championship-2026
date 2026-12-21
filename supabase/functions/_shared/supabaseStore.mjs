// The database side of the payment endpoints, for Deno (PAID_FOUNDER_BOX_20261221).
// The client uses the project's secret key, so it bypasses row security: only
// the two Edge Functions hold it, never a browser.

export function adminClient(createClient, env) {
  let key = null;
  try { key = JSON.parse(env.SUPABASE_SECRET_KEYS ?? "{}")?.default ?? null; } catch { key = null; }
  key ??= env.SUPABASE_SERVICE_ROLE_KEY ?? null;
  if (!env.SUPABASE_URL || !key) throw new Error("SUPABASE_ADMIN_KEY_MISSING");
  return createClient(env.SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

const ORDER_COLUMNS = "trade_no,user_id,product_key,amount,environment,status";

export function supabaseStore(db, now = () => new Date()) {
  const orders = () => db.from("purchase_orders");
  return Object.freeze({
    async userFromToken(token) {
      const { data, error } = await db.auth.getUser(token);
      if (error || !data?.user?.id) return null;
      return { id: data.user.id, isAnonymous: data.user.is_anonymous === true };
    },
    async paidOrder(userId, product, environment) {
      const { data, error } = await orders().select("trade_no").eq("user_id", userId).eq("product_key", product)
        .eq("environment", environment).eq("status", "paid").limit(1).maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
    async insertOrder(row) {
      const { error } = await orders().insert(row);
      if (error) throw error;
      return true;
    },
    async order(tradeNo) {
      const { data, error } = await orders().select(ORDER_COLUMNS).eq("trade_no", tradeNo).maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
    async markPaid(tradeNo, fields) {
      const paidAt = now().toISOString();
      const { data, error } = await orders().update({ ...fields, status: "paid", paid_at: paidAt })
        .eq("trade_no", tradeNo).in("status", ["created", "failed"]).select("trade_no");
      if (error?.code === "23505") {
        // The account already owns this product: keep the payment on record for a refund.
        const again = await orders().update({ ...fields, status: "duplicate", paid_at: paidAt })
          .eq("trade_no", tradeNo).in("status", ["created", "failed"]);
        if (again.error) throw again.error;
        return "DUPLICATE";
      }
      if (error) throw error;
      return data?.length ? "PAID" : "ALREADY";
    },
    async markFailed(tradeNo, fields) {
      const { error } = await orders().update({ ...fields, status: "failed" }).eq("trade_no", tradeNo).eq("status", "created");
      if (error) throw error;
      return true;
    }
  });
}

export function toResponse({ status, headers, body }) {
  return new Response(status === 204 ? null : body, { status, headers });
}
