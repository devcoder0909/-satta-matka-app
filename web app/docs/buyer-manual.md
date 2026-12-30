# Buyer installation and setup manual

## 1. Read this before uploading

This edition is installed separately for each buyer, with its own database, domain, credentials and private storage. It contains the PHP web application, responsive admin panel, PWA assets and push-notification backend. It has no software subscription billing or remote activation dependency.

Read the handbook locally by double-clicking `START-HERE.html`, then selecting Open complete handbook. The documentation has no CDN, external font, PHP or login dependency. External provider links require internet access, but the included setup instructions remain readable offline.

If you received the organised delivery ZIP, extract it first. `Application.zip` inside that delivery contains the uploadable application. Extract that inner ZIP and upload its contents; do not upload the outer delivery ZIP as if it were the application. The installable application also contains its own Start Here page and Documentation folder.

There are no default customer records, preconfigured payment destinations, seller APKs or preset owner password in a clean installation. The installer creates the owner account. Modules such as OTP and device push start switched off until you configure them.

Application licensing, support contact and service commitments are those supplied by the seller with your purchase. Keep your purchase record and the package release information. Do not send your private configuration or service-account key when requesting support.

## 2. Hosting requirements

| Requirement | What to arrange |
| --- | --- |
| PHP | PHP 8.2 or newer meeting the bundled Composer platform requirements; check the CLI and website PHP versions separately. |
| Extensions | PDO MySQL, mbstring, cURL, OpenSSL and JSON. Fileinfo is useful for upload checks. |
| Database | MySQL/MariaDB accessed with PDO MySQL. The bundled schema uses MySQL-compatible syntax; automated database validation used MariaDB 11.4.5. Verify your production server before launch. |
| Web server | Apache/LiteSpeed with the supplied `.htaccess` enabled is the expected deployment path. Other servers need equivalent routing and private-file protection. |
| HTTPS | A valid certificate and HTTPS origin for production. Push delivery and browser permissions also depend on the browser/device environment. |
| Domain layout | A dedicated domain or subdomain whose document root is the application directory. Installation below a URL path such as `/my-app/` is not supported by the root-relative routes. |
| CLI access | A hosting terminal or a developer/host able to run PHP CLI commands privately for preflight and token preparation. |
| Scheduler | Hosting cron or equivalent scheduled PHP execution for each enabled push channel. |
| Writable storage | The private configuration directory, application runtime data in `api/`, branding uploads in `assets/branding`, and private payment upload storage. |
| Upload limits | Logo files are limited to 2 MB; payment QR files to 5 MB. Configure PHP upload/post limits to accommodate the files plus form overhead; for example, at least 5M uploads and 8M posts for the QR flow. |

The full dependencies are bundled under `vendor/`. A buyer installing the supplied ZIP normally does not need Composer or Node.js. Do not remove the vendor directory to reduce the upload size. Storage usage depends on the database, uploaded payment documents, logs and backups; plan for those in addition to the application files.

The application uses India time for market and financial operations. Changing the website address or your browser timezone does not change that business timezone. International phone-number handling is not a configurable country switch in this edition.

## 3. Understand the directory layout

Use this as an example layout, replacing the account and domain with your actual hosting details:

```text
/home/account/
  public_html/                  application document root
    index.php
    .htaccess
    api/
    admin/
    assets/
    vendor/
    setup/
    scripts/
    Documentation/
  public_html-private/          private directory created by preparation/setup
    bootstrap.php               database settings and payment encryption key
    admin.json                  hashed owner credential and session version
    settings.json               owner configuration and private provider credentials
    payments/                  protected payment-proof uploads
```

The default private directory is the application directory's sibling named `<application-directory-name>-private`. It must be outside **every** public document root, including other domains on the same account. The software can reject a path inside its own root, but cannot discover all of your hosting account's other virtual hosts.

For a custom private location, set the real environment variable `APP_OWNER_PRIVATE_DIR` before running the preparation command. Its parent directory must already exist. Use the same value for web PHP and scheduled PHP workers. Keep the private path unchanged for upgrades and backups.

Use proper file ownership and only the permissions the PHP account needs. The installer writes private directories/files with restrictive permissions. Do not make the private configuration world-readable or use broad write permissions to work around ownership problems.

## 4. Install on a shared hosting panel

