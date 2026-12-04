# PanManagerAi UPI Gateway (AutoUPI ki jagah, few days ke liye)

Wallet top-up ka gateway AutoUPI se PanManagerAi UPI Gateway par switch hoga. Wallet credit ka logic, double-credit protection, refund, PAN Finder — kuch bhi nahi badlega. AutoUPI ka code file me hi rahega (switchable), taaki few days baad ek line se wapas laya ja sake.

## Kya hoga

- "Add Money" par click karte hi order banega aur gateway ka payment page khulega (pehle jaisa hi flow, sirf provider naya).
- Payment hone par wallet me paisa usi purane atomic credit RPC se add hoga — ek order ka credit sirf ek baar (idempotent), pehle jaisa.
- Failed / expired / cancel par top-up failed mark hoga, koi credit nahi.
- Wapas aane par success page verify karega (status API se), aur webhook bhi turant credit kar dega — dono raste same guard use karenge.
- Minimum top-up amount, amount limits, notifications — sab waise hi.

## API key

Do secrets chahiye: `PANMANAGER_API_KEY` aur `PANMANAGER_API_SECRET` (API Client se). Implement karte waqt secure form khulega. Keys sirf server-side rahengi.

## Webhook URL (aapko dashboard me set karna hoga)

`https://panme.shop/api/public/webhooks/panmanager`

## Technical notes

- Base URL `https://www.panmanagerai.in`, headers `x-api-key` / `x-api-secret`.
- `src/lib/topup.functions.ts`: ek `ACTIVE_GATEWAY` constant (`"panmanager" | "autoupi"`). AutoUPI ka poora existing code untouched rahega, sirf branch ke andar. Naya branch:
  - `POST /service-api/v1/upi-gateway/qr/create` with `client_txn_id` = existing `merchant_order_id`, `amount`, `customer_name`, `customer_mobile`, `udf1` = user id. Response se `order_id` + `payment_url` `wallet_topups` me store honge (existing columns).
  - `verifyTopup`: `GET /service-api/v1/upi-gateway/qr/status` with `client_txn_id` + `txn_date` (order ke `created_at` se `DD-MM-YYYY`). `PAID` → `wallet_topup_credit` (same RPC, same amount check); `FAILED|EXPIRED|CLOSED` → `wallet_topup_mark_status`.
- Naya route `src/routes/api/public/webhooks/panmanager.ts`: `application/x-www-form-urlencoded` parse karega. Is gateway me HMAC signature nahi hai, isliye webhook ko trust nahi karenge — `client_txn_id` lekar server se status API dobara verify karega, tabhi credit/fail karega (amount bhi DB row se match hoga).
- AutoUPI ka webhook route waise hi rahega (inactive gateway ke liye) — delete nahi hoga.
- Koi DB migration nahi; `wallet_topups` schema aur saare RPCs same.
