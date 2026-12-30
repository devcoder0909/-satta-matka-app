<?php
function appUnlockValid(): bool {
    $token = $_SERVER['HTTP_X_APP_UNLOCK'] ?? '';
    return is_string($token) && $token !== '' && !empty($_SESSION['app_unlock_hash'])
        && hash_equals($_SESSION['app_unlock_hash'], hash('sha256', $token));
}
function appUnlockToken(): string {
    $token = bin2hex(random_bytes(32));
    $_SESSION['app_unlock_hash'] = hash('sha256', $token);
    return $token;
}
