import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Charge per PAN Finder search (INR).
export const PAN_FINDER_CHARGE = 100;

const PROVIDER_URL = "https://panmanagerai.in/service-api/v1/instant-aadhaar-to-pan/find-pan";

type SearchInput = {
  aadhaar: string;
  clientTxnId: string;
};

/**
 * Secure PAN search flow:
 * 1. Atomic balance check + debit + audit log via pan_search_debit RPC (idempotent on clientTxnId).
 * 2. Call PanManager Instant Aadhaar → PAN provider.
 * 3. On provider success → pan_search_complete (status='success', PAN + tracking stored).
 *    On provider rejection / non-success → pan_search_refund (atomic refund, idempotent).
 *    On network / unexpected errors → pan_search_refund as well.
 */
export const panSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: SearchInput) => {
    if (!d || typeof d.aadhaar !== "string" || !/^\d{12}$/.test(d.aadhaar))
      throw new Error("Enter a valid 12-digit Aadhaar number");
    if (typeof d.clientTxnId !== "string" || d.clientTxnId.length < 8 || d.clientTxnId.length > 64)
      throw new Error("Invalid request token");
    return { aadhaar: d.aadhaar, clientTxnId: d.clientTxnId };
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context as any;
    // Charge is read live from app_settings inside the RPC (pass null → uses get_pan_charge()).
    const txnRef = "PMI-PF-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();






    // 1. Atomic debit (idempotent on clientTxnId)
    const { data: debit, error: debitErr } = await supabase.rpc("pan_search_debit", {
      p_aadhaar: data.aadhaar,
      p_amount: null,
      p_client_txn_id: data.clientTxnId,
      p_txn_ref: txnRef,
    });

    if (debitErr || !debit) {
      const msg = (debitErr?.message || "") + " " + (debitErr?.details || "") + " " + (debitErr?.hint || "");
      console.error("pan_search_debit error", { debitErr });
      if (msg.includes("insufficient_balance"))
        throw new Error("Insufficient wallet balance. Please recharge your wallet and try again.");
      if (msg.includes("invalid_aadhaar")) throw new Error("Enter a valid 12-digit Aadhaar number");
      if (msg.includes("invalid_amount")) throw new Error("Invalid charge configuration. Contact support.");
      if (msg.includes("invalid_client_txn_id")) throw new Error("Invalid request token. Please retry.");
      if (msg.includes("unauthenticated")) throw new Error("Please sign in again");
      // Surface the actual DB message so users / logs can see the real cause
      throw new Error((debitErr?.message || "Wallet debit failed").slice(0, 200));
    }

    const row = Array.isArray(debit) ? debit[0] : debit;
    const searchId: string = row.search_id;
    const reused: boolean = !!row.reused;
    const effectiveTxnRef: string = row.txn_ref ?? txnRef;

    // Full Aadhaar is never persisted — only the masked last 4 digits (set by the debit RPC).


    // Idempotent retry — don't call the provider again
    if (reused) {
      return {
        ok: true,
        searchId,
        txnRef: effectiveTxnRef,
        balance: Number(row.balance ?? 0),
        reused: true,
        status: "pending" as const,
      };
    }




    // 2. Active API route (admin switchable). 'A' = PanManager (default).
    let activeRoute = "A";
    try {
      const { data: routeRow } = await supabase.rpc("get_api_route");
      const r = Array.isArray(routeRow) ? routeRow[0] : routeRow;
      activeRoute = String(r?.route ?? "A").toUpperCase();
    } catch {
      activeRoute = "A";
    }

    // Auto Route (B + C) — random pick with silent failover to the other one.
    let autoRoute = false;
    try {
      const { data: autoVal } = await supabase.rpc("get_api_route_auto");
      autoRoute = autoVal === true;
    } catch {
      autoRoute = false;
    }

    const { recordApiRoute, callApizone, callFinpayultra, normalizeReason } = await import("@/lib/pan-providers.server");

    if (autoRoute) {
      const order: Array<"B" | "C"> = Math.random() < 0.5 ? ["B", "C"] : ["C", "B"];
      const run = (r: "B" | "C") =>
        r === "B" ? callApizone(data.aadhaar, effectiveTxnRef) : callFinpayultra(data.aadhaar, effectiveTxnRef);

      let last: Awaited<ReturnType<typeof callApizone>> | null = null;
      let lastRoute: "B" | "C" = order[0];
      let anyConfigured = false;

      for (const r of order) {
        const res = await run(r);
        if (!res.configured) continue;
        anyConfigured = true;
        last = res;
        lastRoute = r;
        if (res.ok) break;
      }

      if (!anyConfigured || !last) {
        await recordApiRoute(searchId, "AUTO");
        await supabase.rpc("pan_search_refund", {
          p_search_id: searchId,
          p_reason: "Auto route providers not configured",
        });
        throw new Error(
          "PAN provider not configured. Amount refunded. Please contact our Panme Shop Tech Team.",
        );
      }

      await recordApiRoute(searchId, lastRoute);

      if (last.ok) {
        const { error: completeErr } = await supabase.rpc("pan_search_complete", {
          p_search_id: searchId,
          p_pan: last.pan,
          p_tracking: last.tracking,
          p_response: last.json,
        });
        if (completeErr) {
          throw new Error("Search completed but failed to record. Contact support: " + effectiveTxnRef);
        }

        const successBalance = Number(row.balance ?? 0);
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "debit",
            amount: Number(srow?.amount ?? 0),
            balance: successBalance,
            reference: effectiveTxnRef,
            note: "PAN Finder search",
          });
        } catch {}

        return {
          ok: true,
          searchId,
          txnRef: effectiveTxnRef,
          balance: successBalance,
          reused: false,
          status: "success" as const,
          pan: last.pan,
          tracking: last.tracking,
          source: "api" as const,
        };
      }

      const autoReason = last.reason || "PAN not found";
      const { data: autoRefundData } = await supabase.rpc("pan_search_refund", {
        p_search_id: searchId,
        p_reason: autoReason.slice(0, 200),
      });
      const autoRefundRow = Array.isArray(autoRefundData) ? autoRefundData[0] : autoRefundData;
      const autoFinalBalance = Number(autoRefundRow?.balance ?? row.balance ?? 0);
      if (!autoRefundRow?.already_refunded) {
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "refund",
            amount: Number(srow?.amount ?? 0),
            balance: autoFinalBalance,
            reference: effectiveTxnRef + ":REFUND",
            note: "PAN Finder refund · " + autoReason.slice(0, 80),
          });
        } catch {}
      }
      return {
        ok: false,
        searchId,
        txnRef: effectiveTxnRef,
        balance: autoFinalBalance,
        reused: false,
        status: "rejected" as const,
        message: autoReason.slice(0, 200),
      };
    }

    // Record which provider route handled this search (admin History page only).
    await recordApiRoute(searchId, activeRoute);


    if (activeRoute === "B") {
      const azKey = process.env.APIZONE_API_KEY;
      if (!azKey) {
        await supabase.rpc("pan_search_refund", {
          p_search_id: searchId,
          p_reason: "APIZONE provider not configured",
        });
        throw new Error(
          "PAN provider not configured. Amount refunded. Please contact our Panme Shop Tech Team.",
        );
      }

      let azJson: any = null;
      let azOk = false;
      let azStatusCode = 0;
      try {
        const url =
          "https://www.apicentre.in/api/aadhaar_to_pan?api_key=" +
          encodeURIComponent(azKey) +
          "&aadhaar_no=" +
          encodeURIComponent(data.aadhaar);
        const resp = await fetch(url, { method: "GET", headers: { Accept: "application/json" } });
        azStatusCode = resp.status;
        const text = await resp.text();
        try {
          azJson = text ? JSON.parse(text) : null;
        } catch {
          azJson = { raw: text };
        }
        const st = String(azJson?.status ?? "");
        azOk = resp.ok && st === "200" && !!(azJson?.pan_no ?? azJson?.pan);
      } catch (e: any) {
        azJson = { error: e?.message ?? "Network error" };
        azOk = false;
      }

      if (azOk) {
        const pan: string = String(azJson?.pan_no ?? azJson?.pan ?? "");
        const tracking: string = String(azJson?.application_no ?? effectiveTxnRef);

        const { error: completeErr } = await supabase.rpc("pan_search_complete", {
          p_search_id: searchId,
          p_pan: pan,
          p_tracking: tracking,
          p_response: azJson,
        });
        if (completeErr) {
          throw new Error("Search completed but failed to record. Contact support: " + effectiveTxnRef);
        }

        const successBalance = Number(row.balance ?? 0);
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "debit",
            amount: Number(srow?.amount ?? 0),
            balance: successBalance,
            reference: effectiveTxnRef,
            note: "PAN Finder search",
          });
        } catch {}

        return {
          ok: true,
          searchId,
          txnRef: effectiveTxnRef,
          balance: successBalance,
          reused: false,
          status: "success" as const,
          pan,
          tracking,
          source: "api" as const,
        };
      }

      const azRawReason =
        azJson?.message ??
        azJson?.error ??
        `Provider returned non-success (HTTP ${azStatusCode})`;
      const azReason = normalizeReason(azRawReason);
      const { data: azRefundData } = await supabase.rpc("pan_search_refund", {
        p_search_id: searchId,
        p_reason: azReason.slice(0, 200),
      });
      const azRefundRow = Array.isArray(azRefundData) ? azRefundData[0] : azRefundData;
      const azFinalBalance = Number(azRefundRow?.balance ?? row.balance ?? 0);
      if (!azRefundRow?.already_refunded) {
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "refund",
            amount: Number(srow?.amount ?? 0),
            balance: azFinalBalance,
            reference: effectiveTxnRef + ":REFUND",
            note: "PAN Finder refund · " + azReason.slice(0, 80),
          });
        } catch {}
      }
      return {
        ok: false,
        searchId,
        txnRef: effectiveTxnRef,
        balance: azFinalBalance,
        reused: false,
        status: "rejected" as const,
        message: azReason.slice(0, 200),
      };
    }

    // Route C = FinPayUltra Aadhaar → PAN
    if (activeRoute === "C") {
      const fpKey = process.env.FINPAYULTRA_API_KEY;
      if (!fpKey) {
        await supabase.rpc("pan_search_refund", {
          p_search_id: searchId,
          p_reason: "FinPayUltra provider not configured",
        });
        throw new Error(
          "PAN provider not configured. Amount refunded. Please contact our Panme Shop Tech Team.",
        );
      }

      let fpJson: any = null;
      let fpOk = false;
      let fpStatusCode = 0;
      try {
        const url =
          "https://api.finpayultra.com/api/aadhartopanfind.php?api_key=" +
          encodeURIComponent(fpKey) +
          "&orderid=" +
          encodeURIComponent(effectiveTxnRef) +
          "&Aadhaarid=" +
          encodeURIComponent(data.aadhaar);
        const resp = await fetch(url, { method: "GET", headers: { Accept: "application/json" } });
        fpStatusCode = resp.status;
        const text = await resp.text();
        try {
          fpJson = text ? JSON.parse(text) : null;
        } catch {
          fpJson = { raw: text };
        }
        const sc = String(fpJson?.status_code ?? "");
        const st = String(fpJson?.status ?? "").toUpperCase();
        const panVal = fpJson?.data?.PanNumber ?? fpJson?.data?.pan_number ?? fpJson?.PanNumber;
        fpOk = resp.ok && sc === "200" && st === "SUCCESS" && !!panVal;
      } catch (e: any) {
        fpJson = { error: e?.message ?? "Network error" };
        fpOk = false;
      }

      if (fpOk) {
        const pan: string = String(
          fpJson?.data?.PanNumber ?? fpJson?.data?.pan_number ?? fpJson?.PanNumber ?? "",
        );
        const tracking: string = String(fpJson?.orderid ?? fpJson?.data?.orderid ?? effectiveTxnRef);

        const { error: completeErr } = await supabase.rpc("pan_search_complete", {
          p_search_id: searchId,
          p_pan: pan,
          p_tracking: tracking,
          p_response: fpJson,
        });
        if (completeErr) {
          throw new Error("Search completed but failed to record. Contact support: " + effectiveTxnRef);
        }

        const successBalance = Number(row.balance ?? 0);
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "debit",
            amount: Number(srow?.amount ?? 0),
            balance: successBalance,
            reference: effectiveTxnRef,
            note: "PAN Finder search",
          });
        } catch {}

        return {
          ok: true,
          searchId,
          txnRef: effectiveTxnRef,
          balance: successBalance,
          reused: false,
          status: "success" as const,
          pan,
          tracking,
          source: "api" as const,
        };
      }

      const fpRawReason =
        fpJson?.data?.Message ??
        fpJson?.message ??
        fpJson?.error ??
        `Provider returned non-success (HTTP ${fpStatusCode})`;
      const fpReason = normalizeReason(fpRawReason);
      const { data: fpRefundData } = await supabase.rpc("pan_search_refund", {
        p_search_id: searchId,
        p_reason: fpReason.slice(0, 200),
      });
      const fpRefundRow = Array.isArray(fpRefundData) ? fpRefundData[0] : fpRefundData;
      const fpFinalBalance = Number(fpRefundRow?.balance ?? row.balance ?? 0);
      if (!fpRefundRow?.already_refunded) {
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "refund",
            amount: Number(srow?.amount ?? 0),
            balance: fpFinalBalance,
            reference: effectiveTxnRef + ":REFUND",
            note: "PAN Finder refund · " + fpReason.slice(0, 80),
          });
        } catch {}
      }
      return {
        ok: false,
        searchId,
        txnRef: effectiveTxnRef,
        balance: fpFinalBalance,
        reused: false,
        status: "rejected" as const,
        message: fpReason.slice(0, 200),
      };
    }

    // Route D = RC Verification Aadhaar → PAN (unmasked)
    if (activeRoute === "D") {
      const { callRcverification } = await import("@/lib/pan-providers.server");
      const rc = await callRcverification(data.aadhaar, effectiveTxnRef);

      if (!rc.configured) {
        await supabase.rpc("pan_search_refund", {
          p_search_id: searchId,
          p_reason: "Provider not configured",
        });
        throw new Error(
          "PAN provider not configured. Amount refunded. Please contact our Panme Shop Tech Team.",
        );
      }

      if (rc.ok) {
        const { error: completeErr } = await supabase.rpc("pan_search_complete", {
          p_search_id: searchId,
          p_pan: rc.pan,
          p_tracking: rc.tracking,
          p_response: rc.json,
        });
        if (completeErr) {
          throw new Error("Search completed but failed to record. Contact support: " + effectiveTxnRef);
        }

        const successBalance = Number(row.balance ?? 0);
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "debit",
            amount: Number(srow?.amount ?? 0),
            balance: successBalance,
            reference: effectiveTxnRef,
            note: "PAN Finder search",
          });
        } catch {}

        return {
          ok: true,
          searchId,
          txnRef: effectiveTxnRef,
          balance: successBalance,
          reused: false,
          status: "success" as const,
          pan: rc.pan,
          tracking: rc.tracking,
          source: "api" as const,
        };
      }

      const rcReason = normalizeReason(rc.reason);
      const { data: rcRefundData } = await supabase.rpc("pan_search_refund", {
        p_search_id: searchId,
        p_reason: rcReason.slice(0, 200),
      });
      const rcRefundRow = Array.isArray(rcRefundData) ? rcRefundData[0] : rcRefundData;
      const rcFinalBalance = Number(rcRefundRow?.balance ?? row.balance ?? 0);
      if (!rcRefundRow?.already_refunded) {
        try {
          const { data: srow } = await supabase
            .from("pan_searches")
            .select("amount")
            .eq("id", searchId)
            .maybeSingle();
          const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
          await sendTxNotifyForUserId({
            userId: (context as any).userId,
            kind: "refund",
            amount: Number(srow?.amount ?? 0),
            balance: rcFinalBalance,
            reference: effectiveTxnRef + ":REFUND",
            note: "PAN Finder refund · " + rcReason.slice(0, 80),
          });
        } catch {}
      }
      return {
        ok: false,
        searchId,
        txnRef: effectiveTxnRef,
        balance: rcFinalBalance,
        reused: false,
        status: "rejected" as const,
        message: rcReason.slice(0, 200),
      };
    }

    if (activeRoute !== "A") {
      await supabase.rpc("pan_search_refund", {
        p_search_id: searchId,
        p_reason: `API Route ${activeRoute} not configured`,
      });
      throw new Error(
        `API Route ${activeRoute} is not configured yet. Amount refunded. Please contact our Panme Shop Tech Team.`,
      );
    }


    // 3. Provider call
    const apiKey = process.env.PANMANAGER_API_KEY;
    const apiSecret = process.env.PANMANAGER_API_SECRET;


    if (!apiKey || !apiSecret) {
      // No provider configured — refund and surface a clean error
      await supabase.rpc("pan_search_refund", { p_search_id: searchId, p_reason: "Provider not configured" });
      throw new Error("PAN provider not configured. Please contact support.");
    }

    let providerJson: any = null;
    let providerOk = false;
    let providerStatusCode = 0;

    try {
      const resp = await fetch(PROVIDER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "x-api-secret": apiSecret,
        },
        body: JSON.stringify({ aadhaar_number: data.aadhaar }),
      });
      providerStatusCode = resp.status;
      const text = await resp.text();
      try {
        providerJson = text ? JSON.parse(text) : null;
      } catch {
        providerJson = { raw: text };
      }
      // Per docs: wallet debit on `status: true`. We've already debited, so on `status !== true` we refund.
      providerOk = resp.ok && providerJson && providerJson.status === true;
    } catch (e: any) {
      providerJson = { error: e?.message ?? "Network error" };
      providerOk = false;
    }

    if (providerOk) {
      // Extract PAN + tracking from typical response shapes
      const d2 = providerJson?.data ?? providerJson?.result ?? providerJson ?? {};
      const pan: string =
        d2.pan_number ?? d2.pan ?? d2.PAN ?? providerJson?.pan_number ?? providerJson?.pan ?? "";
      const tracking: string =
        d2.tracking_id ?? providerJson?.tracking_id ?? d2.tracking ?? effectiveTxnRef;

      const { error: completeErr } = await supabase.rpc("pan_search_complete", {
        p_search_id: searchId,
        p_pan: pan || "",
        p_tracking: tracking,
        p_response: providerJson,
      });
      if (completeErr) {
        // Shouldn't happen — log shape mismatch, but data is already committed by provider
        throw new Error("Search completed but failed to record. Contact support: " + effectiveTxnRef);
      }

      const successBalance = Number(row.balance ?? 0);
      // Fire-and-forget real-time receipt for the debit
      try {
        const { data: srow } = await supabase
          .from("pan_searches")
          .select("amount")
          .eq("id", searchId)
          .maybeSingle();
        const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
        await sendTxNotifyForUserId({
          userId: (context as any).userId,
          kind: "debit",
          amount: Number(srow?.amount ?? 0),
          balance: successBalance,
          reference: effectiveTxnRef,
          note: "PAN Finder search",
        });
      } catch {}

      return {
        ok: true,
        searchId,
        txnRef: effectiveTxnRef,
        balance: successBalance,
        reused: false,
        status: "success" as const,
        pan,
        tracking,
        source: "api" as const,
      };
    }

    // Non-success → atomic refund
    const rawReason =
      providerJson?.message ??
      providerJson?.error ??
      `Provider returned non-success (HTTP ${providerStatusCode})`;
    const reason = normalizeReason(rawReason);
    const { data: refundData } = await supabase.rpc("pan_search_refund", {
      p_search_id: searchId,
      p_reason: reason.slice(0, 200),
    });
    const refundRow = Array.isArray(refundData) ? refundData[0] : refundData;

    const finalBalance = Number(refundRow?.balance ?? row.balance ?? 0);
    // Fire-and-forget refund receipt (only if it wasn't a no-op duplicate)
    if (!refundRow?.already_refunded) {
      try {
        const { data: srow } = await supabase
          .from("pan_searches")
          .select("amount")
          .eq("id", searchId)
          .maybeSingle();
        const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
        await sendTxNotifyForUserId({
          userId: (context as any).userId,
          kind: "refund",
          amount: Number(srow?.amount ?? 0),
          balance: finalBalance,
          reference: effectiveTxnRef + ":REFUND",
          note: "PAN Finder refund · " + reason.slice(0, 80),
        });
      } catch {}
    }
    return {
      ok: false,
      searchId,
      txnRef: effectiveTxnRef,
      balance: finalBalance,
      reused: false,
      status: "rejected" as const,
      message: reason.slice(0, 200),
    };
  });

