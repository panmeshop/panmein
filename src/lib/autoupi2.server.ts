import { confirmedAutoUpi2Order } from "@/lib/wallet-gateway";

export type HostedGateway = "autoupi2" | "autoupi3";
const BASES: Record<HostedGateway, string> = { autoupi2: "https://autoupi.in", autoupi3: "https://pg.autoupi.in" };
function headers(gateway: HostedGateway) {
  const key = gateway === "autoupi3" ? process.env.AUTOUPI3_API_KEY : process.env.AUTOUPI2_API_KEY;
  if (!key) throw new Error("payment_gateway_not_configured");
  return { "X-API-Key": key, "Content-Type": "application/json" };
}

export async function createAutoUpi2Order(amount: number, customerName: string, webhookUrl: string, gateway: HostedGateway = "autoupi2") {
  const BASE = BASES[gateway];
  const response = await fetch(`${BASE}/api/public/v1/create-order`, {
    method: "POST", headers: headers(gateway),
    body: JSON.stringify({ amount, customer_name: customerName, link_type: "one_time", webhook_url: webhookUrl }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.ok !== true || typeof body.order_id !== "string" ||
      Number(body.amount) !== amount || !Number.isFinite(Number(body.payable_amount)) ||
      Number(body.payable_amount) < amount || Number(body.payable_amount) > amount + 0.99) {
    throw new Error("payment_gateway_order_failed");
  }
  const url = new URL(body.payment_url);
  if (url.origin !== BASE || !url.pathname.startsWith("/pay/")) throw new Error("invalid_payment_url");
  return { orderId: body.order_id as string, paymentUrl: url.href, payableAmount: Number(body.payable_amount) };
}

// Webhook bodies and browser callbacks are hints only: the gateway status API
// authorizes settlement. Both paths use the existing atomic credit RPC.
export async function settleAutoUpi2Topup(merchantOrderId: string, gateway: HostedGateway = "autoupi2") {
  const BASE = BASES[gateway];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin.from("wallet_topups").select("*")
    .eq("merchant_order_id", merchantOrderId).eq("gateway", gateway).maybeSingle();
  if (error) throw error;
  if (!row) throw new Error("topup_not_found");
  if (row.status === "paid") return { status: "paid", amount: Number(row.amount) };
  if (row.status === "failed" || row.status === "expired") return { status: row.status, amount: Number(row.amount) };
  if (!row.gateway_order_id) return { status: String(row.status), amount: Number(row.amount) };
  const response = await fetch(`${BASE}/api/public/v1/order-status?order_id=${encodeURIComponent(row.gateway_order_id)}`, { headers: headers(gateway) });
  if (!response.ok) throw new Error("payment_gateway_unreachable");
  const order = confirmedAutoUpi2Order(row, await response.json());
  if (order.status === "paid") {
    const { data, error: creditError } = await supabaseAdmin.rpc("wallet_topup_credit", {
      p_merchant_order_id: row.merchant_order_id, p_gateway_order_id: order.order_id,
      p_amount: Number(row.amount), p_paid_at: order.paid_at ? new Date(order.paid_at).toISOString() : new Date().toISOString(),
      p_response: { gateway, status: "paid", order_id: order.order_id },
    });
    if (creditError) throw new Error("wallet_credit_failed");
    if (!data?.[0]?.credited) {
      const { data: current, error: readError } = await supabaseAdmin.from("wallet_topups").select("status")
        .eq("merchant_order_id", row.merchant_order_id).eq("gateway", gateway).single();
      if (readError || !current) throw new Error("payment_status_unavailable");
      return { status: current.status, amount: Number(row.amount) };
    }
    return { status: "paid", amount: Number(row.amount), balance: data?.[0]?.balance == null ? undefined : Number(data[0].balance) };
  }
  if (order.status === "expired" || order.status === "failed") {
    const { error: markError } = await supabaseAdmin.rpc("wallet_topup_mark_status", {
      p_merchant_order_id: row.merchant_order_id, p_status: order.status, p_response: { gateway, status: order.status },
    });
    if (markError) throw new Error("payment_status_update_failed");
    return { status: order.status, amount: Number(row.amount) };
  }
  return { status: "pending", amount: Number(row.amount) };
}