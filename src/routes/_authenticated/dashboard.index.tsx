import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  CheckCircle2,
  XCircle,
  Wallet as WalletIcon,
  Bell,
  Search,
  Phone,
  Download,
  FilePlus,
  FilePen,
  FileSpreadsheet,
} from "lucide-react";
import { useSectionLoading } from "@/components/SectionLoading";
import { getNotification, getPanFinderVisible } from "@/lib/notification.functions";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  component: Home,
});

const BRAND = "#0f5d4a";

const G_BRAND = `linear-gradient(135deg, #0d4a3c 0%, ${BRAND} 100%)`;
const G_GREEN = "linear-gradient(135deg, #065f46 0%, #10b981 100%)";
const G_RED = "linear-gradient(135deg, #7f1d1d 0%, #ef4444 100%)";

const QUICK_LINKS: {
  label: string;
  icon: any;
  to: string;
  external?: boolean;
  gradient: string;
}[] = [
  { label: "PANME", icon: Search, to: "/dashboard/pan-finder", gradient: G_BRAND },
  {
    label: "Update Mobile",
    icon: Phone,
    to: "https://onlineservices.proteantech.in/paam/endUserAddressUpdate.html",
    external: true,
    gradient: G_GREEN,
  },
  {
    label: "Download PAN",
    icon: Download,
    to: "https://onlineservices.proteantech.in/paam/requestAndDownloadEPAN.html",
    external: true,
    gradient: G_BRAND,
  },
  { label: "New Pan", icon: FilePlus, to: "https://panmeai.in", external: true, gradient: G_GREEN },
  { label: "Update Pan", icon: FilePen, to: "https://panmeai.in", external: true, gradient: G_GREEN },
  {
    label: "GST Create",
    icon: FileSpreadsheet,
    to: "https://www.panmeai.in/dashboard/gst",
    external: true,
    gradient: G_BRAND,
  },
];


