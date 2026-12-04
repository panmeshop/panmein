// Telegram Bot helper — send messages to users who linked their account.
// Server-only. Safe to import only from *.server.ts or inside server-fn handlers.

export const TELEGRAM_BOT_USERNAME = "PanmeShopBot";

const API_BASE = "https://api.telegram.org";

function token() {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN not configured");
  return t;
}

export async function tgSendMessage(chatId: number | string, text: string, opts?: { parseMode?: "HTML" | "MarkdownV2" }) {
  try {
    const resp = await fetch(`${API_BASE}/bot${token()}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: opts?.parseMode ?? "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!resp.ok) {
      const body = await resp.text().catch(() => "");
      console.error("[telegram] sendMessage failed", resp.status, body);
    }
  } catch (e) {
    console.error("[telegram] sendMessage error", e);
  }
}

export async function notifyUser(userId: string, text: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("telegram_links")
      .select("chat_id, status")
      .eq("user_id", userId)
      .maybeSingle();
    if (!data || data.status !== "linked" || !data.chat_id) return;
    await tgSendMessage(data.chat_id, text);
  } catch (e) {
    console.error("[telegram] notifyUser error", e);
  }
}

export async function notifyEmail(email: string, text: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const user = list?.users.find((u) => (u.email ?? "").toLowerCase() === email.toLowerCase());
    if (!user) return;
    await notifyUser(user.id, text);
  } catch (e) {
    console.error("[telegram] notifyEmail error", e);
  }
}

// Pretty templates -------------------------------------------------------------
const BRAND = "Panme Shop";

export function tplOtp(code: string, purpose: "login" | "reset") {
  const title = purpose === "login" ? "🔐 Login OTP" : "🔁 Password Reset OTP";
  return `<b>${title}</b>\n${BRAND}\n\n<b>Code:</b> <code>${code}</code>\n<i>Valid for 10 minutes. Do not share with anyone.</i>`;
}

export function tplTx(opts: {
  kind: "credit" | "debit" | "refund";
  amount: number;
  balance?: number;
  reference: string;
  note?: string;
}) {
  const sign = opts.kind === "debit" ? "−" : "+";
  const emoji = opts.kind === "credit" ? "💰" : opts.kind === "refund" ? "↩️" : "💸";
  const title = opts.kind === "credit" ? "Wallet Topped Up" : opts.kind === "refund" ? "Refund Processed" : "Wallet Debit";
  const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const time = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
  return [
    `${emoji} <b>${title}</b>`,
    `${BRAND}`,
    ``,
    `<b>Amount:</b> ${sign}₹${fmt(opts.amount)}`,
    opts.balance != null ? `<b>Balance:</b> ₹${fmt(opts.balance)}` : "",
    opts.note ? `<b>Note:</b> ${opts.note}` : "",
    `<b>Ref:</b> <code>${opts.reference}</code>`,
    `<i>${time}</i>`,
  ].filter(Boolean).join("\n");
}

export function tplPasswordChanged() {
  return `🔒 <b>Password Changed</b>\n${BRAND}\n\nYour account password was just changed. If this wasn't you, contact support immediately.`;
}
