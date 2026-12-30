# Reliability and resource-use notes

This edition remains a standalone PHP/MySQL application. No additional runtime services, Redis or Node server are required. Software sales remain manual.

## Changes verified in this release

- Browser key creation returns safe public metadata and its new revision in the protected POST response, removing a follow-up settings GET. Other drafts are preserved. Settings read failures disable stale edits and expose a retry control.
- Setup checks use one zero-row schema probe on a complete installation instead of separate probes for every table. If optional push tables are missing, a second probe checks in-app alerts independently. These checks remain user-triggered rather than polling in the background.

- Payment rule updates accept plain decimal amounts and synchronise the withdrawal minimum/daily limit with the withdrawal configuration. Invalid pages/filters return validation errors instead of silently selecting unintended pages.
- Transaction list/read queries select only public review fields, excluding encrypted destination data and raw legacy bank details. Deposit lists skip the unrelated withdrawal-status aggregate; the withdrawal screen and existing dashboard aggregate maintain those counts.
- Failed banner database writes return an error and preserve saved settings. Database mode avoids the duplicate JSON write. Announcement, referral and banner fields have explicit malformed-input guards.
- Payment submissions use a bounded timeout and tell customers to check history after an uncertain response. Screenshot previews use disposable object URLs rather than retaining large base64 strings.

- The customer’s rates, terms, referrals and banner share a single public settings endpoint and one settings SELECT. Concurrent display consumers share the same request; ETag revalidation avoids retransmitting unchanged display data. This cache is never used to authorise financial operations.
- The dashboard uses an authenticated aggregate summary. It does not download member or market records just to calculate totals. Dashboard polling pauses in hidden tabs, and cross-tab payment changes refresh the active module.
- Deposit requests are fetched in pages of 25. Search and status filters run on the server, including UTR, request reference, customer and note fields. This replaces filtering only the latest 200 downloaded records. Withdrawals retain their dedicated paginated workflow, with an Approved / Processing filter.
- Notification schema validation uses one zero-row probe per connection, then reuses verification within the request. Unchanged notification polls omit the event history while still refreshing unread counts. Read APIs keep account isolation and release session locks when their session work is complete.
- Audit fields render as text. Payment-proof buttons use data attributes instead of interpolating customer names into JavaScript; proof links must be local HTTP(S) URLs. Completed browser alert audio contexts are closed.

## Local measurements

| Check | Result |
| --- | --- |
| Four simultaneous public display consumers | One HTTP request and one settings SELECT |
| Cold notification schema validation | One SQL probe, replacing seven separate probes |
| 100 repeated validations on an already verified connection | Zero further SQL queries |
| 100-event notification feed fixture | 20,312 bytes full; 47 bytes for an unchanged feed response |
| Dashboard browser network check | One summary request; no member/market record downloads |
| Payment search regression fixture | An older UTR outside the former 200-row window is found; pages remain bounded to 25 |

Payload figures describe the fixture’s feed JSON, excluding HTTP headers and the API’s push-configuration envelope. These are development measurements, not a production throughput or hosting-capacity guarantee.

The financial concurrency suite also passed duplicate bid/withdrawal submissions, competing withdrawals, duplicate deposit approvals, rejection refunds, injected database rollback, result correction and final ledger reconciliation. A local four-worker burst of 40 wallet requests completed successfully. Raw local financial timings remain in the seller workspace’s `scratch/finance-performance-results.json`; they are not a production benchmark.

## Owner operations

Use **Owner settings → Service availability** to pause new signups, bids, deposits and withdrawal requests. Confirm with the owner password. Existing login, balances, history and owner settlement remain available while the database and hosting are online. Pausing itself does not change balances. New requests are checked immediately; requests already in flight can finish. An open customer page picks up its notice on the next display-settings refresh. This switch does not create a database backup lock.

Use the dashboard attention links to reach pending deposits, pending withdrawals or payouts in progress. Deposits and withdrawals have separate queues. Use **Setup guides** for provider and hosting steps; valid credentials, cron execution and receipt on a device remain distinct checks.

For upgrades, back up the database, private configuration and uploads together, deploy the updated files, then verify setup checks and a small controlled transaction workflow. This release introduces no new customer-table migration. Environment-managed settings continue to override the owner panel.

For capacity planning, measure on the buyer’s actual hosting and dataset. Search with leading wildcards and aggregate totals still require database work; bounded responses do not make arbitrary traffic free. Preserve the supplied database indexes, configure scheduled workers only for enabled channels, and inspect slow queries and queue backlog before increasing capacity.
