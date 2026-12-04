import { createFileRoute, Link } from "@tanstack/react-router";

const TITLE = "Terms & Conditions — PANME";
const DESC =
  "Terms and conditions for using PANME — a private assistance service for ITR filing, GST work, photo making and CSC / cyber cafe paperwork.";
const URL = "https://panme.in/terms";

export const Route = createFileRoute("/terms")({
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
  }),
  component: TermsPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
      <h2 className="font-bold text-[#104e3d] text-lg mb-2">{title}</h2>
      <div className="text-sm text-gray-700 space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

function TermsPage() {
  return (
    <div className="min-h-screen bg-[#eaf3ee]">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 md:p-10 space-y-6">
        <header>
          <Link to="/" className="text-sm text-[#104e3d] hover:underline">← Home</Link>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#104e3d] mt-3">Terms &amp; Conditions</h1>
          <p className="text-sm text-gray-600 mt-2">
            By creating an account or asking PANME to do work for you, you agree to the terms
            below.
          </p>
        </header>

        <Section title="About the service">
          <p>
            PANME is a private digital service centre. We provide
            paid assistance with income tax return filing, GST registration and returns, photo making
            and printing, and general online form and typing work, mainly for local shop owners,
            retailers and CSC / cyber cafe operators.
          </p>
          <p>
            We are not a government department or agency, we are not an authorised representative of
            any government body, and we do not issue any government document, licence or certificate.
            Any official document remains the property and responsibility of the issuing authority.
          </p>
        </Section>

        <Section title="Your account">
          <ul className="list-disc pl-5 space-y-1">
            <li>You must give correct contact details and keep your password confidential.</li>
            <li>One person or business should keep one account.</li>
            <li>You are responsible for the accuracy of the information you give us for any work.</li>
          </ul>
        </Section>

        <Section title="Charges and wallet">
          <p>
            Service charges are shown to you before a request is confirmed and are paid from your
            account wallet. Wallet top-ups are credited once the payment is confirmed by the payment
            gateway. Government fees, if any, are separate from our service charge.
          </p>
        </Section>

        <Section title="Acceptable use">
          <ul className="list-disc pl-5 space-y-1">
            <li>Only submit information that belongs to you or that you are authorised to submit.</li>
            <li>Do not use the service for any unlawful, fraudulent or misleading purpose.</li>
            <li>We may refuse or cancel any request that appears unlawful or incomplete.</li>
          </ul>
        </Section>

        <Section title="Limits of our responsibility">
          <p>
            We take reasonable care with every request, but we cannot control processing times or
            decisions taken by any authority or third-party portal. Our responsibility is limited to
            the service charge paid for the affected request.
          </p>
        </Section>

        <Section title="Contact">
          <p>
            Questions about these terms: +91 84720 28929 or contact@panme.in. See also our{" "}
            <Link to="/privacy" className="font-semibold text-[#104e3d] hover:underline">Privacy Policy</Link>{" "}
            and{" "}
            <Link to="/refund" className="font-semibold text-[#104e3d] hover:underline">Refund Policy</Link>.
          </p>
        </Section>
      </div>
    </div>
  );
}
