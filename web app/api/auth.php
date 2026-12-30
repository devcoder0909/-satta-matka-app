<?php
ini_set('session.use_strict_mode', '1');
ini_set('session.gc_maxlifetime', (string)(86400 * 7));
header('Cache-Control: no-store');
// Initialize Secure Session
if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.use_strict_mode', '1');
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443);
    session_set_cookie_params([
        'lifetime' => 86400 * 7, // 7 days
        'path' => '/',
        'domain' => '',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

header('Content-Type: application/json');

header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}



$jsonUsersFile = __DIR__ . '/users_db.json';

// Helper to get fallback users
function getFallbackUsers($file) {
    if (file_exists($file)) {
        $content = file_get_contents($file);
        $data = json_decode($content, true);
        if (is_array($data)) return $data;
    }
    return [];
}

function saveFallbackUsers($file, $data) {
    @file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT));
}

function adminFindAccount(PDO $pdo, int $uid, string $phone) {
    if ($uid > 0) {
        $stmt = $pdo->prepare('SELECT user_id, mobile, wallet_balance, status FROM users WHERE user_id = ? FOR UPDATE');
        $stmt->execute([$uid]);
    } elseif (strlen($phone) === 10) {
        $stmt = $pdo->prepare('SELECT user_id, mobile, wallet_balance, status FROM users WHERE mobile = ? OR mobile = ? LIMIT 1 FOR UPDATE');
        $stmt->execute([$phone, '+91' . $phone]);
    } else {
        return false;
    }
    $account = $stmt->fetch();
    return $account && $account['status'] !== 'anonymized' ? $account : false;
}

$rawInput = file_get_contents('php://input');
$input = $_POST;
if ($rawInput !== '' && str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
    $input = json_decode($rawInput, true);
    if (!is_array($input) || json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid request body.']);
        exit;
    }
}

$action = $input['action'] ?? ($_GET['action'] ?? 'check');
if (!is_string($action)) { http_response_code(400); echo json_encode(['success' => false, 'message' => 'Invalid action.']); exit; }
$readActions = ['check', 'check_session', 'get_profile', 'me', 'profile', 'admin_check', 'list_users', 'all_users', 'msg91_config'];
if (!in_array($action, $readActions, true)) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST'); http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'POST required.']); exit;
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site' || ($origin !== '' && $origin !== $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? ''))) {
        http_response_code(403); echo json_encode(['success' => false, 'message' => 'Request origin rejected.']); exit;
    }
}


if ($action === 'msg91_config') {
    require_once __DIR__ . '/msg91_otp.php';
    if (!appFeatureEnabled('OTP_ENABLED')) {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Phone verification is disabled. Contact support for PIN recovery.']);
        exit;
    }
    if (msg91WidgetId() === '' || msg91TokenAuth() === '' || msg91AuthKey() === '') {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Phone verification is temporarily unavailable.']);
        exit;
    }
    echo json_encode([
        'success' => true,
        'status' => 'success',
        'widgetId' => msg91WidgetId(),
        'tokenAuth' => msg91TokenAuth()
    ]);
    exit;
}

