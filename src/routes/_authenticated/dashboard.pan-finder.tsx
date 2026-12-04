import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, Copy, Check, BadgeCheck, XCircle, AlertTriangle } from "lucide-react";
import { swalError } from "@/lib/swal";
import { panSearch } from "@/lib/pan.functions";
import { getPanFinderGate } from "@/lib/notification.functions";
import { supabase } from "@/integrations/supabase/client";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/pan-finder")({
  component: PanFinder,
});

const BRAND = "#0f5d4a";

function newIdempotencyKey() {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return "TXN_" + rand.replace(/-/g, "");
}

type ResultState =
  | { kind: "success"; pan: string; tracking: string; txnRef: string; source: "cache" | "api" }
  | { kind: "rejected"; message: string; txnRef: string }
  | { kind: "reused"; txnRef: string }
  | null;

function PanFinder() {
  const [aadhaar, setAadhaar] = useState("");
  const [loading, setLoading] = useState(false);
  const [gateLoading, setGateLoading] = useState(true);
  useSectionLoading(gateLoading);
  useSectionLoading(loading);
  const [result, setResult] = useState<ResultState>(null);
  const [copied, setCopied] = useState(false);
  const [gate, setGate] = useState<{ enabled: boolean; message: string }>({ enabled: true, message: "" });
  const runSearch = useServerFn(panSearch);
  const getGateFn = useServerFn(getPanFinderGate);
  const keyRef = useRef<string>(newIdempotencyKey());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const g = await getGateFn();
        if (cancelled) return;
        setGate({ enabled: g.enabled, message: g.message });
      } catch {
        // fail-open: keep enabled true
      } finally {
        if (!cancelled) setGateLoading(false);
      }
    };
    load();

    const channel = supabase
      .channel("app_settings_panfinder")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_settings" },
        (payload: any) => {
          const key = payload?.new?.key ?? payload?.old?.key;
          if (key === "panfinder_enabled" || key === "panfinder_message" || key === "panfinder_version") {
            load();
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const disabled = !gate.enabled;

  const search = async () => {
    if (disabled) return;
    if (!/^\d{12}$/.test(aadhaar)) return swalError("Enter a valid 12-digit Aadhaar number");
    if (loading) return;
    setLoading(true);
    setResult(null);
    setCopied(false);
    try {
      const res: any = await runSearch({ data: { aadhaar, clientTxnId: keyRef.current } });
      if (res.reused) {
        setResult({ kind: "reused", txnRef: res.txnRef });
      } else if (res.status === "success") {
        setResult({ kind: "success", pan: res.pan || "", tracking: res.tracking || res.txnRef, txnRef: res.txnRef, source: res.source === "cache" ? "cache" : "api" });
      } else if (res.status === "rejected") {
        setResult({ kind: "rejected", message: res.message || "No PAN record found. Amount refunded to your wallet.", txnRef: res.txnRef });
      } else {
        setResult({ kind: "reused", txnRef: res.txnRef });
      }
      setAadhaar("");
      keyRef.current = newIdempotencyKey();
    } catch (e: any) {
      swalError(e?.message ?? "Search failed");
    } finally {
      setLoading(false);
    }
  };

  const copyPan = async (pan: string) => {
    try {
      await navigator.clipboard.writeText(pan);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-3xl mx-auto animate-in fade-in duration-500">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-4 sm:mb-6">PANME</h1>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 md:p-8">
        <label className="block text-sm font-semibold text-slate-800 mb-2 text-center">
          Aadhaar Number
        </label>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={12}
          value={aadhaar}
          onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
          placeholder="Enter 12-digit Aadhaar number"
          disabled={disabled}
          readOnly={disabled}
          aria-disabled={disabled}
          className={`w-full h-12 px-4 rounded-lg border outline-none text-base text-center tracking-[0.25em] font-semibold focus:border-[var(--b)] focus:ring-2 focus:ring-[var(--b)]/20 ${
            disabled
              ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed select-none"
              : "border-slate-300"
          }`}
          style={{ ["--b" as any]: BRAND }}
        />
        <button
          onClick={search}
          disabled={disabled || loading || aadhaar.length !== 12}
          className={`mt-4 w-full h-12 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 ${
            disabled ? "cursor-not-allowed" : "cursor-pointer disabled:cursor-not-allowed"
          }`}
          style={{ background: BRAND }}
        >
          <Search className="w-4 h-4" />
          {loading ? "VERIFYING…" : "VERIFY"}
        </button>

        {disabled && (
          <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700 flex items-start gap-2 animate-in fade-in slide-in-from-top-1 duration-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="whitespace-pre-wrap font-medium leading-relaxed">
              {gate.message || "PANME service is temporarily unavailable. Please try again later."}
            </div>
          </div>
        )}

        {!disabled && result?.kind === "success" && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <BadgeCheck className="w-5 h-5" /> PAN Found
              </div>
              {result.source === "cache" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                  CACHED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-sky-800 border border-sky-200">
                  LIVE API
                </span>
              )}
            </div>
            <div className="mt-4">
              <div className="text-xs uppercase tracking-wider text-slate-500 mb-1">PAN Number</div>
              <div className="flex items-center justify-between gap-3 bg-white rounded-lg border border-emerald-200 px-4 py-3">
                <span className="font-mono font-extrabold text-lg tracking-wider text-slate-900 select-all">
                  {result.pan || "—"}
                </span>
                {result.pan && (
                  <button
                    onClick={() => copyPan(result.pan)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer transition-transform hover:scale-105"
                    style={{ background: BRAND }}
                    aria-label="Copy PAN"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 text-sm">
              <span className="text-slate-500">Tracking ID: </span>
              <span className="font-mono text-slate-800">{result.tracking}</span>
            </div>
          </div>
        )}

        {!disabled && result?.kind === "rejected" && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50/60 p-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center gap-2 text-red-700 font-bold">
              <XCircle className="w-5 h-5" /> No PAN Record Found
            </div>
            <p className="mt-2 text-sm text-slate-700">{result.message}</p>
            <p className="mt-1 text-xs text-slate-500">Amount refunded to your wallet. Ref: <span className="font-mono">{result.txnRef}</span></p>
          </div>
        )}

        {!disabled && result?.kind === "reused" && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/60 p-5 text-sm text-slate-700">
            This request was already submitted. Check your PAN List for the result. Ref: <span className="font-mono">{result.txnRef}</span>
          </div>
        )}
      </div>
    </div>
  );
}
