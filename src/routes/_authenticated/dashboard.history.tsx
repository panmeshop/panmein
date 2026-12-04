import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import Swal from "sweetalert2";
import { supabase } from "@/integrations/supabase/client";
import { adminCheck, adminTodayHistory } from "@/lib/admin.functions";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/history")({
  component: HistoryPage,
});

type Row = {
  id: string;
  full_name: string;
  phone: string;
  aadhaar_last4: string | null;
  status: string;
  refund_status: string;
  api_route: string;
  pan_number: string | null;
  created_at: string;
};

type Stat = { api_route: string; success_count: number; total_count: number };

function formatPhone(p: string) {
  if (!p) return "—";
  if (p.startsWith("91") && p.length === 12) return `+91 ${p.slice(2)}`;
  return p;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true });
  } catch {
    return iso;
  }
}

function StatusPill({ status, refund }: { status: string; refund: string }) {
  if (refund === "refunded")
    return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Refunded</span>;
  const map: Record<string, string> = {
    success: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
    failed: "bg-red-100 text-red-700",
    pending: "bg-amber-100 text-amber-700",
  };
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${map[status] ?? "bg-gray-100 text-gray-700"}`}>
      {label}
    </span>
  );
}

function HistoryPage() {
  const checkFn = useServerFn(adminCheck);
  const listFn = useServerFn(adminTodayHistory);
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<null | boolean>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<Stat[]>([]);
  const [loading, setLoading] = useState(false);
  useSectionLoading(allowed === null || loading);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await listFn();
      setRows(r.rows);
      setStats(r.stats);
    } catch (e: any) {
      if (!silent) Swal.fire({ icon: "error", title: "Error", text: e?.message || "Failed to load" });
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const r = await checkFn();
        setAllowed(r.isAdmin);
        if (r.isAdmin) await load();
      } catch {
        setAllowed(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (allowed !== true) return;
    const channel = supabase
      .channel("admin-history-pan-searches")
      .on("postgres_changes", { event: "*", schema: "public", table: "pan_searches" }, () => {
        load(true);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  useEffect(() => {
    if (allowed === false) navigate({ to: "/dashboard", replace: true }).catch(() => {});
  }, [allowed, navigate]);

  if (allowed !== true) {
    return null;
  }

  const totalSuccess = stats.reduce((s, x) => s + Number(x.success_count ?? 0), 0);

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#104e3d]">History</h1>
        </div>
        <button
          onClick={() => load()}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-[#104e3d] text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors disabled:opacity-70"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#104e3d] text-white rounded-xl p-4">
          <p className="text-xs opacity-80">Total Success</p>
          <p className="text-2xl font-extrabold">{totalSuccess}</p>
        </div>
        {["A", "B", "C"].map((r) => {
          const s = stats.find((x) => x.api_route === r);
          return (
            <div key={r} className="bg-white rounded-xl border shadow-sm p-4">
              <p className="text-xs text-gray-500">Route {r} success</p>
              <p className="text-2xl font-extrabold text-[#104e3d]">{Number(s?.success_count ?? 0)}</p>
              <p className="text-[11px] text-gray-400">Total {Number(s?.total_count ?? 0)}</p>
            </div>
          );
        })}
      </div>

      <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <h2 className="font-bold text-[#104e3d]">Searches</h2>
          <span className="bg-[#104e3d] text-white text-xs font-semibold px-2 py-0.5 rounded-full">{rows.length}</span>
        </div>

        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-lg border border-gray-100">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="text-left text-gray-600 border-b">
                <th className="py-2 px-2">Mobile</th>
                <th className="py-2 px-2">Aadhaar</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">API</th>
                <th className="py-2 px-2 whitespace-nowrap">Date &amp; Time</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">
                    Aaj koi search nahi
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((r) => (
                  <tr key={r.id} className="border-b hover:bg-gray-50 align-top">
                    <td className="py-2 px-2 whitespace-nowrap">{formatPhone(r.phone)}</td>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">
                      {r.aadhaar_last4 ? `XXXX XXXX ${r.aadhaar_last4}` : "—"}
                    </td>
                    <td className="py-2 px-2">
                      <StatusPill status={r.status} refund={r.refund_status} />
                    </td>
                    <td className="py-2 px-2 font-semibold text-[#104e3d]">{r.api_route || "—"}</td>
                    <td className="py-2 px-2 whitespace-nowrap text-gray-600">{formatTime(r.created_at)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
