// Server-only helpers for the PanManagerAi UPI Gateway.
// The webhook has no signature, so both webhook and success-page verify go
// through the same trusted path: re-check status from the gateway API, then
// credit/mark using the same idempotent RPCs used before (wallet_topup_credit /
// wallet_topup_mark_status).

const PM_BASE = "https://www.panmanagerai.in";

function pmHeaders() {
  const key = process.env.PANMANAGER_API_KEY;
  const secret = process.env.PANMANAGER_API_SECRET;
  if (!key || !secret) throw new Error("payment_gateway_not_configured");
  return {
    "x-api-key": key,
    "x-api-secret": secret,
    "Content-Type": "application/json",
  };
}

// DD-MM-YYYY in IST
function txnDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

export type PmSettleResult = {
  status: string; // paid | pending | failed | expired | ...
  amount: number;
  balance?: number;
  gateway?: any;
};

export async function pmFetchStatus(clientTxnId: string, createdAtIso: string) {
  const url = new URL(`${PM_BASE}/service-api/v1/upi-gateway/qr/status`);
  url.searchParams.set("client_txn_id", clientTxnId);
  url.searchParams.set("txn_date", txnDate(createdAtIso));

  const resp = await fetch(url.toString(), {
    method: "GET",
    headers: pmHeaders(),
  });

  const body: any = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, body };
}


// Verify with the gateway and settle the top-up. Safe to call repeatedly.
export async function settlePanmanagerTopup(
  merchantOrderId: string,
): Promise<PmSettleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: row, error } = await supabaseAdmin
    .from("wallet_topups")
    .select("*")
    .eq("merchant_order_id", merchantOrderId)
    .maybeSingle();
  if (error) throw error;
  if (!row) throw new Error("topup_not_found");

  if (row.status === "paid") {
    return { status: "paid", amount: Number(row.amount) };
  }

  const { ok, body } = await pmFetchStatus(
    row.merchant_order_id,
    row.created_at as string,
  );
  if (!ok || body?.status !== true) {
    console.error("[topup][pm] status check failed", body);
    return { status: String(row.status), amount: Number(row.amount) };
  }

  const gStatus = String(body?.data?.status ?? "").toUpperCase();

  if (gStatus === "PAID") {
    const { data: creditRows, error: creditError } = await supabaseAdmin.rpc(
      "wallet_topup_credit",
      {
        p_merchant_order_id: row.merchant_order_id,
        // amount always comes from our own row — never from the callback
        p_gateway_order_id: String(body?.data?.order_id ?? row.gateway_order_id ?? ""),
        p_amount: Number(row.amount),
        p_paid_at: new Date().toISOString(),
        p_response: body,
      },
    );
    if (creditError) {
      console.error("[topup][pm] wallet credit failed", creditError);
      throw new Error("wallet_credit_failed");
    }
    const credited = Array.isArray(creditRows) ? (creditRows[0] as any) : null;
    return {
      status: "paid",
      amount: Number(row.amount),
      balance: credited?.balance != null ? Number(credited.balance) : undefined,
      gateway: body,
    };
  }

  if (gStatus === "FAILED" || gStatus === "EXPIRED" || gStatus === "CLOSED") {
    const status = gStatus === "EXPIRED" ? "expired" : "failed";
    const { error: markError } = await supabaseAdmin.rpc(
      "wallet_topup_mark_status",
      {
        p_merchant_order_id: row.merchant_order_id,
        p_status: status,
        p_response: body,
      },
    );
    if (markError) console.error("[topup][pm] mark status failed", markError);
    return { status, amount: Number(row.amount), gateway: body };
  }

  return { status: "pending", amount: Number(row.amount), gateway: body };
}
