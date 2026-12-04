// Real-time transaction notifier — WhatsApp + Telegram only.
// The email leg (Gmail connector) was removed; this replaces the old
// tx-email.server.ts / topup-email.server.ts modules for notification fan-out.

export type TxKind = "credit" | "debit" | "refund";

export async function sendTxNotifyForUserId(opts: {
  userId: string;
  kind: TxKind;
  amount: number;
  balance?: number;
  reference: string;
  note?: string;
  occurredAt?: Date;
}) {
  // WhatsApp (awaited — fire-and-forget dies in serverless Workers)
  try {
    const { sendTxWhatsAppForUserId } = await import("@/lib/whatsapp.server");
    await sendTxWhatsAppForUserId({
      userId: opts.userId,
      kind: opts.kind,
      amount: opts.amount,
      balance: opts.balance,
      reference: opts.reference,
      note: opts.note,
      occurredAt: opts.occurredAt,
    });
  } catch (e) {
    console.error("[tx-wa] send failed", e);
  }

  // Telegram mirror (best effort)
  try {
    const { notifyUser, tplTx } = await import("@/lib/telegram.server");
    await notifyUser(
      opts.userId,
      tplTx({
        kind: opts.kind,
        amount: opts.amount,
        balance: opts.balance,
        reference: opts.reference,
        note: opts.note,
      }),
    );
  } catch (e) {
    console.error("[tx-tg] send failed", e);
  }
}

export async function sendTopupNotifyForUserId(opts: {
  userId: string;
  amount: number;
  balance?: number;
  orderId: string;
  paidAt?: Date;
}) {
  await sendTxNotifyForUserId({
    userId: opts.userId,
    kind: "credit",
    amount: opts.amount,
    balance: opts.balance,
    reference: opts.orderId,
    note: "Wallet top-up (AutoUPI)",
    occurredAt: opts.paidAt,
  });
}
