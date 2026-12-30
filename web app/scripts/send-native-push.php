<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__).'/api/db.php';
require_once dirname(__DIR__).'/api/native_push_worker.php';
try {
    if (!$pdo || !nativeFcmConfigured()) throw new RuntimeException('Configuration unavailable');
    $counts=dispatchNativePush($pdo,500);
    echo json_encode(['status'=>'success','counts'=>$counts],JSON_THROW_ON_ERROR).PHP_EOL;
    exit($counts['failed']>0 ? 2 : 0);
} catch (Throwable $e) {
    fwrite(STDERR,"Native push worker unavailable. Check setup and private Firebase configuration.\n");
    exit(1);
}
