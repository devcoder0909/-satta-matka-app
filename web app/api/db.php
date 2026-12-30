<?php
date_default_timezone_set('Asia/Kolkata');
require_once __DIR__ . '/config.php';
if (PHP_SAPI !== 'cli') {
    $requestMethod = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($requestMethod, ['GET', 'HEAD', 'OPTIONS', 'POST', 'DELETE'], true)) {
        http_response_code(405); header('Allow: GET, HEAD, POST, DELETE, OPTIONS');
        echo json_encode(['status' => 'error', 'message' => 'Method not allowed.']); exit;
    }
    if (in_array($requestMethod, ['POST', 'DELETE'], true)) {
        $scheme = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http';
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site' || ($origin !== '' && $origin !== $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? ''))) {
            http_response_code(403); echo json_encode(['status' => 'error', 'message' => 'Request origin rejected.']); exit;
        }
        if (str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
            $rawBody = file_get_contents('php://input');
            $bodyValue = json_decode($rawBody, true);
            if (!is_array($bodyValue) || json_last_error() !== JSON_ERROR_NONE) {
                http_response_code(400); echo json_encode(['status' => 'error', 'message' => 'Invalid JSON request.']); exit;
            }
        }
    }
    if (($requestMethod ?? '') === 'POST' && in_array(basename($_SERVER['SCRIPT_FILENAME'] ?? ''),['place_bid.php','add_fund.php','withdraw_fund.php'],true)) {
        require_once __DIR__ . '/service_status.php';
        requireCustomerActivityOpen();
    }
}

// ==========================================================================
// Database Configuration for Matka Booking - Hostinger Production
// Private user APIs require proof of an unlocked app instance.
if (PHP_SAPI !== 'cli') {
    $privateApi = basename($_SERVER['SCRIPT_FILENAME'] ?? '');
    $privateRoutes = ['place_bid.php', 'wallet.php', 'get_history.php', 'add_fund.php', 'withdraw_fund.php', 'bank_details.php', 'account_features.php', 'notifications.php'];
    $privateAuth = $privateApi === 'auth.php' && in_array($action ?? '', ['get_profile', 'me', 'profile', 'change_pin', 'referral_info'], true);
    if (in_array($privateApi, $privateRoutes, true) || $privateAuth) {
        require_once __DIR__ . '/audit_helper.php';
        require_once __DIR__ . '/app_unlock.php';
        initSessionIfNeeded();
        if (!empty($_SESSION['user_phone']) && !appUnlockValid() && !isAdminAuthenticated()) {
            http_response_code(423);
            echo json_encode(['status' => 'error', 'locked' => true, 'message' => 'Unlock with your MPIN.']);
            exit;
        }
    }
}
// Website: https://matkabooking.online
// ==========================================================================

$host = appConfig('DB_HOST', 'localhost');
$db   = appConfig('DB_NAME', '');
$user = appConfig('DB_USER', '');
$pass = appConfig('DB_PASS', '');
$charset = 'utf8mb4';
$dbConnectionError = null;

$port = (int)appConfig('DB_PORT', 3306);
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
    PDO::ATTR_TIMEOUT            => 5,
];

$testSqlite = getenv('DB_TEST_SQLITE');
if (!empty($testSqlite)) {
    try {
        $pdo = new PDO("sqlite:" . $testSqlite, null, null, $options);
        $pdo->exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
    } catch (\Throwable $e) {
        $dbConnectionError = $e;
        $pdo = null;
    }
} elseif (getenv('SKIP_DB_CONNECT') || getenv('TEST_MODE')) {
    $pdo = null;
} elseif (!empty($db)) {
    try {
        $dsn = "mysql:host=$host;port=$port;dbname=$db;charset=$charset";
        $pdo = new PDO($dsn, $user, $pass, $options);
        $pdo->exec("SET time_zone = '+05:30'");
    } catch (\Throwable $e) {
        $dbConnectionError = $e;
        $pdo = null;
    }
} else {
    $pdo = null;
}

function databaseFailure($error = null) {
    if ($error) error_log('Database operation failed: ' . $error->getMessage());
    http_response_code(503);
    header('Cache-Control: no-store');
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'error', 'success' => false, 'message' => 'Service temporarily unavailable. Please retry.']);
    exit;
}

if (!$pdo && PHP_SAPI !== 'cli' && !getenv('SKIP_DB_CONNECT') && !getenv('TEST_MODE') && !defined('ALLOW_DB_UNAVAILABLE_FOR_LOGOUT') && !defined('ALLOW_DB_UNAVAILABLE_FOR_DIAGNOSTICS') && !defined('ALLOW_DB_UNAVAILABLE_FOR_TERMS') && !defined('ALLOW_DB_UNAVAILABLE_FOR_PROMOTIONS') && !defined('ALLOW_DB_UNAVAILABLE_FOR_BANNER')) {
    if ($dbConnectionError) databaseFailure($dbConnectionError);
    error_log('Database unavailable: DB_NAME or DB_USER is not configured.');
    databaseFailure();
}

