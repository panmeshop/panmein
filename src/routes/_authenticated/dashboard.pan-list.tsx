import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSectionLoading } from "@/components/SectionLoading";
import { RefreshCw, Search, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard/pan-list")({
  component: PanList,
});

type Row = {
  id: string;
  aadhaar_last4: string;
  pan_number: string | null;
  tracking_id: string | null;
  status: string;
  refund_status: string;
  amount: number;
  txn_ref: string | null;
  client_txn_id: string | null;
  created_at: string;
  completed_at: string | null;
};

function PanList() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useSectionLoading(loading);

  const load = async () => {
    try {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { data } = await supabase
      .from("pan_searches")
      .select("id, aadhaar_last4, pan_number, tracking_id, status, refund_status, amount, txn_ref, client_txn_id, created_at, completed_at")
      .eq("user_id", u.user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    setRows((data as Row[]) ?? []);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    let channel: any;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      channel = supabase
        .channel("pan-searches-" + u.user.id)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "pan_searches", filter: `user_id=eq.${u.user.id}` },
          () => load(),
        )
        .subscribe();
    })();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromT = fromDate ? new Date(fromDate + "T00:00:00").getTime() : null;
    const toT = toDate ? new Date(toDate + "T23:59:59").getTime() : null;
    return rows.filter((r) => {
      if (fromT || toT) {
        const t = new Date(r.created_at).getTime();
        if (fromT && t < fromT) return false;
        if (toT && t > toT) return false;
      }
      if (!q) return true;
      const hay = [
        r.pan_number,
        r.tracking_id,
        r.txn_ref,
        r.client_txn_id,
        r.aadhaar_last4,
        r.status,
        r.refund_status,
        String(r.amount),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, query, fromDate, toDate]);

  const hasFilters = !!(query || fromDate || toDate);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto animate-in fade-in duration-500">
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 sm:py-4 mb-4 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70 border-b border-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">PAN List</h1>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search PAN, tracking, txn…"
                className="h-9 pl-9 pr-8 w-full sm:w-64 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300"
            />
            <span className="text-slate-400 text-sm">–</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 px-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300"
            />
            {hasFilters && (
              <button
                onClick={() => { setQuery(""); setFromDate(""); setToDate(""); }}
                className="h-9 px-3 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => { setLoading(true); load(); }}
              className="inline-flex items-center gap-2 h-9 px-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Refresh
            </button>
          </div>
        </div>
      </div>


      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr className="text-left">
                <th className="py-3 px-4 font-semibold">#</th>
                <th className="py-3 px-4 font-semibold">Tracking ID</th>
                <th className="py-3 px-4 font-semibold">Aadhaar</th>
                <th className="py-3 px-4 font-semibold">PAN</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? null : filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-slate-400">{rows.length === 0 ? "No searches yet" : "No results match your filters"}</td></tr>
              ) : filtered.map((r, i) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors animate-in fade-in slide-in-from-bottom-1" style={{ animationDelay: `${i * 30}ms`, animationFillMode: "backwards" }}>
                  <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                  <td className="py-3 px-4 font-mono text-xs">{r.tracking_id ?? r.txn_ref ?? "—"}</td>
                  <td className="py-3 px-4 font-mono">XXXX-XXXX-{r.aadhaar_last4}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-800">{r.pan_number ?? "—"}</td>
                  <td className="py-3 px-4">₹ {Number(r.amount ?? 0).toFixed(2)}</td>
                  <td className="py-3 px-4"><StatusPill status={r.status} refund={r.refund_status} /></td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status, refund }: { status: string; refund: string }) {
  if (refund === "refunded")
    return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Refunded</span>;
  const map: Record<string, string> = {
    success: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
    pending: "bg-amber-100 text-amber-700",
    filed: "bg-indigo-100 text-indigo-700",
  };
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${map[status] ?? "bg-slate-100 text-slate-700"}`}>{label}</span>;
}
