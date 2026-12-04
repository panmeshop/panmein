import { describe, expect, test } from "bun:test";
import { confirmedAutoUpi2Order, orderGateway, walletGateway } from "./wallet-gateway";

describe("wallet gateway rules", () => {
  test("admin choices accept exactly Auto Upi and Auto Upi 2", () => {
    expect(walletGateway("autoupi")).toBe("autoupi");
    expect(walletGateway("autoupi2")).toBe("autoupi2");
    expect(() => walletGateway("other")).toThrow("invalid_gateway");
  });
  test("pending orders keep the provider stored at creation", () => {
    expect(orderGateway({ gateway: "autoupi" })).toBe("autoupi");
    expect(orderGateway({ gateway: "autoupi2" })).toBe("autoupi2");
    expect(orderGateway({ gateway: "panmanager" })).toBe("panmanager");
    expect(orderGateway({})).toBe("autoupi");
  });
  const row = { gateway_order_id: "ORD123", amount: 50, payable_amount: 50.37 };
  const body = { ok: true, order: { order_id: "ORD123", amount: 50, payable_amount: 50.37, status: "paid" } };
  test("confirmation matches base amount without crediting the extra payable fraction", () => {
    expect(confirmedAutoUpi2Order(row, body).status).toBe("paid");
    expect(() => confirmedAutoUpi2Order(row, { ...body, order: { ...body.order, amount: 49 } })).toThrow();
  });
  test("confirmation rejects another provider order ID", () => {
    expect(() => confirmedAutoUpi2Order(row, { ...body, order: { ...body.order, order_id: "ORD456" } })).toThrow();
  });
  test("confirmation rejects an incorrect payable amount", () => {
    expect(() => confirmedAutoUpi2Order(row, { ...body, order: { ...body.order, payable_amount: 50.99 } })).toThrow();
  });
  test("unconfirmed provider responses cannot authorize payment", () => {
    expect(() => confirmedAutoUpi2Order(row, { ...body, ok: false })).toThrow();
  });
});