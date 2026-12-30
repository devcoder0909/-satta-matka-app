<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/service_status.php';
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') { header('Allow: GET'); http_response_code(405); echo json_encode(['message'=>'GET required.']); exit; }
echo json_encode(['brand_name' => (string)appConfig('BRAND_NAME', 'CARLO 567'),
    'logo_url' => (string)appConfig('BRAND_LOGO_URL', '/assets/logo.jpg'),
    'brand_color' => (string)appConfig('BRAND_COLOR', '#B91C1C'),
    'otp_enabled' => appFeatureEnabled('OTP_ENABLED'),
    'native_push_enabled' => appFeatureEnabled('NATIVE_PUSH_ENABLED'),
    'web_push_enabled' => appFeatureEnabled('WEB_PUSH_ENABLED'), 'availability'=>customerServiceStatus()]);
