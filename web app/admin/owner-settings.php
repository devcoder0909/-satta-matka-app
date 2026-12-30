<?php
require_once __DIR__ . '/../api/config.php';
require_once __DIR__ . '/../api/audit_helper.php';
if (!isAdminAuthenticated()) { header('Location: /admin/'); exit; }
require_once __DIR__ . '/../api/owner_modules.php';
header('Cache-Control: no-store, private');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Owner settings</title><link rel="stylesheet" href="/css/owner-console.css"><link rel="stylesheet" href="/css/owner-console-layout.css?v=1.1"></head>
<body><main class="owner-shell">
<nav><a href="/admin/">&larr; Admin panel</a><a href="/admin/setup-guides.php">Setup guides</a></nav>
<header><p class="eyebrow">CONFIGURATION</p><h1>Owner settings</h1><p>Set your brand, then add only the services you need.</p></header>
<nav class="section-nav" aria-label="Configuration sections"><a href="#brand">Brand</a><a href="#otp">SMS OTP</a><a href="#in-app">Notifications</a><a href="#save-settings">Save</a><a href="#operations">Checks</a><a href="#modules">More settings</a></nav>
<div id="owner-message" role="status" aria-live="polite">Loading configuration...</div>
<button type="button" id="owner-load-retry" class="secondary" hidden>Try loading again</button>
<form id="owner-form" hidden>
<section class="panel" id="availability"><div class="section-heading"><h2>Service availability</h2><a class="guide-link" href="/admin/setup-guide.php?module=availability">Setup guide &rarr;</a></div><p>Pause new signups, bids, deposits and withdrawal requests during maintenance. Customer login, balances, history and owner settlement controls stay available.</p><div class="fields" data-group="availability"></div></section>
<section class="panel" id="brand"><div class="section-heading"><h2>Business identity</h2><a class="guide-link" href="/admin/setup-guide.php?module=brand">Setup guide &rarr;</a></div><p>Your name and uploaded logo appear across the website and admin login.</p><div class="identity-layout"><div class="logo-uploader"><img id="owner-logo-preview" src="/assets/owner-logo.svg" alt="Business logo preview" width="80" height="80"><div><label for="owner-logo-file">Upload logo</label><input id="owner-logo-file" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="logo-hint"><p id="logo-hint" class="hint">PNG, JPG or WebP. Up to 2 MB. Saved with your changes.</p><span id="logo-selection" class="hint" role="status"></span></div></div><div class="fields" data-group="brand"></div></div></section>
<section class="panel" id="in-app">
<div class="section-heading"><h2>Alerts inside the app</h2><span class="status" data-state="ready">Built in</span></div>
<p>Announcements and result alerts use your app database. No SMS account, Firebase key or notification cron job is needed for customers to read them inside the app.</p>
<div class="integration-links"><a href="/admin/#notifications-sender">Publish an announcement &rarr;</a><a class="guide-link" href="/admin/setup-guide.php?module=announcements">How in-app alerts work</a></div>
</section>
<section class="panel" id="otp">
<div class="section-heading"><h2>SMS OTP</h2><div class="section-meta"><span id="status-otp" class="status"></span><a class="guide-link" href="/admin/setup-guide.php?module=otp">Full guide &rarr;</a></div></div>
<p>Verify phone numbers at signup and allow customers to recover their PIN.</p>
<div class="fields service-switch" data-group="otp"></div>
<details class="integration-details" id="otp-setup"><summary>Set up SMS OTP</summary>
<ol class="integration-steps"><li><strong>Create a widget.</strong> <a href="https://control.msg91.com/" target="_blank" rel="noopener noreferrer">Open MSG91</a>, choose OTP and create a widget for this domain. Select SMS and complete your provider requirements. <a href="https://msg91.com/help/sendotp/how-to-integrate-the-new-login-with-otp-widget/" target="_blank" rel="noopener noreferrer">Provider guide</a>.</li><li><strong>Paste the three credentials below.</strong> Use the widget token for the browser and the Authkey for the server.</li><li><strong>Switch OTP on and <a href="#save-settings">save changes</a>.</strong> <a href="/register" target="_blank" rel="noopener">Try a real signup</a> with a phone you control.</li></ol>
<div class="fields" data-group="otp-credentials"></div>
</details><p class="hint">OTP off: signup does not verify phone ownership and self-service PIN recovery is disabled.</p>
</section>
<section class="panel" id="firebase">
<div class="section-heading"><h2>Android notifications</h2><div class="section-meta"><span id="status-firebase" class="status"></span><a class="guide-link" href="/admin/setup-guide.php?module=firebase">Full guide &rarr;</a></div></div>
<p>Optional push alerts for your own Android app.</p><div class="fields service-switch" data-group="firebase"></div>
<details class="integration-details" id="firebase-setup"><summary>Set up Android push</summary>
<ol class="integration-steps"><li><strong>Get the private JSON.</strong> In your app's <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">Firebase project</a>, open Project settings &rarr; Service accounts &rarr; Generate new private key.</li><li><strong>Import the file and enter your app package.</strong> These must match the Android build. <code>google-services.json</code> is a different file and cannot be used here.</li><li><strong>Switch Android push on and <a href="#save-settings">save changes</a>.</strong> Add its <a href="#operations">scheduled worker</a>, then test on an installed app with notifications allowed.</li></ol>
<div class="credential-import"><label for="firebase-import">Choose service-account JSON</label><input id="firebase-import" type="file" accept=".json,application/json"><p id="firebase-import-status" class="hint" role="status"></p></div>
<div class="fields" data-group="firebase-basics"></div>
<details class="advanced-settings"><summary>Advanced settings &amp; manual JSON</summary><p class="hint">Keep channel and icon values only if they match your APK. Changing the project or package can require rebuilding the app.</p><div class="fields" data-group="firebase-advanced"></div></details>
<a class="guide-link" href="/admin/native-push-setup.php">Check registered Android devices &rarr;</a>
</details></section>
<section class="panel" id="web-push">
<div class="section-heading"><h2>Browser notifications</h2><div class="section-meta"><span id="status-web_push" class="status"></span><a class="guide-link" href="/admin/setup-guide.php?module=web-push">Full guide &rarr;</a></div></div>
<p>Optional alerts for customers who allow notifications in a supported browser. No Firebase account is needed.</p><div class="fields service-switch" data-group="web"></div>
<details class="integration-details" id="web-push-setup"><summary>Set up browser push</summary>
<ol class="integration-steps"><li><strong>Create the keys.</strong> Press the button below and confirm your administrator password. Your saved website address is used as the contact when none is set.</li><li><strong>Switch browser push on and <a href="#save-settings">save changes</a>.</strong> The private key stays on the server.</li><li><strong>Schedule and test.</strong> Add the <a href="#operations">browser worker</a>. Sign in as a test customer on HTTPS, allow notifications, then send a test below.</li></ol>
<button type="button" id="owner-generate-push" class="secondary">Create browser push keys</button>
<details class="advanced-settings"><summary>Advanced keys &amp; contact</summary><p class="hint">Use this to import an existing key pair or change the contact address. Replacing keys may require customers to opt in again.</p><div class="fields" data-group="web-advanced"></div></details>
<p class="hint">Your other edits stay unsaved until you press Save changes.</p>
</details></section>
<section class="panel save-panel" id="save-settings"><div class="section-heading"><h2>Save changes</h2><span id="owner-draft-status" class="hint" role="status">No unsaved changes</span></div><p>Enter your current administrator password. Empty credential fields keep their saved values.</p><label for="owner-password">Administrator password</label><input id="owner-password" type="password" autocomplete="current-password" maxlength="72" required><div class="actions"><button type="submit" id="owner-save">Save changes</button><button type="button" id="owner-reload" class="secondary">Reload saved settings</button></div></section>
</form>
<section class="panel" id="operations"><div class="section-heading"><h2>Check &amp; test setup</h2><a class="guide-link" href="/admin/setup-guide.php?module=operations">Full guide &rarr;</a></div><p>Check the settings you have saved. This does not send SMS or prove delivery.</p><button type="button" class="secondary" id="owner-check-setup">Check saved setup</button><div id="readiness-message" role="status" aria-live="polite"></div><div id="owner-readiness"></div><details id="worker-details"><summary>Set up scheduled push workers</summary><ol class="integration-steps"><li>Open your hosting scheduler, such as cPanel &rarr; Advanced &rarr; Cron Jobs.</li><li>Choose once per minute for each enabled push channel.</li><li>Copy its command below. Replace <code>/usr/bin/php</code> with your host's PHP CLI path, save and inspect the worker output.</li></ol><div id="owner-cron"></div><a href="https://docs.cpanel.net/cpanel/advanced/cron-jobs/" target="_blank" rel="noopener noreferrer">cPanel instructions</a></details><details><summary>Notification queue details</summary><div id="owner-queue-details"></div></details>
<details class="test-notification"><summary>Queue a test notification</summary><p>Use a test customer account you control. It must have opted-in devices on the selected channels. This queues a private test; confirm delivery on the device.</p><form id="owner-test-form"><div class="fields"><div class="field"><label for="test-recipient">Test account mobile number</label><input id="test-recipient" type="tel" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" required autocomplete="off"></div><div class="field"><label for="test-password">Administrator password</label><input id="test-password" type="password" autocomplete="current-password" maxlength="72" required></div></div><div class="channel-options"><label><input id="test-android" type="checkbox">Android push</label><label><input id="test-browser" type="checkbox">Browser push</label></div><button type="submit" id="owner-test-send">Queue test</button><div id="owner-test-message" role="status" aria-live="polite"></div></form></details></section>
<section class="panel" id="modules"><div class="section-heading"><h2>More settings</h2><a class="guide-link" href="/admin/setup-guides.php">All setup guides &rarr;</a></div><details><summary>Show all module settings</summary><p>Open controls for payments, markets and the rest of your business.</p><div class="module-directory compact-directory"><?php foreach (ownerModules() as $id=>$module): ?><article class="module-card"><h3><?= htmlspecialchars($module['title'],ENT_QUOTES,'UTF-8') ?></h3><div class="module-links"><a href="<?= htmlspecialchars($module['configure'],ENT_QUOTES,'UTF-8') ?>">Configure</a><a href="/admin/setup-guide.php?module=<?= htmlspecialchars($id,ENT_QUOTES,'UTF-8') ?>">Guide</a></div></article><?php endforeach; ?></div></details></section>
</main>
<dialog id="push-key-dialog" class="setup-dialog" aria-labelledby="push-key-title"><form id="push-key-form"><h2 id="push-key-title">Create browser push keys</h2><p>Confirm your administrator password. Your other edits will stay unsaved.</p><label for="push-key-password">Administrator password</label><input id="push-key-password" type="password" autocomplete="current-password" maxlength="72" required><div class="actions"><button type="submit">Create keys</button><button id="push-key-cancel" type="button" class="secondary">Cancel</button></div></form></dialog>
<script src="/admin/js/owner-settings.js?v=1.1" defer></script></body></html>
