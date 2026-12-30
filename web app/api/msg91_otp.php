<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/msg91_transport.php';

function msg91AuthKey(): string {
    return trim((string)appConfig('MSG91_AUTHKEY', ''));
}
function msg91WidgetId($pdo = null): string {
    return trim((string)appConfig('MSG91_WIDGET_ID', ''));
}
function msg91TokenAuth($pdo = null): string {
    return trim((string)appConfig('MSG91_TOKEN_AUTH', ''));
}
function checkAndMarkTokenUsed(string $token, $pdo): void {
    if (!$pdo instanceof PDO) {
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
    try {
        // The primary key arbitrates concurrent requests. Never fall back on DB errors.
        $stmt = $pdo->prepare('INSERT INTO used_otp_tokens (token_hash) VALUES (?)');
        $stmt->execute([hash('sha256', $token)]);
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? null) === 1062 || ($e->errorInfo[1] ?? null) === 19) {
            throw new RuntimeException('Verification already used. Request a new code.', 401);
        }
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
}
function verifyMsg91AccessToken($accessToken, string $expectedPhone, $pdo = null): string {
    if (!is_string($accessToken) || strlen($accessToken) < 10 || strlen($accessToken) > 8192 || preg_match('/\s/', $accessToken)) {
        throw new RuntimeException('Verify your phone number first.', 401);
    }
    if (!preg_match('/^(?:\+?91)?([6-9][0-9]{9})$/D', $expectedPhone, $match)) {
        throw new RuntimeException('Enter a valid Indian mobile number.', 400);
    }
    $phone = $match[1];
    if (!$pdo instanceof PDO) {
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
    try {
        $stmt = $pdo->prepare('SELECT token_hash FROM used_otp_tokens WHERE token_hash = ?');
        $stmt->execute([hash('sha256', $accessToken)]);
        if ($stmt->fetchColumn()) {
            throw new RuntimeException('Verification already used. Request a new code.', 401);
        }
    } catch (PDOException $e) {
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
    $response = msg91VerifyRemote($accessToken);
    if ($response['status'] === 0 || $response['status'] === 429 || $response['status'] >= 500) {
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
    $body = json_decode($response['body'], true);
    if (!is_array($body) || ($body['type'] ?? null) !== 'success') {
        error_log("MSG91 verifyAccessToken failed: HTTP " . ($response['status'] ?? 0) . ", body: " . ($response['body'] ?? ''));
    }
    if (is_array($body) && (($body['code'] ?? '') === '418' || ($body['code'] ?? 0) === 418 || stripos($body['message'] ?? '', 'AuthenticationFailure') !== false)) {
        throw new RuntimeException('MSG91 error: Server IP is not whitelisted. Please whitelist server IP or disable API Security in MSG91 dashboard.', 401);
    }
    // MSG91 documents the verified identifier in message, not data.mobile.
    if ($response['status'] !== 200 || !is_array($body) || ($body['type'] ?? null) !== 'success'
        || !is_string($body['message'] ?? null) || $body['message'] !== '91' . $phone) {
        $msg = is_array($body) && !empty($body['message']) && is_string($body['message']) ? $body['message'] : 'Phone verification failed. Request a new code.';
        throw new RuntimeException($msg, 401);
    }
    return $phone;
}
function verifyPhoneProofOrOtp(string $mobile, $otp, $token, $pdo = null): string {
    if (!appFeatureEnabled('OTP_ENABLED')) throw new RuntimeException('Phone verification is disabled. Contact support for account recovery.', 503);
    // Only a provider-verified access token is proof, never local OTP/JWT claims.
    return verifyMsg91AccessToken($token, $mobile, $pdo);
}
