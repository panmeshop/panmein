import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
        const got = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!expected || got !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        let update: any;
        try {
          update = await request.json();
        } catch {
          return Response.json({ ok: true, ignored: true });
        }

        const message = update?.message ?? update?.edited_message;
        const chat = message?.chat;
        const text: string = message?.text ?? "";

        if (!chat?.id) return Response.json({ ok: true, ignored: true });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { tgSendMessage } = await import("@/lib/telegram.server");

        // Handle /start <token>
        const m = text.match(/^\/start\s+([A-Za-z0-9_-]{6,64})/);
        if (m) {
          const token = m[1];
          const { data: pending } = await supabaseAdmin
            .from("telegram_links")
            .select("user_id, status")
            .eq("link_token", token)
            .maybeSingle();

          if (!pending) {
            await tgSendMessage(
              chat.id,
              "❌ <b>Invalid or expired link</b>\nPlease open Panme Shop → Profile → Connect Telegram again.",
            );
            return Response.json({ ok: true });
          }

          if (pending.status === "linked") {
            await tgSendMessage(chat.id, "✅ Your account is already connected.");
            return Response.json({ ok: true });
          }

          const { error: updErr } = await supabaseAdmin
            .from("telegram_links")
            .update({
              chat_id: chat.id,
              username: message?.from?.username ?? null,
              first_name: message?.from?.first_name ?? null,
              status: "linked",
              linked_at: new Date().toISOString(),
            })
            .eq("user_id", pending.user_id);

          if (updErr) {
            console.error("[tg-webhook] link update failed", updErr);
            await tgSendMessage(chat.id, "⚠️ Could not link account. Please try again.");
            return Response.json({ ok: true });
          }

          await tgSendMessage(
            chat.id,
            `🎉 <b>Connected to Panme Shop</b>\n\nYou'll now receive real-time notifications here:\n• 🔐 Login &amp; reset OTPs\n• 💰 Wallet top-ups\n• 💸 PAN search debits &amp; refunds\n\n<i>Open the app to continue.</i>`,
          );
          return Response.json({ ok: true });
        }

        // Plain /start with no token
        if (/^\/start\b/.test(text)) {
          await tgSendMessage(
            chat.id,
            "👋 <b>Welcome to Panme Shop Bot</b>\n\nTo connect, open the app → <b>Profile</b> → <b>Connect Telegram</b>.",
          );
        }

        return Response.json({ ok: true });
      },
    },
  },
});
