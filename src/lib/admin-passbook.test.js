import { test, expect } from "bun:test";
import { passbookRequest, readPassbook } from "./admin-passbook.ts";

const userId = "11111111-1111-4111-8111-111111111111";

test("only an authorized admin can open another user's passbook", async () => {
  let queried = false;
  await expect(readPassbook(async () => { throw new Error("forbidden"); }, async () => {
    queried = true;
  }, passbookRequest({ userId }))).rejects.toThrow("forbidden");
  expect(queried).toBe(false);
});

test("passbook reads only the selected user's wallet and transactions, including pages beyond 1000 rows", async () => {
  const filters = [];
  let range;
  const client = { from(table) {
    const query = {
      select() { return query; },
      eq(key, value) { filters.push([table, key, value]); return query; },
      order() { return query; },
      range(start, end) { range = [start, end]; return Promise.resolve({ data: [{ id: "tx-1001", amount: 25, type: "credit" }], count: 1051 }); },
      maybeSingle() { return Promise.resolve({ data: { balance: 125 } }); },
    };
    return query;
  } };
  const result = await readPassbook(async () => {}, async () => client, passbookRequest({ userId, page: 21 }));
  expect(filters).toEqual([["wallet_transactions", "user_id", userId], ["wallets", "user_id", userId]]);
  expect(range).toEqual([1000, 1049]);
  expect(result.total).toBe(1051);
  expect(result.balance).toBe(125);
  expect(result.transactions[0].id).toBe("tx-1001");
});

test("invalid user identifiers cannot be used for passbook reads", () => {
  expect(() => passbookRequest({ userId: "" })).toThrow("invalid_user");
  expect(() => passbookRequest({ userId, page: -1 })).toThrow("invalid_page");
});