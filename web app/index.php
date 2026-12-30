<?php
// Public shell only: no session, database or user-specific caching here.
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
require_once __DIR__ . '/api/config.php';
if (!is_file(__DIR__ . '/config.local.php') && !is_file(__DIR__ . '/api/config.local.php')
    && (string)appConfig('DB_NAME', '') === '' && !getenv('DB_TEST_SQLITE') && !getenv('TEST_MODE') && !getenv('SKIP_DB_CONNECT')) {
    header('Location: /setup/');
    exit;
}
$path = rtrim(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');
$html = file_get_contents(__DIR__ . '/index.html');
require_once __DIR__ . '/api/owner_brand.php';
$html = ownerBrandHtml($html);
$titles = ['/login' => 'Log in', '/register' => 'Create account', '/dashboard' => 'My account', '/play' => 'Markets'];
if (isset($titles[$path])) {
    header('X-Robots-Tag: noindex, follow');
    $html = str_replace('content="index, follow"', 'content="noindex, follow"', $html);
    $title = $titles[$path] . ' | ' . htmlspecialchars((string)appConfig('BRAND_NAME', 'MatkaBooking'), ENT_QUOTES, 'UTF-8');
    $html = preg_replace_callback('/<title>.*?<\/title>/', static fn() => '<title>' . $title . '</title>', $html, 1);
}
echo $html;
