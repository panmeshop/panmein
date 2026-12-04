# Route C = FinPayUltra Aadhaar → PAN

Route C ab tak "Not Configured" tha aur select karne par refund ho jata tha. Ab Route C par FinPayUltra ka Aadhaar-to-PAN API call hoga. Route A (PanManager) aur Route B (APIZONE) bilkul same rahenge.

## Kaam kya hoga

- Admin ke **Api Route** page par Route C select karke switch karte hi saare naye PAN searches FinPayUltra par jayenge.
- Success par PAN number + tracking (order id) waise hi dikhega aur PAN List / Logs me record hoga.
- PAN na milne / provider fail par wahi purana behaviour: atomic refund + red message, Logs me failed entry.
- Network ya unexpected error par bhi refund.
- Api Route page par Route C ka label "FinPayUltra Aadhaar to PAN" aur note "Live" ho jayega.

## Kya nahi badlega

Wallet debit/credit, idempotency (double debit protection), refund RPCs, notifications, PAN Finder gate, payment/AutoUPI, Logs page, sidebar, SEO, Route A aur Route B ka code — kuch bhi touch nahi hoga.

## API key

FinPayUltra ka key secret ke roop me store hoga (`FINPAYULTRA_API_KEY`) — implement karte waqt secure form khulega, aap dashboard se copy karke paste kar denge. Key sirf server-side use hogi. Key missing ho to Route C par safe refund + "provider not configured" message.

## Technical notes

- Endpoint: `GET https://api.finpayultra.com/api/aadhartopanfind.php?api_key=<key>&orderid=<txnRef>&Aadhaarid=<12 digits>`
- Success condition: `status_code === "200"` aur `status === "SUCCESS"` aur `data.PanNumber` present.
- Mapping: `data.PanNumber` → PAN, `orderid` (hamara txnRef) → tracking; poora response `pan_search_complete` me audit ke liye store hoga.
- `src/lib/pan.functions.ts` me sirf `activeRoute === "C"` branch add hoga (Route B branch ke jaisa hi structure), aur `activeRoute !== "A"` fallback waise hi Route D+ ke liye bacha rahega.
- Error message par wahi "Panme Shop Tech Team" replacement filter lagega.
- `src/routes/_authenticated/dashboard.api-route.tsx` me Route C ka provider/note text update.
