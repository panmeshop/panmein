import { createFileRoute, Link } from "@tanstack/react-router";

const TITLE = "Our Services — ITR, GST, Photo Making & CSC | PANME";
const DESC =
  "PANME offers income tax return (ITR) filing, GST registration and monthly returns, passport-size photo making and printing, and everyday CSC / cyber cafe work for customers across India.";
const URL = "https://panme.in/services";

export const Route = createFileRoute("/services")({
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
          areaServed: { "@type": "Country", name: "India" },
        }),
      },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  return (
    <div className="min-h-screen bg-[#eaf3ee]">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 md:p-10 space-y-6">
        <header>
          <Link to="/" className="text-sm text-[#104e3d] hover:underline">← Home</Link>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#104e3d] mt-3">
            Our Services
          </h1>
          <p className="text-sm text-gray-700 mt-2 leading-relaxed">
            PANME is a small digital service centre. We help customers with income tax
            return filing, GST work, photo making and printing, and day-to-day CSC / cyber
            cafe requirements — all handled online with proper documents.
          </p>
        </header>

        <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
          <h2 className="font-bold text-[#104e3d] text-lg mb-2">Income Tax Return (ITR) Filing</h2>
          <p className="text-sm text-gray-700 leading-relaxed">
            Salary, business and small-shop ITR filing with document checking, computation
            sheet and acknowledgement copy. We also help with previous-year filing and simple
            notice replies.
          </p>
        </section>

        <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
          <h2 className="font-bold text-[#104e3d] text-lg mb-2">GST Registration & Returns</h2>
          <p className="text-sm text-gray-700 leading-relaxed">
            New GST registration for shops and small businesses, plus monthly and quarterly
            return filing, amendment work and cancellation support.
          </p>
        </section>

        <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
          <h2 className="font-bold text-[#104e3d] text-lg mb-2">Photo Making & Printing</h2>
          <p className="text-sm text-gray-700 leading-relaxed">
            Passport-size and form-size photo making, background correction, signature
            scanning and resizing as per official form requirements, ready for printing or
            online upload.
          </p>
        </section>

        <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
          <h2 className="font-bold text-[#104e3d] text-lg mb-2">CSC & Cyber Cafe Work</h2>
          <p className="text-sm text-gray-700 leading-relaxed">
            Everyday cyber cafe help: online form filling, document scanning, printing,
            certificate applications and other common CSC counter work for local customers.
          </p>
        </section>

        <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
          <h2 className="font-bold text-[#104e3d] text-lg mb-2">Frequently Asked Questions</h2>
          <div className="text-sm text-gray-700 space-y-3 leading-relaxed">
            <div>
              <strong>How do I send my work?</strong>
              <p>Create a free account, log in, and submit your request with the required documents.</p>
            </div>
            <div>
              <strong>Is my document data safe?</strong>
              <p>Yes. Documents are used only for the service you requested and are handled confidentially.</p>
            </div>
            <div>
              <strong>How are charges taken?</strong>
              <p>Service charges are shown before you confirm, and are paid from your account wallet.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
