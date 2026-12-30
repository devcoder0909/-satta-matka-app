<?php
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if (!in_array($_SERVER['REQUEST_METHOD']??'GET',['GET','HEAD'],true)) { header('Allow: GET, HEAD'); header('Cache-Control: no-store'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'GET required.']); exit; }
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/public_settings_store.php';
try {
    if (!$pdo) throw new RuntimeException('Database unavailable');
    $body = json_encode(publicSettingsSnapshot($pdo),JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
    $etag = '"' . hash('sha256',$body) . '"';
    header('Cache-Control: public, no-cache');
    header('ETag: ' . $etag);
    if (trim($_SERVER['HTTP_IF_NONE_MATCH']??'')===$etag) { http_response_code(304); exit; }
    if (($_SERVER['REQUEST_METHOD']??'GET')!=='HEAD') echo $body;
} catch (Throwable $e) { http_response_code(503); header('Cache-Control: no-store'); echo json_encode(['status'=>'error','message'=>'Display settings are unavailable. Please retry.']); }
