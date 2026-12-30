<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

define('ALLOW_DB_UNAVAILABLE_FOR_BANNER', true);
require_once 'db.php';
require_once 'audit_helper.php';

$jsonBannerFile = __DIR__ . '/banner_db.json';

/**
 * Strict HTML Sanitization Engine for Admin-Entered Banner Code
 * Strips scripts, event handlers, iframes, and dangerous attributes.
 */
function sanitizeBannerHtml($rawHtml) {
    if (empty($rawHtml) || !is_string($rawHtml)) {
        return '';
    }

    $clean = $rawHtml;

    // 1. Remove dangerous executable tags completely
    $disallowedTags = [
        'script', 'iframe', 'style', 'form', 'input', 'textarea', 
        'select', 'option', 'object', 'embed', 'applet', 
        'link', 'meta', 'base', 'frame', 'frameset'
    ];
    foreach ($disallowedTags as $tag) {
        $clean = preg_replace('/<\s*' . $tag . '\b[^>]*>(.*?)<\s*\/\s*' . $tag . '\s*>/is', '', $clean);
        $clean = preg_replace('/<\s*' . $tag . '\b[^>]*\/?>/is', '', $clean);
    }

    // 2. Remove all inline event handlers (onload, onclick, onerror, onmouseover, etc.)
    $clean = preg_replace('/\s*on[a-zA-Z]+\s*=\s*(["\'][^"\']*["\']|[^\s>]+)/i', '', $clean);

    // 3. Remove javascript:, vbscript:, and data: (except safe images) in attributes
    $clean = preg_replace('/(href|src)\s*=\s*["\']\s*(javascript|vbscript|data(?!\s*:\s*image)):[^"\']*["\']/i', '$1="#"', $clean);
    $clean = preg_replace('/(href|src)\s*=\s*(javascript|vbscript|data(?!\s*:\s*image)):[^\s>]+/i', '$1="#"', $clean);

    // 4. Force rel="noopener noreferrer" on target="_blank"
    $clean = preg_replace_callback('/<a\b([^>]*)>/i', function($matches) {
        $attrs = $matches[1];
        if (preg_match('/target\s*=\s*["\']?_blank["\']?/i', $attrs)) {
            if (!preg_match('/rel\s*=\s*["\'][^"\']*noopener[^"\']*["\']/i', $attrs)) {
                $attrs .= ' rel="noopener noreferrer"';
            }
        }
        return '<a' . $attrs . '>';
    }, $clean);

    return trim($clean);
}

/**
 * Default clean, attractive horizontal APK download banner
 */
function getDefaultBannerHtml() { return ''; }

function getBannerConfig($jsonFile, $pdo) {
    $default = [
        "enabled" => false,
        "banner_html" => getDefaultBannerHtml(),
        "updated_at" => date('Y-m-d H:i:s')
    ];

    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT setting_value FROM system_settings WHERE setting_key = 'homepage_apk_banner' LIMIT 1");
            $val = $stmt ? $stmt->fetchColumn() : null;
            if ($val) {
                $decoded = json_decode($val, true);
                if (is_array($decoded)) {
                    $merged = array_merge($default, $decoded);
                    $merged['enabled'] = filter_var($merged['enabled'], FILTER_VALIDATE_BOOLEAN);
                    return $merged;
                }
            }
        } catch (\Throwable $e) {
            error_log("Banner DB get error: " . $e->getMessage());
        }
    }

    if (file_exists($jsonFile)) {
        $content = @file_get_contents($jsonFile);
        if ($content) {
            $decoded = json_decode($content, true);
            if (is_array($decoded)) {
                $merged = array_merge($default, $decoded);
                $merged['enabled'] = filter_var($merged['enabled'], FILTER_VALIDATE_BOOLEAN);
                return $merged;
            }
        }
    }

    return $default;
}

$method = $_SERVER['REQUEST_METHOD'];

// 1. GET: Fetch banner config for homepage and admin
if ($method === 'GET') {
    $config = getBannerConfig($jsonBannerFile, $pdo);
    echo json_encode([
        "status" => "success",
        "data" => $config
    ]);
    exit;
}

// 2. POST: Update banner config (ADMIN PROTECTED)
if ($method === 'POST') {
    $adminUser = requireAdminAuth();
    if (!empty($dbConnectionError)) databaseFailure($dbConnectionError);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input) {
        $input = $_POST;
    }
    foreach (['action','banner_html'] as $key) {
        if (isset($input[$key]) && !is_string($input[$key])) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid banner field.']); exit; }
    }
    if (strlen($input['banner_html'] ?? '') > 100000 || (isset($input['enabled']) && !is_scalar($input['enabled']))) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid banner settings or banner exceeds 100 KB.']); exit; }

    $action = isset($input['action']) ? trim((string)$input['action']) : 'save';
    $rawHtml = isset($input['banner_html']) ? (string)$input['banner_html'] : '';
    $enabled = isset($input['enabled']) ? filter_var($input['enabled'], FILTER_VALIDATE_BOOLEAN) : false;

    if ($action === 'load_default') {
        $sanitizedHtml = getDefaultBannerHtml();
        $enabled = false;
    } else if ($action === 'remove') {
        $sanitizedHtml = '';
        $enabled = false;
    } else if ($action === 'disable') {
        $enabled = false;
        if (!empty($rawHtml)) {
            $sanitizedHtml = sanitizeBannerHtml($rawHtml);
        } else {
            $existing = getBannerConfig($jsonBannerFile, $pdo);
            $sanitizedHtml = $existing['banner_html'] ?? getDefaultBannerHtml();
        }
    } else {
        // Save action
        $sanitizedHtml = sanitizeBannerHtml($rawHtml);
        if (empty($sanitizedHtml)) {
            $enabled = false;
        }
    }

    $updatedAt = date('Y-m-d H:i:s');
    $config = [
        "enabled" => $enabled,
        "banner_html" => $sanitizedHtml,
        "updated_at" => $updatedAt
    ];

    // Persist to MySQL / SQLite system_settings
    if ($pdo) {
        try {
            $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
            if ($driver === 'sqlite') {
                $stmt = $pdo->prepare("INSERT OR REPLACE INTO system_settings (setting_key, setting_value) VALUES ('homepage_apk_banner', :val)");
            } else {
                $stmt = $pdo->prepare("INSERT INTO system_settings (setting_key, setting_value) 
                                       VALUES ('homepage_apk_banner', :val) 
                                       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
            }
            $stmt->execute([':val' => json_encode($config)]);
        } catch (\Throwable $e) {
            databaseFailure($e);
        }
    }

    // A database installation has one settings authority and no duplicate disk write.
    if (!$pdo && file_put_contents($jsonBannerFile, json_encode($config, JSON_PRETTY_PRINT), LOCK_EX) === false) databaseFailure();

    logAdminAudit(
        $pdo, 
        $adminUser, 
        'UPDATE_HOMEPAGE_BANNER', 
        'system_settings', 
        "Updated APK banner. Enabled: " . ($enabled ? 'YES' : 'NO') . ", Length: " . strlen($sanitizedHtml)
    );

    echo json_encode([
        "status" => "success",
        "message" => "Homepage APK banner updated successfully",
        "data" => $config
    ]);
    exit;
}
header('Allow: GET, POST, OPTIONS');
http_response_code(405); echo json_encode(['status'=>'error','message'=>'Method not allowed.']);
