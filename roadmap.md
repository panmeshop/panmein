# Tasks

- [x] Prevent hidden PANME sidebar/Home options flashing before visibility loads; preserve real-time hide/show. Nine visibility/loading tests passed; signed-in UI check unavailable with externally managed sign-in.

- [x] Remove GST Create lighting and exclude only the desktop sidebar from checkout blur; desktop/mobile blur-region and popup-removal checks passed in an isolated browser fixture.

- [x] Fix Admin settings “updated_at is ambiguous” error only; qualified the APK reader’s date column, migration regression check passed, and deployed definition verified.

- [x] Fix Admin page redirecting on settings-loading errors; authorization remains separate. Eight targeted tests passed; signed-in live verification unavailable with externally managed sign-in.

- [x] Add admin Auto Upi / Auto Upi 2 switching, preserve per-order verification, and show hosted checkout only for Auto Upi 2.
- [x] Verify gateway selection, payment amount/order matching, webhook signatures, exactly-once settlement and terminal-state safety (18 tests); desktop/mobile wallet and hosted popup fixture checks passed.
- [ ] Verify admin save and a real Auto Upi 2 payment end-to-end — blocked by externally managed sign-in unavailable to automated checks; publish the new webhook before live payment testing.

- [x] Replace admin Adjust with Actions (Credit, Debit, Passbook) and securely show the selected user's complete wallet history; permission/pagination tests and isolated UI checks passed.
- [ ] Verify admin Actions and Passbook with a signed-in real account — blocked by externally managed sign-in unavailable to automated checks.

- [x] Paginate admin users with 10 users per page, numbered navigation and server-side search; leave other features unchanged. Unit tests and real-data page/search reads passed.

- [x] Replace automatic network tracking with actual section loading state and remove replaced placeholders.
- [x] Make the popup compact and mobile-friendly.
- [x] Test actual state transitions and desktop/mobile appearance; preserve navigation and payment logic.
- [ ] Verify signed-in section navigation with real account data — blocked by externally managed sign-in unavailable to automated checks.
- [x] Self-hosting: Lovable-free build (build:selfhost), Resend email option, guide in Files
- [ ] Actual hosting move — waits on user/developer (server, keys, DNS)
