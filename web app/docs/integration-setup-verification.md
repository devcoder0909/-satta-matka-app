# Easier integration setup — 1.0.3

Completed 29 October 2026. Manual software sales, independent installations and manual QR/UPI payment approval remain unchanged.

## What changed

- SMS OTP, Android Firebase and browser push each have three inline steps and their own full guide/provider links.
- Built-in in-app alerts are explained separately: no SMS account, Firebase credential or external push worker is needed to read them inside the app.
- Enable switches remain visible. Credentials, channel/icon overrides and existing-key imports are in labelled expandable sections. The extra module directory is collapsed until needed.
- Browser key creation asks for the owner password in place and fills a missing contact from the saved website when hosting does not manage that field. The protected response contains the new revision and safe metadata, removing a follow-up settings GET. No private key is returned.
- Unsaved brand/contact drafts survive key creation. Badges distinguish Off, Not saved, Needs setup and On/test delivery. The key button reports when keys already exist or hosting manages them.
- Failed settings loads disable stale editing and offer a retry. Firebase import distinguishes the private service-account file from google-services.json, handles malformed JSON and shows the imported project without saving automatically.
- Readiness uses plain-language device/queue output. Only enabled workers get copy buttons, with a manual-copy fallback when clipboard access fails.
- On complete installations, one zero-row schema query covers the required tables instead of individual probes. A fallback probe distinguishes working in-app alerts from missing optional push tables. Checks remain user-triggered.

## Executed checks

- 112 application/build PHP and JavaScript files: zero syntax failures; final modified files were checked again.
- 22 core suites passed, including owner/private configuration, authentication, app unlock, native push transports/delivery/recovery, referrals, public settings, cache behaviour and payment handoff.
- Fresh installation from the exact final application ZIP passed token validation, owner hashing/setup lock, CSRF/password/revision checks, secret masking, OTP policy, uploaded logo, setup readiness and every guide.
- Actual browser interactions verified one-request key creation, automatic contact, password prompt and password clearing, preserved drafts, completed-key label, optional-service expansion, masked credentials and retry after an injected failed settings read.
- Enabled worker commands, clipboard success/failure feedback, rejection of google-services.json, malformed JSON feedback and valid private JSON import drafts passed browser checks.
- Renaming the optional native job table in an isolated database produced an attention state for the overall schema while keeping the in-app alert check ready. The table was restored before continuing.
- Existing maintenance, payment pagination/search, safe audit/proof display, duplicate-tap approval and all 16 admin sections passed at 1440/1024/768/390/360 pixels.
- Delivery checksums, private/customer-file exclusion, documentation consistency and offline handbook links/rendering passed.

Provider setup guidance was checked against the official MSG91 OTP widget, Firebase server authentication and cPanel cron documentation linked from the shipped screens/guides. Provider registration, permissions, SMS credits, customer consent and scheduling are still completed in their own accounts. Live SMS and real device delivery were not performed with buyer credentials.

## Delivery

- Buyer ZIP: `dist/buyer-package-1.0.3-20261029-155059-0f46e3.zip`
- Buyer SHA256: `c1e4a172aa58239807ae5c0ca623bc6efc726320fd7ca44866ba65efec025ca3`
- Application ZIP: `dist/owner-edition-20261029-155055-ccf75d.zip`
- Application SHA256: `83200d81c1baeb3be198aa6b447aa85bb0c53dee33f86c350d6cd28481f129c4`

The application and outer buyer ZIP both contain the updated offline manual. No database migration is required. Follow the existing backup/staging/update procedure. Screenshots of the simplified mobile setup are in `scratch/owner-console-verification/browser-setup-mobile.png` and `android-setup-mobile.png`; development artifacts are excluded from buyer ZIPs.
