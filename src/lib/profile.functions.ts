import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createClient } from "@supabase/supabase-js";

// Change the signed-in user's password. Verifies current password first by
// attempting a fresh sign-in with the existing credentials.
export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { currentPassword: string; newPassword: string }) => {
    if (!d || typeof d.currentPassword !== "string" || d.currentPassword.length < 1)
      throw new Error("Enter your current password");
    if (typeof d.newPassword !== "string" || d.newPassword.length < 8)
      throw new Error("New password must be at least 8 characters");
    if (d.currentPassword === d.newPassword)
      throw new Error("New password must be different from current password");
    return { currentPassword: d.currentPassword, newPassword: d.newPassword };
  })
  .handler(async ({ data, context }) => {
    const { userId, claims } = context as any;
    const email = (claims?.email as string | undefined)?.toLowerCase();
    if (!email) throw new Error("Account has no email on file");

    // Verify current password via a fresh sign-in (uses publishable key, no session persistence)
    const verifier = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );
    const { error: verifyErr } = await verifier.auth.signInWithPassword({
      email,
      password: data.currentPassword,
    });
    if (verifyErr) throw new Error("Current password is incorrect");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: data.newPassword,
    });
    if (updErr) throw new Error(updErr.message || "Could not update password");

    // Notify Telegram (best effort)
    try {
      const { notifyUser, tplPasswordChanged } = await import("@/lib/telegram.server");
      await notifyUser(userId, tplPasswordChanged());
    } catch {}

    return { ok: true };
  });

// Get the user's Telegram link status. Creates a pending link token on first call.
export const getTelegramStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { TELEGRAM_BOT_USERNAME } = await import("@/lib/telegram.server");

    const { data: existing } = await supabaseAdmin
      .from("telegram_links")
      .select("status, chat_id, username, first_name, link_token, linked_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (existing && existing.status === "linked") {
      return {
        status: "linked" as const,
        chatId: existing.chat_id,
        username: existing.username,
        firstName: existing.first_name,
        linkedAt: existing.linked_at,
        botUsername: TELEGRAM_BOT_USERNAME,
      };
    }

    let token = existing?.link_token;
    if (!token) {
      token = (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "")
        : Math.random().toString(36).slice(2) + Date.now().toString(36)
      ).slice(0, 24);
      await supabaseAdmin
        .from("telegram_links")
        .upsert({ user_id: userId, link_token: token, status: "pending" }, { onConflict: "user_id" });
    }

    return {
      status: "pending" as const,
      chatId: null,
      username: null,
      firstName: null,
      linkedAt: null,
      botUsername: TELEGRAM_BOT_USERNAME,
      linkUrl: `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${token}`,
    };
  });
