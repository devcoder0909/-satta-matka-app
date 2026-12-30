# Reliability audit — Owner Edition 1.0.2

Completed 28 October 2026 using isolated databases, temporary sessions and headless Microsoft Edge. The user confirmed that payments remain manual QR/UPI with owner approval.

## Confirmed defects fixed

- Payment rules accepted scientific notation even though financial operations require plain decimal amounts. They now share the monetary validator, reject booleans/malformed values and save canonical decimals. Valid edits can repair previously malformed limits.
- Payment rules and withdrawal configuration could disagree about enforced limits. Both screens now share the same minimum/daily limit; per-request maximum/quick amounts fit that range. Fee conflicts are rejected, and settings editors lock rows in the same order.
- Wallet pages accepted malformed filters/pages and could return an empty distant page. They now validate inputs and clamp to the available page count.
- Injected banner persistence failure previously returned success. It now returns a controlled failure and preserves the saved database value. Database mode also avoids creating a duplicate JSON store.
- Announcement, referral and banner fields now reject malformed input. Announcement/rate/referral writes reject unsupported HTTP methods.
- The customer deposit input discarded paise. Decimal entry and UPI app handoff now preserve cents, and out-of-range app payments are blocked.
- Uncertain payment submissions now time out with instructions to check request history. Reference validation and duplicate-tap protection keep the receipt available for recovery.

## Resource changes

- Deposit list requests skip one unrelated withdrawal GROUP BY query. Pending withdrawal badges update from the existing dashboard summary and withdrawal queue responses.
- Transaction read queries select public review fields, excluding encrypted destinations, raw bank details and private idempotency material.
- Payment-proof previews use object URLs that are revoked when replaced, removed or closed, instead of retaining base64 image strings. The preview image source is cleared as well.
- The deposit-change broadcast channel closes after posting. Changed scripts and the service worker use refreshed asset/cache versions.

## Executed verification

- 112 application/build PHP and JavaScript files: zero syntax failures. The final changed customer script/service worker were checked again after the decimal-input adjustment.
- 22 core suites passed: account credentials, app unlock, owner configuration, notification schema/transport/delivery/recovery, referral rewards, support, public settings and market/cache efficiency.
- Financial HTTP/MySQL integration: concurrent duplicate bids, repeated withdrawal reservation, insufficient funds, competing withdrawals, exactly-once refunds, repeated result declaration/correction, duplicate UTR rejection, injected ledger failure rollback, concurrent deposit approvals and final ledger reconciliation.
- Payment-rule integration: malformed amounts, legacy-limit repair, cross-screen limit consistency, fee guard, invalid page/filter rejection and empty-page clamping.
- Admin module integration: authentication gates; market create/edit/status/delete; approved chart URLs; partial rate persistence; referrals; announcement create/archive; encrypted bank storage/masked reads/deletion; member listing; withdrawal counts; banner failure injection; malformed fields and method guards.
- Customer/browser checks: QR display/refresh/load failure at 390/632px, proof-preview lifecycle, UPI handoff amounts, submission timeout/duplicate tap/reference preservation, support drawer, referral visibility/sharing, APK download, market search and notification interfaces.
- Notification publication integration used a real isolated MySQL database for preview, live open, duplicate declaration, final declaration, correction, feed/read state and authentication/origin checks. Firebase transport/device delivery tests used controlled test transports, not a live project.
- Fresh installation from the exact final ZIP: token/account/setup lock, owner settings, secret masking, logo file upload, OTP policy, push-key generation, setup guides, maintenance controls, bounded payment pages, safe audit/proof display, duplicate-tap approval and all 16 admin screens at 1440/1024/768/390/360px.
- Delivery checksum manifest, exclusions, embedded source/documentation consistency and offline documentation rendering passed.

The QR/support browser fixtures were corrected to preserve root-relative stylesheet URLs rather than accidentally requesting an external hostname. Notification fixtures now accept the isolated test port and use a valid app-unlock proof. These are test-fixture corrections, separate from application fixes.

## Local wallet measurement

40 concurrent requests across four local PHP workers: all HTTP 200, median 201 ms, p95 307 ms. The initial run measured 211/346 ms. These figures vary with the development machine and are not a production capacity claim or proof of causation. Raw final timings are in `scratch/finance-performance-results.json`.

## Delivery

- Buyer package: `dist/buyer-package-1.0.2-20261028-141004-26aa5c.zip`
- Buyer SHA256: `b76acea7cee753c470607559a305ae22058f94469b9df78658044389493cdd78`
- Embedded application: `dist/owner-edition-20261028-141001-37cb7b.zip`
- Application SHA256: `fad952a6f349858e7bc7806fc2decf3c7caee6eadd85c04a1de819d14daa756b`

No new database schema migration is required for these changes. Follow the supplied backup/staging/update procedure. Manual transfers still require actual receipt verification by the owner. No real bank transfer, production load test, live OTP delivery or buyer-specific Firebase/browser push delivery was performed. Passing these checks does not guarantee every future combination is defect-free.
