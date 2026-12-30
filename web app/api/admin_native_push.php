<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET'); http_response_code(405);
    echo json_encode(['status'=>'error','message'=>'GET required.']); exit;
}
require_once __DIR__.'/db.php';
require_once __DIR__.'/audit_helper.php';
requireAdminAuth(); session_write_close();
require_once __DIR__.'/native_fcm.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    $devices=(int)$pdo->query('SELECT COUNT(*) FROM native_push_devices')->fetchColumn();
    $jobs=$pdo->query('SELECT status,COUNT(*) AS total FROM native_push_jobs GROUP BY status')->fetchAll(PDO::FETCH_KEY_PAIR);
    $worker=realpath(dirname(__DIR__).'/scripts/send-native-push.php');
    echo json_encode(['status'=>'success','firebase_configured'=>nativeFcmConfigured(),
        'registered_devices'=>$devices,'jobs'=>array_map('intval',$jobs),
        'cron_script_exists'=>$worker !== false,
        'cron_command'=>$worker !== false ? '/usr/bin/php '.escapeshellarg($worker) : null]);
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Run device registration setup first, then check database availability.']);
}
