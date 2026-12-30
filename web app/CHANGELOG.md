# Release history

## 1.0.7 — 2026-11-14

- Made the customer payment screen direct-UPI-only: PhonePe, Google Pay and the UPI app chooser.
- Removed the customer QR image and copy-UPI option; disabled or unavailable direct payments show a support message.
- Retained receipt submission and manual administrator approval. Provider acceptance remains unverified.

## 1.0.6 — 2026-11-14

- Added an optional provider-assigned merchant category code to payment settings and UPI handoffs, with server validation and no preset code.
- Corrected Google Pay handoff links for iPhone and iPad using Google's documented iOS scheme.
- Blocked handoffs with missing/invalid request references instead of using a shared fallback reference.
- Documented personal-account limitations; provider acceptance remains subject to merchant approval and real-device verification.

## 1.0.5 — 2026-11-14

- Preserved receipt entry after payment-detail refresh failures while still hiding stale payment QR and direct links.
- Replaced the misleading payment-session expiry with a review reminder; receipt entry and back navigation stop the countdown.
- Added persistent submission errors with history/support actions for duplicate receipts, expired sessions, upload size, throttling, outages and timeouts.
- Handled hosting responses that contain HTML instead of JSON without losing the entered receipt reference.
- Added compact payment-help guidance and an alphanumeric mobile receipt field consistent with server validation.

## 1.0.4 — 2026-11-14

- Added an owner switch for direct UPI payment app buttons, off by default for new and existing settings.
- Kept uploaded QR payments, UPI details and manual receipt approval available when direct buttons are off.
- Blocked disabled handoffs in the launch handler and refreshed button visibility when saved payment settings change.
- Added provider security-decline guidance and linked it from payment settings.

## 1.0.3 — 2026-10-29

- Added three-step OTP, Android and browser notification setup with direct provider/help links.
- Distinguished built-in in-app alerts from optional device push and moved advanced credentials out of the main flow.
- Browser key creation now uses an inline password prompt, fills a missing contact from the saved website and returns safe metadata in one request.
- Preserved other drafts during key generation; added unsaved-change status, settings-load retry and safer file-import feedback.
- Replaced raw queue JSON with readable summaries and added copy controls for enabled push-worker commands.

## 1.0.2 — 2026-10-28

- Unified enforced withdrawal minimum/daily limits across both owner settings screens and guarded fee conflicts.
- Rejected malformed monetary values and wallet pagination/filter input; clamped empty/out-of-range wallet pages.
- Removed encrypted destination fields from read queries and an unrelated withdrawal aggregate from deposit-list requests.
- Added payment submission timeouts, reference validation, duplicate-tap verification and disposable screenshot previews.
- Preserved decimal deposit amounts and blocked out-of-range payment app handoffs.
- Made failed banner writes report failure; database installations no longer write a duplicate JSON banner store.
- Hardened announcement/referral/banner fields and write-method validation.
- Verified manual QR/UPI approval, financial concurrency/rollback, module writes, notifications and responsive admin screens.

## 1.0.1 — 2026-10-28

- Simplified the dashboard to four daily tasks with a separate settings link.
- Grouped handbook navigation and folded detailed chapters/module instructions into native expandable sections.
- Shortened handbook introductory text while retaining all installation and developer instructions.

## 1.0.0 — 2026-10-28

First versioned buyer delivery of the Independent Owner Edition.

### Included

- Token-protected installation, empty-database checks and private configuration storage.
- Owner branding and validated logo file uploads.
- Optional MSG91 signup verification, Android Firebase push and browser VAPID push.
- Android package/channel/icon configuration, setup checks and private test-notification queues.
- In-app module guides and an offline pre-installation/developer handbook.
- Maintenance controls that pause new activity while preserving account reads and owner settlement.
- Aggregate dashboard totals and actionable deposit/withdrawal attention queues.
- Paginated deposits, server-side UTR search and the separate withdrawal workflow.
- Financial ledger, duplicate-operation safeguards, request status history and reconciliation endpoint.
- Clean source/delivery archives, dependency notices and integrity manifests.

### Hardening and efficiency

- Escaped audit output and data-driven payment action buttons.
- Shared public display-settings request with ETag revalidation.
- Compact unchanged notification responses and reduced schema probes.
- Read-only session-lock release and mobile admin layout checks.

### Delivery scope

This is PHP web/PWA source with Android notification backend integration. An owner-specific Android source project, rebuilt/signed APK, provider accounts, automatic backup scheduler and marketplace approval are not included. Real provider delivery and production capacity require verification in the buyer's environment.
