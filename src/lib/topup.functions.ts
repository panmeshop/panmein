import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { orderGateway } from "@/lib/wallet-gateway";

// NOTE: A previous `prepareTopup` server function returned the AutoUPI secret
// API key to the client (as `publicKey`) so a popup SDK could create orders
// from the browser. That leaked the merchant secret. It has been removed —
// all order creation goes through `createTopup` below, which keeps the key
// server-side and returns only a hosted payment URL.




// Create a wallet top-up order on AutoUPI and return the hosted payment URL.
// Kept as a fallback (redirect mode) — popup mode uses prepareTopup instead.
export const createTopup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { amount: number }) => {
    const amt = Number(input?.amount);
    if (!Number.isFinite(amt) || amt < 1 || amt > 100000) {
      throw new Error("invalid_amount");
    }
    return { amount: Math.round(amt) };
  })
  .handler(async ({ data, context }) => {
    const {
      AUTOUPI_BASE: GATEWAY_BASE,
      PM_BASE,
      pmHeaders,
      originFromRequest,
    } = await import("@/lib/topup-config.server");
    const { data: selectedGateway, error: gatewayError } = await context.supabase.rpc("get_wallet_gateway");
    if (gatewayError || (selectedGateway !== "autoupi" && selectedGateway !== "autoupi2" && selectedGateway !== "autoupi3")) throw new Error("gateway_setting_unavailable");
    const ACTIVE_GATEWAY: string = selectedGateway;
    const apiKey = process.env.AUTOUPI_API_KEY;
    if (ACTIVE_GATEWAY === "autoupi" && !apiKey) {
      throw new Error("payment_gateway_not_configured");
    }



    // Enforce admin-defined minimum top-up amount
    const { data: minRaw } = await (context as any).supabase.rpc("get_min_topup");
    const minAmt = Math.max(1, Math.round(Number(minRaw ?? 1)));
    if (data.amount < minAmt) {
      throw new Error(`min_topup_${minAmt}`);
    }

    const { userId, claims } = context as any;
    const email = (claims?.email as string | undefined) ?? "user@example.com";

    const randTen = Math.floor(1000000000 + Math.random() * 9000000000);
    const merchantOrderId = `PANME-${randTen}`;

    const origin = originFromRequest();
    const successUrl = `${origin}/dashboard/wallet?topup=success&mid=${merchantOrderId}`;
    const failureUrl = `${origin}/dashboard/wallet?topup=failed&mid=${merchantOrderId}`;
    const webhookUrl = `${origin}/api/public/webhooks/autoupi`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: insertErr } = await supabaseAdmin
      .from("wallet_topups")
      .insert({
        user_id: userId,
        merchant_order_id: merchantOrderId,
        amount: data.amount,
        status: "pending",
        gateway: selectedGateway,
      });
    if (insertErr) {
      console.error("[topup] insert failed", insertErr);
      throw new Error("topup_create_failed");
    }

    if (ACTIVE_GATEWAY === "autoupi2" || ACTIVE_GATEWAY === "autoupi3") {
      const hosted = ACTIVE_GATEWAY as "autoupi2" | "autoupi3";
      try {
        const { data: profile } = await context.supabase.from("profiles").select("full_name").eq("user_id", context.userId).maybeSingle();
        const { createAutoUpi2Order } = await import("@/lib/autoupi2.server");
        const result = await createAutoUpi2Order(data.amount, profile?.full_name || "Customer", `${origin}/api/public/webhooks/${hosted}`, hosted);
        const { error: saveError } = await supabaseAdmin.from("wallet_topups").update({
          gateway_order_id: result.orderId, payment_url: result.paymentUrl, payable_amount: result.payableAmount,
        }).eq("merchant_order_id", merchantOrderId).eq("gateway", hosted);
        if (saveError) throw new Error("topup_create_failed");
        return { merchantOrderId, ...result, gateway: hosted, expiresAt: undefined as string | undefined, qrBase64: null, upiUri: null };
      } catch {
        await supabaseAdmin.from("wallet_topups").update({ status: "failed", failed_at: new Date().toISOString() }).eq("merchant_order_id", merchantOrderId);
        throw new Error("payment_gateway_order_failed");
      }
    }

    // ---- PanManagerAi UPI Gateway ----
    if (ACTIVE_GATEWAY === "panmanager") {
      const { data: prof } = await (context as any).supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("user_id", userId)
        .maybeSingle();
      const customerName = String(prof?.full_name ?? email.split("@")[0] ?? "Customer").slice(0, 40);
      const customerMobile = String(prof?.phone ?? "").replace(/\D/g, "").slice(-10) || "9999999999";

      let pmResp: Response;
      try {
        pmResp = await fetch(`${PM_BASE}/service-api/v1/upi-gateway/qr/create`, {
          method: "POST",
          headers: pmHeaders(),
          body: JSON.stringify({
            client_txn_id: merchantOrderId,
            amount: String(data.amount),
            customer_name: customerName,
            customer_mobile: customerMobile,
            udf1: userId.slice(0, 25),
            redirect_url: successUrl,
          }),
        });
      } catch (e) {
        console.error("[topup] panmanager network error", e);
        await supabaseAdmin
          .from("wallet_topups")
          .update({
            status: "failed",
            failed_at: new Date().toISOString(),
            response_data: { error: "payment_gateway_unreachable" },
          })
          .eq("merchant_order_id", merchantOrderId);
        throw new Error("payment_gateway_unreachable");
      }

      const pmBody: any = await pmResp.json().catch(() => ({}));
      const paymentUrl = pmBody?.data?.payment_url as string | undefined;
      if (!pmResp.ok || pmBody?.status !== true || !paymentUrl) {
        console.error("[topup] panmanager error", pmResp.status, pmBody);
        await supabaseAdmin
          .from("wallet_topups")
          .update({
            status: "failed",
            failed_at: new Date().toISOString(),
            response_data: pmBody,
          })
          .eq("merchant_order_id", merchantOrderId);
        throw new Error(
          typeof pmBody?.msg === "string"
            ? pmBody.msg
            : `payment_gateway_error_${pmResp.status}`,
        );
      }

      await supabaseAdmin
        .from("wallet_topups")
        .update({
          gateway_order_id: String(pmBody?.data?.order_id ?? ""),
          payment_url: paymentUrl,
        })
        .eq("merchant_order_id", merchantOrderId);

      return {
        merchantOrderId,
        orderId: String(pmBody?.data?.order_id ?? ""),
        paymentUrl,
        payableAmount: data.amount,
        expiresAt: undefined as string | undefined,
      };
    }



    let resp: Response;
    try {
      resp = await fetch(`${GATEWAY_BASE}/api/public/v1/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: data.amount,
          merchant_order_id: merchantOrderId,
          success_url: successUrl,
          failure_url: failureUrl,
          webhook_url: webhookUrl,
          customer: { email },
        }),
      });
    } catch (e) {
      console.error("[topup] gateway network error", e);
      await supabaseAdmin
        .from("wallet_topups")
        .update({
          status: "failed",
          failed_at: new Date().toISOString(),
          response_data: { error: "payment_gateway_unreachable" },
        })
        .eq("merchant_order_id", merchantOrderId);
      throw new Error("payment_gateway_unreachable");
    }

    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.error("[topup] gateway error", resp.status, body);
      await supabaseAdmin
        .from("wallet_topups")
        .update({
          status: "failed",
          failed_at: new Date().toISOString(),
          response_data: body,
        })
        .eq("merchant_order_id", merchantOrderId);
      throw new Error(
        typeof body?.error === "string"
          ? body.error
          : `payment_gateway_error_${resp.status}`,
      );
    }

    await supabaseAdmin
      .from("wallet_topups")
      .update({
        gateway_order_id: String(body.order_id ?? ""),
        payable_amount: body.payable_amount ?? null,
        payment_url: body.payment_url ?? null,
      })
      .eq("merchant_order_id", merchantOrderId);

    return {
      merchantOrderId,
      orderId: String(body.order_id ?? ""),
      paymentUrl: body.payment_url as string,
      payableAmount: Number(body.payable_amount ?? data.amount),
      expiresAt: body.expires_at as string | undefined,
      upiUri: (body.upi_uri ?? null) as string | null,
      qrBase64: (body.qr_base64 ?? null) as string | null,
      gateway: "autoupi",
    };
  });

// Verify a top-up by re-checking the gateway (used by success page).
export const verifyTopup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { merchantOrderId: string }) => {
    if (!input?.merchantOrderId || typeof input.merchantOrderId !== "string") {
      throw new Error("invalid_input");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const { AUTOUPI_BASE: GATEWAY_BASE } = await import(
      "@/lib/topup-config.server"
    );
    const apiKey = process.env.AUTOUPI_API_KEY;


    const { supabase, userId } = context as any;
    const { data: row, error } = await supabase
      .from("wallet_topups")
      .select("*")
      .eq("merchant_order_id", data.merchantOrderId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!row) throw new Error("topup_not_found");
    const ACTIVE_GATEWAY = orderGateway(row);

    if (row.status === "paid") {
      return { status: "paid", amount: Number(row.amount) };
    }

    if (ACTIVE_GATEWAY === "autoupi2" || ACTIVE_GATEWAY === "autoupi3") {
      const { settleAutoUpi2Topup } = await import("@/lib/autoupi2.server");
      return settleAutoUpi2Topup(row.merchant_order_id, ACTIVE_GATEWAY);
    }
    if (ACTIVE_GATEWAY === "autoupi" && !apiKey) throw new Error("payment_gateway_not_configured");

    if (ACTIVE_GATEWAY === "panmanager") {
      const { settlePanmanagerTopup } = await import("@/lib/topup.server");
      try {
        return await settlePanmanagerTopup(row.merchant_order_id);
      } catch (e) {
        console.error("[topup][pm] verify error", e);
        return { status: String(row.status), amount: Number(row.amount) };
      }
    }



    if (row.gateway_order_id) {
      try {
        const resp = await fetch(
          `${GATEWAY_BASE}/api/public/v1/orders/${row.gateway_order_id}`,
          { headers: { Authorization: `Bearer ${apiKey}` } },
        );
        const body = await resp.json().catch(() => ({}));
        if (resp.ok) {
          const status = String(body?.status ?? row.status);
          const returnedMerchantOrderId = body?.merchant_order_id;
          if (
            returnedMerchantOrderId &&
            String(returnedMerchantOrderId) !== row.merchant_order_id
          ) {
            throw new Error("gateway_order_mismatch");
          }

          if (status === "paid") {
            const { supabaseAdmin } = await import(
              "@/integrations/supabase/client.server"
            );
            const paidAt = body?.paid_at
              ? new Date(body.paid_at).toISOString()
              : new Date().toISOString();
            const { data: creditRows, error: creditError } = await supabaseAdmin.rpc(
              "wallet_topup_credit",
              {
                p_merchant_order_id: row.merchant_order_id,
                p_gateway_order_id: String(body?.order_id ?? row.gateway_order_id),
                p_amount: Number(body?.amount ?? row.amount),
                p_paid_at: paidAt,
                p_response: body,
              },
            );
            if (creditError) {
              console.error("[topup] wallet credit failed", creditError);
              throw new Error("wallet_credit_failed");
            }
            const credited = Array.isArray(creditRows) ? creditRows[0] : null;
            const newBalance = credited?.balance != null ? Number(credited.balance) : undefined;

            // Top-up confirmation notifications (WhatsApp/Telegram) disabled per user request.

            return {
              status: "paid",
              amount: Number(row.amount),
              balance: newBalance,
              gateway: body,
            };
          }

          if (status === "failed" || status === "expired") {
            const { supabaseAdmin } = await import(
              "@/integrations/supabase/client.server"
            );
            const { error: markError } = await supabaseAdmin.rpc(
              "wallet_topup_mark_status",
              {
                p_merchant_order_id: row.merchant_order_id,
                p_status: status,
                p_response: body,
              },
            );
            if (markError) {
              console.error("[topup] mark status failed", markError);
            }
          }

          return {
            status,
            amount: Number(row.amount),
            gateway: body,
          };
        }
      } catch (e) {
        console.error("[topup] verify error", e);
      }
    }
    return { status: row.status as string, amount: Number(row.amount) };
  });
