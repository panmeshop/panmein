import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { walletGateway } from "@/lib/wallet-gateway";

export const getWalletGateway = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("get_wallet_gateway");
    if (error) throw new Error("gateway_setting_unavailable");
    return { gateway: walletGateway(data) };
  });

export const setWalletGateway = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { gateway: string }) => ({ gateway: walletGateway(input?.gateway) }))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !allowed) throw new Error("forbidden");
    if (data.gateway === "autoupi2" && (!process.env.AUTOUPI2_API_KEY || !process.env.AUTOUPI2_WEBHOOK_SECRET)) throw new Error("payment_gateway_not_configured");
    if (data.gateway === "autoupi3" && (!process.env.AUTOUPI3_API_KEY || !process.env.AUTOUPI3_WEBHOOK_SECRET)) throw new Error("payment_gateway_not_configured");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("admin_set_wallet_gateway", { p_gateway: data.gateway });
    if (error) throw new Error("gateway_setting_save_failed");
    return data;
  });