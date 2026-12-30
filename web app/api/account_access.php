<?php
function accountError($message, $code = 400) { throw new RuntimeException($message, $code); }
function accountPhone($value) {
    if (!is_string($value)) accountError('Enter a valid mobile number.');
    $digits = preg_replace('/[\s()+-]/', '', $value);
    if (strlen($digits) === 12 && str_starts_with($digits, '91')) $digits = substr($digits, 2);
    if (!preg_match('/^[0-9]{10}$/D', $digits)) accountError('Enter a 10-digit mobile number.');
    return $digits;
}
function accountText($input, $key, $default = '') {
    $value = $input[$key] ?? $default;
    if (!is_string($value)) accountError('Check your account details.');
    return $value;
}
function accountFileMode() {
    return appConfig('AUTH_STORAGE') !== 'database' || getenv('SKIP_DB_CONNECT') || getenv('TEST_MODE');
}
function withAccountFile($callback) {
    $file = __DIR__ . '/users_db.json';
    $lock = fopen($file . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Account store unavailable');
    try {
        $users = is_file($file) ? json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR) : [];
        if (!is_array($users) || !array_is_list($users)) throw new RuntimeException('Invalid account store');
        $before = $users;
        $result = $callback($users);
        if ($users !== $before) {
            $temporary = tempnam(__DIR__, 'account_');
            try {
                $json = json_encode($users, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
                if (file_put_contents($temporary, $json) !== strlen($json) || !rename($temporary, $file)) throw new RuntimeException('Account save failed');
            } finally { if (is_file($temporary)) unlink($temporary); }
        }
        return $result;
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}
function accountPayload($user) {
    $mobile = accountPhone($user['mobile']);
    return ['id' => (int)$user['user_id'], 'user_id' => (int)$user['user_id'],
        'name' => $user['full_name'], 'full_name' => $user['full_name'],
        'mobile' => $mobile, 'phone' => '+91' . $mobile,
        'wallet_balance' => (float)($user['wallet_balance'] ?? 0), 'status' => $user['status'] ?? 'active',
        'referral_code' => $user['referral_code'] ?? ('MB' . (1000 + (int)$user['user_id']))];
}
function verifyAccountPassword(&$user, $password) {
    if (!$user) { password_verify($password, '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.'); return [401, 'Incorrect mobile number or PIN.']; }
    $elapsed = time() - strtotime($user['last_failed_login'] ?? '1970-01-01');
    if ((int)($user['failed_login_attempts'] ?? 0) >= 5 && $elapsed < 900) return [429, 'Too many attempts. Try again in 15 minutes.'];
    $attempts = (int)($user['failed_login_attempts'] ?? 0);
    if ($attempts > 0 && $elapsed < min(60, 2 ** $attempts)) return [429, 'Please wait before trying again.'];
    $isValid = password_verify($password, $user['password_hash'] ?? '');
    if (!$isValid && !empty($user['mpin']) && (hash_equals((string)$user['mpin'], (string)$password) || password_verify($password, (string)$user['mpin']))) {
        $isValid = true;
    }
    if (!$isValid) {
        $user['failed_login_attempts'] = $elapsed >= 900 ? 1 : (int)($user['failed_login_attempts'] ?? 0) + 1;
        $user['last_failed_login'] = date('Y-m-d H:i:s');
        return [401, 'Incorrect mobile number or PIN.'];
    }
    if (strtolower($user['status'] ?? 'active') !== 'active') return [403, 'Your account is unavailable. Contact support.'];
    if (!empty($user['mpin'])) {
        $user['password_hash'] = password_hash($password, PASSWORD_BCRYPT);
        $user['mpin'] = '';
    }
    $user['failed_login_attempts'] = 0;
    $user['last_failed_login'] = null;
    return null;
}
function handleAccountAccess($pdo, $input, $action) {
    try {
        $mobile = accountPhone($input['mobile'] ?? $input['phone'] ?? '');
        $password = accountText($input, 'password');
        if ($password === '' || strlen($password) > 72) accountError('Enter your 4-digit PIN.');
        $signup = !in_array($action, ['login', 'login_legacy'], true);
        if ($signup) {
            require_once __DIR__ . '/service_status.php';
            requireCustomerActivityOpen();
        }
        if ($action === 'login' && !preg_match('/^[0-9]{4}$/D', $password)) accountError('Enter a 4-digit PIN. Use existing password login if you have not set a PIN.');
        if ($signup) {
            $name = trim(accountText($input, 'full_name', $input['name'] ?? ''));
            if (mb_strlen($name) < 2 || mb_strlen($name) > 100) accountError('Enter a name between 2 and 100 characters.');
            if (!preg_match('/^[0-9]{4}$/', $password)) accountError('PIN must be exactly 4 numeric digits.');
            $confirm = accountText($input, 'confirm_password');
            if ($confirm !== '' && $confirm !== $password) accountError('PINs do not match.');
        }
        require_once __DIR__ . '/rate_limit.php';
        consumeAccessAttempt($signup ? 'signup' : 'login', $signup ? 5 : 30, $signup ? 600 : 900);
        $requiresOtp = appFeatureEnabled('OTP_ENABLED');
        if ($signup && $requiresOtp) {
            $token = $input['msg91_token'] ?? $input['access_token'] ?? $input['firebase_token'] ?? $input['token'] ?? null;
            $otp = $input['otp'] ?? null;
            require_once __DIR__ . '/msg91_otp.php';
            verifyPhoneProofOrOtp($mobile, $otp, $token, $pdo);
        }
        if (!$pdo && !accountFileMode()) accountError('Account service is unavailable. Please try again later.', 503);
        $user = null; $failure = null;
        if ($signup) {
            $user = ['full_name' => $name, 'mobile' => $mobile, 'password_hash' => password_hash($password, PASSWORD_BCRYPT),
                'mpin' => '', 'wallet_balance' => 0, 'status' => 'active', 'failed_login_attempts' => 0, 'last_failed_login' => null, 'created_at' => date('Y-m-d H:i:s')];
            if ($pdo) {
                $pdo->beginTransaction();
                if ($requiresOtp) checkAndMarkTokenUsed($token, $pdo);
                $stmt = $pdo->prepare('SELECT user_id FROM users WHERE mobile IN (?, ?)');
                $stmt->execute([$mobile, '+91' . $mobile]);
                if ($stmt->fetch()) accountError('This number is already registered. Log in instead.', 409);
                $columns = array_keys($user);
                try {
                    $pdo->prepare('INSERT INTO users (' . implode(', ', $columns) . ') VALUES (' . implode(', ', array_fill(0, count($columns), '?')) . ')')->execute(array_values($user));
                } catch (PDOException $e) {
                    if ($e->getCode() === '23000') accountError('This number is already registered. Log in instead.', 409);
                    throw $e;
                }
                $user['user_id'] = (int)$pdo->lastInsertId();
                require_once __DIR__ . '/referral_helper.php';
                attributeReferral($pdo, $user);
                $pdo->commit();
                unset($_SESSION['referral_user_id']);
            } else {
                $user = withAccountFile(function (&$users) use ($user, $mobile) {
                    foreach ($users as $existing) if (accountPhone($existing['mobile']) === $mobile) accountError('This number is already registered. Log in instead.', 409);
                    $user['user_id'] = $users ? max(array_column($users, 'user_id')) + 1 : 1;
                    $users[] = $user;
                    return $user;
                });
            }
        } else {
            if ($pdo) {
                $pdo->beginTransaction();
                $suffix = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
                $stmt = $pdo->prepare('SELECT user_id, full_name, mobile, password_hash, mpin, wallet_balance, status, failed_login_attempts, last_failed_login FROM users WHERE mobile IN (?, ?) LIMIT 1' . $suffix);
                $stmt->execute([$mobile, '+91' . $mobile]);
                $user = $stmt->fetch();
                $failure = verifyAccountPassword($user, $password);
                if ($user) $pdo->prepare("UPDATE users SET failed_login_attempts = ?, last_failed_login = ?, password_hash = ?, mpin = ? WHERE user_id = ?")->execute([$user['failed_login_attempts'], $user['last_failed_login'], $user['password_hash'], $user['mpin'], $user['user_id']]);
                $pdo->commit();
            } else {
                [$user, $failure] = withAccountFile(function (&$users) use ($mobile, $password) {
                    foreach ($users as &$candidate) {
                        if (accountPhone($candidate['mobile']) === $mobile) {
                            $failure = verifyAccountPassword($candidate, $password);
                            return [$candidate, $failure];
                        }
                    }
                    return [null, [401, 'Incorrect mobile number or PIN.']];
                });
            }
            if ($failure) accountError($failure[1], $failure[0]);
        }
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$user['user_id'];
        $_SESSION['user_phone'] = $mobile;
        $_SESSION['user_name'] = $user['full_name'];
        $_SESSION['logged_in_time'] = time();
        require_once __DIR__ . '/app_unlock.php';
        $unlockToken = appUnlockToken();
        $payload = accountPayload($user);
        $payload['needs_pin_setup'] = $action === 'login_legacy' && !preg_match('/^[0-9]{4}$/D', $password);
        http_response_code($signup ? 201 : 200);
        echo json_encode(['success' => true, 'status' => 'success', 'message' => $signup ? 'Account created.' : 'Logged in.', 'user' => $payload, 'data' => $payload, 'unlock_token' => $unlockToken]);
    } catch (Throwable $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        $code = in_array($e->getCode(), [400, 401, 403, 409, 429, 503], true) ? $e->getCode() : 503;
        $message = $code === 503 ? 'Account service is unavailable. Please try again later.' : $e->getMessage();
        if ($code === 503) error_log('Account access failed: ' . $e->getMessage());
        if ($code === 429) header('Retry-After: 900');
        http_response_code($code);
        echo json_encode(['success' => false, 'status' => 'error', 'message' => $message, 'error' => $message]);
    }
    exit;
}
