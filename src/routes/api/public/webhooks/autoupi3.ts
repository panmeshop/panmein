import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/webhooks/autoupi3")({
  server: { handlers: {
    POST: async ({ request }) => {
      const secret = process.env.AUTOUPI3_WEBHOOK_SECRET;
      if (!secret) return new Response("unavailable", { status: 503 });
      const raw = await request.text();
      const { validAutoUpi2Signature } = await import("@/lib/autoupi2-signature.server");
      if (!validAutoUpi2Signature(raw, request.headers.get("x-autoupi-signature") ?? "", secret)) return new Response("invalid_signature", { status: 401 });
      let body: unknown;
      try { body = JSON.parse(raw); } catch { return new Response("invalid_event", { status: 400 }); }
      const parsed = z.object({ event: z.literal("payment.paid"), order_id: z.string().min(1).max(100) })
        .safeParse(body);
      if (!parsed.success) return new Response("invalid_event", { status: 400 });
      // Never trust the callback payment status, amount, or payer. Recheck
      // through merchant credentials before the atomic wallet credit.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row, error } = await supabaseAdmin.from("wallet_topups").select("merchant_order_id")
        .eq("gateway", "autoupi3").eq("gateway_order_id", parsed.data.order_id).maybeSingle();
      if (error) return new Response("retry", { status: 503 });
      if (!row) return new Response("ok");
      try {
        const { settleAutoUpi2Topup } = await import("@/lib/autoupi2.server");
        await settleAutoUpi2Topup(row.merchant_order_id, "autoupi3");
        return new Response("ok");
      } catch { return new Response("retry", { status: 503 }); }
    },
  } },
});