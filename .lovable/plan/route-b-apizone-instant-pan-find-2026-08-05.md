# Route B = APIZONE Instant PAN Find

Ab tak Route B select karne par request refund hoti thi ("Route B not configured"). Ab Route B par actual APIZONE Aadhaar-to-PAN API call hogi. Route A (PanManager) aur Route C bilkul waise hi rahenge.

## Kaam kya hoga

- Admin ke **Api Route** page par Route B select karke Save karte hi saare naye PAN searches APIZONE par jayenge (real-time, jaise abhi hai).
- Success par PAN number + tracking (application_no) usi tarah dikhega aur PAN List / Logs me record hoga.
- PAN na milne par (404 "Given UID no not linked with any PAN") wahi purana behaviour: atomic refund + red message, aur Logs me failed entry.
- Network/unexpected error par bhi refund — Route A jaisa hi.

## Kya nahi badlega

Wallet debit/credit logic, idempotency (double debit protection), refund RPCs, notifications, PAN Finder gate, payment/AutoUPI, Logs page, sidebar, SEO — kuch bhi touch nahi hoga. Route A ka code line-by-line same rahega.

## API key

APIZONE ka API key secret ke roop me store hoga (`APIZONE_API_KEY`) — implement karte waqt secure form khulega, aap dashboard (Account → API Key) se copy karke paste kar denge. Key sirf server-side use hogi, code me kabhi nahi.

## Technical notes

- Endpoint: `GET https://www.apicentre.in/api/aadhaar_to_pan?api_key=<key>&aadhaar_no=<12 digits>`; success `status:"200"` ke saath `pan_no`, `application_no`.
- `src/lib/pan.functions.ts` me sirf itna change: route resolve hone ke baad `A` branch same rahega, `B` branch me APIZONE call + parse (`pan_no` → PAN, `application_no` → tracking) aur wahi `pan_search_complete` / `pan_search_refund` calls jo A use karta hai. `C` still "not configured" refund path.
- Provider response poora `pan_search_complete` me store hoga (audit ke liye), aur error messages me "Panme Shop Tech Team" replacement filter waise hi lagega.
- Key missing ho to Route B par safe refund + "provider not configured" message.
