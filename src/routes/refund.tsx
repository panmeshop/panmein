import { createFileRoute, Link } from "@tanstack/react-router";

const TITLE = "Refund & Cancellation Policy — PANME";
const DESC =
  "How PANME handles cancellations, failed requests and refunds of wallet balance for its service charges.";
const URL = "https://panme.in/refund";

export const Route = createFileRoute("/refund")({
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
  component: RefundPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
      <h2 className="font-bold text-[#104e3d] text-lg mb-2">{title}</h2>
      <div className="text-sm text-gray-700 space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

function RefundPage() {
  return (
    <div className="min-h-screen bg-[#eaf3ee]">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 md:p-10 space-y-6">
        <header>
          <Link to="/" className="text-sm text-[#104e3d] hover:underline">← Home</Link>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#104e3d] mt-3">
            Refund &amp; Cancellation Policy
          </h1>
        </header>

        <Section title="Failed or incomplete requests">
          <p>
            If a request cannot be completed for a technical reason, the service charge for that
            request is returned to your wallet balance automatically. Each charge is refunded only
            once for the same request.
          </p>
        </Section>

        <Section title="Cancellation">
          <p>
            A request can be cancelled free of charge before we begin work on it. Once work has
            started, the service charge for the effort already spent may not be refundable.
          </p>
        </Section>

        <Section title="Wallet top-ups">
          <p>
            Wallet balance is credited only after the payment gateway confirms the payment. If money
            is debited from your bank but the wallet is not credited, contact us with the payment
            reference and we will check and settle it.
          </p>
        </Section>

        <Section title="Government fees">
          <p>
            Any fee paid to a government portal or authority is governed by that authority's own
            rules and is not refundable by us.
          </p>
        </Section>

        <Section title="How to request a refund">
          <p>
            Write to contact@panme.in from your registered email, or call +91 84720 28929, with the
            request or payment reference. We aim to respond within 3 working days.
          </p>
        </Section>
      </div>
    </div>
  );
}
