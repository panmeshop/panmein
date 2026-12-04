# Auto Route (B ↔ C failover) with silent retry

## Aapka B ka API key — confirmation

Haan, naya APIZONE key kaam kar raha hai. Latest search (07 Aug, 06:51 IST) me APIZONE ka response aaya tha: `status: 200`, `pan_no: AJFPI5674L`, `application_no: FINDPAN_...`, message "Entered Aadhaar number is linked with a PAN. Balance Debited Successfully" — matlab request naye key se authenticate hui aur PAN mila. Purane key jaisa auth-error kahin nahi hai.

Ek chhoti baat: `pan_searches.api_route` column har row me khaali (NULL) hai, isliye History page provider column "-" dikhata hai. Ye isi kaam ke saath theek ho jayega (neeche technical notes).

## Naya kaam kya hoga

Admin ke **Api Route** page par ek naya toggle: **Auto Route (B + C)**.

- Toggle ON: har naya PAN search randomly B ya C par jayega. Route A kabhi nahi chalega auto mode me.
- Agar pehla provider fail kare (PAN nahi mila / provider error / network error), user ko koi error nahi dikhega — screen par wahi "Searching…" chalta rahega aur request turant doosre provider (B↔C ka dusra) par chali jayegi.
- Jo bhi final result hoga wahi UI par dikhega: PAN mil gaya to success + PAN number + tracking; dono fail hue to hi ek failed message + refund.
- Refund logic bilkul same: ek hi search ke liye ek hi debit, aur dono provider fail hone par sirf ek atomic refund (existing `pan_search_refund`, idempotent). Beech me pehle provider ke fail hone par koi refund/koi extra debit nahi hota.
- Toggle ON hone par manual route selection lock ho jayega (radio disabled + "Auto Route active" note). Route A par jaana ho to pehle Auto OFF karo, phir Route A select karke Save karo. B/C bhi manual mode me pehle ki tarah individually set kar sakte ho.
- Realtime: toggle ON/OFF aur route change turant sab open tabs par apply hoga, jaise abhi hota hai.

## Kya nahi badlega

Wallet debit/credit, idempotency (double debit protection), refund RPCs, notification, PAN Finder gate, payment/AutoUPI, Logs page, History page ka UI, sidebar, SEO, Route A ka PanManager code — kuch bhi touch nahi hoga. Manual mode ka behaviour aaj jaisa hi rahega.

## Technical notes

- Migration: `app_settings` me `api_route_auto` (boolean, default false) + version bump; `admin_get_api_route()` / `admin_set_api_route()` ke saath naye `admin_get_route_auto()` / `admin_set_route_auto(p_enabled boolean)` (security definer, `has_role(auth.uid(),'admin')` check), aur public `get_api_route_auto()` server-side read ke liye. Grants/RLS pattern existing `notif_*` / `api_route_*` keys jaisa (authenticated ko sirf read of allowed keys).
- `src/lib/pan.functions.ts`: APIZONE (B) aur FinPayUltra (C) ke provider call + parse ko do chhote helper functions me nikala jayega jo `{ ok, pan, tracking, json, reason }` return karein — koi wallet/RPC side effect nahi. Uske baad:
  - auto OFF → aaj ka hi flow (A / B / C branch).
  - auto ON → `order = Math.random() < 0.5 ? ["B","C"] : ["C","B"]`; pehla helper fail kare to doosra call; final ok par `pan_search_complete` (poora response audit ke liye), dono fail par ek `pan_search_refund` with doosre provider ka reason. Key missing wale provider ko order se skip; dono missing hone par purana "provider not configured" refund path.
  - `pan_searches.api_route` uss provider se set hoga jisne final result diya (auto mode me `B`/`C`). Ye update abhi `supabaseAdmin` se ho raha hai lekin persist nahi hua — isko authenticated `supabase` update ke through RPC-safe tarike se likha jayega (`pan_search_complete` ke saath), taki History me provider dikhe.
- `src/routes/_authenticated/dashboard.api-route.tsx`: upar ek Auto Route card (same brand colour `#0f5d4a`, enable/disable button jaise Notification page par hai), ON hone par route cards disabled + Save button hidden. Realtime `app_settings` subscription me `api_route_auto` key add.
- Frontend PAN Finder page me koi change nahi — retry server ke andar hota hai, isliye user ko sirf ek hi loading state dikhti hai.
