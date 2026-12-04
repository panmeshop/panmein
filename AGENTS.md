# Project rules

- Admin page access is decided only by its role check, never by settings/data loading failures; independent reads must not block the user directory.

- Wallet orders persist their gateway at creation and settle through that provider after switches; Auto Upi 2 callbacks never authorize credit without matching server-side status, amount and order checks and the existing atomic RPC.

- Admin passbook reads verify the authenticated admin before using the privileged client, filter both wallet and transactions by the selected user ID, and paginate the full ledger; this prevents cross-user leakage and truncated histories.

- Admin user directory reads use the service-only paginated RPC after the authenticated server function verifies the admin role; this avoids downloading the full auth directory for each search or page.

- Use TanStack Router `Link` with `reloadDocument` for dashboard section navigation, including sidebar entries and internal quick links, so each click opens a fresh document and reloads section data.
- Keep one section loading provider at the root; register actual page loading booleans with useSectionLoading and replace data placeholders, without intercepting global fetch or showing timed/simulated progress. Background polling and payment confirmation logic remain independent.
- Outgoing app email goes through `src/lib/email-sender.server.ts` (Resend when RESEND_API_KEY is set, Lovable Email fallback); keep `vite.config.selfhost.ts` free of @lovable.dev packages so the app can be self-hosted.