1. Create the domain/subdomain and confirm its document root. Enable HTTPS and confirm the certificate works before opening the installer.
2. Extract the installable source ZIP locally, or upload it to the hosting file manager and extract it inside the chosen document root.
3. Confirm the root contains `index.php`, `.htaccess`, `api/`, `admin/`, `setup/`, `scripts/` and `vendor/autoload.php`. File managers can hide dotfiles; explicitly check `.htaccess` was included.
4. Use the panel's database tools to create an empty database and a database user. Assign that user to the database with the privileges needed to create/update the schema and read/write application data. Record the actual host, port, prefixed database name and username.
5. Do **not** import `database/schema.sql` yourself before the fresh wizard. The wizard requires an empty database and imports it as part of creating the private owner configuration.
6. Open the hosting terminal in the application directory and run the preflight command below. Resolve failed requirements. CLI settings can differ from web PHP; the browser wizard checks its environment as well.
7. Run the preparation command. Copy the printed token privately. It expires after 24 hours; running preparation again replaces the previous token while the installation is still unconfigured.
8. Open your HTTPS domain followed by `/setup/`. Enter the token, database details, an owner username, a 12-to-72-character owner password, business name and canonical HTTPS website address.
9. Wait for the success screen, then sign in at `/admin/`. The token is consumed and the installer locks once private bootstrap configuration exists.

```text
php scripts/check-requirements.php
php scripts/prepare-install.php
```

The preparation command must run privately through PHP CLI. If your plan has no terminal, ask your developer or host to run it and deliver the token securely. Do not add a public PHP file that prints a setup token or private credentials. An upload-only plan that cannot support private CLI preparation does not meet this installation flow.

Do not copy actual credentials into `config.local.example.php`. It is a reference file. The normal wizard creates its own private bootstrap configuration; editing PHP configuration is not part of the standard buyer installation.

## 5. Install on a VPS or custom web server

Follow the same empty-database, private-directory, preflight, preparation and browser-wizard sequence. Configure the domain's document root to the application itself and run PHP under the appropriate application account.

For Apache/LiteSpeed, permit the supplied `.htaccess` rules and required rewrite handling. If your host reports a 500 error immediately after upload, review the web-server error log and whether its configuration allows those directives.

Nginx and other servers do not execute `.htaccess`. A developer must provide equivalent PHP handling, root-relative application routes, HTTPS handling, directory-index protection and private-file rules before launch. PHP's built-in server and `router.php` are for isolated local development, not an internet-facing production server.

At a minimum, verify that `config.local.php`, Composer metadata, SQL files, `_db.json` stores, lock files and the `scripts`, `vendor`, `database`, `private`, `tests`, `scratch` and `dist` paths cannot be downloaded. Payment proofs must be accessed through the authenticated screenshot endpoint, not as public files. ACME certificate validation and the intended public documentation path must still work.

If a reverse proxy terminates TLS, configure the upstream PHP/web-server HTTPS state correctly. The application validates request origin for sensitive writes; do not remove those checks to hide a proxy configuration problem.

## 6. First owner login and launch order

Sign in using the owner credentials you created. There is no shared preset owner password. Keep the password in your password manager and back up the newly created private directory securely.

Complete these settings before accepting real customer activity:

1. Open Owner settings and, if setup is ongoing, turn on Pause new customer activity with a clear notice.
2. Set your business identity and upload the logo. Confirm the canonical HTTPS origin used by referrals and notification links.
3. Configure Payment QR & UPI with this business's payee details and support contact. A business logo is not a payment QR.
4. Configure deposit/withdrawal limits, fees and customer terms. Review the separate withdrawal settings in the withdrawal module.
5. Create markets, schedules and chart links. Fresh installations begin with no markets.
6. Review game rates and any enabled referral programme.
7. Configure optional OTP, Android push and browser push as needed. Do not turn them on with incomplete credentials.
8. Run Check setup. Test the customer and owner workflows with controlled test accounts, then turn the activity pause off when ready.

Use Setup guides in the admin panel for the separate module guides. The same module instructions are included later in this offline handbook, so you can read them before the application is installed.

Payment rules and the withdrawal module share the same enforced minimum withdrawal and daily limit. A changed daily limit can reduce the per-request maximum and available quick amounts. The minimum must remain greater than the withdrawal fee; update the fee first if needed.

