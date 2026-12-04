import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/trust")({
  component: TrustPage,
  head: () => ({
    meta: [
      { title: "Trust & Security — PANME" },
      {
        name: "description",
        content:
          "How PANME handles account security, document privacy and customer data for ITR, GST, photo making and CSC services.",
      },
      { property: "og:title", content: "Trust & Security — PANME" },
      {
        property: "og:description",
        content:
          "How PANME handles account security, document privacy and customer data.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://panme.in/trust" },
    ],
    links: [{ rel: "canonical", href: "https://panme.in/trust" }],
  }),
});


function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
      <h2 className="font-bold text-[#104e3d] text-lg mb-2">{title}</h2>
      <div className="text-sm text-gray-700 space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

function TrustPage() {
  return (
    <div className="min-h-screen bg-[#eaf3ee]">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 md:p-10 space-y-6">
        <header>
          <Link to="/" className="text-sm text-[#104e3d] hover:underline">← Home</Link>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#104e3d] mt-3">
            Trust & Security
          </h1>
          <p className="text-sm text-gray-600 mt-2">
            This page is maintained by the PANME team to answer common security and
            privacy questions about the app. It is editable project content, not an
            independent certification or audit.
          </p>
        </header>

        <Section title="Access & Authentication">
          <ul className="list-disc pl-5 space-y-1">
            <li>Accounts are protected by email + password, with OTP verification during sign-up and password reset.</li>
            <li>Sign-up and reset flows are protected by Cloudflare Turnstile to deter automated abuse.</li>
            <li>Admin operations (wallet adjustments, charge configuration) are gated by a server-side role check; only accounts explicitly granted the admin role can access them.</li>
          </ul>
        </Section>

        <Section title="Platform & Hosting">
          <p>
            The application runs on managed cloud infrastructure with encrypted
            connections and access-controlled databases. Infrastructure choices are
            described here as operational information, not as third-party
            certifications of PANME.
          </p>
        </Section>


        <Section title="Data We Collect & How We Use It">
          <ul className="list-disc pl-5 space-y-1">
            <li>Account data: name, email, phone number used to create and manage your account.</li>
            <li>Wallet data: top-ups, balance, and transaction history for the services you use in-app.</li>
            <li>Service request history: the request type, reference/tracking ID and status are retained for your own record and dispute resolution.</li>
          </ul>
          <p>Data is used to operate the app, process your requests, and provide support.</p>
        </Section>

        <Section title="Subprocessors & Integrations">
          <ul className="list-disc pl-5 space-y-1">
            <li>Managed cloud database and authentication provider.</li>
            <li>Cloudflare Turnstile — bot protection on auth forms.</li>
            <li>Licensed service partners — used only to process the requests you submit.</li>
            <li>AutoUPI — payment gateway for wallet top-ups.</li>
            <li>TezSender / Gmail — transactional email and OTP delivery.</li>
          </ul>
        </Section>

        <Section title="Cookies & Analytics">
          <p>
            We use only the cookies and local storage required to keep you signed in and to
            operate the app. We do not run third-party advertising trackers.
          </p>
        </Section>

        <Section title="Retention & Deletion">
          <p>
            Account, wallet, and service request records are retained while your account is active.
            To request deletion of your account and associated data, contact us at the
            address below. Some records (e.g., completed payment transactions) may be
            retained for legal and accounting purposes.
          </p>
        </Section>

        <Section title="Privacy Requests">
          <p>
            For access, correction, or deletion requests relating to your personal data,
            write to the support address below from the email registered on your account.
          </p>
        </Section>

        <Section title="Security & Incident Contact">
          <p>
            To report a security concern or suspected incident, please contact:
            <br />
            <span className="font-medium">contact@panme.in</span>
          </p>
          <p className="text-xs text-gray-500">
            Please include steps to reproduce and any relevant context. We aim to acknowledge
            valid reports promptly.
          </p>
        </Section>

        <Section title="Shared Responsibility">
          <p>
            PANME is responsible for application-level configuration, access controls,
            and the choices described on this page. The underlying platform providers
            (the hosting, database and integrations listed above) are responsible for
            their infrastructure. You, as a customer, are responsible for keeping your
            login credentials safe and using the service in line with applicable law.
          </p>
        </Section>

        <p className="text-xs text-gray-500 text-center">
          This page is informational and does not create any legal warranty or
          certification. Please contact us if anything here is unclear or out of date.
        </p>
      </div>
    </div>
  );
}
