// Sends one email. Uses Resend when RESEND_API_KEY is set (works on any host,
// no Lovable needed); otherwise falls back to Lovable Email while still hosted on Lovable.
type Mail = { to: string; subject: string; html: string; text: string; label: string };

const APP_NAME = "Panme Shop";

export async function sendAppEmail(mail: Mail) {
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const from = process.env.EMAIL_FROM || `${APP_NAME} <noreply@notify.panme.shop>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) throw new Error(`Resend failed [${res.status}]: ${await res.text()}`);
    return;
  }
  await sendViaLovable(mail);
}

async function sendViaLovable(mail: Mail) {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("No email provider configured (set RESEND_API_KEY)");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const email = mail.to;
  let unsubscribeToken: string | undefined;
  const { data: existingTok } = await supabaseAdmin
    .from("email_unsubscribe_tokens").select("token, used_at").eq("email", email).maybeSingle();
  if (existingTok && !existingTok.used_at) {
    unsubscribeToken = existingTok.token;
  } else if (!existingTok) {
    const newTok = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    await supabaseAdmin.from("email_unsubscribe_tokens")
      .upsert({ token: newTok, email }, { onConflict: "email", ignoreDuplicates: true });
    const { data: stored } = await supabaseAdmin
      .from("email_unsubscribe_tokens").select("token").eq("email", email).maybeSingle();
    unsubscribeToken = stored?.token ?? newTok;
  } else {
    throw new Error("Recipient has unsubscribed");
  }
  const messageId = `${mail.label}-${email}-${Date.now()}`;
  const { sendLovableEmail } = await import("@lovable.dev/email-js");
  await sendLovableEmail(
    {
      message_id: messageId, to: email,
      from: `${APP_NAME} <noreply@notify.panme.shop>`, sender_domain: "notify.panme.shop",
      subject: mail.subject, html: mail.html, text: mail.text,
      purpose: "transactional", label: mail.label, idempotency_key: messageId,
      unsubscribe_token: unsubscribeToken,
    } as any,
    { apiKey, idempotencyKey: messageId },
  );
}