## 7. Configure your brand and logo

Owner settings accepts a PNG, JPG or WebP file, up to 2 MB and 4096 by 4096 pixels. A square image of at least 192 by 192 pixels is a useful starting asset. SVG uploads and executable files are rejected. Preview the selected file, enter the owner password and save.

The uploader assigns a generated image filename. Do not rename a saved file manually without updating its configuration. Failed or stale configuration saves remove the newly staged image rather than switching the saved logo.

Reload the customer homepage, owner login and installable web-app metadata to check the result. A native Android launcher icon, app package or app display name belongs to the Android build and can require rebuilding/signing the APK.

## 8. Configure optional OTP

1. Open Owner settings, find SMS OTP and expand Set up SMS OTP. Follow the MSG91 link to create a widget for this domain and complete the provider's SMS, domain, template and credit requirements.
2. Paste the widget ID, widget browser token and server Authkey into their separate fields. Keep the server Authkey out of the browser-token field.
3. Switch Require OTP for signup on, then use Save changes with your owner password. The badge stays Not saved until the configuration is saved.

Test a real signup and PIN recovery using a phone you control. A local readiness check only verifies the necessary configuration is present; it does not send SMS or prove provider delivery. Normal customer login uses the PIN.

When OTP is off, signup accepts an unverified mobile number and PIN, and self-service PIN recovery is unavailable. Treat that number as unverified identity. Do not bypass phone verification by editing the browser or accepting a locally invented OTP token.

## 9. Configure Android notifications

1. Open Set up Android push and follow the Firebase link. Use the project belonging to your Android build and obtain a private service-account JSON from its service-account settings, with Cloud Messaging access available.
2. Choose that JSON file and enter the Android package name from your APK. The import shows the project name and marks the draft as unsaved. `google-services.json` belongs in the Android build and is rejected as a server credential.
3. Switch Android notifications on and save. Use Check saved setup to obtain the enabled worker command, then schedule and test it as described below. Advanced settings contains manual JSON entry and channel/icon overrides; these must match your APK.

Install the matching APK on a test phone, allow notifications, log in to the correct website/account and verify device registration. Configure the scheduled Android worker. Queue a test notification to that test account and confirm it is actually displayed.

A valid JSON/private key is only a local credential check. Provider acceptance is a separate check, and actual device display is another. A changed Firebase project, package, server domain or Android resources can require rebuilding the APK. The release does not contain an owner-specific Android source project or signed APK.

## 10. Configure browser notifications and workers

1. Open Set up browser push and choose Create browser push keys. Confirm your owner password in the prompt. The initial keys are saved in one request and a missing contact uses the saved HTTPS website address. Other unsaved fields are preserved.
2. Switch browser push on, then Save changes. Advanced keys & contact allows an existing matching pair or a different HTTPS/mailto contact. The private key stays on the server; replacing keys may require customers to opt in again.
3. Use Check saved setup, expand scheduled push workers and copy the browser command into your hosting scheduler. Test an opted-in customer browser on HTTPS.

Alerts inside the app are separate from Android/browser push. Announcements and result alerts use the application database and need no Firebase account, SMS account or external notification worker for customers to read them inside the app. Use Publish an announcement to create a notice. Optional device push requires its own setup and consent.

Use a supported browser/device on the HTTPS website. Log in as a test customer and enable device notifications from the customer notification screen. Browser permission is required; Android Firebase settings are independent.

Schedule only the enabled channels. The check screen offers a Copy command button for each enabled worker and no commands when push is off. Replace the PHP binary and application path below with the values for your host. Finding a script does not prove a scheduler has run.

```text
* * * * * /usr/bin/php /absolute/application/scripts/send-native-push.php
* * * * * /usr/bin/php /absolute/application/scripts/send-result-push.php
```

If `APP_OWNER_PRIVATE_DIR` is customised, supply the same environment to web PHP and cron. Use the hosting scheduler's output/logs to confirm execution. Keep expected errors from disabled workers out of cron by not scheduling those channels.

Check setup and the queue status before testing. Queue a private test only for a customer account you control, with opted-in devices on the selected channels. The action queues a test; it does not certify delivery. Check the device itself. Existing in-app history remains available when device push is disabled.

## 11. Acceptance checklist before launch

