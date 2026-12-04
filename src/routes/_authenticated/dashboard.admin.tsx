import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  adminCheck,
  adminListUsers,
  adminAdjustWallet,
  adminUserPassbook,
  adminGetPanCharge,
  adminSetPanCharge,
  adminGetMinTopup,
  adminSetMinTopup,
  adminGetApk,
  adminSetApk,
  adminDeleteApk,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { swalSuccess } from "@/lib/swal";
import Swal from "sweetalert2";
import { useSectionLoading } from "@/components/SectionLoading";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ADMIN_USERS_PAGE_SIZE, adminPageNumbers } from "@/lib/admin-pagination";
import { AdminWalletActions } from "@/components/AdminWalletActions";
import { AdminPassbook } from "@/components/AdminPassbook";
import { getWalletGateway, setWalletGateway } from "@/lib/wallet-gateway.functions";
import type { WalletGateway } from "@/lib/wallet-gateway";
import { initializeAdminPage } from "@/lib/admin-initialization";

export const Route = createFileRoute("/_authenticated/dashboard/admin")({
  head: () => ({ meta: [
    { title: "Admin Users & Wallets | PANME" },
    { name: "description", content: "PANME admin user directory and wallet management." },
    { property: "og:title", content: "Admin Users & Wallets | PANME" },
    { property: "og:description", content: "PANME admin user directory and wallet management." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminPage,
});

type UserRow = {
  user_id: string;
  email: string;
  phone: string;
  full_name: string;
  balance: number;
  created_at: string;
};

function AdminPage() {
  const checkFn = useServerFn(adminCheck);
  const listFn = useServerFn(adminListUsers);
  const adjustFn = useServerFn(adminAdjustWallet);
  const passbookFn = useServerFn(adminUserPassbook);
  const [passbookUser, setPassbookUser] = useState<UserRow | null>(null);
  const loadPassbook = useCallback((request: { userId: string; page: number }) => passbookFn({ data: request }), [passbookFn]);
  const getChargeFn = useServerFn(adminGetPanCharge);
  const setChargeFn = useServerFn(adminSetPanCharge);
  const getMinTopupFn = useServerFn(adminGetMinTopup);
  const setMinTopupFn = useServerFn(adminSetMinTopup);
  const getApkFn = useServerFn(adminGetApk);
  const setApkFn = useServerFn(adminSetApk);
  const deleteApkFn = useServerFn(adminDeleteApk);

  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<null | boolean>(null);
  const [accessError, setAccessError] = useState(false);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  useSectionLoading(pageLoading || loading);
  const [charge, setCharge] = useState<number>(100);
  const [chargeInput, setChargeInput] = useState<string>("100");
  const [savingCharge, setSavingCharge] = useState(false);
  const [minTopup, setMinTopup] = useState<number>(1);
  const [minTopupInput, setMinTopupInput] = useState<string>("1");
  const [savingMin, setSavingMin] = useState(false);
  const [settingTab, setSettingTab] = useState<"charge" | "minTopup" | "apk" | "gateway">("charge");
  const getGatewayFn = useServerFn(getWalletGateway);
  const saveGatewayFn = useServerFn(setWalletGateway);
  const [gateway, setGateway] = useState<WalletGateway>("autoupi");
  const [gatewayChoice, setGatewayChoice] = useState<WalletGateway>("autoupi");
  const [savingGateway, setSavingGateway] = useState(false);
  // APK (Android app) state
  const [apkUrl, setApkUrl] = useState("");
  const [apkPath, setApkPath] = useState("");
  const [apkUpdatedAt, setApkUpdatedAt] = useState<string | null>(null);
  const [apkBusy, setApkBusy] = useState<"" | "upload" | "delete">("");

  const load = async (requestedPage = page, requestedSearch = activeSearch) => {
    setLoading(true);
    try {
      const r = await listFn({ data: { search: requestedSearch, page: requestedPage } });
      setUsers(r.users);
      setTotal(r.total);
      setPage(r.page);
      setActiveSearch(requestedSearch);
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Error", text: e?.message || "Failed" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        await initializeAdminPage({
          check: checkFn,
          onAccess: setAllowed,
          load: async () => {
            const results = await Promise.allSettled([
              getChargeFn().then(c => { setCharge(c.amount); setChargeInput(String(c.amount)); }),
              getMinTopupFn().then(m => { setMinTopup(m.amount); setMinTopupInput(String(m.amount)); }),
              getApkFn().then(a => { setApkUrl(a.url); setApkPath(a.path); }),
              getGatewayFn().then(g => { setGateway(g.gateway); setGatewayChoice(g.gateway); }),
              load(),
            ]);
            const failure = results.find(result => result.status === "rejected");
            if (failure?.status === "rejected") throw failure.reason;
          },
          onError: (error) => {
            setAccessError(true);
            Swal.fire({ icon: "error", title: "Could not load Admin", text: error instanceof Error ? error.message : "Please try again" });
          },
        });
      } finally {
        setPageLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAdjust = async (u: UserRow, type: "credit" | "debit") => {
    const { value: formValues } = await Swal.fire({
      titleText: `${type === "credit" ? "Credit" : "Debit"} wallet — ${u.email}`,
      html: `
        <div style="text-align:left">
          <div>Current balance: <b>₹${Number(u.balance).toFixed(2)}</b></div>
          <br/>
          <input id="adj-amount" type="number" min="1" step="0.01" placeholder="Amount in ₹" class="swal2-input" />
          <input id="adj-note" type="text" maxlength="200" placeholder="Note (reason)" class="swal2-input" />
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: type === "credit" ? "Credit" : "Debit",
      preConfirm: () => {
        const amount = Number((document.getElementById("adj-amount") as HTMLInputElement).value);
        const note = (document.getElementById("adj-note") as HTMLInputElement).value;
        if (!amount || amount <= 0) {
          Swal.showValidationMessage("Valid amount enter karo");
          return false;
        }
        return { type, amount, note };
      },
    });
    if (!formValues) return;
    try {
      const r = await adjustFn({ data: { userId: u.user_id, ...(formValues as any) } });
      await swalSuccess(`Done! New balance: ₹${r.balance.toFixed(2)}`);
      await load();
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    }
  };

  const onSaveCharge = async () => {
    const amt = Number(chargeInput);
    if (!amt || amt <= 0) {
      Swal.fire({ icon: "error", title: "Invalid", text: "Valid amount enter karo" });
      return;
    }
    setSavingCharge(true);
    try {
      const r = await setChargeFn({ data: { amount: amt } });
      setCharge(r.amount);
      await swalSuccess(`PAN charge updated to ₹${r.amount}`);
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setSavingCharge(false);
    }
  };

  const onSaveMin = async () => {
    const amt = Number(minTopupInput);
    if (!amt || amt < 1) {
      Swal.fire({ icon: "error", title: "Invalid", text: "Minimum 1 ya usse zyada enter karo" });
      return;
    }
    setSavingMin(true);
    try {
      const r = await setMinTopupFn({ data: { amount: amt } });
      setMinTopup(r.amount);
      await swalSuccess(`Minimum top-up updated to ₹${r.amount}`);
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setSavingMin(false);
    }
  };

  useEffect(() => {
    if (allowed === false) {
      navigate({ to: "/dashboard", replace: true }).catch(() => {});
    }
  }, [allowed, navigate]);

  if (allowed !== true) {
    if (accessError) return <div className="p-6"><Button onClick={() => window.location.reload()}>Retry</Button></div>;
    return null;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-8 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-[#104e3d]">Admin Panel</h1>
        <p className="text-sm text-gray-600">Wallets adjust karo aur PAN charge manage karo.</p>
      </div>

      {/* Settings — single section with tab toggle */}
      <section className="bg-white rounded-xl shadow-sm border p-5">
        {/* Tab buttons */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => setSettingTab("charge")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
              settingTab === "charge"
                ? "bg-[#104e3d] text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            PANME Charge
          </button>
          <button
            onClick={() => setSettingTab("minTopup")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
              settingTab === "minTopup"
                ? "bg-[#104e3d] text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Minimum Add Money Amount
          </button>
          <Button variant={settingTab === "gateway" ? "default" : "secondary"} onClick={() => setSettingTab("gateway")}>Gateway</Button>
        </div>

        {settingTab === "gateway" && (
          <div className="flex flex-wrap items-end gap-4">
            <fieldset className="flex flex-wrap gap-5" disabled={savingGateway}>
              <legend className="text-sm font-semibold mb-3">Payment Gateway</legend>
              {(["autoupi", "autoupi2", "autoupi3"] as const).map((value) => (
                <label key={value} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="radio" name="wallet-gateway" value={value} checked={gatewayChoice === value} onChange={() => setGatewayChoice(value)} />
                  {value === "autoupi" ? "Auto Upi" : value === "autoupi2" ? "Auto Upi 2" : "Auto Upi 3"}
                  {gateway === value && <span className="text-wallet-credit text-xs font-bold">ACTIVE</span>}
                </label>
              ))}
            </fieldset>
            <Button disabled={savingGateway || gatewayChoice === gateway} onClick={async () => {
              setSavingGateway(true);
              try {
                const result = await saveGatewayFn({ data: { gateway: gatewayChoice } });
                setGateway(result.gateway);
                await swalSuccess("Payment gateway updated");
              } catch (error: any) { Swal.fire({ icon: "error", title: "Failed", text: error?.message || "Could not switch gateway" }); }
              finally { setSavingGateway(false); }
            }}>{savingGateway ? "Saving…" : "Save"}</Button>
          </div>
        )}

        {settingTab === "charge" && (
          <div className="flex items-end gap-3 flex-wrap">
            <div>
              <div className="text-xs text-gray-500">Current</div>
              <div className="text-2xl font-bold">₹{charge.toFixed(2)}</div>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-gray-500">New amount (₹)</label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={chargeInput}
                onChange={(e) => setChargeInput(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#104e3d]"
              />
            </div>
            <button
              onClick={onSaveCharge}
              disabled={savingCharge}
              className="bg-[#104e3d] text-white px-5 py-2 rounded-lg font-semibold disabled:opacity-60 cursor-pointer hover:bg-[#0d3f31] transition-colors"
            >
              {savingCharge ? (
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving…
                </span>
              ) : "Save"}
            </button>
          </div>
        )}

        {settingTab === "minTopup" && (
          <div className="flex items-end gap-3 flex-wrap">
            <div>
              <div className="text-xs text-gray-500">Current</div>
              <div className="text-2xl font-bold">₹{minTopup.toFixed(2)}</div>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-gray-500">New minimum (₹)</label>
              <input
                type="number"
                min={1}
                step="1"
                value={minTopupInput}
                onChange={(e) => setMinTopupInput(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#104e3d]"
              />
            </div>
            <button
              onClick={onSaveMin}
              disabled={savingMin}
              className="bg-[#104e3d] text-white px-5 py-2 rounded-lg font-semibold disabled:opacity-60 cursor-pointer hover:bg-[#0d3f31] transition-colors"
            >
              {savingMin ? (
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving…
                </span>
              ) : "Save"}
            </button>
          </div>
        )}

        {settingTab !== "gateway" && <p className="text-xs text-gray-500 mt-2">
          {settingTab === "charge"
            ? "Next search se naya charge apply hoga."
            : "Users ko wallet me isse kam amount add karne ki ijaazat nahi hogi. Change real-time apply hoga."}
        </p>}
      </section>


      {/* Users */}
      <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-[#104e3d]">Users & Wallets</h2>
            <span className="bg-[#104e3d] text-white text-xs font-semibold px-2 py-0.5 rounded-full">
              {total}
            </span>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && load(1, search)}
              placeholder="Search name / email / phone"
              className="border rounded-lg px-3 py-2 text-sm flex-1 sm:flex-initial sm:w-72 min-w-0"
            />
            <button
              onClick={() => load(1, search)}
              disabled={loading}
              className="bg-[#104e3d] text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors disabled:opacity-60 shrink-0"
            >
              {loading ? "Searching…" : "Search"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[60vh] overflow-y-auto rounded-lg border border-gray-100 scroll-smooth">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="text-left text-gray-600 border-b">
                <th className="py-2 px-2">Name</th>
                <th className="py-2 px-2">Email</th>
                <th className="py-2 px-2">Phone</th>
                <th className="py-2 px-2 text-right">Balance</th>
                <th className="py-2 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!loading && users.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-gray-500">No users</td></tr>
              )}
              {!loading && users.map((u) => (
                <tr key={u.user_id} className="border-b hover:bg-gray-50">
                  <td className="py-2 px-2">{u.full_name || "—"}</td>
                  <td className="py-2 px-2">{u.email}</td>
                  <td className="py-2 px-2">{u.phone || "—"}</td>
                  <td className="py-2 px-2 text-right font-semibold">₹{Number(u.balance).toFixed(2)}</td>
                  <td className="py-2 px-2 text-right">
                    <AdminWalletActions onCredit={() => onAdjust(u, "credit")} onDebit={() => onAdjust(u, "debit")} onPassbook={() => setPassbookUser(u)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {total === 0 ? "0 users" : `${(page - 1) * ADMIN_USERS_PAGE_SIZE + 1}–${Math.min(page * ADMIN_USERS_PAGE_SIZE, total)} of ${total}`}
          </span>
          <nav aria-label="User pages" className="flex items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => load(page - 1)}><ChevronLeft /></Button>
            {adminPageNumbers(page, total).map((number) => (
              <Button key={number} size="icon" variant={number === page ? "default" : "outline"} aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined} disabled={loading} onClick={() => load(number)}>{number}</Button>
            ))}
            <Button variant="outline" size="icon" aria-label="Next page" disabled={loading || page >= Math.ceil(total / ADMIN_USERS_PAGE_SIZE)} onClick={() => load(page + 1)}><ChevronRight /></Button>
          </nav>
        </div>
      </section>
      {passbookUser && <AdminPassbook key={passbookUser.user_id} user={passbookUser} onClose={() => setPassbookUser(null)} load={loadPassbook} />}
    </div>
  );
}
