<?php
// ==========================================================================
// Admin Authentication & Audit Logging Helper
// MatkaBooking - Hostinger Production / Local Development
// ==========================================================================

function initSessionIfNeeded() {
    if (session_status() === PHP_SESSION_NONE) {
        $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443);
        ini_set('session.gc_maxlifetime', (string)(86400 * 7));
    session_set_cookie_params([
            'lifetime' => 86400 * 7,
            'path' => '/',
            'domain' => '',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax'
        ]);
        ini_set('session.use_strict_mode', '1');
        session_start();
    }
}

// The customer site and admin panel share PHPSESSID. Ending customer access
// must clear customer credentials without silently destroying admin access.
function clearUserSession(bool $expireCookie = false): void {
    initSessionIfNeeded();
    $admin = !empty($_SESSION['admin_logged_in']) && ($_SESSION['admin_role'] ?? '') === 'admin'
        ? array_intersect_key($_SESSION, array_flip([
            'admin_logged_in','admin_user','admin_role','admin_credential_version'
        ])) : [];
    $_SESSION = $admin;
    if ($admin) return;
    if ($expireCookie && ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time()-42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
}

function isAdminAuthenticated() {
    initSessionIfNeeded();
    if (empty($_SESSION['admin_logged_in']) || ($_SESSION['admin_role'] ?? '') !== 'admin') return false;
    require_once __DIR__ . '/admin_credentials.php';
    try {
        return hash_equals(adminCredential()['version'], (string)($_SESSION['admin_credential_version'] ?? 'initial'));
    } catch (Throwable $e) { return false; }
}

function requireAdminAuth() {
    header('Cache-Control: no-store');
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        http_response_code(403);
        echo json_encode(['status' => 'error', 'message' => 'Request origin rejected.']);
        exit;
    }
    initSessionIfNeeded();
    if (!isAdminAuthenticated()) {
        http_response_code(403);
        echo json_encode([
            "status" => "error",
            "success" => false,
            "auth_required" => true,
            "message" => "Access denied. Administrator privileges required."
        ]);
        exit;
    }
    return $_SESSION['admin_user'] ?? 'admin';
}

function logAdminAudit($pdo, $adminUser, $action, $target = '', $details = '') {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    $now = date('Y-m-d H:i:s');
    $detailsStr = is_array($details) ? json_encode($details) : (string)$details;

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO admin_audit_logs (admin_user, action, target, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$adminUser, $action, $target, $detailsStr, $ip, $now]);
            return;
        } catch (\PDOException $e) {
            error_log("Audit log DB error: " . $e->getMessage());
            return;
        }
    }

    // JSON fallback storage
    $jsonAuditFile = __DIR__ . '/admin_audit_db.json';
    $handle = fopen($jsonAuditFile, 'c+');
    if (!$handle || !flock($handle, LOCK_EX)) { error_log('Audit store unavailable'); return; }
    $raw = stream_get_contents($handle);
    $logs = $raw === '' ? [] : json_decode($raw, true);
    if (!is_array($logs)) { flock($handle, LOCK_UN); fclose($handle); error_log('Invalid audit store'); return; }

    $entry = [
        "id" => time() . rand(100, 999),
        "admin_user" => $adminUser,
        "action" => $action,
        "target" => $target,
        "details" => $detailsStr,
        "ip_address" => $ip,
        "created_at" => $now
    ];

    array_unshift($logs, $entry);
    $json = json_encode($logs, JSON_INVALID_UTF8_SUBSTITUTE);
    rewind($handle);
    if (fwrite($handle, $json) !== strlen($json)) error_log('Audit write failed');
    else ftruncate($handle, strlen($json));
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);
}
