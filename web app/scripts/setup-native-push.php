<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__).'/api/db.php';
require_once dirname(__DIR__).'/api/native_push_store.php';
require_once dirname(__DIR__).'/api/result_notifications.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    nativePushSchema($pdo);
    ensureResultNotifications($pdo);
    echo "Native push device table ready.\n";
} catch (Throwable $e) {
    fwrite(STDERR,"Native push setup failed. Check database configuration.\n"); exit(1);
}
