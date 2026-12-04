import { createFileRoute } from "@tanstack/react-router";

// Mobile app (APK) bridge. Every action forwards to the SAME server function the
// website uses, so balance checks, PAN API calls, refunds and idempotent wallet
// credits are identical. Auth: the existing server-function middleware verifies
// the caller's `Authorization: Bearer <supabase access_token>` header.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: CORS });

export const Route = createFileRoute("/api/public/mobile/$")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request, params }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ") || auth.length < 20) {
          return json({ ok: false, error: "unauthorized" }, 401);
        }
        let body: any = {};
        try {
          const t = await request.text();
          body = t ? JSON.parse(t) : {};
        } catch {
          return json({ ok: false, error: "invalid_json" }, 400);
        }
        if (typeof body !== "object" || body === null || Array.isArray(body)) body = {};

        const action = String(params._splat ?? "");
        try {
          let result: unknown;
          switch (action) {
            case "pan-search": {
              const { panSearch } = await import("@/lib/pan.functions");
              const aadhaar = String(body.aadhaar ?? "");
              const clientTxnId = String(body.clientTxnId ?? "");
              if (!/^\d{12}$/.test(aadhaar) || !/^[A-Za-z0-9_-]{8,80}$/.test(clientTxnId)) {
                return json({ ok: false, error: "invalid_input" }, 400);
              }
              result = await panSearch({ data: { aadhaar, clientTxnId } as any });
              break;
            }
            case "topup-create": {
              const { createTopup } = await import("@/lib/topup.functions");
              result = await createTopup({ data: { amount: Number(body.amount) } });
              break;
            }
            case "topup-verify": {
              const { verifyTopup } = await import("@/lib/topup.functions");
              const id = String(body.merchantOrderId ?? "");
              if (!/^PANME-\d{10}$/.test(id)) return json({ ok: false, error: "invalid_input" }, 400);
              result = await verifyTopup({ data: { merchantOrderId: id } });
              break;
            }
            case "panfinder-gate": {
              const { getPanFinderGate } = await import("@/lib/notification.functions");
              result = await getPanFinderGate();
              break;
            }
            case "support-number": {
              const { getSupportNumber } = await import("@/lib/notification.functions");
              result = await getSupportNumber();
              break;
            }
            case "notification": {
              const { getNotification } = await import("@/lib/notification.functions");
              result = await getNotification();
              break;
            }
            default:
              return json({ ok: false, error: "unknown_action" }, 404);
          }
          return json({ ok: true, data: result });
        } catch (e: any) {
          const msg = String(e?.message ?? "request_failed");
          const status = msg.startsWith("Unauthorized") ? 401 : 400;
          return json({ ok: false, error: msg }, status);
        }
      },
    },
  },
});
