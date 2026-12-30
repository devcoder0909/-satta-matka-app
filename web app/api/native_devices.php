<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST'); http_response_code(405);
    echo json_encode(['status'=>'error','message'=>'POST required.']); exit;
}
require_once __DIR__.'/db.php';
require_once __DIR__.'/native_push_store.php';
try {
    if (!$pdo) financeFail('Device registration unavailable.',503);
    if (!str_contains(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) financeFail('JSON required.',415);
    $phone = financeUser();
    $input = json_decode(file_get_contents('php://input'),true);
    if (!is_array($input)) financeFail('Invalid request.',422);
    // Phone ownership is derived exclusively from the authenticated session.
    nativePushUpdate($pdo,$phone,$input);
    echo json_encode(['status'=>'success']);
} catch (FinanceError $e) {
    http_response_code($e->getCode() ?: 422);
    echo json_encode(['status'=>'error','message'=>$e->getMessage()]);
} catch (Throwable $e) {
    // Avoid logging device tokens or SQL containing them.
    error_log('Native device registration failed.');
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Device registration temporarily unavailable.']);
}
