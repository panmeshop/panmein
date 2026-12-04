import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import Swal from "sweetalert2";
import { adminCheck, adminListFailedToday } from "@/lib/admin.functions";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/admin-logs")({
  component: AdminLogsPage,
});

type Row = {
  id: string;
  full_name: string;
  phone: string;
  aadhaar_last4: string | null;
  reason: string;
  created_at: string;
};

function formatAadhaar(last4: string | null) {
  if (last4) return `XXXX XXXX ${last4}`;
  return "—";
}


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

function AdminLogsPage() {
  const checkFn = useServerFn(adminCheck);
  const listFn = useServerFn(adminListFailedToday);
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<null | boolean>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  useSectionLoading(allowed === null || loading);

  const load = async () => {
    setLoading(true);
    try {
      const r = await listFn();
      const seen = new Set<string>();
      const deduped: Row[] = [];
      for (const row of r.rows) {
        const key = row.aadhaar_last4 || row.id;
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(row);
      }
      setRows(deduped);
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Error", text: e?.message || "Failed to load" });
    } finally {
      setLoading(false);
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
    if (allowed === false) navigate({ to: "/dashboard", replace: true }).catch(() => {});
  }, [allowed, navigate]);

  if (allowed !== true) {
    return null;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#104e3d]">Failed PAN Searches — Today</h1>
          <p className="text-sm text-gray-600">Aaj ke saare failed / refunded PAN Finder attempts.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-[#104e3d] text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors disabled:opacity-70"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <h2 className="font-bold text-[#104e3d]">Logs</h2>
          <span className="bg-[#104e3d] text-white text-xs font-semibold px-2 py-0.5 rounded-full">
            {rows.length}
          </span>
        </div>

        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-lg border border-gray-100">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="text-left text-gray-600 border-b">
                <th className="py-2 px-2">Name</th>
                <th className="py-2 px-2">Mobile</th>
                <th className="py-2 px-2">Aadhaar</th>
                <th className="py-2 px-2">Failed Reason</th>
                <th className="py-2 px-2 whitespace-nowrap">Time</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">
                    Aaj koi failed search nahi
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((r) => (
                  <tr key={r.id} className="border-b hover:bg-gray-50 align-top">
                    <td className="py-2 px-2">{r.full_name || "—"}</td>
                    <td className="py-2 px-2 whitespace-nowrap">{formatPhone(r.phone)}</td>
                    <td className="py-2 px-2 font-mono whitespace-nowrap">
                      {formatAadhaar(r.aadhaar_last4)}
                    </td>
                    <td className="py-2 px-2 text-red-600">{r.reason || "failed"}</td>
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
