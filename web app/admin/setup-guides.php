<?php
require_once __DIR__ . '/../api/config.php';
require_once __DIR__ . '/../api/audit_helper.php';
if (!isAdminAuthenticated()) { header('Location: /admin/'); exit; }
require_once __DIR__ . '/../api/owner_modules.php';
header('Cache-Control: no-store, private');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
function guideEscape(string $value): string { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Setup guides</title><link rel="stylesheet" href="/css/owner-console.css"><link rel="stylesheet" href="/css/owner-console-layout.css"></head><body><main class="owner-shell">
<nav><a href="/admin/">&larr; Admin panel</a><a href="/admin/owner-settings.php">Owner settings</a><a href="/Documentation/index.html">Installation handbook</a></nav>
<header><p class="eyebrow">HELP CENTRE</p><h1>Setup guides</h1><p>Choose a module for its setup steps, checks and troubleshooting. Each guide links directly to its configuration.</p></header>
<div class="module-directory"><?php foreach (ownerModules() as $id=>$module): ?><article class="module-card"><h2><?= guideEscape($module['title']) ?></h2><p><?= guideEscape($module['description']) ?></p><div class="module-links"><a href="/admin/setup-guide.php?module=<?= guideEscape($id) ?>">Read setup guide &rarr;</a><a href="<?= guideEscape($module['configure']) ?>">Configure</a></div></article><?php endforeach; ?></div>
</main></body></html>
