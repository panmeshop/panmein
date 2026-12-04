# Admin-controlled support number (real-time)

Sirf support WhatsApp number ko admin panel se change karne ka system. Baaki kuch nahi chhua jayega.

## What to build

1. **Setting storage** — `app_settings` me ek naya key `support_number` (default: current `+919394723921`).
2. **Admin UI** — existing `Notification` page ke bilkul same style ka ek naya admin-only sidebar item **Support Number** (`/dashboard/support-number`):
   - Current number dikhega
   - Input + Save button (10-digit ya `+91` format validate)
   - Save par SweetAlert2 success/error popup
3. **Support page real-time** — `dashboard.support.tsx` par number DB se aayega aur Supabase Realtime + version poll se admin ke save karte hi bina refresh update ho jayega (jaisa notification banner me hai). Telegram card, WhatsApp card ka layout/text same rahega.

## Technical details

- Migration: `support_number` + `support_number_version` keys `app_settings` me; RLS select policy ke allowed keys list me add; RPCs:
  - `get_support_number()` (security definer, sabhi logged-in users ke liye)
  - `admin_set_support_number(p_number text)` (admin-only, `has_role` check, version bump)
- `src/lib/notification.functions.ts` me `getSupportNumber` server fn; `src/lib/admin.functions.ts` me `adminGetSupportNumber` / `adminSetSupportNumber`.
- Naya route file `src/routes/_authenticated/dashboard.support-number.tsx`; sidebar me admin-only entry `dashboard.tsx` ke nav array me ek line.
- Realtime: `app_settings` publication me already hai (notification isi se chalta hai); support page `postgres_changes` subscribe karega with cleanup.

## Confirmation

Kuch bhi aur touch nahi hoga — payment/gateway, wallet credit-debit, PAN Finder, API route, history, logs, Telegram card, koi bhi existing logic ya UI nahi badlega. Sirf: 1 migration, 2 server-fn files me naye functions add, 1 naya admin page, sidebar me 1 line, support page me number ka source hardcode se DB.
