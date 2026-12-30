<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/market_store.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $_SERVER['REQUEST_METHOD'] !== 'HEAD') {
    header('Allow: GET, HEAD');
    marketError('Method not allowed.', 405);
}
try {
    $markets = readMarkets($pdo);
    $body = json_encode(['status' => 'success', 'data' => $markets], JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    $etag = '"' . hash('sha256', $body) . '"';
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: public, no-cache');
    header('ETag: ' . $etag);
    if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
        http_response_code(304);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') echo $body;
} catch (Throwable $e) {
    error_log('Market read failed: ' . $e->getMessage());
    header('Cache-Control: no-store');
    marketError('Markets are temporarily unavailable. Please retry.', 503);
}