function Home() {
  const [stats, setStats] = useState({ success: 0, rejected: 0, balance: 0 });
  const [loading, setLoading] = useState(true);
  const [notif, setNotif] = useState<{ enabled: boolean; banner: string; version: number } | null>(null);
  const [showNotif, setShowNotif] = useState(false);
  const [closingNotif, setClosingNotif] = useState(false);
  const getNotifFn = useServerFn(getNotification);
  const pfVisibleFn = useServerFn(getPanFinderVisible);
  const [pfVisible, setPfVisible] = useState(false);
  const [visibilityLoading, setVisibilityLoading] = useState(true);
  const [notificationLoading, setNotificationLoading] = useState(true);
  useSectionLoading(loading);
  useSectionLoading(visibilityLoading);
  useSectionLoading(notificationLoading);

  // PANME quick link visibility (admin controlled, real-time)
  useEffect(() => {
    const load = () => {
      pfVisibleFn()
        .then((r) => setPfVisible(r.visible !== false))
        .catch(() => {})
        .finally(() => setVisibilityLoading(false));
    };
    load();
    const channel = supabase
      .channel("home_quicklink_panfinder_visible")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, (payload: any) => {
        const key = (payload?.new as any)?.key ?? (payload?.old as any)?.key;
        if (key === "panfinder_visible" || key === "panfinder_visible_version") load();
      })
      .subscribe();
    const t = setInterval(load, 20000);
    return () => {
      clearInterval(t);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  useEffect(() => {
    (async () => {
      try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const [{ count: succ }, { count: rej }, { data: w }] = await Promise.all([
        supabase.from("pan_searches").select("*", { count: "exact", head: true }).eq("user_id", u.user.id).eq("status", "success"),
        supabase.from("pan_searches").select("*", { count: "exact", head: true }).eq("user_id", u.user.id).eq("status", "rejected"),
        supabase.from("wallets").select("balance").eq("user_id", u.user.id).maybeSingle(),
      ]);
      setStats({ success: succ ?? 0, rejected: rej ?? 0, balance: Number(w?.balance ?? 0) });
      } finally { setLoading(false); }
    })();

  }, []);

  // Notification banner: fetch + realtime + 1s delayed popup
  useEffect(() => {
    let cancelled = false;
    let popupTimer: ReturnType<typeof setTimeout> | null = null;

    const load = async () => {
      try {
        const n = await getNotifFn();
        if (cancelled) return;
        setNotif(n);
        if (n.enabled && n.banner) {
          if (popupTimer) clearTimeout(popupTimer);
          popupTimer = setTimeout(() => {
            if (!cancelled) setShowNotif(true);
          }, 1000);
        } else {
          setShowNotif(false);
        }
      } catch {
        // silent
      } finally {
        if (!cancelled) setNotificationLoading(false);
      }
    };

    load();

    const channel = supabase
      .channel("app_settings_notif")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_settings" },
        (payload: any) => {
          const key = payload?.new?.key ?? payload?.old?.key;
          if (key === "notif_enabled" || key === "notif_banner" || key === "notif_version") {
            load();
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      if (popupTimer) clearTimeout(popupTimer);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hide popup immediately if admin disables while it's open
  useEffect(() => {
    if (!notif?.enabled || !notif?.banner) setShowNotif(false);
  }, [notif?.enabled, notif?.banner]);


  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto animate-in fade-in duration-500">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-4 sm:mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {!loading && (
          <>
            <StatCard
              icon={<CheckCircle2 className="w-6 h-6" />}
              label="Total Success PAN"
              value={stats.success}
              gradient="linear-gradient(135deg, #065f46 0%, #10b981 100%)"
              delay={0}
            />
            <StatCard
              icon={<XCircle className="w-6 h-6" />}
              label="Rejected PAN"
              value={stats.rejected}
              gradient="linear-gradient(135deg, #7f1d1d 0%, #ef4444 100%)"
              delay={100}
            />
            <StatCard
              icon={<WalletIcon className="w-6 h-6" />}
              label="Wallet Balance"
              value={`₹ ${stats.balance.toFixed(2)}`}
              gradient={`linear-gradient(135deg, #0d4a3c 0%, ${BRAND} 100%)`}
              delay={200}
            />
          </>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Quick Link</h2>
          <span className="text-xs text-slate-500">Tap to open</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {QUICK_LINKS.filter((q) => pfVisible || q.label !== "PANME").map((q, i) => (
            <QuickCard key={q.label} {...q} delay={i * 70} />
          ))}
        </div>
      </div>


      {(showNotif || closingNotif) && notif?.banner && !notif.banner.startsWith("data:") && (
        <div
          className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${
            closingNotif ? "animate-out fade-out duration-200" : "animate-in fade-in duration-200"
          }`}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden ${
              closingNotif ? "animate-out zoom-out-95 fade-out duration-200" : "animate-in zoom-in-95 duration-200"
            }`}
          >
            <div className="bg-gradient-to-r from-[#104e3d] to-[#1a7a5e] px-5 py-4 flex items-center gap-2 text-white">
              <Bell className="w-5 h-5" />
              <span className="font-bold text-lg">Notification</span>
            </div>
            <div className="p-6 bg-gradient-to-b from-white to-emerald-50/40 max-h-[60vh] overflow-y-auto">
              <p className="text-gray-800 text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words">
                {notif.banner}
              </p>
            </div>
            <div className="p-4 flex justify-center border-t bg-white">
              <button
                onClick={() => {
                  setClosingNotif(true);
                  setShowNotif(false);
                  setTimeout(() => setClosingNotif(false), 200);
                }}
                className="bg-[#104e3d] text-white px-10 py-2.5 rounded-lg font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, gradient, delay }: { icon: React.ReactNode; label: string; value: any; gradient: string; delay: number }) {
  return (
    <div
      className="group relative rounded-xl p-5 text-white shadow-lg overflow-hidden cursor-default transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl animate-in fade-in slide-in-from-bottom-3"
      style={{ background: gradient, animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      <div
        aria-hidden
        className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125"
      />
      <div className="relative flex items-center gap-3 mb-3">
        <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-white/20 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
          {icon}
        </div>
        <div className="text-sm font-semibold opacity-90">{label}</div>
      </div>
      <div className="relative text-3xl font-extrabold tracking-tight">{value}</div>
    </div>
  );
}

function QuickCard({
  label,
  icon: Icon,
  to,
  external,
  gradient,
  delay,
}: {
  label: string;
  icon: any;
  to: string;
  external?: boolean;
  gradient: string;
  delay: number;
}) {
  const inner = (
    <div
      className="group relative rounded-xl p-3 sm:p-4 h-[76px] sm:h-[84px] text-white shadow-md overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl animate-in fade-in slide-in-from-bottom-3"
      style={{ background: gradient, animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      <div
        aria-hidden
        className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125"
      />
      <div className="relative flex items-center gap-2.5 h-full">
        <div className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-white/20 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
          <Icon className="w-5 h-5" />
        </div>
        <div className="text-[13px] sm:text-sm font-bold leading-tight">{label}</div>
      </div>
    </div>
  );

  if (external) {
    return (
      <a href={to} target="_blank" rel="noopener noreferrer" className="block">
        {inner}
      </a>
    );
  }
  return (
    <Link to={to} reloadDocument className="block">
      {inner}
    </Link>
  );
}