// Guest session probes do not need a database connection or helper loading.
if ($action === 'check_session' && empty($_SESSION['user_phone'])) {
    session_write_close();
    echo json_encode(['authenticated' => false, 'logged_in' => false, 'message' => 'No active session.']);
    exit;
}
require_once __DIR__ . '/audit_helper.php';
require_once __DIR__ . '/app_unlock.php';
if ($action === 'check_session' && !empty($_SESSION['user_phone']) && !appUnlockValid()) {
    echo json_encode(['authenticated' => false, 'locked' => true]);
    exit;
}
if ($action === 'unlock') {
    if (empty($_SESSION['user_phone'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Please log in again.']);
        exit;
    }
    $input['mobile'] = $_SESSION['user_phone'];
    $action = 'login';
}
if ($action === 'admin_check') {
    $authenticated = isAdminAuthenticated();
    $admin = $authenticated ? ($_SESSION['admin_user'] ?? 'admin') : null;
    session_write_close();
    echo json_encode(['success' => true, 'status' => 'success', 'authenticated' => $authenticated, 'admin_user' => $admin]);
    exit;
}
// Ending a session must work even when the account database is unavailable.
if ($action === 'logout') {
    clearUserSession(true);
    echo json_encode(['success' => true, 'status' => 'success', 'message' => 'Logged out successfully.']);
    exit;
}
if ($action === 'admin_logout') define('ALLOW_DB_UNAVAILABLE_FOR_LOGOUT', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/account_access.php';
if (in_array($action, ['signup', 'register', 'login', 'login_legacy'], true)) handleAccountAccess($pdo, $input, $action);

// =========================================================================
// ACTION: LOGOUT (INVALIDATES SERVER-SIDE SESSION & COOKIES)
// =========================================================================
// =========================================================================
// ACTION: CHECK SERVER SESSION
// =========================================================================
if ($action === 'check_session') {
    $sessionPhone = $_SESSION['user_phone'] ?? '';
    if (empty($sessionPhone)) {
        echo json_encode([
            "authenticated" => false,
            "logged_in" => false,
            "message" => "No active session."
        ]);
        exit;
    }

    if (!$pdo && !accountFileMode()) { http_response_code(503); echo json_encode(['success' => false, 'message' => 'Account service is unavailable.']); exit; }
    $userFound = null;
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT user_id, full_name, mobile, wallet_balance, status FROM users WHERE mobile = :m1 OR mobile = :m2 LIMIT 1");
            $stmt->execute([':m1' => $sessionPhone, ':m2' => '+91' . $sessionPhone]);
            $userFound = $stmt->fetch();
        } catch (\PDOException $e) { http_response_code(503); echo json_encode(['success' => false, 'message' => 'Account service is unavailable.']); exit; }
    }

    if (!$pdo && accountFileMode()) {
        $users = getFallbackUsers($jsonUsersFile);
        foreach ($users as $u) {
            $uMob = preg_replace('/[^0-9]/', '', $u['mobile'] ?? '');
            if (strlen($uMob) > 10) $uMob = substr($uMob, -10);
            if ($uMob === $sessionPhone) {
                $userFound = $u;
                break;
            }
        }
    }

    if ($userFound) {
        if (isset($userFound['status']) && strtolower($userFound['status']) === 'blocked') {
            clearUserSession();
            http_response_code(403);
            echo json_encode(["authenticated" => false, "logged_in" => false, "blocked" => true, "message" => "Account suspended."]);
            exit;
        }

        $cleanMob = preg_replace('/[^0-9]/', '', $userFound['mobile']);
        if (strlen($cleanMob) > 10) $cleanMob = substr($cleanMob, -10);

        echo json_encode([
            "authenticated" => true,
            "logged_in" => true,
            "user" => [
                "id" => (int)$userFound['user_id'],
                "user_id" => (int)$userFound['user_id'],
                "name" => $userFound['full_name'],
                "full_name" => $userFound['full_name'],
                "mobile" => $cleanMob,
                "phone" => "+91" . $cleanMob,
                "wallet_balance" => (float)$userFound['wallet_balance'],
                "status" => $userFound['status'],
                "referral_code" => $userFound['referral_code'] ?? ('MB' . (1000 + (int)$userFound['user_id']))
            ]
        ]);
    } else {
        clearUserSession();
        echo json_encode(["authenticated" => false, "logged_in" => false]);
    }
    exit;
}

require_once __DIR__ . '/ledger_helper.php';
require_once __DIR__ . '/notification_helper.php';
require_once __DIR__ . '/account_features.php';
require_once __DIR__ . '/member_management.php';
require_once __DIR__ . '/admin_members.php';

if ($action === 'send_otp' || $action === 'verify_otp') {
    http_response_code(410);
    echo json_encode(['success' => false, 'message' => 'Use phone verification in the account form.']);
    exit;
}

// =========================================================================
// ACTION: FORGOT PASSWORD (GENERATES CRYPTOGRAPHIC SINGLE-USE RESET TOKEN)
// =========================================================================
if ($action === 'forgot_password') {
    http_response_code(410);
    echo json_encode(['success' => false, 'status' => 'error', 'message' => 'Use phone verification to reset your PIN.']);
    exit;
}

if ($action === 'reset_password_otp') {
    try {
        require_once __DIR__ . '/account_access.php';
        require_once __DIR__ . '/rate_limit.php';
        require_once __DIR__ . '/msg91_otp.php';
        $mobile = accountPhone($input['mobile'] ?? '');
        $password = accountText($input, 'password');
        $confirm = accountText($input, 'confirm_password');
        if (!preg_match('/^[0-9]{4}$/', $password) || $password !== $confirm) {
            throw new RuntimeException('PIN must be exactly 4 numeric digits and match.', 400);
        }
        consumeAccessAttempt('password_reset', 5, 900);
        $token = $input['msg91_token'] ?? $input['access_token'] ?? $input['token'] ?? $input['firebase_token'] ?? null;
        $otp = $input['otp'] ?? $input['code'] ?? null;
        verifyPhoneProofOrOtp($mobile, $otp, $token, $pdo);
        if (!$pdo) {
            if (accountFileMode()) {
                $hash = password_hash($password, PASSWORD_BCRYPT);
                $account = withAccountFile(function (&$users) use ($mobile, $hash, $password) {
                    foreach ($users as &$user) {
                        if (accountPhone($user['mobile'] ?? '') === $mobile) {
                            if (strtolower($user['status'] ?? 'active') !== 'active') {
                                throw new RuntimeException('Account unavailable. Check your number.', 404);
                            }
                            $user['password_hash'] = $hash;
                            $user['mpin'] = '';
                            $user['failed_login_attempts'] = 0;
                            $user['last_failed_login'] = null;
                            return $user;
                        }
                    }
                    throw new RuntimeException('Account unavailable. Check your number.', 404);
                });
                session_regenerate_id(true);
                $_SESSION['user_id'] = (int)$account['user_id'];
                $_SESSION['user_phone'] = $mobile;
                $_SESSION['user_name'] = $account['full_name'];
                $_SESSION['logged_in_time'] = time();
                echo json_encode(['success' => true, 'status' => 'success', 'message' => 'PIN updated.', 'user' => accountPayload($account)]);
                exit;
            }
            throw new RuntimeException('Account service is unavailable.', 503);
        }
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $pdo->beginTransaction();
        checkAndMarkTokenUsed($token, $pdo);
        $owners = $pdo->prepare("SELECT user_id, full_name, mobile, wallet_balance, status FROM users WHERE mobile IN (?, ?) AND status = 'active' FOR UPDATE");
        $owners->execute([$mobile, '+91' . $mobile]);
        $accounts = $owners->fetchAll();
        if (count($accounts) !== 1) throw new RuntimeException('Account unavailable. Check your number.', 404);
        $stmt = $pdo->prepare("UPDATE users SET password_hash = ?, mpin = '', reset_token_hash = NULL, reset_token_expires = NULL, failed_login_attempts = 0, last_failed_login = NULL WHERE user_id = ? AND status = 'active'");
        $stmt->execute([$hash, $accounts[0]['user_id']]);
        if ($stmt->rowCount() !== 1) throw new RuntimeException('Account unavailable. Check your number.', 404);
        $pdo->commit();
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$accounts[0]['user_id'];
        $_SESSION['user_phone'] = $mobile;
        $_SESSION['user_name'] = $accounts[0]['full_name'];
        $_SESSION['logged_in_time'] = time();
        echo json_encode(['success' => true, 'status' => 'success', 'message' => 'PIN updated.', 'user' => accountPayload($accounts[0])]);
    } catch (Throwable $e) {
        if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) $pdo->rollBack();
        $code = in_array((int)$e->getCode(), [400, 401, 404, 429, 503], true) ? (int)$e->getCode() : 503;
        if ($code === 503) error_log('Password reset unavailable: ' . $e->getMessage());
        http_response_code($code);
        echo json_encode(['success' => false, 'status' => 'error', 'message' => $code === 503 ? 'Service temporarily unavailable. Please retry.' : $e->getMessage()]);
    }
    exit;
}

