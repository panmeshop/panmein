# Lovable dependency hatao — website Supabase + apne server par chale

## Kya hoga
Website ka code aisa banega ki usse Lovable ki koi service na chahiye. Users ka saara data (accounts, wallet, history) pehle se aapke Supabase mein hai, isliye usmein koi change ya nuksaan nahi hoga. Website ke features, payment aur PAN logic jaise hain waise hi rahenge.

## Kya main nahi kar sakta
- Main website ko Cloudflare par deploy nahi kar sakta, aur na hi Cloudflare Workers ka setup bana sakta hoon. GitHub key dene par bhi nahi.
- Aapka developer code GitHub se lekar khud deploy karega: Node.js server (Hostinger/VPS) par, ya apni marzi se Cloudflare par.
- Cloudflare DNS aur proxy ke liye use ho sakta hai.

## Steps
1. **Forgot password email:** abhi OTP email Lovable ki email service se jaata hai. Ise Supabase ke apne password-reset email se badal denge, taaki email Lovable ke bina bhi chale.
2. **Lovable ke email/webhook routes:** inhe aur inke packages ko hata denge.
3. **Build setup:** Lovable ke build helper ki jagah normal setup laga denge, jo Node.js server ke liye output banaye.
4. **Guide file:** saari keys ke naam, webhook URLs, build/start commands, aur domain switch karne ka safe order (naya server ready → keys daalo → test → DNS badlo).

## Dhyan dein
- Step 3 ke baad Lovable editor ka live preview kaam karna band kar sakta hai. Isliye yeh kaam tabhi karein jab aap Lovable chhodne ke liye ready hon.
- Jab tak panme.in ka DNS naye server par nahi jaata, tab tak website Lovable par hi chalti rahegi.

## Technical details
- Remove `@lovable.dev/email-js`, `@lovable.dev/webhooks-js`, `src/routes/lovable/email/*`; rewrite `src/lib/otp.functions.ts` to use `supabase.auth.resetPasswordForEmail` (Supabase SMTP).
- Replace `@lovable.dev/vite-tanstack-config` with an explicit `vite.config.ts` (tanstackStart, viteReact, tailwindcss, tsconfigPaths, nitro preset `node-server`).
- Server env vars needed: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, AUTOUPI*/AUTOUPI2*/AUTOUPI3* keys and webhook secrets, PANMANAGER_*, APIZONE_API_KEY, FINPAYULTRA_API_KEY, RCVERIFICATION_API_KEY, TURNSTILE_SECRET_KEY, SANJANA_WA_API_KEY, TELEGRAM_*, STRIPE_SECRET_KEY.
- Guide saved as /mnt/documents/PANME_Self_Hosting_Guide.md.
