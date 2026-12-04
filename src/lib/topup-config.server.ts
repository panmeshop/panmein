// Server-only config/helpers for wallet top-ups.
// These live outside *.functions.ts on purpose: module-scope runtime values in a
// server-function file can be stripped by server-fn splitting.
import { getRequestHeader } from "@tanstack/react-start/server";

export const AUTOUPI_BASE = "https://www.autoupi.shop";
export const PM_BASE = "https://www.panmanagerai.in";

// Active payment gateway. Switch to "panmanager" to use the other provider.
export const ACTIVE_GATEWAY: "panmanager" | "autoupi" = "autoupi";

export function pmHeaders() {
  const key = process.env.PANMANAGER_API_KEY;
  const secret = process.env.PANMANAGER_API_SECRET;
  if (!key || !secret) throw new Error("payment_gateway_not_configured");
  return {
    "x-api-key": key,
    "x-api-secret": secret,
    "Content-Type": "application/json",
  };
}

export function originFromRequest(): string {
  const host =
    getRequestHeader("x-forwarded-host") ?? getRequestHeader("host") ?? "";
  const proto =
    getRequestHeader("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : "https://panmee-shop.lovable.app";
}
