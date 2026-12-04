import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { LayoutGrid, Wallet, Search, List, LogOut, Headset, Shield, Menu, UserCircle2, FileText, ScrollText, Bell, Network, History, FileSpreadsheet, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { swalSuccess } from "@/lib/swal";
import panLogo from "@/assets/pan-logo.asset.json";
import { adminCheck } from "@/lib/admin.functions";
import { getPanFinderVisible } from "@/lib/notification.functions";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardLayout,
});

function DashboardLayout() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const checkFn = useServerFn(adminCheck);
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pfVisibleFn = useServerFn(getPanFinderVisible);
  const [pfVisible, setPfVisible] = useState(false);
  const [adminLoading, setAdminLoading] = useState(true);
  const [visibilityLoading, setVisibilityLoading] = useState(true);
  useSectionLoading(adminLoading);
  useSectionLoading(visibilityLoading);

  useEffect(() => {
    checkFn().then((r) => setIsAdmin(!!r.isAdmin)).catch(() => setIsAdmin(false)).finally(() => setAdminLoading(false));
  }, [checkFn]);

  // PAN Finder sidebar visibility (admin controlled, real-time)
  useEffect(() => {
    const load = () => {
      pfVisibleFn()
        .then((r) => setPfVisible(r.visible !== false))
        .catch(() => {})
        .finally(() => setVisibilityLoading(false));
    };
    load();
    const channel = supabase
      .channel("app_settings_panfinder_visible")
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

  // Close drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [path]);


  const logout = async () => {
    await supabase.auth.signOut();
    await swalSuccess("Logged out successfully!");
    navigate({ to: "/auth" }).catch(() => {});
  };

  // mobileHidden = items that should be hidden on phones (per user request)
  const nav = [
    { to: "/dashboard", label: "Home", icon: LayoutGrid, exact: true, mobileHidden: true },
    { to: "/dashboard/wallet", label: "Wallet", icon: Wallet },

    ...(pfVisible ? [{ to: "/dashboard/pan-finder", label: "PANME", icon: Search }] : []),
    { to: "/dashboard/pan-services", label: "Pan Services", icon: FileText },
    { to: "https://www.panmeai.in/dashboard/gst", label: "GST Create", icon: FileSpreadsheet, external: true, badge: "New" },
    { to: "/dashboard/pan-list", label: "PAN List", icon: List, mobileHidden: true },
    { to: "/dashboard/transactions", label: "History", icon: Clock },
    { to: "/dashboard/profile", label: "Profile", icon: UserCircle2 },
    { to: "/dashboard/support", label: "Support", icon: Headset },
    ...(isAdmin ? [{ to: "/dashboard/admin", label: "Admin", icon: Shield }] : []),
    ...(isAdmin ? [{ to: "/dashboard/admin-logs", label: "Logs", icon: ScrollText }] : []),
    ...(isAdmin ? [{ to: "/dashboard/notification", label: "Notification", icon: Bell }] : []),
    ...(isAdmin ? [{ to: "/dashboard/api-route", label: "Api Route", icon: Network }] : []),
    ...(isAdmin ? [{ to: "/dashboard/history", label: "History", icon: History }] : []),



  ];

  const isActive = (to: string, exact?: boolean) => (exact ? path === to : path.startsWith(to));

  const NavList = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 min-h-0">
      {nav
        .filter((n) => !(mobile && n.mobileHidden))
        .map((n) => {
          const external = "external" in n && n.external;
          const active = external ? false : isActive(n.to, n.exact);
          const Icon = n.icon;
          const Cmp: any = external ? "a" : Link;
          const linkProps: any = external
            ? { href: n.to, target: "_blank", rel: "noopener noreferrer" }
            : { to: n.to, reloadDocument: true };
          return (
            <Cmp
              key={n.to}
              {...linkProps}
              className="group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold overflow-hidden transition-all duration-300 hover:translate-x-1"
              style={active ? { background: "rgba(255,255,255,0.12)", color: "#fff" } : { color: "rgba(255,255,255,0.85)" }}
            >
              <span
                className="absolute inset-y-0 left-0 w-1 rounded-r-full transition-all duration-300 group-hover:w-1.5"
                style={{ background: active ? "#4ade80" : "transparent" }}
              />
              <span
                aria-hidden
                className="absolute inset-0 -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out"
                style={{ background: "rgba(255,255,255,0.08)", opacity: active ? 0 : 1 }}
              />
              <Icon className="w-5 h-5 relative z-10 transition-transform duration-300 group-hover:scale-110" />
              <span className="relative z-10">{n.label}</span>
              {"badge" in n && n.badge ? (
                <span className="relative z-10 ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-400 text-[#104e3d] uppercase tracking-wide">
                  {n.badge}
                </span>
              ) : null}
            </Cmp>
          );
        })}
    </nav>
  );

  const SidebarInner = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="h-full flex flex-col bg-[#104e3d]">
      <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
        <img
          src={panLogo.url}
          alt="PANME"
          className="w-10 h-10 rounded-full object-cover ring-2 ring-white/30 transition-transform duration-300 hover:scale-110 hover:rotate-6"
        />
        <span className="text-lg font-extrabold text-white">PANME</span>
      </div>

      <NavList mobile={mobile} />

      <div className="p-3 border-t border-white/10">
        <button
          onClick={logout}
          className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-red-300 hover:bg-red-500/10 cursor-pointer transition-all duration-300 hover:translate-x-1"
        >
          <LogOut className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen flex bg-[#e3f1ea] overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="dashboard-desktop-sidebar hidden md:flex w-64 shrink-0 h-full border-r border-white/10 flex-col">
        <SidebarInner />
      </aside>

      {/* Mobile column: top bar + scrollable content */}
      <div className="flex-1 h-full flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden shrink-0 h-14 flex items-center justify-between px-3 bg-[#104e3d] text-white border-b border-white/10">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <Menu className="w-6 h-6" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 border-none bg-[#104e3d]">
              <SidebarInner mobile />
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <img src={panLogo.url} alt="" className="w-8 h-8 rounded-full ring-2 ring-white/30" />
            <span className="font-extrabold">PANME</span>
          </div>
          <div className="w-10" />
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
