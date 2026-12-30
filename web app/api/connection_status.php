<?php
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    http_response_code(405); header('Allow: GET'); echo json_encode(['status'=>'error','message'=>'Method not allowed.']); exit;
}
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/rate_limit.php';
$username = $_SERVER['PHP_AUTH_USER'] ?? '';
$password = $_SERVER['PHP_AUTH_PW'] ?? '';
if ($username === '' && isset($_SERVER['HTTP_AUTHORIZATION']) && str_starts_with($_SERVER['HTTP_AUTHORIZATION'], 'Basic ')) {
    $decoded = base64_decode(substr($_SERVER['HTTP_AUTHORIZATION'], 6), true);
    if ($decoded !== false) [$username, $password] = array_pad(explode(':', $decoded, 2), 2, '');
}
if ($username !== '' || $password !== '') consumeAccessAttempt('connection_diagnostics', 10, 900);
require_once __DIR__ . '/admin_credentials.php';
try { $validPassword = verifyAdminPassword($password, adminCredential()); }
catch (Throwable $e) { $validPassword = false; }
if (!hash_equals((string)appConfig('ADMIN_USER', 'admin'), $username) || !$validPassword) {
    http_response_code(401); header('WWW-Authenticate: Basic realm="MatkaBooking connection check", charset="UTF-8"');
    echo json_encode(['status'=>'error','message'=>'Administrator credentials required.']); exit;
}
define('ALLOW_DB_UNAVAILABLE_FOR_DIAGNOSTICS', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/database_diagnostics.php';
echo json_encode(databaseDiagnostics($pdo, $dbConnectionError), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
