import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Lock, Send, CheckCircle2, Loader2, ExternalLink, Bell, Wallet, KeyRound, ShieldCheck } from "lucide-react";
import { changePassword, getTelegramStatus } from "@/lib/profile.functions";
import { swalSuccess, swalError } from "@/lib/swal";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/profile")({
  component: ProfilePage,
});

const BRAND = "#0f5d4a";

type TgStatus = Awaited<ReturnType<typeof getTelegramStatus>>;

function ProfilePage() {
  return (
    <div className="min-h-full bg-[#e3f1ea] p-3 md:p-5">
      <div className="max-w-2xl mx-auto space-y-3">
        <header>
          <h1 className="text-xl md:text-2xl font-extrabold text-[#0f3a2f]">Profile</h1>
          <p className="text-xs text-[#0f3a2f]/70">Manage your security and notification channels.</p>
        </header>

        <PasswordCard />
        <TelegramCard />
      </div>
    </div>
  );
}


function PasswordCard() {
  const change = useServerFn(changePassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return swalError("New password must be at least 8 characters.");
    if (next !== confirm) return swalError("New password and confirmation do not match.");
    if (next === current) return swalError("New password must be different from current.");
    setSubmitting(true);
    try {
      await change({ data: { currentPassword: current, newPassword: next } });
      setCurrent(""); setNext(""); setConfirm("");
      await swalSuccess("Password updated successfully!");
    } catch (err: any) {
      await swalError(err?.message || "Could not update password");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[#0f5d4a]/10 overflow-hidden">
      <header className="px-4 py-2.5 border-b border-[#0f5d4a]/10 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-full grid place-items-center text-white" style={{ background: BRAND }}>
          <Lock className="w-3.5 h-3.5" />
        </div>
        <div>
          <h2 className="font-extrabold text-sm text-[#0f3a2f]">Change Password</h2>
          <p className="text-[0.7rem] text-[#0f3a2f]/60 leading-none">Use a strong password you don't use elsewhere.</p>
        </div>
      </header>
      <form onSubmit={submit} className="p-4 space-y-3">
        <Field label="Current password" value={current} onChange={setCurrent} type="password" autoComplete="current-password" />
        <Field label="New password" value={next} onChange={setNext} type="password" autoComplete="new-password" hint="At least 8 characters" />
        <Field label="Confirm new password" value={confirm} onChange={setConfirm} type="password" autoComplete="new-password" />
        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-white text-sm font-semibold disabled:opacity-60 cursor-pointer transition-all hover:brightness-110"
          style={{ background: BRAND }}
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
          {submitting ? "Updating..." : "Update password"}
        </button>
      </form>
    </section>
  );
}


function Field({ label, value, onChange, type = "text", autoComplete, hint }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[#0f3a2f]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="mt-1 w-full rounded-lg border border-[#0f5d4a]/20 bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#0f5d4a]/40"
        required
      />
      {hint && <span className="block mt-0.5 text-[0.7rem] text-[#0f3a2f]/55">{hint}</span>}
    </label>
  );
}


function TelegramCard() {
  const getStatus = useServerFn(getTelegramStatus);
  const [status, setStatus] = useState<TgStatus | null>(null);
  const [loading, setLoading] = useState(true);
  useSectionLoading(loading);
  const [polling, setPolling] = useState(false);
  const pollRef = useRef<number | null>(null);

  const load = async () => {
    try {
      const s = await getStatus();
      setStatus(s);
      return s;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    (async () => { await load(); setLoading(false); })();
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
  }, []);

  const startConnect = async () => {
    const s = status ?? (await load());
    if (!s) return;
    if (s.status === "linked") return;
    if ("linkUrl" in s && s.linkUrl) {
      window.open(s.linkUrl, "_blank", "noopener");
    }
    if (polling) return;
    setPolling(true);
    const started = Date.now();
    pollRef.current = window.setInterval(async () => {
      const fresh = await load();
      if (fresh?.status === "linked") {
        if (pollRef.current) window.clearInterval(pollRef.current);
        pollRef.current = null;
        setPolling(false);
        swalSuccess("Telegram connected! You'll receive real-time alerts.");
      } else if (Date.now() - started > 120_000) {
        if (pollRef.current) window.clearInterval(pollRef.current);
        pollRef.current = null;
        setPolling(false);
      }
    }, 3000) as unknown as number;
  };

  const linked = status?.status === "linked";

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[#0f5d4a]/10 overflow-hidden">
      <header className="px-4 py-2.5 border-b border-[#0f5d4a]/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full grid place-items-center text-white" style={{ background: "#229ED9" }}>
            <Send className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="font-extrabold text-sm text-[#0f3a2f]">Telegram Notifications</h2>
            <p className="text-[0.7rem] text-[#0f3a2f]/60 leading-none">Real-time alerts on your phone — connect once.</p>
          </div>
        </div>
        {!loading && <StatusBadge state={linked ? "linked" : polling ? "pending" : "off"} />}
      </header>

      <div className="p-4 space-y-3">
        {loading ? null : linked ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0f5d4a]/5 border border-[#0f5d4a]/15">
              <CheckCircle2 className="w-4 h-4 text-[#0f5d4a] mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#0f3a2f]">Connected{status?.username ? ` as @${status.username}` : ""}</p>
                <p className="text-[0.7rem] text-[#0f3a2f]/60">
                  Chat ID ••••{String(status?.chatId ?? "").slice(-4)}
                  {status?.linkedAt && ` · linked ${new Date(status.linkedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`}
                </p>
              </div>
            </div>
            <BenefitList />
          </div>
        ) : (
          <div className="space-y-3">
            <ol className="space-y-1 text-xs text-[#0f3a2f]/85">
              <li><b>1.</b> Tap the button below to open our bot in Telegram.</li>
              <li><b>2.</b> Press <b>Start</b> in the chat.</li>
              <li><b>3.</b> Come back — this card will turn green automatically.</li>
            </ol>
            <button
              onClick={startConnect}
              disabled={polling}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-white text-sm font-semibold disabled:opacity-80 cursor-pointer transition-all hover:brightness-110"
              style={{ background: "#229ED9" }}
            >
              {polling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {polling ? "Waiting for Start in Telegram..." : "Open Telegram & Connect"}
              {!polling && <ExternalLink className="w-3 h-3 opacity-80" />}
            </button>
            <BenefitList />
          </div>
        )}
      </div>
    </section>
  );
}


function StatusBadge({ state }: { state: "loading" | "linked" | "pending" | "off" }) {
  const map = {
    loading: { dot: "bg-slate-300", label: "Checking...", cls: "bg-slate-100 text-slate-600" },
    linked:  { dot: "bg-emerald-500 animate-pulse", label: "Live", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    pending: { dot: "bg-amber-500 animate-pulse", label: "Waiting", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    off:     { dot: "bg-slate-400", label: "Off", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  }[state];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-semibold border ${map.cls}`}>
      <span className={`w-1 h-1 rounded-full ${map.dot}`} />
      {map.label}
    </span>
  );
}

function BenefitList() {
  const items = [
    { icon: ShieldCheck, label: "Login & Reset OTPs" },
    { icon: Wallet, label: "Wallet transactions" },
    { icon: Bell, label: "Instant delivery" },
  ];
  return (
    <ul className="grid grid-cols-3 gap-1.5">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-[#0f5d4a]/5 border border-[#0f5d4a]/10">
          <it.icon className="w-3 h-3 text-[#0f5d4a] shrink-0" />
          <span className="text-[0.65rem] font-medium text-[#0f3a2f] leading-tight">{it.label}</span>
        </li>
      ))}
    </ul>
  );
}

