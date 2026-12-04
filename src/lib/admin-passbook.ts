export const PASSBOOK_PAGE_SIZE = 50;

export type PassbookTransaction = {
  id: string;
  type: string;
  amount: number;
  status: string;
  note: string | null;
  ref_txn_id: string | null;
  created_at: string;
};

export function passbookRequest(input: { userId: string; page?: number }) {
  if (!input || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.userId)) {
    throw new Error("invalid_user");
  }
  const page = input.page ?? 1;
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000000) throw new Error("invalid_page");
  return { userId: input.userId, page };
}

export async function readPassbook(
  authorize: () => Promise<void>,
  getClient: () => Promise<any>,
  request: ReturnType<typeof passbookRequest>,
) {
  await authorize();
  const client = await getClient();
  const offset = (request.page - 1) * PASSBOOK_PAGE_SIZE;
  const [transactions, wallet] = await Promise.all([
    client.from("wallet_transactions")
      .select("id,type,amount,status,note,ref_txn_id,created_at", { count: "exact" })
      .eq("user_id", request.userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PASSBOOK_PAGE_SIZE - 1),
    client.from("wallets").select("balance").eq("user_id", request.userId).maybeSingle(),
  ]);
  if (transactions.error) throw new Error(transactions.error.message);
  if (wallet.error) throw new Error(wallet.error.message);
  return {
    transactions: (transactions.data ?? []) as PassbookTransaction[],
    total: transactions.count ?? 0,
    balance: Number(wallet.data?.balance ?? 0),
    page: request.page,
    pageSize: PASSBOOK_PAGE_SIZE,
  };
}