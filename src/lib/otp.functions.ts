import { createServerFn } from "@tanstack/react-start";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const APP_NAME = "Panme Shop";
const COMPANY_LINE = "Panme Shop is a service operated by CashMax Solutions.";

async function sha256(s: string) {
  const data = new TextEncoder().encode(s);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function genCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] % 1_000_000).toString().padStart(6, "0");
}

async function verifyTurnstile(token?: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true }; // not configured = skip
  if (!token) throw new Error("Security check failed. Please try again.");
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  });
  const data = await res.json();
  if (!data.success) throw new Error("Security check failed. Please try again.");
  return { ok: true };
}


export const sendOtp = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; purpose: "login" | "reset" | "register"; turnstileToken?: string; resend?: boolean }) => {
    if (!d || typeof d.email !== "string" || !EMAIL_RE.test(d.email)) throw new Error("Invalid email");
    if (d.purpose !== "login" && d.purpose !== "reset" && d.purpose !== "register") throw new Error("Invalid purpose");
    return { email: d.email.toLowerCase().trim(), purpose: d.purpose, turnstileToken: d.turnstileToken, resend: !!d.resend };
  })

  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // On resend, skip Turnstile if a recent (≤5 min) OTP exists for this email+purpose
    // — proves the user already passed the captcha for this session.
    let skipCaptcha = false;
    if (data.resend) {
      const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { data: recent } = await supabaseAdmin
        .from("otp_codes")
        .select("id")
        .eq("email", data.email)
        .eq("purpose", data.purpose)
        .gte("created_at", since)
        .limit(1)
        .maybeSingle();
      if (recent) skipCaptcha = true;
    }
    if (!skipCaptcha) await verifyTurnstile(data.turnstileToken);

    // Look up whether the email exists, but DO NOT reveal existence to the
    // caller — that would allow account enumeration. For `register` we still
    // need to short-circuit if the email is already registered, but we return
    // `{ ok: true }` in both cases so responses are indistinguishable. Actual
    // sign-up will fail naturally at Supabase's own duplicate-email check.
    // For `reset`, if no account exists we silently skip issuing a code but
    // still return `{ ok: true }` so an attacker can't tell the difference.
    let exists = false;
    if (data.purpose === "reset" || data.purpose === "register") {
      for (let page = 1; page <= 50; page++) {
        const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error("Unable to process request");
        if (list.users.some((u) => (u.email ?? "").toLowerCase() === data.email)) { exists = true; break; }
        if (list.users.length < 1000) break;
      }
      // register: email already taken → return generic ok, skip sending code
      if (data.purpose === "register" && exists) return { ok: true };
      // reset: email not registered → return generic ok, skip sending code
      if (data.purpose === "reset" && !exists) return { ok: true };
    }


    const code = genCode();
    const code_hash = await sha256(code);
    const expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await supabaseAdmin
      .from("otp_codes")
      .update({ consumed: true })
      .eq("email", data.email)
      .eq("purpose", data.purpose)
      .eq("consumed", false);

    const { error: insErr } = await supabaseAdmin
      .from("otp_codes")
      .insert({ email: data.email, code_hash, purpose: data.purpose, expires_at });
    if (insErr) throw new Error("Failed to issue code");

    const otpEmailHtml = (c: string, purpose: "login" | "reset" | "register") => {
      const title =
        purpose === "login" ? "Your login verification code" :
        purpose === "register" ? "Your registration verification code" :
        "Your password reset code";
      const sub =
        purpose === "login" ? "Use this code to complete your sign-in." :
        purpose === "register" ? "Use this code to complete your registration." :
        "Use this code to reset your password.";
      return `<!doctype html><html><body style="margin:0;padding:0;background:#f3f6f5;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
  <div style="max-width:520px;margin:32px auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3ebe8;">
    <div style="background:linear-gradient(135deg,#0d4a3c,#0f5d4a 60%,#126a54);padding:22px 28px;color:#fff;">
      <div style="font-size:13px;letter-spacing:.14em;opacity:.85;">${APP_NAME.toUpperCase()}</div>
      <div style="font-size:20px;font-weight:800;margin-top:4px;">${title}</div>
    </div>
    <div style="padding:28px;">
      <p style="color:#334155;font-size:15px;margin:0 0 14px;">${sub}</p>
      <div style="text-align:center;margin:22px 0 18px;">
        <div style="display:inline-block;letter-spacing:14px;font-size:34px;font-weight:800;color:#0f5d4a;background:#e8f4ef;border:1px solid #c7e3d6;border-radius:12px;padding:16px 22px;">${c}</div>
      </div>
      <p style="color:#475569;font-size:13px;margin:0;">This code is valid for <b>10 minutes</b>. If you didn't request it, you can ignore this email.</p>
    </div>
    <div style="padding:14px 28px;background:#f8faf9;color:#64748b;font-size:12px;border-top:1px solid #eef2f0;line-height:1.55;">© ${new Date().getFullYear()} ${APP_NAME} · panme.shop<div style="margin-top:4px;color:#94a3b8;font-size:11px;">${COMPANY_LINE}</div></div>
  </div></body></html>`;
    };

    const subject =
      data.purpose === "login" ? `Verify your sign-in to ${APP_NAME}` :
      data.purpose === "register" ? `Verify your ${APP_NAME} registration` :
      `Reset your ${APP_NAME} password`;


    try {
      const { sendAppEmail } = await import("@/lib/email-sender.server");
      await sendAppEmail({
        to: data.email,
        subject,
        html: otpEmailHtml(code, data.purpose),
        text: `Your ${APP_NAME} verification code is ${code}. This code is valid for 10 minutes.`,
        label: `otp-${data.purpose}`,
      });
    } catch (e: any) {
      console.error("[otp-email] send failed", { message: e?.message });
      throw new Error("Could not send verification email. Please try again.");
    }


    return { ok: true };
  });

