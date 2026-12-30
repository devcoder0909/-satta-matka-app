<?php
require_once __DIR__ . '/../api/config.php';
require_once __DIR__ . '/../api/audit_helper.php';
if (!isAdminAuthenticated()) { header('Location: /admin/'); exit; }
require_once __DIR__ . '/../api/owner_modules.php';
$id = $_GET['module'] ?? '';
$module = is_string($id) ? (ownerModules()[$id] ?? null) : null;
if (!$module) { http_response_code(404); $module = ['title'=>'Guide not found','description'=>'Choose a guide from the setup directory.']; }
header('Cache-Control: no-store, private');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
function guideEscape(string $value): string { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title><?= guideEscape($module['title']) ?> | Setup guide</title><link rel="stylesheet" href="/css/owner-console.css"><link rel="stylesheet" href="/css/owner-console-layout.css"></head><body><main class="owner-shell guide-shell">
<nav><a href="/admin/setup-guides.php">&larr; All setup guides</a><a href="/admin/owner-settings.php">Owner settings</a></nav>
<header><p class="eyebrow">SETUP GUIDE</p><h1><?= guideEscape($module['title']) ?></h1><p><?= guideEscape($module['description']) ?></p><?php if (isset($module['configure'])): ?><a class="button-link" href="<?= guideEscape($module['configure']) ?>">Open configuration &rarr;</a><?php endif; ?></header>
<?php if (isset($module['steps'])): ?><section class="panel"><h2>Set up</h2><ol class="guide-steps"><?php foreach ($module['steps'] as $step): ?><li><?= guideEscape($step) ?></li><?php endforeach; ?></ol></section><section class="panel"><h2>Check it works</h2><p><?= guideEscape($module['verify']) ?></p></section><section class="panel"><h2>If something needs attention</h2><p><?= guideEscape($module['troubleshoot']) ?></p></section><?php endif; ?>
<?php if (isset($module['sources'])): ?><section class="panel"><h2>Provider documentation</h2><ul class="guide-sources"><?php foreach ($module['sources'] as $label=>$url): ?><li><a href="<?= guideEscape($url) ?>" target="_blank" rel="noopener noreferrer"><?= guideEscape($label) ?> <span class="hint">(opens a new tab)</span></a></li><?php endforeach; ?></ul></section><?php endif; ?>
<a href="/admin/setup-guides.php">Browse all guides</a>
</main></body></html>
