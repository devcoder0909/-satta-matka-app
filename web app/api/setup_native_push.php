<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    echo json_encode(['status'=>'error','message'=>'POST required.']);
    exit;
}
require_once __DIR__.'/db.php';
require_once __DIR__.'/audit_helper.php';
requireAdminAuth();
session_write_close();
require_once __DIR__.'/native_push_store.php';
require_once __DIR__.'/result_notifications.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    nativePushSchema($pdo);
    ensureResultNotifications($pdo);
    echo json_encode(['status'=>'success','message'=>'Native push device and delivery tables ready.']);
} catch (Throwable $e) {
    error_log('Native push browser setup failed.');
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Setup unavailable. Check database configuration and permissions.']);
}
