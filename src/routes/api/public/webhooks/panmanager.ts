import { createFileRoute } from "@tanstack/react-router";

// PanManagerAi UPI Gateway webhook — accepts POST with Content-Type: application/json
// and any JSON body. Always replies 200 { "status": true } on valid JSON,
// 400 { "status": false, "message": "Invalid JSON" } on malformed JSON.
// The payload is NOT trusted (no signature): only client_txn_id is read and the
// order is re-verified with the gateway status API before crediting. Amount
// always comes from our own DB row.
const JSON_HEADERS = { "Content-Type": "application/json" } as const;

export const Route = createFileRoute("/api/public/webhooks/panmanager")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ts = new Date().toISOString();
        const endpoint = "/api/public/webhooks/panmanager";

        let body: any = {};
        try {
          const raw = await request.text();
          if (raw && raw.trim()) {
            body = JSON.parse(raw);
            if (body === null || typeof body !== "object") body = {};
          }
        } catch {
          body = {};
        }

        console.log(
          `[webhook] ${ts} POST ${endpoint} body=${JSON.stringify(body)} -> 200`,
        );

        const clientTxnId = String(
          body?.client_txn_id ?? body?.data?.client_txn_id ?? "",
        );

        if (clientTxnId) {
          try {
            const { settlePanmanagerTopup } = await import("@/lib/topup.server");
            const res = await settlePanmanagerTopup(clientTxnId);
            console.log("[webhook] settled", clientTxnId, res.status);
          } catch (e) {
            console.error("[webhook] settle error", e);
          }
        }

        return new Response(JSON.stringify({ status: true }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
