# Api Route switcher (admin only)

Admin sidebar me ek naya option **Api Route** — jahan se aap chun sakte hain ki PAN find requests kaun se API provider par jayein. Ek provider me issue aaye to yahan se dusre par switch karke Save karna hai, aur uske baad ke saare requests turant us provider par chale jayenge.

Abhi sirf UI + switching system banega (aapke kehne ke mutabik). Route A = maujooda PanManager API (already working). Route B / C slots UI me dikhenge par unke docs abhi nahi hain, to unhe select karke save karne par PAN Finder page par wahi red message dikhega jo aap set karenge — jab aap docs denge tab unka actual API call add kar denge.

## Admin page (Api Route)

- Notification page jaisa hi design/colour (BRAND `#0f5d4a`), PC + mobile responsive.
- 3 route cards: **Route A (PanManager)**, **Route B**, **Route C** — radio-style selection, active route par green "ACTIVE" badge.
- Ek **Save / Switch** button, success par confirmation.
- Real-time: switch karte hi setting sab jagah update (Supabase realtime on `app_settings`, jaise PAN Finder gate me pehle se hai).
- Sirf admin ko sidebar me option aur page access (baaki users ke liye chhupa + server side admin check).

## Backend (minimal)

- `app_settings` me 3 naye keys: `api_route_active` (default `A`), `api_route_version`, aur `api_route_labels` (route ke naam edit karne ke liye, optional).
- Naye RPCs: `admin_get_api_route()` / `admin_set_api_route(p_route text)` (admin-only, `has_role` check) aur `get_api_route()` read ke liye.
- `app_settings` ki authenticated read policy me ye naye keys add honge (baaki policy same).

## PAN find flow

- `src/lib/pan.functions.ts` me sirf itna: search se pehle active route padha jayega.
  - `A` → aaj jaisa hi PanManager call (bilkul same URL, keys, debit/refund/idempotency logic — koi change nahi).
  - `B` / `C` → provider configured nahi, to jaise abhi "provider not configured" case handle hota hai, wahi safe path: atomic refund + clean error message. Docs milne par yahan actual call add hoga.
- Wallet debit, refund, idempotency, notifications — sab bilkul untouched.

## Kya nahi chhuega

Payment/AutoUPI, wallet logic, notification system, PAN Finder gate, Logs page, support page, SEO — inme koi change nahi.

## Technical notes

- Migration: `app_settings` upserts + 3 SQL functions (security definer, `has_role(auth.uid(),'admin')` gate), plus read-policy key list update.
- New files: `src/routes/_authenticated/dashboard.api-route.tsx`; new server fns in `src/lib/admin.functions.ts` (`adminGetApiRoute`, `adminSetApiRoute`) aur read fn `getApiRoute` in `src/lib/notification.functions.ts` pattern ke hisaab se.
- Sidebar: `src/routes/_authenticated/dashboard.tsx` me admin-only entry (icon `Network`).
