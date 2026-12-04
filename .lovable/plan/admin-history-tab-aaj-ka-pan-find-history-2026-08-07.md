# Admin History tab (aaj ka PAN find history)

Admin sidebar me ek naya option **History** — sirf admin ko dikhega. Isme aaj ke saare PAN find attempts list-by-list real-time dikhenge, aur raat 12 baje (IST) ka data automatically delete ho jayega taki database halka rahe.

## History page par kya dikhega

- Table columns: **Mobile Number**, **Masked Aadhaar** (XXXX XXXX 1234), **Status** (Success / Rejected / Refunded / Pending), **API Route** (A / B / C), **Date & Time** (IST).
- Sirf aaj ka data (IST midnight se ab tak). Purani entries yahan nahi aayengi.
- Upar summary cards: **Total Success (aaj)** aur provider-wise breakdown — Route A se kitne, Route B se kitne, Route C se kitne success.
- Real-time: naya search hote hi list khud update (Supabase realtime `pan_searches`), plus refresh button spin animation ke saath (Logs page jaisa hi).
- Design/colour bilkul Logs page jaisa (BRAND `#104e3d`), PC + mobile responsive.

## Provider (A/B/C) record karna

Abhi database me yeh store nahi hota ki search kaun se route se gaya. Isliye `pan_searches` me ek naya column `api_route` add hoga, aur PAN search ke waqt active route (A/B/C) us row me likh diya jayega. Search ka baaki flow — wallet debit, refund, idempotency, provider calls — bilkul same rahega.

## Auto-delete raat 12 baje

- Ek scheduled job (pg_cron) roz IST midnight par aaj se purane `pan_searches` rows permanently delete karega, taaki history sirf ek din ki rahe aur database na bhare.
- Note: yeh purge se PAN List page par bhi sirf aaj ka data dikhega, aur admin Logs page bhi aaj ka hi hai — yeh aapke "ek din ka data" requirement ke hisaab se hai. Agar aap chahte hain ki user ka PAN List purana bhi dikhe, batayein — tab purge sirf history-specific data tak seemit karna hoga.

## Kya nahi chhuega

Wallet/payment logic, refund, notification, PAN Finder gate, Api Route switching, SEO — inme koi change nahi.

## Technical notes

- Migration: `ALTER TABLE public.pan_searches ADD COLUMN api_route text`; new SECURITY DEFINER RPC `admin_today_history()` (mobile, masked aadhaar, status, refund_status, api_route, created_at) aur `admin_today_provider_stats()` (success count per route), dono `has_role(auth.uid(),'admin')` gate ke saath. Purge ke liye `pg_cron` job jo `DELETE FROM public.pan_searches WHERE created_at < IST-today-start` chalayega (18:30 UTC = 00:00 IST).
- Code: `src/lib/admin.functions.ts` me `adminListTodayHistory` + `adminTodayProviderStats`; naya route `src/routes/_authenticated/dashboard.history.tsx`; sidebar entry `src/routes/_authenticated/dashboard.tsx` me admin-only (icon `History`); `src/lib/pan.functions.ts` me sirf `api_route` value save karne ki ek line.
