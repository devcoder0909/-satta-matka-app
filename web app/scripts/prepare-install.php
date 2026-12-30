<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/installer.php';
try {
    if (ownerInstallationExists()) throw new RuntimeException('Already configured. Open /admin/owner-settings.php instead.');
    $dir = ownerPrivateDirectory();
    if (!is_dir($dir) && !mkdir($dir, 0700)) throw new RuntimeException('Cannot create private storage outside the website directory.');
    $token = bin2hex(random_bytes(32));
    ownerAtomicWrite($dir . '/setup-token.json', json_encode(['hash'=>hash('sha256',$token),'expires_at'=>time()+86400], JSON_THROW_ON_ERROR));
    echo "Open https://YOUR-DOMAIN/setup/ and enter this token (valid 24 hours):\n" . $token . "\nKeep the token private. Setup cannot run again after installation.\n";
} catch (Throwable $e) { fwrite(STDERR, $e->getMessage() . "\n"); exit(1); }
