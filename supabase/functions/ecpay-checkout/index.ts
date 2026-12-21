// POST { product } with the player's access token -> the ECPay form (PAID_FOUNDER_BOX_20261221).
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { corsHeaders, handleCheckout } from "../_shared/purchaseHandlers.mjs";
import { adminClient, supabaseStore, toResponse } from "../_shared/supabaseStore.mjs";

Deno.serve(async (req: Request) => {
  const env = Deno.env.toObject();
  const origin = req.headers.get("origin") ?? "";
  try {
    const store = supabaseStore(adminClient(createClient, env));
    const bodyText = req.method === "POST" ? await req.text() : "";
    return toResponse(await handleCheckout({ method: req.method, origin, authorization: req.headers.get("authorization") ?? "", bodyText }, { env, store }));
  } catch (error) {
    console.error("ecpay-checkout", (error as Error)?.message ?? error);
    return new Response(JSON.stringify({ ok: false, reason: "SERVER" }), { status: 500, headers: { ...corsHeaders(origin, env), "content-type": "application/json; charset=utf-8" } });
  }
});
