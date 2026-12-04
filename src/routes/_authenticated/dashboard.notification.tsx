import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  adminCheck,
  adminGetNotification,
  adminSetNotificationEnabled,
  adminSetNotificationBanner,
  adminGetPanFinder,
  adminSetPanFinderEnabled,
  adminSetPanFinderMessage,
  adminGetPanFinderVisible,
  adminSetPanFinderVisible,
  adminGetSupportNumber,
  adminSetSupportNumber,
  adminGetSweetSettings,
  adminSetSweetToggle,
  adminSetSweetSong,
  adminDeleteSweetSong,
  adminGetRegistrationFee,
  adminSetRegistrationFee,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { swalSuccess } from "@/lib/swal";
import Swal from "sweetalert2";
import { Save, Power, PowerOff, Trash2, Phone, Eye, EyeOff, Flower2, Music, Upload } from "lucide-react";
import { useSectionLoading } from "@/components/SectionLoading";

export const Route = createFileRoute("/_authenticated/dashboard/notification")({
  component: NotificationAdminPage,
});

const MAX_LEN = 2000;
const MAX_LEN_PF = 2000;

type Tab = "notification" | "panfinder" | "support" | "sweet" | "registration";


function NotificationAdminPage() {
  const checkFn = useServerFn(adminCheck);
  const getFn = useServerFn(adminGetNotification);
  const setEnabledFn = useServerFn(adminSetNotificationEnabled);
  const setBannerFn = useServerFn(adminSetNotificationBanner);
  const getPfFn = useServerFn(adminGetPanFinder);
  const setPfEnabledFn = useServerFn(adminSetPanFinderEnabled);
  const setPfMessageFn = useServerFn(adminSetPanFinderMessage);
  const getPfVisFn = useServerFn(adminGetPanFinderVisible);
  const setPfVisFn = useServerFn(adminSetPanFinderVisible);
  const getSnFn = useServerFn(adminGetSupportNumber);
  const setSnFn = useServerFn(adminSetSupportNumber);
  const getSweetFn = useServerFn(adminGetSweetSettings);
  const setSweetToggleFn = useServerFn(adminSetSweetToggle);
  const setSweetSongFn = useServerFn(adminSetSweetSong);
  const delSweetSongFn = useServerFn(adminDeleteSweetSong);
  const getRegFeeFn = useServerFn(adminGetRegistrationFee);
  const setRegFeeFn = useServerFn(adminSetRegistrationFee);

  const [allowed, setAllowed] = useState<null | boolean>(null);
  const [pageLoading, setPageLoading] = useState(true);
  useSectionLoading(pageLoading);
  const [tab, setTab] = useState<Tab>("notification");

  // Notification state
  const [enabled, setEnabled] = useState(false);
  const [saved, setSaved] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingText, setSavingText] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // PAN Finder gate state
  const [pfEnabled, setPfEnabled] = useState(true);
  const [pfSaved, setPfSaved] = useState("");
  const [pfText, setPfText] = useState("");
  const [pfSaving, setPfSaving] = useState(false);
  const [pfSavingText, setPfSavingText] = useState(false);
  const [pfDeleting, setPfDeleting] = useState(false);

  // PAN Finder sidebar visibility state
  const [pfVisible, setPfVisible] = useState(true);
  const [pfVisSaving, setPfVisSaving] = useState(false);

  // Support number state
  const [snSaved, setSnSaved] = useState("");
  const [snValue, setSnValue] = useState("");
  const [snSaving, setSnSaving] = useState(false);

  // Sweet (Independence Day) state
  const [swFlowers, setSwFlowers] = useState(false);
  const [swSong, setSwSong] = useState(false);
  const [swSongUrl, setSwSongUrl] = useState("");
  const [swBusy, setSwBusy] = useState<"" | "flowers" | "song" | "upload" | "delete">("");

  // Registration charge
  const [regEnabled, setRegEnabled] = useState(false);
  const [regAmount, setRegAmount] = useState(99);
  const [regInput, setRegInput] = useState("99");
  const [regBusy, setRegBusy] = useState<"" | "toggle" | "amount">("");

  useEffect(() => {
    (async () => {
      try {
        const r = await checkFn();
        setAllowed(r.isAdmin);
        if (r.isAdmin) {
          const [n, pf, sn, pv] = await Promise.all([getFn(), getPfFn(), getSnFn(), getPfVisFn()]);
          setEnabled(n.enabled);
          const val = typeof n.banner === "string" && !n.banner.startsWith("data:") ? n.banner : "";
          setSaved(val);
          setText(val);
          setPfEnabled(pf.enabled);
          setPfSaved(pf.message);
          setPfText(pf.message);
          setSnSaved(sn.number);
          setSnValue(sn.number);
          setPfVisible(pv.visible !== false);
          try {
            const sw = await getSweetFn();
            setSwFlowers(sw.flowers);
            setSwSong(sw.song);
            setSwSongUrl(sw.songUrl);
          } catch {
            /* ignore */
          }
          try {
            const rf = await getRegFeeFn();
            setRegEnabled(rf.enabled);
            setRegAmount(rf.amount);
            setRegInput(String(rf.amount));
          } catch {
            /* ignore */
          }
        }

      } catch {
        setAllowed(false);
      } finally {
        setPageLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sweetToggle = async (kind: "flowers" | "song") => {
    const cur = kind === "flowers" ? swFlowers : swSong;
    const next = !cur;
    if (kind === "song" && next && !swSongUrl) {
      Swal.fire({ icon: "error", title: "No song", text: "Pehle ek song upload karo." });
      return;
    }
    const label = kind === "flowers" ? "Flowers" : "Song";
    const r = await Swal.fire({
      title: `${label} ${next ? "enable" : "disable"} karna hai?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: next ? "Enable" : "Disable",
      confirmButtonColor: "#0f5d4a",
      draggable: true,
    });
    if (!r.isConfirmed) return;
    setSwBusy(kind);
    try {
      await setSweetToggleFn({ data: { kind, enabled: next } });
      if (kind === "flowers") setSwFlowers(next);
      else setSwSong(next);
      await swalSuccess(`${label} ${next ? "enabled" : "disabled"}`);
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setSwBusy("");
    }
  };

  const uploadSong = async (file: File) => {
    if (!file.type.startsWith("audio/")) {
      Swal.fire({ icon: "error", title: "Invalid file", text: "Sirf audio file upload karo." });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      Swal.fire({ icon: "error", title: "Too big", text: "Max 15MB audio allowed." });
      return;
    }
    const r = await Swal.fire({
      title: "Song upload karna hai?",
      text: "Purana song replace ho jayega.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Upload",
      confirmButtonColor: "#0f5d4a",
      draggable: true,
    });
    if (!r.isConfirmed) return;
    setSwBusy("upload");
    try {
      const ext = (file.name.split(".").pop() || "mp3").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `song-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("sweet-audio")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw new Error(upErr.message);
      const res = await setSweetSongFn({ data: { path } });
      setSwSongUrl(res.songUrl);
      await swalSuccess("Song uploaded");
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Upload failed", text: e?.message || "Error" });
    } finally {
      setSwBusy("");
    }
  };

  const deleteSong = async () => {
    const r = await Swal.fire({
      title: "Song delete karna hai?",
      text: "File Supabase Storage se permanently delete ho jayegi.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#dc2626",
      draggable: true,
    });
    if (!r.isConfirmed) return;
    setSwBusy("delete");
    try {
      await delSweetSongFn();
      setSwSongUrl("");
      setSwSong(false);
      await swalSuccess("Song deleted");
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Delete failed", text: e?.message || "Error" });
    } finally {
      setSwBusy("");
    }
  };

  const toggle = async () => {
    setSaving(true);
    try {
      const r = await setEnabledFn({ data: { enabled: !enabled } });
      setEnabled(r.enabled);
      await swalSuccess(r.enabled ? "Notification enabled" : "Notification disabled");
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setSaving(false);
    }
  };

  const saveText = async () => {
    const val = text.trim();
    if (!val) {
      Swal.fire({ icon: "error", title: "Empty", text: "Kuch text likho pehle." });
      return;
    }
    setSavingText(true);
    try {
      await setBannerFn({ data: { banner: val } });
      setSaved(val);
      await swalSuccess("Notification saved");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Save failed", text: err?.message || "Error" });
    } finally {
      setSavingText(false);
    }
  };

  const deleteText = async () => {
    const r = await Swal.fire({
      icon: "warning",
      title: "Delete notification?",
      text: "Ye text permanently database se delete ho jayega.",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });
    if (!r.isConfirmed) return;
    setDeleting(true);
    try {
      await setBannerFn({ data: { banner: "" } });
      setSaved("");
      setText("");
      await swalSuccess("Notification deleted");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Delete failed", text: err?.message || "Error" });
    } finally {
      setDeleting(false);
    }
  };

  const togglePf = async () => {
    setPfSaving(true);
    try {
      const r = await setPfEnabledFn({ data: { enabled: !pfEnabled } });
      setPfEnabled(r.enabled);
      await swalSuccess(r.enabled ? "PAN Finder enabled" : "PAN Finder disabled");
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setPfSaving(false);
    }
  };

  const togglePfVisible = async () => {
    const next = !pfVisible;
    const c = await Swal.fire({
      icon: "warning",
      title: next ? "Sidebar me dikhayein?" : "Sidebar se hide karein?",
      text: next
        ? "PAN Finder link sabhi users ke sidebar me wapas dikhega."
        : "PAN Finder link sabhi users ke sidebar/menu se turant hide ho jayega.",
      showCancelButton: true,
      confirmButtonText: next ? "Yes, show" : "Yes, hide",
      cancelButtonText: "Cancel",
      confirmButtonColor: next ? "#0f5d4a" : "#dc2626",
    });
    if (!c.isConfirmed) return;
    setPfVisSaving(true);
    try {
      const r = await setPfVisFn({ data: { visible: next } });
      setPfVisible(!!r.visible);
      await swalSuccess(r.visible ? "PAN Finder sidebar me visible hai" : "PAN Finder sidebar se hide ho gaya");
    } catch (e: any) {
      Swal.fire({ icon: "error", title: "Failed", text: e?.message || "Error" });
    } finally {
      setPfVisSaving(false);
    }
  };

  const savePfText = async () => {
    const val = pfText.trim();
    if (!val) {
      Swal.fire({ icon: "error", title: "Empty", text: "Kuch message likho pehle." });
      return;
    }
    setPfSavingText(true);
    try {
      await setPfMessageFn({ data: { message: val } });
      setPfSaved(val);
      await swalSuccess("Message saved");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Save failed", text: err?.message || "Error" });
    } finally {
      setPfSavingText(false);
    }
  };

  const deletePfText = async () => {
    const r = await Swal.fire({
      icon: "warning",
      title: "Delete message?",
      text: "Ye message permanently database se delete ho jayega.",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });
    if (!r.isConfirmed) return;
    setPfDeleting(true);
    try {
      await setPfMessageFn({ data: { message: "" } });
      setPfSaved("");
      setPfText("");
      await swalSuccess("Message deleted");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Delete failed", text: err?.message || "Error" });
    } finally {
      setPfDeleting(false);
    }
  };

  const saveSn = async () => {
    const n = snValue.trim().replace(/[\s-]/g, "");
    if (!/^\+?\d{10,15}$/.test(n)) {
      Swal.fire({ icon: "error", title: "Invalid number", text: "Sahi number daalein, e.g. +919394723921" });
      return;
    }
    setSnSaving(true);
    try {
      const r = await setSnFn({ data: { number: n } });
      setSnSaved(r.number);
      setSnValue(r.number);
      await swalSuccess("Support number updated");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Save failed", text: err?.message || "Error" });
    } finally {
      setSnSaving(false);
    }
  };

  const toggleRegFee = async () => {
    const next = !regEnabled;
    const confirmation = await Swal.fire({
      icon: "question",
      title: next ? "Enable registration charge?" : "Disable registration charge?",
      showCancelButton: true,
      confirmButtonText: next ? "Enable" : "Disable",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#0f5d4a",
    });
    if (!confirmation.isConfirmed) return;
    setRegBusy("toggle");
    try {
      const result = await setRegFeeFn({ data: { enabled: next } });
      setRegEnabled(result.enabled);
      setRegAmount(result.amount);
      setRegInput(String(result.amount));
      await swalSuccess(result.enabled ? "Registration charge enabled" : "Registration charge disabled");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Failed", text: err?.message || "Error" });
    } finally {
      setRegBusy("");
    }
  };

  const saveRegAmount = async () => {
    const amount = Number(regInput);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000) {
      Swal.fire({ icon: "error", title: "Invalid amount", text: "₹1 se ₹100000 ke beech amount daalein." });
      return;
    }
    setRegBusy("amount");
    try {
      const result = await setRegFeeFn({ data: { amount } });
      setRegEnabled(result.enabled);
      setRegAmount(result.amount);
      setRegInput(String(result.amount));
      await swalSuccess("Registration amount updated");
    } catch (err: any) {
      Swal.fire({ icon: "error", title: "Save failed", text: err?.message || "Error" });
    } finally {
      setRegBusy("");
    }
  };



  if (allowed !== true) {
    return null;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-[#104e3d]">Notification</h1>
        <p className="text-sm text-gray-600">Users ko dashboard par popup dikhega jab enabled hoga.</p>
      </div>

      {/* Tab switcher */}
      <div className="inline-flex rounded-lg bg-gray-100 p-1 gap-1 flex-wrap">
        <button
          onClick={() => setTab("notification")}
          className={`px-4 py-2 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
            tab === "notification" ? "bg-[#104e3d] text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Notification
        </button>
        <button
          onClick={() => setTab("panfinder")}
          className={`px-4 py-2 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
            tab === "panfinder" ? "bg-[#104e3d] text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          PANME
        </button>
        <button
          onClick={() => setTab("support")}
          className={`px-4 py-2 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
            tab === "support" ? "bg-[#104e3d] text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Support Number
        </button>
        <button
          onClick={() => setTab("sweet")}
          className={`px-4 py-2 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
            tab === "sweet" ? "bg-[#104e3d] text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Sweet
        </button>
        <button
          onClick={() => setTab("registration")}
          className={`px-4 py-2 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
            tab === "registration" ? "bg-[#104e3d] text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          Registration Charge
        </button>
      </div>

      {tab === "registration" && (
        <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-xs text-gray-500">Status</div>
              <div className={`text-lg font-bold ${regEnabled ? "text-emerald-600" : "text-gray-500"}`}>
                {regEnabled ? `Enabled · ₹${regAmount}` : "Disabled"}
              </div>
              <p className="text-xs text-gray-600 mt-1">
                Enable karne par naya user pehle ₹{regAmount} pay karega, payment success ke baad hi account banega.
                Purane users par koi asar nahi.
              </p>
            </div>
            <button
              onClick={toggleRegFee}
              disabled={regBusy !== ""}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white cursor-pointer transition-colors disabled:opacity-60 ${
                regEnabled ? "bg-gray-600 hover:bg-gray-700" : "bg-[#104e3d] hover:bg-[#0d3f31]"
              }`}
            >
              {regBusy === "toggle" ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : regEnabled ? (
                <PowerOff className="w-4 h-4" />
              ) : (
                <Power className="w-4 h-4" />
              )}
              {regBusy === "toggle" ? "Saving…" : regEnabled ? "Disable" : "Enable"}
            </button>
          </div>

          <div className="border-t pt-4 space-y-3">
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block">
              Registration amount (₹)
            </label>
            <input
              value={regInput}
              onChange={(e) => setRegInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="99"
              className="w-full sm:w-48 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white focus:border-[#104e3d] focus:ring-2 focus:ring-[#104e3d]/20 outline-none px-3 py-2.5 text-sm transition-colors"
            />
            <button
              onClick={saveRegAmount}
              disabled={regBusy !== "" || regInput === "" || Number(regInput) === regAmount}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white bg-[#104e3d] hover:bg-[#0d3f31] cursor-pointer transition-colors disabled:opacity-60"
            >
              {regBusy === "amount" ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {regBusy === "amount" ? "Saving…" : "Save"}
            </button>
          </div>
        </section>
      )}


      {tab === "sweet" && (
        <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5 space-y-5">
          <div>
            <div className="text-sm font-bold text-gray-900">Independence Day mode</div>
            <p className="text-xs text-gray-600">Flowers aur song poori website par real-time on/off.</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {([
              
              { kind: "flowers" as const, label: "Falling Flowers", on: swFlowers, Icon: Flower2 },
              { kind: "song" as const, label: "Background Song", on: swSong, Icon: Music },
            ]).map(({ kind, label, on, Icon }) => (
              <div key={kind} className="rounded-xl border p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#104e3d]">
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-semibold text-gray-900">{label}</span>
                </div>
                <div className={`text-sm font-bold ${on ? "text-emerald-600" : "text-gray-500"}`}>
                  {on ? "Enabled" : "Disabled"}
                </div>
                <button
                  onClick={() => sweetToggle(kind)}
                  disabled={swBusy === kind}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-white cursor-pointer transition-colors disabled:opacity-60 ${
                    on ? "bg-red-600 hover:bg-red-700" : "bg-[#104e3d] hover:bg-[#0d3f31]"
                  }`}
                >
                  {swBusy === kind ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : on ? (
                    <PowerOff className="w-4 h-4" />
                  ) : (
                    <Power className="w-4 h-4" />
                  )}
                  {on ? "Disable" : "Enable"}
                </button>
              </div>
            ))}
          </div>

          <div className="border-t pt-4 space-y-3">
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block">
              Song (ek hi active song)
            </label>
            {swSongUrl ? (
              <audio src={swSongUrl} controls className="w-full" />
            ) : (
              <div className="text-sm text-gray-500">Koi song upload nahi hua hai.</div>
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white bg-[#104e3d] hover:bg-[#0d3f31] cursor-pointer transition-colors">
                {swBusy === "upload" ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {swBusy === "upload" ? "Uploading…" : "Upload song"}
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.currentTarget.value = "";
                    if (f) uploadSong(f);
                  }}
                />
              </label>
              {swSongUrl && (
                <button
                  onClick={deleteSong}
                  disabled={swBusy === "delete"}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white bg-red-600 hover:bg-red-700 cursor-pointer transition-colors disabled:opacity-60"
                >
                  {swBusy === "delete" ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Delete song
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === "support" && (
        <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#104e3d]/10 text-[#104e3d]">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-gray-500">Current number</div>
              <div className="text-lg font-bold text-gray-900">{snSaved || "-"}</div>
            </div>
          </div>

          <div className="border-t pt-4 space-y-3">
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block">
              New support number
            </label>
            <input
              value={snValue}
              onChange={(e) => setSnValue(e.target.value.slice(0, 20))}
              placeholder="+919394723921"
              inputMode="tel"
              className="w-full rounded-lg border border-gray-300 bg-gray-50 focus:bg-white focus:border-[#104e3d] focus:ring-2 focus:ring-[#104e3d]/20 outline-none px-3 py-2.5 text-sm transition-colors"
            />
            <button
              onClick={saveSn}
              disabled={snSaving || snValue.trim() === snSaved}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white bg-[#104e3d] hover:bg-[#0d3f31] cursor-pointer transition-colors disabled:opacity-60"
            >
              {snSaving ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {snSaving ? "Saving…" : "Save"}
            </button>
          </div>
        </section>
      )}


      {tab === "notification" && (
        <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-xs text-gray-500">Status</div>
              <div className={`text-lg font-bold ${enabled ? "text-emerald-600" : "text-gray-500"}`}>
                {enabled ? "Enabled" : "Disabled"}
              </div>
            </div>
            <button
              onClick={toggle}
              disabled={saving}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white cursor-pointer transition-colors disabled:opacity-60 ${
                enabled ? "bg-gray-600 hover:bg-gray-700" : "bg-[#104e3d] hover:bg-[#0d3f31]"
              }`}
            >
              {saving ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : enabled ? (
                <PowerOff className="w-4 h-4" />
              ) : (
                <Power className="w-4 h-4" />
              )}
              {saving ? "Saving…" : enabled ? "Disable" : "Enable"}
            </button>
          </div>

          <div className="border-t pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                Notification text
              </label>
              <span className={`text-xs ${text.length > MAX_LEN ? "text-red-600" : "text-gray-400"}`}>
                {text.length}/{MAX_LEN}
              </span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX_LEN))}
              rows={6}
              placeholder="Yaha apna notification message likho... (multi-line supported)"
              className="w-full rounded-lg border border-gray-300 bg-gray-50 focus:bg-white focus:border-[#104e3d] focus:ring-2 focus:ring-[#104e3d]/20 outline-none p-3 text-sm resize-y font-medium text-gray-800 leading-relaxed transition-colors"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={saveText}
                disabled={savingText || text.trim() === saved.trim()}
                className="inline-flex items-center gap-2 bg-[#104e3d] text-white px-5 py-2.5 rounded-lg font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors disabled:opacity-60"
              >
                {savingText ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {savingText ? "Saving…" : saved ? "Update" : "Save"}
              </button>
              {saved && (
                <button
                  onClick={deleteText}
                  disabled={deleting}
                  aria-label="Delete notification permanently"
                  title="Delete notification permanently"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-red-600 text-white cursor-pointer hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {deleting ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === "panfinder" && (
        <section className="bg-white rounded-xl shadow-sm border p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b">
            <div>
              <div className="text-xs text-gray-500">Sidebar Visibility</div>
              <div className={`text-lg font-bold ${pfVisible ? "text-emerald-600" : "text-red-600"}`}>
                {pfVisible ? "Visible" : "Hidden"}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Hide karne per PAN Finder ka sidebar option sabhi users ke UI se real-time gayab ho jayega.
              </p>
            </div>
            <button
              onClick={togglePfVisible}
              disabled={pfVisSaving}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white cursor-pointer transition-colors disabled:opacity-60 ${
                pfVisible ? "bg-gray-600 hover:bg-gray-700" : "bg-[#104e3d] hover:bg-[#0d3f31]"
              }`}
            >
              {pfVisSaving ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : pfVisible ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              {pfVisSaving ? "Saving…" : pfVisible ? "Hide" : "Show"}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-xs text-gray-500">PANME Service</div>
              <div className={`text-lg font-bold ${pfEnabled ? "text-emerald-600" : "text-red-600"}`}>
                {pfEnabled ? "Enabled" : "Disabled"}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Disable karne per user Aadhaar input nahi kar payega aur niche red message dikhega.
              </p>
            </div>
            <button
              onClick={togglePf}
              disabled={pfSaving}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-white cursor-pointer transition-colors disabled:opacity-60 ${
                pfEnabled ? "bg-gray-600 hover:bg-gray-700" : "bg-[#104e3d] hover:bg-[#0d3f31]"
              }`}
            >
              {pfSaving ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : pfEnabled ? (
                <PowerOff className="w-4 h-4" />
              ) : (
                <Power className="w-4 h-4" />
              )}
              {pfSaving ? "Saving…" : pfEnabled ? "Disable" : "Enable"}
            </button>
          </div>

          <div className="border-t pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                Disable message (red)
              </label>
              <span className={`text-xs ${pfText.length > MAX_LEN_PF ? "text-red-600" : "text-gray-400"}`}>
                {pfText.length}/{MAX_LEN_PF}
              </span>
            </div>
            <textarea
              value={pfText}
              onChange={(e) => setPfText(e.target.value.slice(0, MAX_LEN_PF))}
              rows={5}
              placeholder="Yaha message likho jo disable hone per user ko dikhe... (e.g. Service temporarily unavailable)"
              className="w-full rounded-lg border border-gray-300 bg-gray-50 focus:bg-white focus:border-[#104e3d] focus:ring-2 focus:ring-[#104e3d]/20 outline-none p-3 text-sm resize-y font-medium text-gray-800 leading-relaxed transition-colors"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={savePfText}
                disabled={pfSavingText || pfText.trim() === pfSaved.trim()}
                className="inline-flex items-center gap-2 bg-[#104e3d] text-white px-5 py-2.5 rounded-lg font-semibold cursor-pointer hover:bg-[#0d3f31] transition-colors disabled:opacity-60"
              >
                {pfSavingText ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {pfSavingText ? "Saving…" : pfSaved ? "Update" : "Save"}
              </button>
              {pfSaved && (
                <button
                  onClick={deletePfText}
                  disabled={pfDeleting}
                  aria-label="Delete message permanently"
                  title="Delete message permanently"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-red-600 text-white cursor-pointer hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {pfDeleting ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
