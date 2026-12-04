import { createFileRoute, Link } from "@tanstack/react-router";
import panLogo from "@/assets/pan-logo.asset.json";
import reviewPhoto from "@/assets/review-customer.jpg.asset.json";

const TITLE = "PANME | PAN Card Assistance, ITR Filing, GST, Software & Photo Making";
const DESC =
  "PANME is a private digital service centre. With years of hands-on experience we prepare and submit PAN card applications on the official NSDL portal on our customers' behalf, and also assist with income tax return filing, GST registration and returns, digital products and software, photo making and everyday cyber cafe paperwork.";
const URL = "https://panme.in/";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow, noai, noimageai" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ProfessionalService",
          name: "PANME",
          url: "https://panme.in",
          description: DESC,
          telephone: "+91-8472028929",
          email: "contact@panme.in",
          taxID: "18AJFPI5674L1ZP",
          areaServed: { "@type": "Country", name: "India" },
          knowsAbout: [
            "PAN card application assistance on the official NSDL portal",
            "Income Tax Return filing assistance",
            "GST registration and return filing assistance",
            "Passport size photo making and printing",
            "Digital products and software sales",
            "CSC and cyber cafe paperwork support",
          ],
        }),
      },
    ],
  }),
  component: HomePage,
});

const BRAND = "#0f5d4a";
const GSTIN = "18AJFPI5674L1ZP";
const WA = "918472028929";
const WA_LINK = `https://wa.me/${WA}?text=${encodeURIComponent("Hello PANME, I need help with a service.")}`;


const SERVICES = [
  {
    icon: "🆔",
    title: "PAN Card Application Help",
    body: "New PAN application and correction work prepared and submitted on the official NSDL portal on your behalf, with acknowledgement copy shared with you.",
    cardClass: "bg-panme-green border-emerald-200",
    iconClass: "bg-emerald-100",
  },
  {
    icon: "📄",
    title: "Income Tax Return Filing",
    body: "Yearly ITR preparation and filing for salaried people, shop owners and retailers, with computation sheet and acknowledgement copy.",
    cardClass: "bg-panme-blue border-sky-200",
    iconClass: "bg-sky-100",
  },
  {
    icon: "🧾",
    title: "GST Registration & Returns",
    body: "New GST registration for shops and small businesses, plus monthly / quarterly returns, amendments and cancellation paperwork.",
    cardClass: "bg-panme-gold border-amber-200",
    iconClass: "bg-amber-100",
  },
  {
    icon: "📷",
    title: "Photo Making & Printing",
    body: "Passport and form-size photos, background correction, signature scanning and resizing for common application forms.",
    cardClass: "bg-panme-rose border-rose-200",
    iconClass: "bg-rose-100",
  },
  {
    icon: "💻",
    title: "Digital Products & Software",
    body: "We also sell digital products and software — licences, ready-to-use tools and utility software for shops, retailers and service centres, delivered digitally.",
    cardClass: "bg-panme-mint border-emerald-100",
    iconClass: "bg-emerald-100",
  },
];

const STEPS = [
  { n: "1", title: "Create your account", body: "Sign up free with your name, email and WhatsApp number." },
  { n: "2", title: "Tell us the work", body: "PAN, ITR, GST, photo making or general form and typing work." },
  { n: "3", title: "Confirm the charge", body: "We share the service charge with you before starting." },
  { n: "4", title: "Get your copy", body: "Work is completed and the receipt is shared with you." },
];

const WHY = [
  { title: "Experienced team", body: "Years of hands-on experience with PAN, tax and GST paperwork on official portals." },
  { title: "Clear charges", body: "You always know the service charge before any work begins." },
  { title: "GST registered", body: `A registered business you can verify — GSTIN ${GSTIN}.` },
];


