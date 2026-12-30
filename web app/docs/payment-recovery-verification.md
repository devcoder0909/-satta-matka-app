# Payment recovery verification

Verified locally on 2026-11-14 for version 1.0.5.

- Executed the actual receipt-submit handler for duplicate taps, timeouts, duplicate references, expired sessions, oversized uploads, rate limits and HTML hosting error responses. The reference remains intact and submission errors persist with recovery actions.
- Executed the actual step/countdown functions: receipt entry remains available after a payment-settings refresh failure, stops the countdown, and cannot start before payment details were shown. The review reminder retains the payment screen.
- Rendered the real payment markup and local CSS in Edge at 390 and 632 pixels. Direct-payment defaults, owner opt-in, saved disable, receipt recovery and expanded help fit the viewport. The QR card remains 224 pixels tall.
- Exercised admin payment settings save/load and real multipart QR uploads against isolated PHP/SQLite fixtures.
- Ran the isolated MariaDB financial integration suite: duplicate UTR rejection, concurrent approvals crediting once, withdrawal reservations/refunds, payout correction, ledger reconciliation and injected-failure rollback passed.
- Checked runtime syntax and verified the buyer package manifest, exclusions, local links and offline handbook rendering at desktop and mobile widths.

These checks do not execute a bank payment or reproduce Google Pay's internal security assessment. Direct links remain off by default. The receiving provider must confirm acceptance for this business; neither manual approval nor an automatic gateway can guarantee acceptance of every transfer.
