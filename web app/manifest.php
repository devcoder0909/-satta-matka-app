<?php
require_once __DIR__ . '/api/config.php';
header('Content-Type: application/manifest+json; charset=utf-8');
header('Cache-Control: no-cache');
$manifest = json_decode(file_get_contents(__DIR__ . '/manifest.json'), true, 16, JSON_THROW_ON_ERROR);
$manifest['name'] = (string)appConfig('BRAND_NAME', $manifest['name']);
$manifest['short_name'] = (string)appConfig('BRAND_NAME', $manifest['short_name']);
$manifest['theme_color'] = (string)appConfig('BRAND_COLOR', $manifest['theme_color']);
$logo = (string)appConfig('BRAND_LOGO_URL', '/assets/logo.jpg');
$mime = match (strtolower(pathinfo($logo, PATHINFO_EXTENSION))) { 'png'=>'image/png', 'webp'=>'image/webp', 'svg'=>'image/svg+xml', default=>'image/jpeg' };
foreach ($manifest['icons'] as &$icon) { $icon['src'] = $logo; $icon['type'] = $mime; }
unset($icon);
echo json_encode($manifest, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
