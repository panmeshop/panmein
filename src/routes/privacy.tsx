import { createFileRoute, Link } from "@tanstack/react-router";

const TITLE = "Privacy Policy — PANME";
const DESC =
  "How PANME collects, uses and protects customer account information such as name, email and WhatsApp number.";
const URL = "https://panme.in/privacy";

export const Route = createFileRoute("/privacy")({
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
  component: PrivacyPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm border p-5 md:p-6">
      <h2 className="font-bold text-[#104e3d] text-lg mb-2">{title}</h2>
      <div className="text-sm text-gray-700 space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#eaf3ee]">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 md:p-10 space-y-6">
        <header>
          <Link to="/" className="text-sm text-[#104e3d] hover:underline">← Home</Link>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#104e3d] mt-3">Privacy Policy</h1>
          <p className="text-sm text-gray-600 mt-2">
            This policy explains what information PANME collects from
            customers and how it is used. It applies to this website and to work customers ask us
            to do for them.
          </p>
        </header>

        <Section title="Who we are">
          <p>
            PANME is a private digital service centre. We are
            not a government body and do not act on behalf of any government department. Contact:
            +91 84720 28929, contact@panme.in.
          </p>
        </Section>

        <Section title="Information we collect">
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Name</strong> — so we can address you correctly on receipts and support replies.</li>
            <li><strong>Email address</strong> — used only for login, password reset, receipts and service updates.</li>
            <li><strong>WhatsApp number</strong> — used only to contact you about the work you asked us to do.</li>
            <li><strong>Payment records</strong> — amount, reference number and status of wallet top-ups you make.</li>
          </ul>
          <p>
            We do not ask for any identity document or scanned ID on this website in order to create
            an account. Registration needs nothing more than the four items above.
          </p>
        </Section>

        <Section title="How we use it">
          <p>
            Your information is used only to operate your account, complete the work you request,
            issue receipts, and provide support. We do not sell, rent or share customer information
            for advertising or marketing by third parties.
          </p>
        </Section>

        <Section title="Service providers we rely on">
          <ul className="list-disc pl-5 space-y-1">
            <li>Hosting and database platform — to run this website and store your account record.</li>
            <li>Bot-protection service — to stop automated abuse of the sign-up and reset forms.</li>
            <li>Payment gateway — to accept wallet payments.</li>
            <li>Email service — to deliver login codes and receipts.</li>
          </ul>
        </Section>

        <Section title="Cookies">
          <p>
            We use only the cookies and browser storage needed to keep you signed in and to operate
            the site. We do not run third-party advertising trackers.
          </p>
        </Section>

        <Section title="Retention and deletion">
          <p>
            Account and payment records are kept while your account is active, and afterwards only
            as long as needed for accounting purposes. To have your account and information deleted,
            email contact@panme.in from your registered email address.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You may ask us to show, correct or delete the information we hold about you. Write to
            contact@panme.in and we will respond as quickly as we can.
          </p>
        </Section>

        <Section title="Changes to this policy">
          <p>
            If this policy changes, the updated version will be published on this page. Please check
            back from time to time.
          </p>
        </Section>
      </div>
    </div>
  );
}
