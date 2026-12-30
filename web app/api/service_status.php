<?php
require_once __DIR__ . '/config.php';

function customerServiceStatus(): array {
    return ['paused'=>appFeatureEnabled('ACTIVITY_PAUSED',false), 'message'=>(string)appConfig('ACTIVITY_PAUSE_MESSAGE','New activity is temporarily paused. Your account and history remain available.')];
}

function requireCustomerActivityOpen(): void {
    $status = customerServiceStatus();
    if (!$status['paused']) return;
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('Retry-After: 300');
    http_response_code(503);
    echo json_encode(['status'=>'error','success'=>false,'code'=>'ACTIVITY_PAUSED','message'=>$status['message']]);
    exit;
}
