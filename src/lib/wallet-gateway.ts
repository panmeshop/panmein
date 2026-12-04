export type WalletGateway = "autoupi" | "autoupi2" | "autoupi3";

export function orderGateway(row: { gateway?: string | null }): string {
  return row.gateway ?? "autoupi";
}

export function walletGateway(value: unknown): WalletGateway {
  if (value !== "autoupi" && value !== "autoupi2" && value !== "autoupi3") throw new Error("invalid_gateway");
  return value;
}

export function confirmedAutoUpi2Order(row: { gateway_order_id: string | null; amount: number; payable_amount: number | null }, body: any) {
  const order = body?.order;
  if (body?.ok !== true || !order || order.order_id !== row.gateway_order_id ||
    !Number.isFinite(Number(order.amount)) || Number(order.amount) !== Number(row.amount) ||
    !Number.isFinite(Number(order.payable_amount)) || Number(order.payable_amount) !== Number(row.payable_amount)) {
    throw new Error("gateway_order_mismatch");
  }
  return order as { status: string; paid_at?: string; order_id: string };
}