// Older reset links cannot bypass phone verification.
if ($action === 'verify_reset_token' || $action === 'reset_password') {
    http_response_code(410);
    echo json_encode(['success' => false, 'message' => 'Use phone verification to reset your PIN.']);
    exit;
}

// =========================================================================
// ACTION: GET USER BALANCE & PROFILE
// =========================================================================
if ($action === 'get_profile' || $action === 'me' || $action === 'profile') {
    $sessionPhone = $_SESSION['user_phone'] ?? '';
    if (empty($sessionPhone)) {
        http_response_code(401);
        echo json_encode(["success" => false, "status" => "error", "error" => "Authentication required.", "message" => "Authentication required."]);
        exit;
    }
    $mobile = $sessionPhone;

    $userFound = null;
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT user_id, full_name, mobile, wallet_balance, status FROM users WHERE mobile = :m1 OR mobile = :m2 LIMIT 1");
            $stmt->execute([':m1' => $mobile, ':m2' => '+91' . $mobile]);
            $userFound = $stmt->fetch();
        } catch (\PDOException $e) { databaseFailure($e); }
    }

    if (!$pdo && !$userFound) {
        $users = getFallbackUsers($jsonUsersFile);
        foreach ($users as $u) {
            if ($u['mobile'] === $mobile || $u['mobile'] === ('+91' . $mobile)) {
                $userFound = [
                    "user_id" => $u['user_id'],
                    "full_name" => $u['full_name'],
                    "mobile" => $u['mobile'],
                    "wallet_balance" => (float)($u['wallet_balance'] ?? 0),
                    "status" => $u['status'] ?? 'active'
                ];
                break;
            }
        }
    }

    if ($userFound && strtolower($userFound['status'] ?? 'active') !== 'active') {
        clearUserSession();
        http_response_code(403);
        echo json_encode(['success' => false, 'status' => 'error', 'message' => 'Account unavailable.']);
        exit;
    }
    if ($userFound) {
        $profilePhone = accountPhone($userFound['mobile']);
        $userPayload = [
            "id" => (int)$userFound['user_id'],
            "user_id" => (int)$userFound['user_id'],
            "name" => $userFound['full_name'],
            "full_name" => $userFound['full_name'],
            "mobile" => $profilePhone,
            "phone" => "+91" . $profilePhone,
            "wallet_balance" => (float)$userFound['wallet_balance'],
            "status" => $userFound['status'] ?? 'active'
        ];
        echo json_encode([
            "success" => true,
            "status" => "success",
            "user" => $userPayload,
            "data" => $userPayload
        ]);
    } else {
        clearUserSession();
        http_response_code(401);
        echo json_encode(["success" => false, "status" => "error", "error" => "Session expired.", "message" => "Session expired. Please log in again."]);
    }
    exit;
}

