import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  RotateCcw,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/transactions")({
  head: () => ({
    meta: [
      { title: "Wallet History | PANME SHOP" },
      {
        name: "description",
        content:
          "View your complete PANME SHOP wallet history — top-ups, search charges and refunds with date and time.",
      },
      { property: "og:title", content: "Wallet History | PANME SHOP" },
      {
        property: "og:description",
        content: "Complete wallet history of top-ups, charges and refunds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

type Txn = {
  id: string;
  type: string;
  amount: number;
  status: string;
  note: string | null;
  created_at: string;
};

function describeTxn(tx: Txn) {
  const t = tx.type.toLowerCase();
  if (t.includes("topup") || t === "credit") {
    return {
      label: "Wallet Top-up",
      reason: tx.note ?? "Money added to wallet",
      sign: "+",
      color: "text-emerald-600",
      Icon: ArrowDownCircle,
    };
  }
  if (t.includes("refund")) {
    return {
      label: "Refund",
      reason: tx.note ?? "Search refunded — no data found",
      sign: "+",
      color: "text-blue-600",
      Icon: RotateCcw,
    };
  }
  if (t.includes("debit") || t.includes("search")) {
    return {
      label: "PAN Search",
      reason: tx.note ?? "Aadhaar/PAN search charge",
      sign: "−",
      color: "text-red-600",
      Icon: ArrowUpCircle,
    };
  }
  return {
    label: tx.type,
    reason: tx.note ?? "—",
    sign: "",
    color: "text-slate-600",
    Icon: CheckCircle2,
  };
}

function TxnRow({ tx }: { tx: Txn }) {
  const { label, reason, sign, color, Icon } = describeTxn(tx);
  const date = new Date(tx.created_at);
  return (
    <div className="flex items-center justify-between p-4">
      <div className="flex items-center gap-3 min-w-0">
        <Icon className={`w-5 h-5 shrink-0 ${color}`} />
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 truncate">{label}</div>
          <div className="text-xs text-slate-500 truncate">{reason}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
          </div>
        </div>
      </div>
      <div className="text-right shrink-0 ml-3">
        <div className={`font-extrabold ${color}`}>
          {sign}₹{Number(tx.amount).toFixed(2)}
        </div>
        {(tx.status === "pending" || tx.status === "failed") && (
          <div className="text-[10px] uppercase font-bold text-slate-400">{tx.status}</div>
        )}
      </div>
    </div>
  );
}

function HistoryPage() {
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  useSectionLoading(loading || refreshing);

  const load = async () => {
    try {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { data } = await supabase
      .from("wallet_transactions")
      .select("id, type, amount, status, note, created_at")
      .eq("user_id", u.user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    setTxns((data ?? []) as Txn[]);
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
      channel = supabase
        .channel(`txn-history-${u.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "wallet_transactions",
            filter: `user_id=eq.${u.user.id}`,
          },
          () => load(),
        )
        .subscribe();
    })();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 md:px-8 pt-4 sm:pt-6 pb-8">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">History</h1>
        <button
          onClick={refresh}
          className="inline-flex items-center gap-2 text-xs font-bold px-3 py-2 rounded-lg border-2 cursor-pointer"
          style={{ borderColor: "#0f5d4a", color: "#0f5d4a" }}
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading ? null : txns.length === 0 ? (
        <div className="text-sm text-slate-500 bg-white rounded-xl border border-slate-200 p-4">
          No transactions yet.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {txns.map((tx) => (
            <TxnRow key={tx.id} tx={tx} />
          ))}
        </div>
      )}
    </div>
  );
}
