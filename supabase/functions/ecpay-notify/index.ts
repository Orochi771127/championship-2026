// ECPay's ReturnURL: verifies CheckMacValue and the stored amount, then marks the order (PAID_FOUNDER_BOX_20261221).
// verify_jwt is off for this function (supabase/config.toml): ECPay sends no Supabase token.
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { handleNotify } from "../_shared/purchaseHandlers.mjs";
import { adminClient, supabaseStore, toResponse } from "../_shared/supabaseStore.mjs";

Deno.serve(async (req: Request) => {
  const env = Deno.env.toObject();
  try {
    const store = supabaseStore(adminClient(createClient, env));
    const bodyText = req.method === "POST" ? await req.text() : "";
    return toResponse(await handleNotify({ method: req.method, bodyText }, { env, store }));
  } catch (error) {
    console.error("ecpay-notify", (error as Error)?.message ?? error);
    // Not "1|OK": ECPay tries again in 5 to 15 minutes.
    return new Response("0|SERVER", { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
});
