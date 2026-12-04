import { createFileRoute } from "@tanstack/react-router";
import { Phone, Download, ExternalLink, FilePlus, FilePen } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard/pan-services")({
  component: PanServices,
});

const BRAND = "#0f5d4a";

const services = [
  {
    title: "Update Number",
    desc: "Update your mobile number / address linked to PAN.",
    icon: Phone,
    url: "https://onlineservices.proteantech.in/paam/endUserAddressUpdate.html",
    badge: "Free",
    badgeColor: "bg-emerald-100 text-emerald-700",
  },
  {
    title: "Download PAN",
    desc: "Request and download your e-PAN instantly.",
    icon: Download,
    url: "https://onlineservices.proteantech.in/paam/requestAndDownloadEPAN.html",
    badge: "Free",
    badgeColor: "bg-emerald-100 text-emerald-700",
  },
  {
    title: "New PAN Card",
    desc: "Apply for a new PAN card. No Aadhaar OTP or biometric required.",
    icon: FilePlus,
    url: "https://panmeai.in",
    badge: "₹150",
    badgeColor: "bg-amber-100 text-amber-700",
  },
  {
    title: "Correction PAN Card",
    desc: "Update or correct your existing PAN details. No Aadhaar OTP or biometric required.",
    icon: FilePen,
    url: "https://panmeai.in",
    badge: "₹150",
    badgeColor: "bg-amber-100 text-amber-700",
  },
];

function PanServices() {
  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto animate-in fade-in duration-500">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-4 sm:mb-6">
        Pan Services
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((s, i) => {
          const Icon = s.icon;
          return (
            <div
              key={s.title}
              className="group relative rounded-xl p-5 bg-white border border-slate-200 shadow-sm overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl animate-in fade-in slide-in-from-bottom-3"
              style={{ animationDelay: `${i * 100}ms`, animationFillMode: "backwards" }}
            >
              <div
                aria-hidden
                className="absolute -right-8 -top-8 w-32 h-32 rounded-full transition-transform duration-500 group-hover:scale-125"
                style={{ background: `${BRAND}14` }}
              />

              <div className="relative flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center text-white transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
                    style={{ background: BRAND }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="text-base font-bold text-slate-900">{s.title}</div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${s.badgeColor}`}>
                  {s.badge}
                </span>
              </div>

              <p className="relative text-sm text-slate-600 mb-4">{s.desc}</p>

              <button
                onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
                className="relative inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer transition-all duration-300 hover:opacity-90 hover:scale-[1.02]"
                style={{ background: BRAND }}
              >
                Open <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