- HTTPS and the canonical domain work at the application root.
- `/setup/` reports that the installation is configured and locked.
- A logged-out browser cannot read owner settings, dashboard totals or readiness details.
- The owner name/logo, support contact, QR, UPI ID and account holder belong to this business.
- Customer signup/login and the chosen OTP policy work as intended.
- Market schedules, rates, chart links and payment rules have been reviewed.
- A controlled deposit/withdrawal workflow has been reviewed with the owner; requests, history and ledger agree.
- Duplicate taps do not create duplicate money movement in the verified workflow.
- Enabled push workers run, registered test devices receive a test, and the owner distinguishes queued/accepted/displayed states.
- The activity pause blocks new activity while allowing existing account reads; resume has been tested.
- Private-file/download checks pass, and a backup has been restored in an isolated environment.

Use a test database for demonstrations, settlement practice and automated tests. Do not publish invented results, run fixture scripts or change balances in a live customer database to test a release.

Deposits use manual QR/UPI approval. Opening a UPI app or submitting a reference does not prove payment. The owner must verify the actual receipt before approving. If submission times out, check request history before trying again with the same receipt reference. Screenshot previews are cleared when removed or the payment screen is closed.

### Direct payment app declines

As of 1.0.7, the customer payment screen offers direct UPI app buttons only. It no longer displays the uploaded QR or a copy-UPI fallback. Enable direct buttons in Payment QR & UPI after verifying the receiving account and device. If direct payments are disabled or unavailable, the customer sees an unavailable message. Previously uploaded QR settings remain stored for compatibility but are not offered on this screen. Receipt submission and manual approval still apply.

Google's direct-payment integration requires a verified merchant account. A personal UPI account does not meet that prerequisite. Ask your receiving bank/payment provider whether it supports this business and UPI intent acceptance. Do not assume changing a URI or adding a merchant category code will remove a security decline.

Payment settings include an optional Merchant category code (MCC). Enter only the exact four-digit code assigned by your provider; leading zeroes are preserved. Leave it blank for a personal account or when no code has been assigned. The application does not verify merchant eligibility. Google Pay uses its documented app-specific iOS link on iPhone/iPad; Android retains package-targeted intents and the generic UPI option. PhonePe on iOS has not been verified. Test the actual phone/browser and receiving account before enabling direct buttons for customers.

In Payment QR & UPI, **Show direct payment app buttons** starts off, including when upgrading settings saved before this switch existed. The uploaded QR, UPI ID and manual receipt verification remain available. Enable the buttons only after the receiving bank/payment provider confirms UPI intent acceptance for this business. Verify on a real device before launch.

If Google Pay says the payment was declined for security reasons and suggests a mobile number, UPI ID or QR, the payment app has rejected the request. The message alone does not identify the cause. Keep the direct buttons off and ask the receiving provider to review merchant eligibility and any account restriction. A merchant account alone does not guarantee acceptance. Do not invent merchant category codes or treat a changed link as a security fix. Check the payment app history before retrying; if money was debited, contact support with the reference instead of paying again. QR payments are also subject to provider checks.

