<?php
if (!function_exists('msg91VerifyRemote')) {
function msg91VerifyRemote(string $token): array {
    $authKey = msg91AuthKey();
    if ($authKey === '' || !function_exists('curl_init')) {
        throw new RuntimeException('Phone verification is temporarily unavailable.', 503);
    }
    $curl = curl_init('https://control.msg91.com/api/v5/widget/verifyAccessToken');
    $payload = [
        'access-token' => $token,
        'accessToken' => $token,
        'authkey' => $authKey
    ];
    if (function_exists('msg91WidgetId')) {
        $payload['widgetId'] = msg91WidgetId();
    }
    $options = [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_THROW_ON_ERROR),
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Accept: application/json',
            'authkey: ' . $authKey
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];
    if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
        $options[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    }
    curl_setopt_array($curl, $options);
    $body = curl_exec($curl);
    $status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);
    return ['status' => $status, 'body' => $body === false ? '' : $body];
}
}
