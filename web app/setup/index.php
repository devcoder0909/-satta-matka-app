<?php
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
require_once dirname(__DIR__) . '/api/installer.php';
$installed = ownerInstallationExists();
$error = '';
$success = false;
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    try {
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site' || ($origin !== '' && $origin !== $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? ''))) throw new RuntimeException('Request origin rejected.', 403);
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 10000) throw new RuntimeException('Setup request is too large.', 413);
        ownerPerformInstall($_POST);
        $installed = $success = true;
    } catch (Throwable $e) {
        http_response_code(in_array($e->getCode(), [403,409,413,422,503], true) ? $e->getCode() : ($e instanceof InvalidArgumentException ? 422 : 503));
        $error = $e->getCode() === 0 && !$e instanceof InvalidArgumentException ? 'Setup is unavailable. Check private storage permissions.' : $e->getMessage();
    }
}
$requirements = ownerInstallRequirements();
function setupEscape(string $text): string { return htmlspecialchars($text, ENT_QUOTES, 'UTF-8'); }
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Install your software</title><link rel="stylesheet" href="/css/owner-console.css"></head><body><main class="owner-shell">
<nav><span>Installation</span><span>Independent owner edition</span></nav><header><p class="eyebrow">WELCOME TO YOUR SOFTWARE</p><h1>Set up your business.</h1><p>Connect your database, create your owner account, and choose your identity. Optional services can be configured later.</p></header>
<?php if ($installed): ?>
<section class="panel"><h2><?= $success ? 'Your installation is ready.' : 'This copy is already configured.' ?></h2><p><?= $success ? 'OTP and device push start switched off. Sign in to configure your integrations, payment details, markets and rules before opening to customers.' : 'Setup is locked to protect the owner account and existing data.' ?></p><a href="/admin/">Open admin panel &rarr;</a></section>
<?php else: ?>
<?php if ($error !== ''): ?><div id="owner-message" role="alert"><?= setupEscape($error) ?></div><?php endif; ?>
<section class="panel"><h2>1. Check your hosting</h2><ul class="checklist"><?php foreach ($requirements as $label => $ok): ?><li><?= setupEscape($label) ?>: <strong><?= $ok ? 'Ready' : 'Needs attention' ?></strong></li><?php endforeach; ?></ul><p>Run <code>php scripts/prepare-install.php</code> in your hosting terminal to prepare private storage and get your setup token. Keep the website directory's sibling private directory outside the public document root.</p></section>
<form method="post" id="setup-form" autocomplete="off">
<section class="panel"><h2>2. Connect an empty MySQL database</h2><p>Create a database and user in your hosting panel first. Existing tables are never overwritten.</p><div class="fields">
<div class="field wide"><label for="setup_token">Private setup token</label><input id="setup_token" name="setup_token" type="password" required minlength="64" maxlength="64" autocomplete="off"></div>
<div class="field"><label for="db_host">Database host</label><input id="db_host" name="db_host" value="localhost" required></div><div class="field"><label for="db_port">Database port</label><input id="db_port" name="db_port" value="3306" inputmode="numeric" pattern="[0-9]+" required></div>
<div class="field"><label for="db_name">Database name</label><input id="db_name" name="db_name" required></div><div class="field"><label for="db_user">Database username</label><input id="db_user" name="db_user" required></div><div class="field"><label for="db_password">Database password</label><input id="db_password" name="db_password" type="password" autocomplete="new-password"></div>
</div></section>
<section class="panel"><h2>3. Create your owner account</h2><div class="fields"><div class="field"><label for="admin_user">Administrator username</label><input id="admin_user" name="admin_user" minlength="3" maxlength="60" pattern="[A-Za-z0-9_.-]+" required autocomplete="username"></div><div class="field"><label for="admin_password">Administrator password (12 to 72 characters)</label><input id="admin_password" name="admin_password" type="password" minlength="12" maxlength="72" required autocomplete="new-password"></div><div class="field"><label for="brand_name">Business name</label><input id="brand_name" name="brand_name" maxlength="80" required></div><div class="field"><label for="app_url">Website address</label><input id="app_url" name="app_url" type="url" placeholder="https://your-domain.com" required></div></div><div class="actions"><button type="submit" <?= in_array(false,$requirements,true) ? 'disabled' : '' ?>>Install software</button></div><p class="hint">This creates private configuration and imports the schema. Keep a backup of your private directory after setup.</p></section>
</form><script src="/js/setup.js" defer></script>
<?php endif; ?></main></body></html>