/** Manual / admin-triggered refund. Idempotent — safe to retry. */
export const panRefund = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { searchId: string; reason: string }) => {
    if (!d?.searchId || typeof d.searchId !== "string") throw new Error("Invalid search");
    return { searchId: d.searchId, reason: (d.reason || "Refund").slice(0, 200) };
  })
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("pan_search_refund", {
      p_search_id: data.searchId,
      p_reason: data.reason,
    });
    if (error) throw new Error(error.message || "Refund failed");
    const row = Array.isArray(res) ? res[0] : res;
    if (!row?.already_refunded) {
      try {
        const { data: srow } = await context.supabase
          .from("pan_searches")
          .select("amount, txn_ref")
          .eq("id", data.searchId)
          .maybeSingle();
        const { sendTxNotifyForUserId } = await import("@/lib/tx-notify.server");
        await sendTxNotifyForUserId({
          userId: (context as any).userId,
          kind: "refund",
          amount: Number(srow?.amount ?? 0),
          balance: Number(row?.balance ?? 0),
          reference: (srow?.txn_ref ?? data.searchId) + ":REFUND",
          note: "Manual refund · " + data.reason.slice(0, 80),
        });
      } catch {}
    }
    return { ok: true, balance: Number(row?.balance ?? 0), alreadyRefunded: !!row?.already_refunded };
  });
