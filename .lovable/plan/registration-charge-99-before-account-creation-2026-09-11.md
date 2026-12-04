# Registration charge (₹99) before account creation

New users pay a one-time joining fee before their account is created. Existing users are not affected in any way. The charge is OFF by default and can be turned on/off from the admin Notification section.

## How it will work for a new user

1. User fills the registration form and taps REGISTER.
2. If the charge is OFF (default), the account is created exactly as today — nothing changes.
3. If the charge is ON:
   - A ₹99 payment panel opens on the same page with the order number (PANME-… style) above the QR, the same "waiting for payment.." label and 5-minute countdown as the wallet page.
   - Payment is checked automatically every 2 seconds.
   - On success: the account is created and one success popup appears — "Account created successfully! Please login to continue." Then the login form opens.
   - On failure/expiry: one failed popup appears, no account is created, and the user fills the form again (as agreed).
4. The ₹99 is a joining fee only — it is NOT added to the wallet balance.

## Admin control (Notification section)

- New card: "Registration Charge" with an enable/disable switch (SweetAlert confirmation, same style as the PANME hide/show switch) and an amount field (default 99).
- Default state: disabled.
- Changes apply in real time, same mechanism as the existing settings.

## Safety rules kept

- Account is created only after the gateway confirms payment.
- One payment = one account: the order row is marked used, so the same paid order can never create a second account.
- Password is never stored in the database; it stays in the browser and is only used at the moment the account is created after payment.
- Wallet top-up, credit, refund, double-credit protection, PAN search and every other existing flow stay untouched.

## Technical notes

- Migration:
  - New table `public.registration_payments` (id, email, full_name, mobile, merchant_order_id unique, gateway_order_id, amount, status pending/paid/failed/expired, consumed_at, response_data, timestamps). RLS enabled with no anon/authenticated policies; all access via service role from server code.
  - Grants: `GRANT ALL ON public.registration_payments TO service_role;` only.
  - `app_settings` keys: `registration_fee_enabled` (default `false`), `registration_fee_amount` (default `99`), plus a small `get_registration_fee()` RPC readable by anon for the public auth page.
- New `src/lib/registration.functions.ts` (public, unauthenticated — validated and rate-limit guarded):
  - `getRegistrationFee()` — returns `{ enabled, amount }`.
  - `createRegistrationOrder({ name, mobile, email })` — reads amount server-side (client amount ignored), rejects if the email already exists, creates an AutoUPI order with id `PANME-<10 digits>` through the existing `topup-config.server` credentials, stores the row, returns `{ merchantOrderId, qrBase64, upiUri, paymentUrl, amount }`.
  - `checkRegistrationPayment({ merchantOrderId })` — re-checks the gateway, marks the row paid/failed/expired.
  - `completeRegistration({ merchantOrderId, name, mobile, email, password })` — only proceeds when the row is `paid` and `consumed_at` is null; creates the auth user with the admin client (email confirmed, metadata `full_name`/`mobile` as today), then sets `consumed_at` atomically.
- `src/routes/api/public/webhooks/autoupi.ts`: add a branch that routes order ids belonging to `registration_payments` to a status update on that table; the existing `wallet_topup_credit` path is unchanged.
- `src/routes/auth.tsx` RegisterForm: after validation, branch on the fee flag — either current `supabase.auth.signUp` path (unchanged) or the QR panel + polling + `completeRegistration`. Single-popup guard like the wallet page.
- `src/routes/_authenticated/dashboard.notification.tsx`: add the Registration Charge card.

Nothing else in the project is modified.