export const verifyOtp = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; code: string; purpose: "login" | "reset" | "register" }) => {
    if (!d || !EMAIL_RE.test(d.email)) throw new Error("Invalid email");
    if (!/^\d{6}$/.test(d.code)) throw new Error("Enter the 6-digit code");
    if (d.purpose !== "login" && d.purpose !== "reset" && d.purpose !== "register") throw new Error("Invalid purpose");
    return { email: d.email.toLowerCase().trim(), code: d.code, purpose: d.purpose };
  })

  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code_hash = await sha256(data.code);
    const { data: row, error } = await supabaseAdmin
      .from("otp_codes")
      .select("id, expires_at, consumed")
      .eq("email", data.email)
      .eq("purpose", data.purpose)
      .eq("code_hash", code_hash)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !row) throw new Error("Invalid code");
    if (row.consumed) throw new Error("This code has already been used");
    if (new Date(row.expires_at).getTime() < Date.now()) throw new Error("This code has expired");
    return { ok: true };
  });

export const verifyCaptcha = createServerFn({ method: "POST" })
  .inputValidator((d: { turnstileToken?: string }) => ({ turnstileToken: d?.turnstileToken }))
  .handler(async ({ data }) => {
    await verifyTurnstile(data.turnstileToken);
    return { ok: true };
  });

export const resetPassword = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; code: string; newPassword: string }) => {
    if (!d || !EMAIL_RE.test(d.email)) throw new Error("Invalid email");
    if (!/^\d{6}$/.test(d.code)) throw new Error("Enter the 6-digit code");
    if (typeof d.newPassword !== "string" || d.newPassword.length < 6)
      throw new Error("Password must be at least 6 characters");
    return { email: d.email.toLowerCase().trim(), code: d.code, newPassword: d.newPassword };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code_hash = await sha256(data.code);
    const { data: row, error } = await supabaseAdmin
      .from("otp_codes")
      .select("id, expires_at, consumed")
      .eq("email", data.email)
      .eq("purpose", "reset")
      .eq("code_hash", code_hash)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !row) throw new Error("Invalid code");
    if (row.consumed) throw new Error("This code has already been used");
    if (new Date(row.expires_at).getTime() < Date.now()) throw new Error("This code has expired");

    let user: { id: string; email?: string | null } | undefined;
    for (let page = 1; page <= 50; page++) {
      const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (listErr) throw new Error("Unable to update password");
      user = list.users.find((u) => (u.email ?? "").toLowerCase() === data.email);
      if (user) break;
      if (list.users.length < 1000) break;
    }
    if (!user) throw new Error("Account not found");

    const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(user.id, { password: data.newPassword });
    if (updErr) throw new Error(updErr.message);

    await supabaseAdmin.from("otp_codes").update({ consumed: true }).eq("id", row.id);

    // Await WhatsApp notification (helper swallows its own errors).
    try {
      const m = await import("@/lib/whatsapp.server");
      await m.sendPasswordChangedWhatsAppForEmail(data.email);
    } catch (e) {
      console.error("[pwd-changed-wa] send failed", e);
    }

    // Telegram alert (best effort)
    try {
      const { notifyEmail, tplPasswordChanged } = await import("@/lib/telegram.server");
      await notifyEmail(data.email, tplPasswordChanged());
    } catch (e) {
      console.error("[pwd-changed-tg] send failed", e);
    }

    return { ok: true };
  });
