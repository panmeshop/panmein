// WhatsApp sender via Sanjana Digital Service API.
// Sends OTPs, password reset confirmations, and per-transaction receipts
// in real time. Never throws — failures are logged so they don't break
// the calling flow (email/auth/transaction).

const WA_BASE = "https://whatsapp.sanjanadigitalservice.com";
const BRAND_NAME = "Panme Shop";
const COMPANY_LINE = "Panme Shop is a service operated by CashMax Solutions.";

export type WaTxKind = "credit" | "debit" | "refund";

function normalizeNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  // Stored as "91XXXXXXXXXX" — strip leading 91; API auto-prepends 91.
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 10) return digits;
  return null;
}

function fmtAmount(n: number) {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d: Date) {
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

async function sendText(to: string, message: string) {
  const key = process.env.SANJANA_WA_API_KEY;
  if (!key) {
    console.warn("[wa] SANJANA_WA_API_KEY not configured");
    return;
  }
  try {
    const res = await fetch(`${WA_BASE}/api/send-text`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key },
      body: JSON.stringify({ to, message }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[wa] send failed", res.status, body.slice(0, 200));
    }
  } catch (e) {
    console.error("[wa] send error", e);
  }
}

export async function sendWhatsAppRaw(opts: { phone?: string | null; message: string }) {
  const to = normalizeNumber(opts.phone);
  if (!to) return;
  await sendText(to, opts.message);
}

export async function sendOtpWhatsApp(opts: {
  phone?: string | null;
  name?: string | null;
  code: string;
  purpose: "login" | "reset";
}) {
  const to = normalizeNumber(opts.phone);
  if (!to) return;
  const purposeLabel = opts.purpose === "login" ? "Login" : "Reset";
  const greeting = opts.name ? `Dear ${opts.name}` : "Dear User";
  const msg =
`${greeting}

Your ${purposeLabel} OTP is: ${opts.code}

This OTP is valid for 10 minutes.

Do not share it with anyone.

Team ${BRAND_NAME}`;
  await sendText(to, msg);
}



export async function sendPasswordChangedWhatsApp(opts: { phone?: string | null }) {
  const to = normalizeNumber(opts.phone);
  if (!to) return;
  const msg =
`*${BRAND_NAME} — Password Changed*

Your account password was changed successfully on ${fmtDate(new Date())}.

If this wasn't you, contact support immediately.

— ${BRAND_NAME}
${COMPANY_LINE}`;
  await sendText(to, msg);
}

export async function sendTxWhatsApp(opts: {
  phone?: string | null;
  name?: string | null;
  kind: WaTxKind;
  amount: number;
  balance?: number;
  reference: string;
  note?: string;
  occurredAt?: Date;
}) {
  const to = normalizeNumber(opts.phone);
  if (!to) return;
  const greeting = opts.name ? `Dear ${opts.name}` : "Dear User";

  if (opts.kind === "credit") {
    const lines = [
      greeting,
      "",
      "Payment Successful",
      "",
      `Amount: ₹${fmtAmount(opts.amount)}`,
    ];
    if (opts.balance != null) {
      lines.push("");
      lines.push(`Balance: ₹${fmtAmount(opts.balance)}`);
    }
    lines.push("");
    lines.push(`Order ID: ${opts.reference}`);
    lines.push("");
    lines.push("Your wallet has been credited successfully.");
    lines.push("");
    lines.push("Thank you for using");
    lines.push("");
    lines.push(BRAND_NAME);
    await sendText(to, lines.join("\n"));
    return;
  }


  const title =
    opts.kind === "refund" ? "Refund Processed" : "Wallet Debited";
  const sign = opts.kind === "debit" ? "-" : "+";
  const when = fmtDate(opts.occurredAt ?? new Date());
  const lines = [
    `*${BRAND_NAME} — ${title}*`,
    "",
    `Amount: *${sign}₹${fmtAmount(opts.amount)}*`,
  ];
  if (opts.balance != null) lines.push(`Balance: ₹${fmtAmount(opts.balance)}`);
  if (opts.note) lines.push(`Note: ${opts.note}`);
  lines.push(`Ref: ${opts.reference}`);
  lines.push(`Time: ${when}`);
  lines.push("");
  lines.push(`— ${BRAND_NAME}`);
  lines.push(COMPANY_LINE);
  await sendText(to, lines.join("\n"));
}


// Look up the user's phone and name from profiles then send.
async function getProfileForUserId(userId: string): Promise<{ phone: string | null; full_name: string | null }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("phone, full_name")
      .eq("user_id", userId)
      .maybeSingle();
    return { phone: data?.phone ?? null, full_name: data?.full_name ?? null };
  } catch (e) {
    console.error("[wa] profile lookup failed", e);
    return { phone: null, full_name: null };
  }
}

async function getProfileForEmail(email: string): Promise<{ phone: string | null; full_name: string | null }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const u = list?.users.find((x) => (x.email ?? "").toLowerCase() === email.toLowerCase());
    if (!u) return { phone: null, full_name: null };
    return await getProfileForUserId(u.id);
  } catch (e) {
    console.error("[wa] email->profile lookup failed", e);
    return { phone: null, full_name: null };
  }
}


export async function sendOtpWhatsAppForEmail(opts: {
  email: string;
  code: string;
  purpose: "login" | "reset";
}) {
  const { phone, full_name } = await getProfileForEmail(opts.email);
  if (!phone) return;
  await sendOtpWhatsApp({ phone, name: full_name, code: opts.code, purpose: opts.purpose });
}

export async function sendPasswordChangedWhatsAppForEmail(email: string) {
  const { phone, full_name } = await getProfileForEmail(email);
  if (!phone) return;
  await sendPasswordChangedWhatsApp({ phone });
}


export async function sendTxWhatsAppForUserId(opts: {
  userId: string;
  kind: WaTxKind;
  amount: number;
  balance?: number;
  reference: string;
  note?: string;
  occurredAt?: Date;
}) {
  const { phone, full_name } = await getProfileForUserId(opts.userId);
  if (!phone) return;
  await sendTxWhatsApp({
    phone,
    name: full_name,
    kind: opts.kind,
    amount: opts.amount,
    balance: opts.balance,
    reference: opts.reference,
    note: opts.note,
    occurredAt: opts.occurredAt,
  });
}

