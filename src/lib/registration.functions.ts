import { createServerFn } from "@tanstack/react-start";

// Public (unauthenticated) server functions for the one-time registration
// charge. The account is created ONLY after the gateway confirms payment,
// and each paid order can create at most one account (consumed_at guard).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function emailExists(email: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (let page = 1; page <= 50; page++) {
    const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("Unable to process request");
    if (list.users.some((u) => (u.email ?? "").toLowerCase() === email)) return true;
    if (list.users.length < 1000) break;
  }
  return false;
}

// Is the registration charge on, and how much?
export const getRegistrationFee = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("get_registration_fee");
  if (error) return { enabled: false, amount: 99 };
  const row: any = Array.isArray(data) ? data[0] : data;
  return {
    enabled: Boolean(row?.enabled),
    amount: Math.max(1, Math.round(Number(row?.amount ?? 99))),
  };
});

// Create the ₹fee payment order for a brand-new registration.
export const createRegistrationOrder = createServerFn({ method: "POST" })
  .inputValidator((input: { name: string; mobile: string; email: string }) => {
    const name = String(input?.name ?? "").trim().slice(0, 80);
    const mobile = String(input?.mobile ?? "").replace(/\D/g, "").slice(-10);
    const email = String(input?.email ?? "").trim().toLowerCase();
    if (!name) throw new Error("invalid_name");
    if (!/^\d{10}$/.test(mobile)) throw new Error("invalid_mobile");
    if (!EMAIL_RE.test(email)) throw new Error("invalid_email");
    return { name, mobile, email };
  })
  .handler(async ({ data }) => {
    const { AUTOUPI_BASE, originFromRequest } = await import("@/lib/topup-config.server");
    const apiKey = process.env.AUTOUPI_API_KEY;
    if (!apiKey) throw new Error("payment_gateway_not_configured");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: feeRows, error: feeErr } = await supabaseAdmin.rpc("get_registration_fee");
    if (feeErr) throw new Error("registration_fee_unavailable");
    const feeRow: any = Array.isArray(feeRows) ? feeRows[0] : feeRows;
    if (!feeRow?.enabled) throw new Error("registration_fee_disabled");
    const amount = Math.max(1, Math.round(Number(feeRow?.amount ?? 99)));

    if (await emailExists(data.email)) throw new Error("email_already_registered");

    // Basic abuse guard: max 5 pending orders per email per hour.
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("registration_payments")
      .select("id", { count: "exact", head: true })
      .eq("email", data.email)
      .gte("created_at", since);
    if ((count ?? 0) >= 5) throw new Error("too_many_attempts");

    const randTen = Math.floor(1000000000 + Math.random() * 9000000000);
    const merchantOrderId = `PANME-${randTen}`;

    const origin = originFromRequest();
    const successUrl = `${origin}/auth?reg=success&mid=${merchantOrderId}`;
    const failureUrl = `${origin}/auth?reg=failed&mid=${merchantOrderId}`;
    const webhookUrl = `${origin}/api/public/webhooks/autoupi`;

    const { error: insertErr } = await supabaseAdmin.from("registration_payments").insert({
      email: data.email,
      full_name: data.name,
      mobile: data.mobile,
      merchant_order_id: merchantOrderId,
      amount,
      status: "pending",
    });
    if (insertErr) {
      console.error("[registration] insert failed", insertErr);
      throw new Error("registration_order_failed");
    }

    let resp: Response;
    try {
      resp = await fetch(`${AUTOUPI_BASE}/api/public/v1/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount,
          merchant_order_id: merchantOrderId,
          success_url: successUrl,
          failure_url: failureUrl,
          webhook_url: webhookUrl,
          customer: { email: data.email },
        }),
      });
    } catch (e) {
      console.error("[registration] gateway network error", e);
      await supabaseAdmin
        .from("registration_payments")
        .update({ status: "failed", failed_at: new Date().toISOString(), response_data: { error: "payment_gateway_unreachable" } })
        .eq("merchant_order_id", merchantOrderId);
      throw new Error("payment_gateway_unreachable");
    }

    const body: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.error("[registration] gateway error", resp.status, body);
      await supabaseAdmin
        .from("registration_payments")
        .update({ status: "failed", failed_at: new Date().toISOString(), response_data: body })
        .eq("merchant_order_id", merchantOrderId);
      throw new Error(typeof body?.error === "string" ? body.error : `payment_gateway_error_${resp.status}`);
    }

    await supabaseAdmin
      .from("registration_payments")
      .update({
        gateway_order_id: String(body.order_id ?? ""),
        payment_url: body.payment_url ?? null,
      })
      .eq("merchant_order_id", merchantOrderId);

    return {
      merchantOrderId,
      amount,
      paymentUrl: (body.payment_url ?? null) as string | null,
      upiUri: (body.upi_uri ?? null) as string | null,
      qrBase64: (body.qr_base64 ?? null) as string | null,
      expiresAt: (body.expires_at ?? null) as string | null,
    };
  });

// Re-check the gateway for this registration order.
export const checkRegistrationPayment = createServerFn({ method: "POST" })
  .inputValidator((input: { merchantOrderId: string }) => {
    const mid = String(input?.merchantOrderId ?? "");
    if (!/^PANME-\d{10}$/.test(mid)) throw new Error("invalid_input");
    return { merchantOrderId: mid };
  })
  .handler(async ({ data }) => {
    const { AUTOUPI_BASE } = await import("@/lib/topup-config.server");
    const apiKey = process.env.AUTOUPI_API_KEY;
    if (!apiKey) throw new Error("payment_gateway_not_configured");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("registration_payments")
      .select("*")
      .eq("merchant_order_id", data.merchantOrderId)
      .maybeSingle();
    if (!row) throw new Error("order_not_found");

    if (row.status === "paid") return { status: "paid" as string };
    if (row.status === "failed" || row.status === "expired") return { status: row.status as string };
    if (!row.gateway_order_id) return { status: row.status as string };

    try {
      const resp = await fetch(`${AUTOUPI_BASE}/api/public/v1/orders/${row.gateway_order_id}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const body: any = await resp.json().catch(() => ({}));
      if (!resp.ok) return { status: row.status as string };

      const returnedMid = body?.merchant_order_id;
      if (returnedMid && String(returnedMid) !== row.merchant_order_id) {
        return { status: row.status as string };
      }

      const status = String(body?.status ?? row.status);
      if (status === "paid") {
        await supabaseAdmin
          .from("registration_payments")
          .update({ status: "paid", paid_at: new Date().toISOString(), response_data: body })
          .eq("merchant_order_id", row.merchant_order_id)
          .neq("status", "paid");
        return { status: "paid" };
      }
      if (status === "failed" || status === "expired") {
        await supabaseAdmin
          .from("registration_payments")
          .update({ status, failed_at: new Date().toISOString(), response_data: body })
          .eq("merchant_order_id", row.merchant_order_id)
          .eq("status", "pending");
        return { status };
      }
      return { status };
    } catch (e) {
      console.error("[registration] verify error", e);
      return { status: row.status as string };
    }
  });