Provider references: [Google Pay integration prerequisites](https://developers.google.com/pay/india/api/android/overview) and [Google Pay limits and security review](https://support.google.com/pay/india/answer/7359498?hl=en).

The customer payment screen includes expandable help and history/support actions. Its review countdown is a reminder, not a bank transaction expiry. It does not restart a payment or prevent receipt entry. If payment details fail to refresh after the payment screen was shown, old payment links and QR are hidden, but the customer can still submit the completed transfer's reference for manual verification.

Submission errors stay visible above the submit button and keep the entered reference. A duplicate reference points to request history; an expired session asks the customer to sign in again; oversized uploads can be removed or replaced. For timeouts, connection errors and server outages, check request history before retrying the submission. Never repeat the bank payment to resolve an uncertain receipt-submission response. A successful receipt submission means pending owner verification, not confirmation from the bank.

## 12. Back up, upgrade and restore

Back up the database, deployed application files, uploaded branding/payment QR images, private payment documents and the entire private configuration directory together. Record the release version and hosting environment. The private payment encryption key is essential for recovering saved encrypted payment details.

An activity pause stops new customer activity checks; it does not lock the database. Requests already in flight and owner/worker operations can still complete. Coordinate other writers with your database backup process when a consistent backup is needed.

For an update, read the release notes, take and verify a backup, deploy to an isolated staging copy first, and follow any explicit migration instructions for that release. Keep private paths, credentials and encryption keys unchanged. This edition's documented changes do not require a new customer-table migration.

Do not run the fresh installer against an existing database, delete the private bootstrap to force a reinstall, or replace the payment key during an upgrade. The fresh SQL schema is not an upgrade migration.

For restore, use a separate directory/domain first. Restore the matching database and private directory, uploaded files and source release. If the private directory moves, update environment/path settings and the private bootstrap's absolute credential/upload paths carefully. Confirm decryption, owner access, request history and ledger consistency before moving traffic.

If an upgrade fails, restore the matching source, database and private/upload backup as one release set. Rolling back only PHP files after a database migration may be incompatible; follow the migration/rollback notes provided with that release.

## 13. Troubleshoot installation and configuration

| Symptom | Check and next action |
| --- | --- |
| Token invalid or expired | Confirm the correct private directory/environment, then rerun preparation on an unconfigured installation. Use the newest token within 24 hours. |
| Already configured | Use the owner panel or the upgrade procedure. Do not remove bootstrap/admin files to bypass the lock. |
| Database not empty | Choose a fresh empty database. The wizard deliberately refuses to overwrite tables. |
| Import failed partway | Check schema privileges and host logs. MySQL DDL cannot be rolled back as a single transaction; use a new empty database for the retry. |
| Database access denied | Recheck host/port, hosting prefixes, assigned database user and password. Do not publish the credentials in a screenshot. |
| Private storage unavailable | Verify the private path's parent exists, is outside public document roots and is writable by the PHP account. CLI and web PHP must use the same environment/path. |
| Immediate web-server 500 | Review the hosting error log, PHP version/extensions and `.htaccess` permissions/directives. |
| Clean routes or admin return 404 | Check document root, `.htaccess`, rewrite support and root-domain deployment. Custom servers need equivalent routing. |
| Logo/QR upload fails | Check actual image type, size/dimensions, PHP upload/post limits and target directory ownership. |
| Logo changed but Android icon did not | Rebuild the Android app with the intended native resources; a website upload cannot change an installed APK's launcher assets. |
| OTP does not arrive/verify | Check the MSG91 widget token, Authkey, permitted domain/server IP, credits and provider-side widget/template configuration. |
| Push is configured but no phone alert appears | Verify the matching project/package, channel/icon resources, notification permission, registered device, cron execution and queue outcome. |
| Browser alert subscription fails | Check HTTPS, browser support/permission, VAPID pair/contact and subscription state. Replacing keys may require opting in again. |
| Activity is rejected with a pause message | Review Owner settings → Service availability. Login/history should remain available while hosting/database are online. |
| Saved value cannot be edited | An environment variable manages that field. Ask the host/developer to change the environment intentionally. |
| Request rejected as cross-origin | Use the canonical origin and correct proxy HTTPS configuration. Keep origin protections enabled. |
| Encrypted payment details cannot be opened after moving | Restore the matching payment encryption key and private paths from the same backup set; do not generate a replacement key. |

Browser developer tools and server logs are useful, but redact credentials, cookies, phone numbers, payment documents and provider tokens before sharing them. Local validation is not a substitute for checking provider account errors or actual device receipt.

## 14. Support handoff and scope

Send the seller the release version, a brief reproduction sequence, expected/actual behaviour, affected browser/device, PHP and database versions, and a redacted error/status message. Mention whether it is a fresh install or an update and whether it reproduces in staging. Never send live customer exports or the private directory as a normal support attachment.

If the owner password is lost, use a trusted developer with private hosting access. There is no public reset-by-email flow for the owner and no shared recovery password. Back up first; recovery must preserve the database, payment encryption key and private bootstrap, and replace the private owner credential hash/version through a controlled administrative procedure. Do not force the fresh installer to run again.

There is no invented support email, support period, license grant or uptime promise in this package. Use the purchase channel and terms supplied by the seller. The dependency notices describe bundled components; keep their original notices intact.

This is a documented source-code delivery, not a claim of CodeCanyon/Envato acceptance. Publishing a marketplace listing, selecting its license/support terms and supplying listing assets are separate seller actions.
