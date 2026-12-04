import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { IndianRupee, QrCode, Zap } from "lucide-react";
import { swalSuccess, swalError, swalInfo } from "@/lib/swal";
import { useSectionLoading } from "@/components/SectionLoading";
import { createTopup, verifyTopup } from "@/lib/topup.functions";
import { getWalletGateway } from "@/lib/wallet-gateway.functions";
import type { WalletGateway } from "@/lib/wallet-gateway";
import { loadAutoUpi2Checkout, openAutoUpi2Checkout } from "@/lib/autoupi2-checkout";
import { Button } from "@/components/ui/button";

type WalletSearch = { topup?: "success" | "failed"; mid?: string };

export const Route = createFileRoute("/_authenticated/dashboard/wallet")({
  validateSearch: (s: Record<string, unknown>): WalletSearch => ({
    topup: s.topup === "success" || s.topup === "failed" ? s.topup : undefined,
    mid: typeof s.mid === "string" ? s.mid : undefined,
  }),
  component: WalletPage,
  head: () => ({ meta: [
    { title: "Wallet | PANME" },
    { name: "description", content: "Manage your PANME wallet balance and secure UPI top-ups." },
    { property: "og:title", content: "Wallet | PANME" },
    { property: "og:description", content: "Manage your PANME wallet balance and secure UPI top-ups." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

const BRAND = "#0f5d4a";

type Topup = {
  id: string;
  merchant_order_id: string;
  amount: number;
  status: string;
  payment_url: string | null;
  created_at: string;
  paid_at: string | null;
};

type Txn = {
  id: string;
  type: string;
  amount: number;
  status: string;
  note: string | null;
  created_at: string;
};

// Single shared guard so only ONE payment popup (success or failed) is ever
// shown per top-up, no matter which path detects it (realtime txn insert,
// QR polling, or the redirect verify).
let lastPayToastAt = 0;
const payToastKeys = new Set<string>();
function payToastOnce(key: string, fn: () => void) {
  if (payToastKeys.has(key)) return;
  const now = Date.now();
  if (now - lastPayToastAt < 20000) {
    payToastKeys.add(key);
    return;
  }
  payToastKeys.add(key);
  lastPayToastAt = now;
  fn();
}

function WalletPage() {
  const search = useSearch({ from: "/_authenticated/dashboard/wallet" });
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  useSectionLoading(loading);
  const [hasPending, setHasPending] = useState(false);
  const runVerify = useServerFn(verifyTopup);
  const verifiedRef = useRef<Set<string>>(new Set());



  const load = async () => {
    try {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const [walletRes, topupsRes] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id", u.user.id).maybeSingle(),
      supabase
        .from("wallet_topups")
        .select("id, merchant_order_id, amount, status, payment_url, created_at, paid_at")
        .eq("user_id", u.user.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    setBalance(Number(walletRes.data?.balance ?? 0));
    const rows = (topupsRes.data ?? []) as Topup[];
    setLoading(false);

    // Silently settle any still-pending top-up with the gateway (no UI list).
    let anyPending = false;
    await Promise.all(
      rows.map(async (r) => {
        try {
          const res: any = await runVerify({
            data: { merchantOrderId: r.merchant_order_id },
          });
          if (!res?.status || res.status === "pending") anyPending = true;
        } catch {
          anyPending = true;
        }
      }),
    );
    setHasPending(anyPending);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const uid = u.user.id;
      channel = supabase
        .channel(`wallet-${uid}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${uid}` },
          (payload: any) => {
            const b = Number((payload.new as any)?.balance);
            if (Number.isFinite(b)) setBalance(b);
            load();
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "wallet_topups", filter: `user_id=eq.${uid}` },
          () => load(),
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "wallet_transactions", filter: `user_id=eq.${uid}` },
          (payload: any) => {
            const row = payload.new as Txn;
            const key = `txn:${row.id}`;
            if (!verifiedRef.current.has(key)) {
              verifiedRef.current.add(key);
              const t = String(row.type ?? "").toLowerCase();
              const note = String(row.note ?? "").toLowerCase();
              if ((t.includes("credit") || t.includes("topup")) && note.includes("top-up")) {
                payToastOnce(`txn:${row.id}`, () =>
                  swalSuccess(`₹${Number(row.amount).toFixed(2)} added to your wallet!`),
                );

              }

            }
            load();
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "wallet_transactions", filter: `user_id=eq.${uid}` },
          () => load(),
        )
        .subscribe();
    })();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  // Fallback: while a top-up is pending, keep polling so the wallet updates
  // without any manual refresh even if realtime is unavailable.
  useEffect(() => {
    if (!hasPending) return;
    const id = setInterval(() => load(), 5000);
    return () => clearInterval(id);
  }, [hasPending]);


  useEffect(() => {
    const mid = search.mid;
    if (!mid) return;
    const key = `redirect:${mid}`;
    if (verifiedRef.current.has(key)) return;
    verifiedRef.current.add(key);
    (async () => {
      try {
        const res: any = await runVerify({ data: { merchantOrderId: mid } });
        if (res.status === "paid") {
          payToastOnce(`order:${mid}`, () =>
            swalSuccess(`₹${res.amount} added to your wallet!`),
          );
        } else if (res.status === "failed") {
          payToastOnce(`order:${mid}`, () => swalError("Payment failed. Please try again."));
        } else if (res.status === "expired") {
          payToastOnce(`order:${mid}`, () =>
            swalError("Payment session expired. Please try again."),
          );
        } else if (search.topup === "failed") {
          payToastOnce(`order:${mid}`, () => swalError("Payment was not completed."));
        } else {
          payToastOnce(`order:${mid}`, () =>
            swalInfo("Payment is being processed. Your wallet will update automatically."),
          );
        }

        load();
      } catch (e: any) {
        swalError(e?.message ?? "Could not verify payment");
      }
    })();
  }, [search.mid]);

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 md:px-8 pt-4 sm:pt-6 pb-8">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-3 sm:mb-4">Wallet</h1>

      <AddMoneyPanel onPaid={load} balance={balance} balanceLoading={loading} />
    </div>
  );
}

function AddMoneyPanel({
  onPaid,
  balance,
  balanceLoading,
}: {
  onPaid: () => void;
  balance: number;
  balanceLoading: boolean;
}) {

  const [amount, setAmount] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [minAmt, setMinAmt] = useState<number>(1);
  const [minLoading, setMinLoading] = useState(true);
  const getGatewayFn = useServerFn(getWalletGateway);
  const [gateway, setGateway] = useState<WalletGateway>("autoupi");
  const [gatewayLoading, setGatewayLoading] = useState(true);
  useSectionLoading(minLoading || gatewayLoading);
  const [order, setOrder] = useState<{
    merchantOrderId: string;
    payableAmount: number;
    qrBase64: string | null;
    upiUri: string | null;
    paymentUrl: string;
    gateway: WalletGateway;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const allPresets = [100, 300, 500, 1000];

  const presets = allPresets.filter((p) => p >= minAmt);
  const runCreate = useServerFn(createTopup);
  const runVerify = useServerFn(verifyTopup);
  const settledRef = useRef(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const result = await getGatewayFn();
        if (active) {
          setGateway(result.gateway);
          if (result.gateway !== "autoupi") loadAutoUpi2Checkout(result.gateway).catch(() => {});
        }
      } finally { if (active) setGatewayLoading(false); }
    };
    const safelyRefresh = () => { refresh().catch(() => {}); };
    safelyRefresh();
    const interval = setInterval(safelyRefresh, 5000);
    const channel = supabase.channel(`wallet-gateway-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings", filter: "key=eq.wallet_gateway" }, safelyRefresh).subscribe();
    return () => { active = false; clearInterval(interval); supabase.removeChannel(channel); };
  }, [getGatewayFn]);

  useEffect(() => {
    let active = true;
    const fetchMin = async () => {
      try {
      const { data } = await supabase.rpc("get_min_topup");
      if (!active) return;
      const v = Number(data ?? 1);
      setMinAmt(Number.isFinite(v) && v >= 1 ? v : 1);
      } finally { if (active) setMinLoading(false); }
    };
    fetchMin();
    const id = setInterval(fetchMin, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  // Poll the gateway while a QR is on screen so the wallet settles on its own.
  useEffect(() => {
    if (!order) return;
    settledRef.current = false;
    const tick = async () => {
      if (settledRef.current) return;
      try {
        const res: any = await runVerify({
          data: { merchantOrderId: order.merchantOrderId },
        });
        const st = String(res?.status ?? "pending");
        if (st === "paid") {
          settledRef.current = true;
          setOrder(null);
          setAmount("");
          onPaid();
          payToastOnce(`order:${order.merchantOrderId}`, () =>
            swalSuccess(
              `₹${Number(res.amount ?? order.payableAmount).toFixed(2)} added to your wallet!`,
            ),
          );
        } else if (st === "failed" || st === "expired") {
          settledRef.current = true;
          setOrder(null);
          onPaid();
          payToastOnce(`order:${order.merchantOrderId}`, () =>
            swalError(
              st === "expired"
                ? "Payment session expired. Please create a new order."
                : "Payment failed. Please try again.",
            ),
          );
        }

      } catch {
        /* keep polling */
      }
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);

  }, [order?.merchantOrderId]);

  // 5 minute countdown shown next to the QR.
  useEffect(() => {
    if (!order) return;
    setSecondsLeft(300);
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [order?.merchantOrderId]);



  const createOrder = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return swalError("Enter a valid amount");
    if (amt < minAmt) return swalError(`Minimum top-up is ₹${minAmt}`);

    setLoading(true);
    try {
      const res: any = await runCreate({ data: { amount: amt } });
      if (!res?.merchantOrderId) throw new Error("Could not create payment order");
      setOrder({
        merchantOrderId: res.merchantOrderId,
        payableAmount: Number(res.payableAmount ?? amt),
        qrBase64: res.qrBase64 ?? null,
        upiUri: res.upiUri ?? null,
        paymentUrl: res.paymentUrl,
        gateway: res.gateway === "autoupi2" || res.gateway === "autoupi3" ? res.gateway : "autoupi",
      });
      if (res.gateway === "autoupi2" || res.gateway === "autoupi3") await openAutoUpi2Checkout(res.paymentUrl, onPaid, res.gateway);
      onPaid();
    } catch (e: any) {
      const msg = String(e?.message ?? "Failed to start payment");
      const m = msg.match(/min_topup_(\d+(?:\.\d+)?)/);
      swalError(m ? `Minimum top-up is ₹${m[1]}` : msg);
    } finally {
      setLoading(false);
    }
  };




  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
      <div
        className="px-4 sm:px-5 py-3 flex items-center justify-between text-white"
        style={{ background: `linear-gradient(135deg, #0d4a3c 0%, ${BRAND} 70%)` }}
      >
        <div>
          <div className="text-[10px] uppercase tracking-wider opacity-80">Available Balance</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <IndianRupee className="w-5 h-5 sm:w-6 sm:h-6" />
            {!balanceLoading && (
              <span className="text-2xl sm:text-3xl font-extrabold leading-none">
                {balance.toFixed(2)}
              </span>
            )}
          </div>
        </div>
        <QrCode className="w-6 h-6 opacity-90" />
      </div>


      <div className={`p-4 sm:p-5 grid gap-5 ${(order?.gateway ?? gateway) !== "autoupi" ? "max-w-xl mx-auto w-full" : "md:grid-cols-2"}`}>
        {/* Left: amount */}
        <div>
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
            Enter Amount <span className="text-slate-400 font-normal normal-case">(min ₹{minAmt})</span>
          </label>
          <div className="relative mt-2">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">₹</span>
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              placeholder={`Minimum ₹${minAmt}`}
              disabled={!!order}
              className="w-full h-11 pl-8 pr-3 rounded-lg border border-slate-300 outline-none focus:border-[var(--b)] focus:ring-2 focus:ring-[var(--b)]/20 disabled:bg-slate-100"
              style={{ ["--b" as any]: BRAND }}
            />
          </div>

          <div className="grid grid-cols-4 gap-2 mt-3">
            {presets.map((p) => {
              const selected = Number(amount) === p;
              return (
                <button
                  key={p}
                  onClick={() => setAmount(String(p))}
                  disabled={!!order}
                  className={`h-9 rounded-lg text-xs font-bold border-2 transition-all cursor-pointer disabled:opacity-50 ${
                    selected ? "text-white shadow-md scale-[0.97]" : "text-slate-700 bg-white"
                  }`}
                  style={
                    selected ? { background: BRAND, borderColor: BRAND } : { borderColor: "#d6ece4" }
                  }
                >
                  ₹{p}
                </button>
              );
            })}
          </div>

          {!order ? (
            <button
              onClick={createOrder}
              disabled={loading || gatewayLoading || !amount}
              className="mt-4 w-full h-12 rounded-lg font-bold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{ background: BRAND }}
            >
              {loading ? (
                "CREATING…"
              ) : (
                <>
                  <Zap className="w-4 h-4" /> Create Payment Order
                </>
              )}
            </button>
          ) : (
            <div className="mt-4">
              {order.gateway !== "autoupi" && <Button className="w-full mb-2" onClick={() => openAutoUpi2Checkout(order.paymentUrl, onPaid, order.gateway as "autoupi2" | "autoupi3").catch(() => swalError("Could not open payment checkout"))}>Open payment page</Button>}
              <button
                onClick={() => {
                  setOrder(null);
                  onPaid();
                }}
                className="w-full h-9 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>


        {/* Right: QR */}
        {(order?.gateway ?? gateway) === "autoupi" && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center justify-center min-h-[210px]">
          {order ? (
            <>
              <div className="mb-2 text-[10px] font-mono text-slate-400">
                {order.merchantOrderId}
              </div>
              {order.qrBase64 ? (
                <img
                  src={order.qrBase64}
                  alt="UPI payment QR code"
                  className="w-40 h-40 sm:w-44 sm:h-44 rounded-lg bg-white p-2 border border-slate-200"
                />

              ) : (
                <a
                  href={order.paymentUrl}
                  className="text-sm font-semibold underline"
                  style={{ color: BRAND }}
                >
                  Open payment page
                </a>
              )}
              <div className="mt-3 text-center">
                <div className="text-sm font-extrabold text-slate-900">
                  Pay ₹{order.payableAmount.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">waiting for payment..</div>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-2.5 py-1 shadow-sm">
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ background: secondsLeft > 0 ? BRAND : "#dc2626" }}
                  />
                  <span
                    className="text-[11px] font-bold tabular-nums"
                    style={{ color: secondsLeft > 0 ? BRAND : "#dc2626" }}
                  >
                    {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:
                    {String(secondsLeft % 60).padStart(2, "0")}
                  </span>
                </div>
              </div>

            </>
          ) : (
            <>
              <QrCode className="w-16 h-16 text-slate-300" />
              <div className="mt-2 text-sm font-bold text-slate-700">Payment QR</div>
              <div className="text-[11px] text-slate-500 text-center">
                Create order to generate QR code
              </div>
            </>
          )}
        </div>}
      </div>
    </div>
  );
}
