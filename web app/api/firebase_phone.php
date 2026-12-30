<?php
require_once __DIR__ . '/config.php';
// Firebase validates the ID token; never trust a phone number supplied by the browser.
if (!function_exists('firebaseLookupAccount')) {
function firebaseLookupAccount(string $token): array {
    if (!function_exists('curl_init')) throw new RuntimeException('Phone verification service is unavailable.', 503);
    $key = (string)appConfig('FIREBASE_WEB_API_KEY', '');
    if ($key === '') throw new RuntimeException('Firebase phone verification is not configured.', 503);
    $url = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($key);
    $handle = curl_init($url);
    curl_setopt_array($handle, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode(['idToken' => $token]),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_SSL_VERIFYPEER => true]);
    $response = curl_exec($handle);
    $status = (int)curl_getinfo($handle, CURLINFO_HTTP_CODE);
    curl_close($handle);
    if ($response === false || $status >= 500 || $status === 0) throw new RuntimeException('Phone verification service is unavailable.', 503);
    $body = json_decode($response, true);
    if ($status !== 200 || !is_array($body['users'][0] ?? null)) throw new RuntimeException('Phone verification failed. Try again.', 401);
    return $body['users'][0];
}
}

function verifiedFirebasePhone($token, $expectedPhone): string {
    if (!is_string($token) || strlen($token) < 100 || strlen($token) > 8192) {
        throw new RuntimeException('Verify your phone number first.', 401);
    }
    if (!is_string($expectedPhone) || !preg_match('/^[0-9]{10}$/D', $expectedPhone)) {
        throw new RuntimeException('Enter a valid mobile number.', 400);
    }
    $parts = explode('.', $token);
    if (count($parts) !== 3) throw new RuntimeException('Phone verification expired. Try again.', 401);
    $claim = json_decode(base64_decode(strtr($parts[1], '-_', '+/'), true) ?: '', true);
    $project = (string)appConfig('FIREBASE_PROJECT_ID', '');
    if ($project === '' || !is_array($claim) || ($claim['aud'] ?? '') !== $project ||
        ($claim['iss'] ?? '') !== 'https://securetoken.google.com/' . $project ||
        ($claim['firebase']['sign_in_provider'] ?? '') !== 'phone') {
        throw new RuntimeException('Phone verification failed. Try again.', 401);
    }
    $authTime = $claim['auth_time'] ?? 0;
    if (!is_int($authTime) || $authTime > time() + 60 || time() - $authTime > 300) {
        throw new RuntimeException('Phone verification expired. Request a new code.', 401);
    }
    $account = firebaseLookupAccount($token);
    $phone = $account['phoneNumber'] ?? '';
    if (!is_string($phone) || $phone !== '+91' . $expectedPhone ||
        ($account['disabled'] ?? false) || ($account['localId'] ?? '') !== ($claim['sub'] ?? '') ||
        (int)($account['validSince'] ?? 0) > $authTime) {
        throw new RuntimeException('Phone verification failed. Try again.', 401);
    }
    return $expectedPhone;
}
