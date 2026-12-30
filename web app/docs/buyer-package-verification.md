# Owner Edition delivery verification

## Current delivery: 1.0.1

Validated the simplified dashboard and handbook on 28 October 2026.

- Delivery: `dist/buyer-package-1.0.1-20261028-133520-70a19b.zip`
- Delivery SHA256: `5894e9e07aa1c849628b9e8bf29f5d908e44a5b0ce5067313348889f7fe59bc9`
- Application: `dist/owner-edition-20261028-133517-4fee7b.zip`
- Application SHA256: `61ea3927a1b4891078a7896e0413def5c90c8403fcd326bb336b420af7824339`

The dashboard contains exactly four daily task shortcuts; its withdrawal shortcut opens the pending queue. The previous dynamic duplicate was removed. Documentation browser checks verify folded chapters, automatic reveal through direct guide links, unique anchors, and phone layout with every chapter expanded. Package checks verify checksums and complete module/configuration references. The extracted-source integration checks also cover all 16 admin sections at desktop, tablet and phone widths.

## Previous delivery: 1.0.0

Validated on 28 October 2026 with PHP 8.2.33, MariaDB 11.4.5 and headless Microsoft Edge on Windows. This records checks for this delivery, not a guarantee about every hosting environment or external provider account.

## Delivery artifacts

- `dist/buyer-package-1.0.0-20261028-035100-614b7c.zip`
- Delivery SHA256: `360555969c5478ef67525ea7eb9ab66c7c1c43f84109cbd9bba44e0990e3ab2d`
- Embedded application matches `dist/owner-edition-20261028-035057-633d6c.zip`.
- Application SHA256: `512339b2d9e220bdd0aae9fb9fbdc5370a13d9ff281568839ef86b8664dab939`

## Checks

- `php tests/owner_release_test.php`: source allowlist, neutral branding, required documentation/dependencies and customer/credential exclusion.
- `php tests/documentation_package_test.php`: all outer-package checksum entries, embedded source consistency, version/file count, offline links and anchors, all 16 module guides and 20 configuration keys.
- `node tests/documentation_browser.cjs`: actual extracted delivery opened with network disabled; Start Here and handbook render at 1440, 1024, 768, 390 and 360 pixels; local styles, UTF-8, mobile contents and zero external resource requests verified. Read-only CLI checks pass with valid storage and reject absent extensions or an unsafe private path without creating private files.
- `node tests/owner_installation_integration.cjs` with `OWNER_RELEASE_ARCHIVE` pointing to the application above: isolated empty database, token validation, hashed owner account, permanent setup lock, pre-install handbook, authenticated settings/CSRF/password/revision checks, masked credentials, OTP policy, private push-key generation, uploaded logo, readiness and linked module guides, maintenance pause, display caching, bounded payment pages, aggregate dashboard, safe audit/proof rendering and responsive admin modules.
- PHP syntax checks passed for changed PHP scripts/pages and package tests; Node syntax checks passed for browser/integration tests.

Screenshots: `scratch/documentation-verification/` (handbook/Start Here) and `scratch/owner-console-verification/` (admin). These development artifacts are excluded from buyer archives.

SMS and actual Android/browser push delivery still require the buyer's own provider accounts, scheduled workers and opted-in devices, as explained in the shipped manual. No Envato/CodeCanyon approval is implied.
