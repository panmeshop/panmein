# PAN Finder sidebar Hide/Show (admin, real-time)

Notification section ke **PAN Finder** tab me ek naya toggle add hoga: **"Sidebar me dikhana / hide karna"**. Enable/Disable karte hi sabhi users ke UI se PAN Finder ka sidebar link real-time hide/show hoga. Yeh existing "Service Enable/Disable" (jo input block karta hai aur red message dikhata hai) se alag ek naya switch hoga — purana toggle waise hi rahega.

## Kaam kya hoga

- Admin → Notification → PAN Finder tab: neeche ek naya card "Sidebar Visibility" with Hide/Show button.
- Button dabate hi SweetAlert2 confirmation ("Sure? PAN Finder sabhi users ke sidebar se hide ho jayega") aur success par SweetAlert2 success popup — baaki toggles jaisa hi.
- Hide karne par: desktop sidebar aur mobile menu dono se PAN Finder link turant gayab (Realtime, koi refresh nahi). Show karne par wapas.
- Security: sirf link hide hota hai; wallet/debit/PAN logic, purana enable/disable gate, message, sab as-is.

## Kya nahi badlega

Wallet, payment/gateway, webhook, refund, PAN routes (A/B/C), Logs, History, notification banner, support number, SEO, sidebar ke baaki links — kuch bhi touch nahi hoga. Sirf 3 files: settings migration, notification admin page (naya card), dashboard sidebar (link filter).

## Technical notes

- Migration: `public.app_settings` me `panfinder_visible boolean default true` + `panfinder_visible_version`; naye RPCs `admin_set_panfinder_visible` (admin-only, has_role check) aur existing gate readers me visibility field add (`get_panfinder_gate` return me `visible` add + `admin_get_panfinder` me bhi).
- `src/lib/notification.functions.ts` / `src/lib/admin.functions.ts`: getters me `visible` field pass-through, naya `adminSetPanFinderVisible` server fn.
- `src/routes/_authenticated/dashboard.notification.tsx`: PAN Finder tab me naya visibility card + swal confirm/success.
- `src/routes/_authenticated/dashboard.tsx`: `getPanFinderGate` se `visible` fetch, `app_settings` Realtime channel subscribe, `visible === false` par `/dashboard/pan-finder` nav item filter out (default true — fetch fail ho to link dikhta rahega).

## Proof (koi doosra change nahi)

Implement karne ke baad main exact diff summary dunga: kaun files badle aur kitni lines — aur `git`-style check se confirm karunga ki payment/wallet/pan.functions/webhook files me zero change hai.