// Create the account — only for a PAID, not-yet-used order.
export const completeRegistration = createServerFn({ method: "POST" })
  .inputValidator((input: { merchantOrderId: string; name: string; mobile: string; email: string; password: string }) => {
    const mid = String(input?.merchantOrderId ?? "");
    if (!/^PANME-\d{10}$/.test(mid)) throw new Error("invalid_input");
    const name = String(input?.name ?? "").trim().slice(0, 80);
    const mobile = String(input?.mobile ?? "").replace(/\D/g, "").slice(-10);
    const email = String(input?.email ?? "").trim().toLowerCase();
    const password = String(input?.password ?? "");
    if (!name) throw new Error("invalid_name");
    if (!/^\d{10}$/.test(mobile)) throw new Error("invalid_mobile");
    if (!EMAIL_RE.test(email)) throw new Error("invalid_email");
    if (password.length < 6 || password.length > 200) throw new Error("invalid_password");
    return { merchantOrderId: mid, name, mobile, email, password };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("registration_payments")
      .select("*")
      .eq("merchant_order_id", data.merchantOrderId)
      .maybeSingle();
    if (!row) throw new Error("order_not_found");
    if (row.email !== data.email) throw new Error("order_mismatch");
    if (row.status !== "paid") throw new Error("payment_not_completed");
    // A successful account creation response can occasionally be interrupted
    // in transit. Treat a retry for that same completed order as success.
    if (row.consumed_at && row.created_user_id) return { ok: true };
    if (row.consumed_at) throw new Error("registration_in_progress");

    // Claim the order first so the same payment can never create two accounts.
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from("registration_payments")
      .update({ consumed_at: new Date().toISOString() })
      .eq("merchant_order_id", data.merchantOrderId)
      .is("consumed_at", null)
      .select("id")
      .maybeSingle();
    if (claimErr) throw new Error("registration_failed");
    if (!claimed) throw new Error("order_already_used");

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.name, mobile: data.mobile },
    });

    if (createErr || !created?.user) {
      // Release the claim so the user can retry with the same paid order.
      await supabaseAdmin
        .from("registration_payments")
        .update({ consumed_at: null })
        .eq("merchant_order_id", data.merchantOrderId);
      console.error("[registration] createUser failed", createErr);
      throw new Error(createErr?.message || "registration_failed");
    }

    await supabaseAdmin
      .from("registration_payments")
      .update({ created_user_id: created.user.id })
      .eq("merchant_order_id", data.merchantOrderId);

    return { ok: true };
  });