// =========================================================================
// ACTION: RELOAD CREDITS (DECOMMISSIONED FOR PRODUCTION)
// =========================================================================
if ($action === 'reload_credits' || $action === 'claim_daily_credits') {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "status" => "error",
        "message" => "Direct balance reloads are disabled. Please deposit funds using UPI QR code to top up your wallet."
    ]);
    exit;
}

// =========================================================================
// ACTION: RECONCILE USER BALANCE (LEDGER AUDIT)
// =========================================================================
if ($action === 'reconcile_balance') {
    $sessionPhone = $_SESSION['user_phone'] ?? '';
    $isAdmin = isAdminAuthenticated();
    if (empty($sessionPhone) && !$isAdmin) {
        http_response_code(401);
        echo json_encode(["status" => "error", "message" => "Authentication required."]);
        exit;
    }
    if ($isAdmin && isset($input['mobile']) && !is_string($input['mobile'])) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Invalid mobile number.']);
        exit;
    }
    $targetPhone = $isAdmin && !empty($input['mobile']) ? trim($input['mobile']) : $sessionPhone;
    try { $rec = reconcileUserBalance($pdo, $targetPhone); }
    catch (\PDOException $e) { databaseFailure($e); }
    echo json_encode(["status" => "success", "data" => $rec]);
    exit;
}

// =========================================================================
// ACTION: ADMIN AUTHENTICATION (LOGIN, CHECK, LOGOUT)
// =========================================================================
if ($action === 'admin_change_password') {
    $adminUser = requireAdminAuth();
    require_once __DIR__ . '/admin_credentials.php';
    require_once __DIR__ . '/rate_limit.php';
    consumeAccessAttempt('admin_password_change', 5, 900);
    try {
        $current = accountText($input, 'current_password');
        $password = accountText($input, 'new_password');
        $confirm = accountText($input, 'confirm_password');
        if (strlen($password) < 12 || strlen($password) > 72 || $password !== $confirm) {
            throw new RuntimeException('Use 12–72 characters and matching passwords.', 400);
        }
        $_SESSION['admin_credential_version'] = changeAdminPassword($current, $password);
        session_regenerate_id(true);
        logAdminAudit($pdo, $adminUser, 'ADMIN_PASSWORD_CHANGED', 'admin_account', 'Password changed; other admin sessions revoked.');
        echo json_encode(['success' => true, 'message' => 'Password updated.']);
    } catch (Throwable $e) {
        $code = in_array($e->getCode(), [400, 401], true) ? $e->getCode() : 503;
        http_response_code($code);
        echo json_encode(['success' => false, 'message' => $code === 503 ? 'Password update is unavailable. Please retry.' : $e->getMessage()]);
    }
    exit;
}

