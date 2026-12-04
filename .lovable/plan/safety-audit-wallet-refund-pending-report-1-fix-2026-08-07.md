# Safety Audit — Wallet, Refund, Pending (report + 1 fix)

## Audit result (checked live data, no changes made)

Sab kuch check kiya — **koi bypass nahi mila**:

- Negative balance wale wallets: **0** (balance ke bina PAN find possible nahi).
- Wallet balance vs transaction ledger mismatch: **0** users (har user ka balance uske credit/debit ke exactly barabar).
- Double credit / double debit (same reference ya same search par do transaction): **0**.
- Paid top-up jiska credit miss hua: **0**. Top-up status: 1739 paid, 762 expired, 87 failed, 5 pending (normal).
- Success hone ke baad galat refund: **0** cases.
- Last 7 din: 254 success, 119 rejected (sabhi refunded), 1 pending.

## Ek asli problem mili

**6 searches "pending" me atke hain jinka ₹50 debit hua par refund nahi hua** (aaj 16:26 IST wali ek, aur 14/18/24/27 July ki purani). Ye tab hota hai jab provider call ke beech me request crash/timeout ho jaye — us case me na success record hota hai, na refund chalta hai, aur paisa user ka phans jata hai. Aaj tak iska koi automatic safety net nahi tha.

## Aapka sawal (4:27 pm wali entry)

Wo entry (7/8/2026, 4:27:13 pm, Route C, PAN `MGMPS3359A`) database me pehle se **Success** hai, `refund_status = none`. Use koi refund nahi hoga — reconciliation sirf un rows ko dekhega jinme **na PAN hai, na provider ka koi response**. Aaj ki stuck row alag hai (4:26:28 pm): uska `api_route` khaali hai, `response_data` khaali hai, PAN nahi hai — matlab provider tak call hi nahi pahuncha, wahan ₹50 wapas dena hi sahi hai. Aapka koi loss nahi hoga.

## Fix (sirf itna)

1. **Ek reconciliation function** banana, jo sirf aise rows uthayega:
   - `status = 'pending'` aur 10 minute se purana
   - `refund_status = 'none'` aur `amount > 0`
   - `pan_number` NULL **aur** `response_data` NULL (matlab provider se PAN aaya hi nahi)
   In par existing refund logic (wahi idempotent `:REFUND` reference guard) chalega. Jis row par PAN ya provider response maujood hai, use chhua bhi nahi jayega.
2. Ise **har 5 minute pe pg_cron** se chalana, taki aage koi bhi stuck case 10 min me khud refund ho jaye.
3. Jo 6 purane stuck cases hain (sabhi me PAN/response NULL hai), unhe **ek baar** isi safe function se refund kar dena.

Koi doosra change nahi: PAN provider logic, routes (A/B/C, Auto Route), payment gateway, UI, admin pages — sab waise hi rahenge.

## Technical notes

- Naya SECURITY DEFINER function `pan_reconcile_stuck_searches()` jo internally same wallet-credit + `wallet_transactions` insert + `pan_searches` (rejected/refunded) update karega, per-row `FOR UPDATE` lock ke saath, aur `ref_txn_id = <txn_ref>:REFUND` exists-check se idempotent rahega.
- Guard clause me `pan_number IS NULL AND response_data IS NULL AND status='pending'` — success rows structurally reachable nahi hain.
- Grants: sirf `service_role`/cron; client roles ko execute nahi milega.
- pg_cron schedule: `*/5 * * * *`.

