import { createFileRoute } from "@tanstack/react-router";

// Alias for the PanManagerAi webhook (dashboard URL uses ".../panmanage").
// Same untrusted-payload handling as /api/public/webhooks/panmanager:
// only client_txn_id is read, then the order is re-verified with the gateway.
async function handle(request: Request) {
  let clientTxnId = "";
  try {
    const ct = request.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      const j: any = await request.json();
      clientTxnId = String(j?.client_txn_id ?? "");
    } else if (ct.includes("form")) {
      const form = await request.formData();
      clientTxnId = String(form.get("client_txn_id") ?? "");
    } else {
      const text = await request.text();
      const p = new URLSearchParams(text);
      clientTxnId = String(p.get("client_txn_id") ?? "");
    }
  } catch (e) {
    console.error("[panmanage] bad body", e);
  }

  if (!clientTxnId) {
    try {
      const u = new URL(request.url);
      clientTxnId = String(u.searchParams.get("client_txn_id") ?? "");
    } catch {
      /* ignore */
    }
  }

  if (!clientTxnId) return new Response("ok", { status: 200 });

  try {
    const { settlePanmanagerTopup } = await import("@/lib/topup.server");
    const res = await settlePanmanagerTopup(clientTxnId);
    console.log("[panmanage] settled", clientTxnId, res.status);
  } catch (e) {
    console.error("[panmanage] handler error", e);
  }

  return new Response("ok", { status: 200 });
}

export const Route = createFileRoute("/api/public/webhooks/panmanage")({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});
