<?php
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '')!=='GET') {
    header('Allow: GET'); http_response_code(405);
    echo json_encode(['status'=>'error','message'=>'GET required.']); exit;
}
require_once __DIR__.'/db.php';
require_once __DIR__.'/support_contact.php';
try {
    echo json_encode(['status'=>'success','data'=>readSupportContact($pdo)],JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode(['status'=>'error','message'=>'Support details are temporarily unavailable. Please try again.']);
}
