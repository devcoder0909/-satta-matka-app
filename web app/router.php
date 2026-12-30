<?php
// Local Development Router replicating Hostinger Apache .htaccess rules
$rawUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';
if (str_contains($rawUri, '..') || str_contains(urldecode($rawUri), '..')) {
    http_response_code(403);
    exit;
}
$uri = urldecode($rawUri);

// Block sensitive files (.htaccess, .git, .env, .sql, _db.json, composer.json)
if (preg_match('/(^\.htaccess|^\.git|^\.env|\.sql|_db\.json|composer\.(json|lock))$/i', $uri) ||
    strpos($uri, '.sql') !== false ||
    strpos($uri, '_db.json') !== false ||
    strpos($uri, '.env') !== false ||
    strpos($uri, '.git') !== false) {
    http_response_code(403);
    header('Content-Type: application/json');
    echo json_encode(["status" => "error", "message" => "Access denied. Sensitive file."]);
    exit;
}

if (preg_match('#^/(scratch|database|tests|docs|private|scripts|vendor|dist|assets/uploads/deposits)(/|$)#i', $uri) || preg_match('/\.(lock|md)$/i', $uri)) {
    http_response_code(404);
    exit;
}
if (preg_match('#^/config\.local(?:\.example)?\.php$#i', $uri) || $uri === '/api/signup_limits.json') { http_response_code(404); exit; }
$file = __DIR__ . $uri;
if ($uri === '/setup/' || $uri === '/setup') { include __DIR__ . '/setup/index.php'; exit; }
$real = realpath($file);
if ($real !== false && !str_starts_with($real, __DIR__)) {
    http_response_code(403);
    exit;
}

if ($uri !== '/' && file_exists($file) && !is_dir($file)) {
    return false; // Serve static file as-is
}

if ($uri === '/' || $uri === '' || preg_match('#^/(dashboard|play|login|register)/?$#', $uri)) {
    include __DIR__ . '/index.php';
    exit;
}

if (file_exists($file . '.html')) {
    include $file . '.html';
    exit;
}

if (file_exists($file . '.php')) {
    include $file . '.php';
    exit;
}

return false;
