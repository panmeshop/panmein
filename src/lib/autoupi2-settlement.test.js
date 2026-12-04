import { expect, mock, test } from "bun:test";

let row;
let balance;
let credits;
let creditCalls;
let providerCalls;
const client = {
  from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...row }, error: null }) }) }) }) }),
  rpc: async (name, args) => {
    expect(name).toBe("wallet_topup_credit");
    expect(args.p_amount).toBe(50);
    expect(args.p_gateway_order_id).toBe("ORD123");
    creditCalls++;
    const credited = row.status === "pending";
    if (credited) { row.status = "paid"; balance += args.p_amount; credits++; }
    return { data: [{ credited, balance }], error: null };
  },
};
mock.module("@/integrations/supabase/client.server", () => ({ supabaseAdmin: client }));
const { settleAutoUpi2Topup } = await import("./autoupi2.server");

test("webhook and verification credit the base amount exactly once", async () => {
  row = { gateway: "autoupi2", gateway_order_id: "ORD123", merchant_order_id: "PANME-1234567890", amount: 50, payable_amount: 50.37, status: "pending" };
  balance = 0; credits = 0; creditCalls = 0; providerCalls = 0;
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.AUTOUPI2_API_KEY;
  process.env.AUTOUPI2_API_KEY = "unit-test-fixture";
  globalThis.fetch = async () => {
    providerCalls++;
    return Response.json({ ok: true, order: { order_id: "ORD123", amount: 50, payable_amount: 50.37, status: "paid" } });
  };
  try {
    await settleAutoUpi2Topup(row.merchant_order_id);
    await settleAutoUpi2Topup(row.merchant_order_id);
    expect(balance).toBe(50);
    expect(credits).toBe(1);
    expect(creditCalls).toBe(1);
    expect(providerCalls).toBe(1);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.AUTOUPI2_API_KEY;
    else process.env.AUTOUPI2_API_KEY = previousKey;
  }
});

test("expired orders do not credit or query the gateway", async () => {
  row = { gateway: "autoupi2", merchant_order_id: "PANME-1234567890", amount: 50, status: "expired" };
  creditCalls = 0;
  expect(await settleAutoUpi2Topup(row.merchant_order_id)).toEqual({ status: "expired", amount: 50 });
  expect(creditCalls).toBe(0);
});