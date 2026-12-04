// Server-only PAN provider helpers. Pure network calls + parsing — no wallet
// or RPC side effects, so they can be safely chained for auto failover.

export type ProviderResult = {
  ok: boolean;
  pan: string;
  tracking: string;
  json: any;
  reason: string;
  configured: boolean;
};

export const normalizeReason = (r: unknown) => {
  const msg = String(r ?? "").replace(
    /Sanjana Digital Service Tech Team/g,
    "Panme Shop Tech Team",
  );
  if (/temporarily unavailable|server down/i.test(msg)) return "Aadhaar not linked with PAN";
  if (/no record found/i.test(msg)) return "Aadhaar not linked with PAN";
  if (/no pan is linked with this aadhaar/i.test(msg)) return "Aadhaar not linked with PAN";
  if (/aadhaar-to-pan-unmasked verification successful/i.test(msg))
    return "PAN is not linked with this Aadhaar";
  if (/failed attempts/i.test(msg) && /minutes/i.test(msg)) return "Aadhar not Link with any PAN";
  if (/api request error|failed to connect|connection refused|connection timed out|could not resolve host/i.test(msg))
    return "We're Fetching some Technical Issue try after 30 Minutes";
  return msg;
};

const cleanReason = normalizeReason;

/** Route B — APIZONE Instant PAN Find */
export async function callApizone(aadhaar: string, fallbackTracking: string): Promise<ProviderResult> {
  const key = process.env.APIZONE_API_KEY;
  if (!key)
    return {
      ok: false,
      pan: "",
      tracking: "",
      json: null,
      reason: "APIZONE provider not configured",
      configured: false,
    };

  let json: any = null;
  let statusCode = 0;
  try {
    const url =
      "https://www.apicentre.in/api/aadhaar_to_pan?api_key=" +
      encodeURIComponent(key) +
      "&aadhaar_no=" +
      encodeURIComponent(aadhaar);
    const resp = await fetch(url, { method: "GET", headers: { Accept: "application/json" } });
    statusCode = resp.status;
    const text = await resp.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    const st = String(json?.status ?? "");
    const panVal = json?.pan_no ?? json?.pan;
    if (resp.ok && st === "200" && panVal) {
      return {
        ok: true,
        pan: String(panVal),
        tracking: String(json?.application_no ?? fallbackTracking),
        json,
        reason: "",
        configured: true,
      };
    }
  } catch (e: any) {
    json = { error: e?.message ?? "Network error" };
  }

  return {
    ok: false,
    pan: "",
    tracking: "",
    json,
    reason: cleanReason(
      json?.message ?? json?.error ?? `Provider returned non-success (HTTP ${statusCode})`,
    ).slice(0, 200),
    configured: true,
  };
}

/** Route C — FinPayUltra Aadhaar → PAN */
export async function callFinpayultra(
  aadhaar: string,
  orderId: string,
): Promise<ProviderResult> {
  const key = process.env.FINPAYULTRA_API_KEY;
  if (!key)
    return {
      ok: false,
      pan: "",
      tracking: "",
      json: null,
      reason: "FinPayUltra provider not configured",
      configured: false,
    };

  let json: any = null;
  let statusCode = 0;
  try {
    const url =
      "https://api.finpayultra.com/api/aadhartopanfind.php?api_key=" +
      encodeURIComponent(key) +
      "&orderid=" +
      encodeURIComponent(orderId) +
      "&Aadhaarid=" +
      encodeURIComponent(aadhaar);
    const resp = await fetch(url, { method: "GET", headers: { Accept: "application/json" } });
    statusCode = resp.status;
    const text = await resp.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    const sc = String(json?.status_code ?? "");
    const st = String(json?.status ?? "").toUpperCase();
    const panVal = json?.data?.PanNumber ?? json?.data?.pan_number ?? json?.PanNumber;
    if (resp.ok && sc === "200" && st === "SUCCESS" && panVal) {
      return {
        ok: true,
        pan: String(panVal),
        tracking: String(json?.orderid ?? json?.data?.orderid ?? orderId),
        json,
        reason: "",
        configured: true,
      };
    }
  } catch (e: any) {
    json = { error: e?.message ?? "Network error" };
  }

  return {
    ok: false,
    pan: "",
    tracking: "",
    json,
    reason: cleanReason(
      json?.data?.Message ??
        json?.message ??
        json?.error ??
        `Provider returned non-success (HTTP ${statusCode})`,
    ).slice(0, 200),
    configured: true,
  };
}

/** Route D — RC Verification Aadhaar → PAN (unmasked) */
export async function callRcverification(
  aadhaar: string,
  fallbackTracking: string,
): Promise<ProviderResult> {
  const key = process.env.RCVERIFICATION_API_KEY;
  if (!key)
    return {
      ok: false,
      pan: "",
      tracking: "",
      json: null,
      reason: "Provider not configured",
      configured: false,
    };

  let json: any = null;
  let statusCode = 0;
  try {
    const resp = await fetch(
      "https://rcverification.carrergram.com/api/v1/aadhaar-to-pan-unmasked.php",
      {
        method: "POST",
        headers: {
          "x-api-key": key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ aadhaar_number: aadhaar }),
      },
    );
    statusCode = resp.status;
    const text = await resp.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    const panVal = json?.data?.pan_number ?? json?.pan_number;
    if (resp.ok && json?.success === true && panVal) {
      return {
        ok: true,
        pan: String(panVal),
        tracking: String(json?.data?.reference_id ?? fallbackTracking),
        json,
        reason: "",
        configured: true,
      };
    }
  } catch (e: any) {
    json = { error: e?.message ?? "Network error" };
  }

  return {
    ok: false,
    pan: "",
    tracking: "",
    json,
    reason: cleanReason(
      json?.data?.message ??
        json?.message ??
        json?.error ??
        `Provider returned non-success (HTTP ${statusCode})`,
    ).slice(0, 200),
    configured: true,
  };
}

/** Records which provider route handled a search (admin History page). */
export async function recordApiRoute(searchId: string, route: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("pan_searches")
      .update({ api_route: route })
      .eq("id", searchId);
    if (error) console.error("recordApiRoute failed", { searchId, route, error });
  } catch (e) {
    console.error("recordApiRoute threw", e);
  }
}
