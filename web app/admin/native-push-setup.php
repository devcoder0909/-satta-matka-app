<?php
require_once __DIR__ . '/../api/config.php';
require_once __DIR__ . '/../api/audit_helper.php';
if (!isAdminAuthenticated()) { header('Location: /admin/'); exit; }
header('Cache-Control: no-store, private');
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <title>Android device status</title>
    <link rel="stylesheet" href="/css/owner-console.css"><link rel="stylesheet" href="/css/owner-console-layout.css">
</head>
<body>
    <main class="owner-shell guide-shell">
        <nav><a href="/admin/owner-settings.php#firebase">&larr; Android push settings</a><a href="/admin/setup-guide.php?module=firebase">Setup guide</a></nav>
        <header><h1>Android device status</h1><p>Check registration tables, Firebase configuration and delivery queues.</p></header>
        <section class="panel"><h2>Device registration</h2>
        <p>This creates the table needed to register Android notification devices.</p>
        <button id="setup" type="button">Set up device registration</button>
        <p id="status" role="status" aria-live="polite"></p>
        </section><section class="panel"><h2>Automatic result alerts</h2>
        <p>Checks configuration and delivery counts without sending a notification.</p>
        <button id="check" type="button">Check Firebase status</button>
        <pre id="firebase-status" role="status" aria-live="polite"></pre>
        </section>
    </main>
    <script>
        const button = document.getElementById('setup');
        const status = document.getElementById('status');
        button.addEventListener('click', async () => {
            button.disabled = true;
            status.textContent = 'Setting up device registration…';
            try {
                const response = await fetch('/api/setup_native_push.php', {
                    method: 'POST', credentials: 'same-origin',
                    headers: {'Content-Type': 'application/json'}, body: '{}',
                    signal: AbortSignal.timeout(30000)
                });
                const result = await response.json();
                if (!response.ok || result.status !== 'success') {
                    throw new Error(response.status === 403
                        ? 'Sign in to the admin panel in this browser, then try again.'
                        : result.message || 'Setup failed. Please retry.');
                }
                status.textContent = result.message;
            } catch (error) {
                status.textContent = error.message || 'Connection failed. Please retry.';
            } finally {
                button.disabled = false;
            }
        });
        document.getElementById('check').addEventListener('click', async (event) => {
            const check = event.currentTarget;
            const output = document.getElementById('firebase-status');
            check.disabled = true;
            output.textContent = 'Checking…';
            try {
                const response = await fetch('/api/admin_native_push.php', {
                    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000)
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || 'Sign in as administrator and retry.');
                output.textContent = 'Firebase credentials: ' + (data.firebase_configured ? 'Configured (live delivery not yet verified)' : 'Missing or invalid')
                    + '\nRegistered devices: ' + data.registered_devices
                    + '\nQueue counts: ' + JSON.stringify(data.jobs)
                    + '\nCron script: ' + (data.cron_script_exists ? 'Found' : 'Missing')
                    + '\nCron command: ' + (data.cron_command || 'Upload scripts/send-native-push.php first.')
                    + '\nSent means accepted by Firebase; it does not confirm display on a phone.';
            } catch (error) { output.textContent = error.message || 'Status unavailable.'; }
            finally { check.disabled = false; }
        });
    </script>
</body>
</html>