if ($action === 'admin_login') {
    require_once __DIR__ . '/rate_limit.php';
    consumeAdminLoginAttempt();
    foreach (['username', 'user', 'phone', 'password', 'pass'] as $field) {
        if (isset($input[$field]) && !is_string($input[$field])) { http_response_code(400); echo json_encode(['success' => false, 'message' => 'Invalid login input.']); exit; }
    }
    $adminUser = trim($input['username'] ?? $input['user'] ?? $input['phone'] ?? '');
    $adminPass = $input['password'] ?? $input['pass'] ?? '';

    $expectedUser = appConfig('ADMIN_USER', 'admin');
    require_once __DIR__ . '/admin_credentials.php';
    try { $credential = adminCredential(); }
    catch (Throwable $e) { http_response_code(503); echo json_encode(['success' => false, 'message' => 'Admin login is unavailable.']); exit; }

    $isValid = false;
    // Check against configured credentials
    if (!empty($adminUser) && !empty($adminPass)) {
        if (strlen($adminPass) <= 72 && hash_equals($expectedUser, $adminUser) && verifyAdminPassword($adminPass, $credential)) {
            $isValid = true;
        }
    }

    if ($isValid) {
        initSessionIfNeeded();
        session_regenerate_id(true);
        $_SESSION['admin_logged_in'] = true;
        $_SESSION['admin_user'] = $adminUser;
        $_SESSION['admin_role'] = 'admin';
        $_SESSION['admin_credential_version'] = $credential['version'];

        logAdminAudit($pdo, $adminUser, 'ADMIN_LOGIN', 'admin_panel', 'Successful admin login from IP ' . ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'));

        echo json_encode([
            "success" => true,
            "status" => "success",
            "message" => "Admin authentication successful",
            "admin_user" => $adminUser
        ]);
    } else {
        http_response_code(401);
        echo json_encode([
            "success" => false,
            "status" => "error",
            "message" => "Invalid administrator credentials. Please check your username and password."
        ]);
    }
    exit;
}

if ($action === 'admin_logout') {
    initSessionIfNeeded();
    $adminUser = $_SESSION['admin_user'] ?? 'admin';
    if ($pdo && isAdminAuthenticated()) {
        logAdminAudit($pdo, $adminUser, 'ADMIN_LOGOUT', 'admin_panel', 'Admin logged out');
    }
    unset($_SESSION['admin_logged_in'], $_SESSION['admin_user'], $_SESSION['admin_role']);
    echo json_encode([
        "success" => true,
        "status" => "success",
        "message" => "Admin logged out successfully"
    ]);
    exit;
}

// =========================================================================
// ACTION: LIST ALL USERS (FOR ADMIN CONTROL PANEL - ROLE PROTECTED)
// =========================================================================
// =========================================================================
// ACTION: UPDATE USER WALLET BALANCE (ADMIN CREDIT / DEBIT - ROLE PROTECTED)
// =========================================================================
if ($action === 'update_user_balance' || $action === 'adjust_balance' || $action === 'adjust_balance_delta') {
    $adminUser = requireAdminAuth();

    $uid = intval($input['user_id'] ?? 0);
    $phone = preg_replace('/[^0-9]/', '', trim($input['mobile'] ?? $input['phone'] ?? ''));
    if (strlen($phone) > 10) $phone = substr($phone, -10);
    $deltaMode = $action === 'adjust_balance_delta';
    $balanceInput = $deltaMode ? ($input['delta'] ?? null) : ($input['balance'] ?? null);
    $amountValue = is_numeric($balanceInput) ? (float)$balanceInput : NAN;
    $newBal = $deltaMode ? 0.0 : $amountValue;
    if (!is_numeric($balanceInput) || !is_finite($amountValue) || round($amountValue, 2) !== $amountValue || ($deltaMode ? ($amountValue === 0.0 || abs($amountValue) > 1000000) : ($amountValue < 0 || $amountValue > 99999999.99)) || ($uid < 1 && strlen($phone) !== 10)) {
        http_response_code(400);
        echo json_encode(["success" => false, "message" => "Enter a valid account and balance with up to two decimal places."]);
        exit;
    }

    $oldBal = 0.0;
    if ($pdo) {
        try {
            $pdo->beginTransaction();
            if ($uid > 0) {
                $stmtGet = $pdo->prepare("SELECT user_id, mobile, wallet_balance FROM users WHERE user_id = ? FOR UPDATE");
                $stmtGet->execute([$uid]);
            } else {
                $stmtGet = $pdo->prepare("SELECT user_id, mobile, wallet_balance FROM users WHERE mobile = ? OR mobile = ? LIMIT 1 FOR UPDATE");
                $stmtGet->execute([$phone, '+91' . $phone]);
            }
            $rowU = $stmtGet->fetch();
            if (!$rowU) {
                $pdo->rollBack();
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'User not found.']);
                exit;
            }
            $oldBal = (float)$rowU['wallet_balance'];
            $phone = accountPhone($rowU['mobile']);
            if ($deltaMode) $newBal = round($oldBal + $amountValue, 2);
            if ($newBal < 0 || $newBal > 99999999.99) {
                $pdo->rollBack();
                http_response_code(409);
                echo json_encode(['success' => false, 'message' => 'Adjustment exceeds the available balance or account limit.']);
                exit;
            }
            $pdo->prepare("UPDATE users SET wallet_balance = ? WHERE user_id = ?")->execute([$newBal, $rowU['user_id']]);
            if ($newBal !== $oldBal) {
                $diff = $newBal - $oldBal;
                $entryType = $diff >= 0 ? 'CREDIT' : 'DEBIT';
                recordCreditLedgerEntry($pdo, $phone, $entryType, abs($diff), $oldBal, $newBal, 'ADMIN_ADJUSTMENT', "Admin#$adminUser", "Manual balance adjustment by admin $adminUser");
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            databaseFailure($e);
        }
    }

    if (!$pdo) {
        $found = withAccountFile(function (&$users) use ($uid, $phone, &$newBal, &$oldBal, $deltaMode, $amountValue) {
            foreach ($users as &$u) {
                if (($uid > 0 && (int)($u['user_id'] ?? 0) === $uid) || ($phone !== '' && accountPhone($u['mobile']) === $phone)) {
                    $oldBal = (float)($u['wallet_balance'] ?? 0);
                    if ($deltaMode) $newBal = round($oldBal + $amountValue, 2);
                    if ($newBal < 0 || $newBal > 99999999.99) return 'limit';
                    $u['wallet_balance'] = $newBal;
                    return true;
                }
            }
            return false;
        });
        if ($found === 'limit') { http_response_code(409); echo json_encode(['success' => false, 'message' => 'Adjustment exceeds the available balance or account limit.']); exit; }
        if (!$found) { http_response_code(404); echo json_encode(['success' => false, 'message' => 'User not found.']); exit; }
    }

    logAdminAudit($pdo, $adminUser, 'ADJUST_BALANCE', (!empty($phone) ? $phone : "User#$uid"), "Updated balance from " . number_format($oldBal, 2) . " to " . number_format($newBal, 2) . " pts");

    echo json_encode(["success" => true, "status" => "success", "new_balance" => $newBal]);
    exit;
}

