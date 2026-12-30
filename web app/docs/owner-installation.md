# Independent owner edition

This software is sold manually. Each buyer hosts their own installation and database. There is no subscription billing or remote license activation.

## Install

1. Use a dedicated HTTPS domain whose document root is the application directory. PHP 8.2+, MySQL/MariaDB, PDO MySQL, mbstring, cURL, OpenSSL and JSON are required. Apache/LiteSpeed must allow the supplied `.htaccess`. For Nginx, configure equivalent private-file rules before deployment.
2. Upload and extract the release ZIP. The packaged `vendor` directory contains PHP dependencies; running Composer is optional for this release.
3. Create an **empty database** and database user in the hosting panel. Grant application read/write and schema setup permissions.
4. In the hosting terminal, from the application directory, run `php scripts/prepare-install.php`. If you have no terminal, ask the host to run this command. It creates private storage and prints a token valid for 24 hours.
5. Open `https://YOUR-DOMAIN/setup/`. Enter the token, database details, administrator username/password, business name and HTTPS website address.
6. Sign in at `/admin/`. Open **Owner settings** to upload your logo and configure optional integrations. **Setup guides** at `/admin/setup-guides.php` has a separate guide and configuration link for every module. Configure payment QR/UPI, support contacts, game rates, markets, payment rules and terms before opening to customers.

The installer requires a new empty database, starts with no markets, and disables OTP, Android push and browser push. It refuses to overwrite existing installations or tables. If an import fails, fix hosting permissions and retry using a new empty database; MySQL schema changes cannot be rolled back as one transaction.

## Private storage

The default directory is the application directory's sibling named `<directory-name>-private`. For `/home/account/public_html`, that is `/home/account/public_html-private`. It MUST be outside every public document root. Alternatively set `APP_OWNER_PRIVATE_DIR` in the server environment to an absolute private directory with an existing parent. Set this before running the preparation command and keep the same value for PHP web requests and scheduled workers.

The private directory contains database configuration, the hashed admin password, owner settings and a generated payment encryption key. Keep it readable/writable only by the PHP account. Secrets are stored in private files, not returned to the settings UI. Back up this directory securely with the database. Losing the payment key can make saved bank/payment details unrecoverable. Environment variables override owner settings; such fields show as hosting-managed.

## Optional services

- **OTP:** Enable signup verification only after configuring your own MSG91 widget ID, browser widget token and server auth key. Test signup and PIN recovery with a phone. With OTP disabled, signup uses a mobile number and PIN without verifying ownership, and self-service PIN recovery is blocked. Do not treat an unverified mobile number as verified identity. Normal PIN login continues to work.
- **Android push:** Paste your Firebase **service-account JSON**, not `google-services.json`. The panel validates its JSON, project, email and private key locally; this is not a live delivery test. Your Android app must use the same Firebase project. A different project, package, domain or branding may require rebuilding the APK. An owner-specific APK is not included in the release.
- **Android build identifiers:** Set the package name, result/win channel IDs and notification icon resource to match the buyer’s APK. New installations leave the package blank until configured. Existing installations keep their legacy identifiers until explicitly changed.
- **Browser push:** Generate the initial VAPID key pair from the owner console, or configure an existing matching pair, then set an HTTPS or mailto contact. Key generation requires the owner password and keeps the private key on the server. Customers must opt in. It is independent of Android Firebase settings.
- Turning a push channel off stops new jobs for that channel and pauses its dispatch worker. Existing jobs remain subject to the existing expiry rules when reenabled. In-app notification history remains available.

Configure cron on your host to run each enabled channel every minute using the host's PHP CLI path and the application's absolute path:

```text
* * * * * /usr/bin/php /absolute/app/scripts/send-native-push.php
* * * * * /usr/bin/php /absolute/app/scripts/send-result-push.php
```

Check `/admin/native-push-setup.php` for Firebase, devices and queue status. Confirm receipt on an actual device before relying on notifications. Keep disabled channels out of cron to avoid expected configuration errors.

## In-app setup help and checks

The dashboard now shows aggregate totals and links to pending deposits, pending withdrawals and payouts in progress. **Deposits** searches all matching records on the server, in pages of 25; **Withdrawals** handles payouts separately. The **Service availability** guide explains how to pause new activity while preserving account reads and owner settlement.

Owner settings links directly to the OTP, Android push, browser push, branding and worker guides. Every main admin module also has a **Setup guide** link. The full directory is `/admin/setup-guides.php`; individual guides use `/admin/setup-guide.php?module=otp`, `module=firebase`, `module=web-push` and the other listed module IDs. Guides require administrator login.

Use **Check setup** for database/schema, private storage, logo storage, dependencies, optional integrations, registered-device counts and queue counts. Cron commands are shown for the current installation, but script discovery does not prove that hosting cron is scheduled or running. Check hosting logs and actual device receipt separately.

Use **Queue a test notification** with a test customer account you control. Select an enabled channel, enter that account’s mobile number and confirm with the administrator password. Only that account’s opted-in devices are queued. The scheduled worker must run; a queued job is not confirmed delivery. Test history stays private to the recipient and is not a financial win or balance change.

Logo upload accepts PNG, JPG and WebP up to 2 MB and 4096 by 4096 pixels. Files receive generated image filenames in `assets/branding`. Unsupported files are rejected; failed configuration saves remove newly staged files. Uploaded branding is excluded from seller release archives and must be backed up by the owner. The owner’s uploaded logo changes website/PWA branding; native Android launcher icons still require an app rebuild.

Enabling an integration requires its necessary credentials. Browser push keys must form a matching P-256 pair. Configure MSG91 message templates in the provider’s widget settings.

## Upgrade and backups

Back up the database, private directory, uploaded files and deployed source before replacing code. Keep `APP_OWNER_PRIVATE_DIR`, the payment encryption key and credentials unchanged. This version introduces settings without changing existing customer tables. Existing configured installations should use the owner console directly; the installer is locked. Future releases requiring database changes must supply explicit migrations; do not use the fresh installer as an upgrade tool.

## Seller release

Run `php scripts/build-release.php`. It creates a ZIP and SHA256 in `dist/`, using an allowlist that excludes local configuration, JSON customer stores, uploaded payment documents, payment QR images, seller logo, APKs, tests, scratch files and private storage. Review the archive before delivery. Buyers supply their own logo, payment information and Android build. The PHP pages render the owner's brand immediately; the legacy static HTML shell applies it after loading public configuration. The installable manifest uses the buyer's settings.

## Deployment verification

Confirm `/setup/` is locked, owner settings reject logged-out requests, OTP policy matches signup behavior, payment configuration belongs to the buyer, scheduled workers run, and backup restoration works. Confirm private files and `dist/`, `scripts/`, `database/`, `tests/`, `vendor/` and configuration files cannot be downloaded over HTTP. Real SMS and push delivery require the buyer's working provider accounts and devices.