function HomePage() {
  return (
    <div className="min-h-screen bg-[#f4f8f6] text-slate-800">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur border-b sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${BRAND}4D` }}>
              <img src={panLogo.url} alt="PANME logo" className="w-6 h-6 rounded-md object-cover" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold leading-tight truncate tracking-tight" style={{ color: BRAND }}>PANME</div>
              <div className="text-[11px] text-slate-500 truncate">Digital service centre</div>
            </div>
          </div>
          <nav className="flex items-center gap-2 shrink-0">
            <Link
              to="/auth"
              className="inline-flex items-center rounded-lg border px-3 py-2 text-[13px] sm:text-sm font-semibold transition-all duration-300 active:scale-95 hover:-translate-y-0.5 hover:shadow-md hover:bg-emerald-50"
              style={{ borderColor: BRAND, color: BRAND }}
            >
              Login
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center rounded-lg px-3 sm:px-3.5 py-2 text-[13px] sm:text-sm font-semibold text-white shadow-sm transition-all duration-300 active:scale-95 hover:-translate-y-0.5 hover:shadow-lg hover:brightness-110"
              style={{ backgroundColor: BRAND }}
            >
              Create Account
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="px-4 sm:px-6 pt-10 pb-12 md:pt-16 md:pb-16">
          <div className="max-w-6xl mx-auto grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <span
                className="inline-flex items-center rounded-full bg-white border px-3 py-1 text-[11px] font-semibold"
                style={{ color: BRAND }}
              >
                GST registered · GSTIN {GSTIN}
              </span>
              <h1 className="mt-4 text-[28px] leading-tight sm:text-4xl md:text-5xl font-extrabold" style={{ color: BRAND }}>
                PAN, tax and GST paperwork done for you
              </h1>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
                Many people find official portals confusing. With years of hands-on
                experience, PANME prepares and submits your PAN application on the official
                NSDL portal on your behalf, and also handles ITR filing, GST work, photo
                making and everyday online form work.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Link
                  to="/auth"
                  className="inline-flex justify-center items-center rounded-xl px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all duration-300 active:scale-95 hover:-translate-y-0.5 hover:shadow-xl hover:brightness-110"
                  style={{ backgroundColor: BRAND }}
                >
                  Create Account
                </Link>
                <a
                  href={WA_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex justify-center items-center gap-2 rounded-xl border bg-white px-6 py-3.5 text-sm font-bold transition active:scale-95 hover:bg-slate-50"
                  style={{ borderColor: BRAND, color: BRAND }}
                >
                  💬 Message on WhatsApp
                </a>
              </div>
            </div>


            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {SERVICES.slice(0, 4).map((s) => (
                <div key={s.title} className={`rounded-2xl border shadow-sm p-4 sm:p-5 transition-transform duration-300 hover:-translate-y-1 ${s.cardClass}`}>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${s.iconClass}`}>{s.icon}</div>
                  <div className="mt-2 text-[13px] sm:text-sm font-bold leading-snug" style={{ color: BRAND }}>
                    {s.title}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Services */}
        <section className="px-4 sm:px-6 py-12 bg-white border-y">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-extrabold text-center" style={{ color: BRAND }}>
              What we do
            </h2>
            <p className="mt-2 text-center text-sm text-slate-600">Paid assistance with the paperwork you ask us to handle.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICES.map((s) => (
                <article key={s.title} className={`rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${s.cardClass}`}>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-2xl ${s.iconClass}`}>{s.icon}</div>
                  <h3 className="mt-3 font-bold text-[15px]" style={{ color: BRAND }}>{s.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{s.body}</p>
                </article>
              ))}
            </div>
            <div className="mt-8 text-center">
              <Link to="/services" className="text-sm font-semibold underline" style={{ color: BRAND }}>
                See all services
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="px-4 sm:px-6 py-12">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-extrabold text-center" style={{ color: BRAND }}>
              How it works
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s) => (
                <div key={s.n} className="bg-panme-mint rounded-2xl border border-emerald-100 shadow-sm p-5 transition-transform duration-300 hover:-translate-y-1">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm"
                    style={{ backgroundColor: BRAND }}
                  >
                    {s.n}
                  </div>
                  <h3 className="mt-3 font-bold text-[15px]" style={{ color: BRAND }}>{s.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why us */}
        <section className="px-4 sm:px-6 py-12 bg-white border-y">
          <div className="max-w-6xl mx-auto grid gap-4 sm:grid-cols-3">
            {WHY.map((w) => (
              <div key={w.title} className="rounded-2xl border border-emerald-100 bg-panme-green p-5 transition-transform duration-300 hover:-translate-y-1">
                <h3 className="font-bold text-[15px]" style={{ color: BRAND }}>{w.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Reviews */}
        <section className="px-4 sm:px-6 py-12">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-extrabold text-center" style={{ color: BRAND }}>
              What our customers say
            </h2>
            <div className="mt-8 max-w-2xl mx-auto">
              <article className="rounded-2xl border border-emerald-100 bg-panme-green shadow-sm p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
                <div className="flex items-center gap-4">
                  <img
                    src={reviewPhoto.url}
                    alt="PANME customer review"
                    className="h-14 w-14 rounded-full object-cover border-2 border-white shadow-sm"
                  />
                  <div>
                    <div className="text-amber-500 text-sm tracking-wide">★★★★★</div>
                    <div className="font-bold text-[15px]" style={{ color: BRAND }}>
                      10/10 | Excellent Service!
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-[13px] sm:text-sm leading-relaxed text-slate-700">
                  “PANME helped me with my GST registration and made the entire process very
                  simple and hassle-free. The service was professional, quick and transparent.
                  I’m really happy with the support and would definitely recommend PANME to
                  others.”
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Contact + notice */}
        <section className="px-4 sm:px-6 py-12">
          <div className="max-w-6xl mx-auto grid gap-4 md:grid-cols-2">
            <div className="bg-white rounded-2xl border shadow-sm p-6">
              <h2 className="text-xl font-extrabold" style={{ color: BRAND }}>Contact us</h2>
              <ul className="mt-4 text-sm text-slate-700 space-y-2">
                <li>
                  WhatsApp:{" "}
                  <a
                    href={WA_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline"
                    style={{ color: BRAND }}
                  >
                    +91 84720 28929
                  </a>
                </li>
                <li>
                  Email:{" "}
                  <a href="mailto:contact@panme.in" className="font-semibold" style={{ color: BRAND }}>contact@panme.in</a>
                </li>
                <li>GSTIN: <span className="font-semibold">{GSTIN}</span></li>
                <li>Working hours: Monday to Saturday, 10:00 AM – 7:00 PM IST</li>
              </ul>
              <a
                href={WA_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex w-full sm:w-auto justify-center items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition active:scale-95"
                style={{ backgroundColor: "#25D366" }}
              >
                💬 Message us on WhatsApp
              </a>
            </div>
            <div className="rounded-2xl border bg-[#fffaf3] p-6">
              <h2 className="text-xl font-extrabold" style={{ color: BRAND }}>How we work</h2>
              <p className="mt-4 text-[13px] leading-relaxed text-slate-700">
                PANME is an independent, GST-registered service provider. We are not a
                government body and we do not issue any document ourselves. What we do is
                simple: using our experience, we prepare and submit your application on the
                official portals — such as NSDL for PAN — as an authorised representative
                acting on your instructions, and then hand over the acknowledgement and
                final document to you. Every application is made with your own documents and
                your consent, and our service charge is shown to you in advance.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 sm:px-6 pb-14">
          <div className="max-w-6xl mx-auto rounded-3xl p-8 md:p-12 text-center text-white" style={{ backgroundColor: BRAND }}>
            <h2 className="text-2xl md:text-3xl font-extrabold">Ready to get your paperwork done?</h2>
            <p className="mt-3 text-sm text-white/85">Create a free account and tell us what you need.</p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/auth"
                className="inline-flex items-center justify-center rounded-xl bg-white px-7 py-3.5 text-sm font-bold shadow transition-all duration-300 active:scale-95 hover:-translate-y-0.5 hover:shadow-xl"
                style={{ color: BRAND }}
              >
                Create Account
              </Link>
              <Link
                to="/auth"
                className="inline-flex items-center justify-center rounded-xl border border-white/70 px-7 py-3.5 text-sm font-bold text-white transition-all duration-300 active:scale-95 hover:-translate-y-0.5 hover:shadow-lg hover:bg-white/10"
              >
                Login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-xs text-slate-600 space-y-3 text-center">
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            <Link to="/services" className="hover:underline font-semibold" style={{ color: BRAND }}>Services</Link>
            <Link to="/privacy" className="hover:underline font-semibold" style={{ color: BRAND }}>Privacy Policy</Link>
            <Link to="/terms" className="hover:underline font-semibold" style={{ color: BRAND }}>Terms &amp; Conditions</Link>
            <Link to="/refund" className="hover:underline font-semibold" style={{ color: BRAND }}>Refund Policy</Link>
            <Link to="/trust" className="hover:underline font-semibold" style={{ color: BRAND }}>Trust &amp; Security</Link>
          </div>
          <p>© {new Date().getFullYear()} PANME · GSTIN {GSTIN}</p>
        </div>
      </footer>
    </div>
  );
}