// =========================================================================
// ACTION: UPDATE USER STATUS (BLOCK / UNBLOCK - ROLE PROTECTED)
// =========================================================================
if ($action === 'update_user_status' || $action === 'toggle_block') {
    $adminUser = requireAdminAuth();
    foreach (['status','mobile','phone'] as $field) {
        if (isset($input[$field]) && !is_string($input[$field])) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'Invalid member details.']); exit; }
    }

    $uid = intval($input['user_id'] ?? 0);
    $phone = preg_replace('/[^0-9]/', '', trim($input['mobile'] ?? $input['phone'] ?? ''));
    if (strlen($phone) > 10) $phone = substr($phone, -10);
    $newStatus = strtolower(trim($input['status'] ?? 'active'));
    if (!in_array($newStatus, ['active', 'blocked'], true)) {
        http_response_code(400);
        echo json_encode(["success" => false, "message" => "Status must be 'active' or 'blocked'."]);
        exit;
    }

    if ($pdo) {
        try {
            $pdo->beginTransaction();
            $target = adminFindAccount($pdo, $uid, $phone);
            if (!$target) { $pdo->rollBack(); http_response_code(404); echo json_encode(['success' => false, 'message' => 'User not found.']); exit; }
            $phone = accountPhone($target['mobile']);
            $pdo->prepare('UPDATE users SET status = ? WHERE user_id = ?')->execute([$newStatus, $target['user_id']]);
            $pdo->commit();
        } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); databaseFailure($e); }
    }

    if (!$pdo) {
        $found = withAccountFile(function (&$users) use ($uid, $phone, $newStatus) {
            foreach ($users as &$u) {
                if (($uid > 0 && (int)($u['user_id'] ?? 0) === $uid) || ($phone !== '' && accountPhone($u['mobile']) === $phone)) {
                    $u['status'] = $newStatus;
                    return true;
                }
            }
            return false;
        });
        if (!$found) { http_response_code(404); echo json_encode(['success' => false, 'message' => 'User not found.']); exit; }
    }

    logAdminAudit($pdo, $adminUser, 'TOGGLE_USER_STATUS', (!empty($phone) ? $phone : "User#$uid"), "Status changed to $newStatus");

    echo json_encode(["success" => true, "status" => "success", "new_status" => $newStatus]);
    exit;
}

// =========================================================================
// ACTION: DELETE USER (ADMIN - ROLE PROTECTED)
// =========================================================================
// =========================================================================
// ACTION: RESET MPIN (ADMIN - ROLE PROTECTED)
// =========================================================================
if ($action === 'reset_mpin') {
    $adminUser = requireAdminAuth();

    $uid = intval($input['user_id'] ?? 0);
    $phone = preg_replace('/[^0-9]/', '', trim($input['mobile'] ?? $input['phone'] ?? ''));
    if (strlen($phone) > 10) $phone = substr($phone, -10);
    $newPin = is_string($input['mpin'] ?? null) ? $input['mpin'] : '';
    if (!preg_match('/^[0-9]{4}$/', $newPin)) {
        http_response_code(400);
        echo json_encode(["success" => false, "message" => "MPIN must be exactly 4 numeric digits."]);
        exit;
    }

    if ($pdo) {
        try {
            $pdo->beginTransaction();
            $target = adminFindAccount($pdo, $uid, $phone);
            if (!$target) { $pdo->rollBack(); http_response_code(404); echo json_encode(['success' => false, 'message' => 'User not found.']); exit; }
            $phone = accountPhone($target['mobile']);
            $hash = password_hash($newPin, PASSWORD_BCRYPT);
            $pdo->prepare("UPDATE users SET mpin = '', password_hash = ? WHERE user_id = ?")->execute([$hash, $target['user_id']]);
            $pdo->commit();
        } catch (\Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); databaseFailure($e); }
    }

    if (!$pdo) {
        $found = withAccountFile(function (&$users) use ($uid, $phone, $newPin) {
            foreach ($users as &$u) {
                if (($uid > 0 && (int)($u['user_id'] ?? 0) === $uid) || ($phone !== '' && accountPhone($u['mobile']) === $phone)) {
                    $u['mpin'] = '';
                    $u['password_hash'] = password_hash($newPin, PASSWORD_BCRYPT);
                    return true;
                }
            }
            return false;
        });
        if (!$found) { http_response_code(404); echo json_encode(['success' => false, 'message' => 'User not found.']); exit; }
    }

    logAdminAudit($pdo, $adminUser, 'RESET_MPIN', (!empty($phone) ? $phone : "User#$uid"), "Reset user MPIN (4-digit security code updated)");

    echo json_encode(["success" => true, "status" => "success", "message" => "PIN updated."]);
    exit;
}

echo json_encode(["success" => false, "status" => "error", "error" => "Invalid action.", "message" => "Invalid action."]);
?>
